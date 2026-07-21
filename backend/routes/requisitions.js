const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify, notifyRole } = require('../notify');
const { stagesFor, isTerminalStep, ROUTE_LABELS, STAGE_LABELS } = require('../requisitionWorkflow');

const router = express.Router();
const CATEGORIES = ['personnel_allowances', 'equipment', 'materials_supplies', 'travel', 'consultancy', 'works', 'utilities', 'other'];

function genRef(prefix, institute_id) {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) as n FROM requisitions WHERE ref_no LIKE ? AND institute_id = ?`).get(`${prefix}-${year}-%`, institute_id);
  const seq = String(row.n + 1).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}

function attachTrail(row) {
  const trail = db.prepare(
    `SELECT a.*, u.name as actor_name FROM approval_actions a JOIN users u ON u.id = a.actor_id
     WHERE entity_type = 'requisition' AND entity_id = ? ORDER BY a.created_at ASC, a.id ASC`
  ).all(row.id);
  const disbursement = db.prepare('SELECT * FROM disbursements WHERE requisition_id = ?').get(row.id);
  const project = db.prepare('SELECT id, code, title, project_lead_id, director_id, institute_id FROM projects WHERE id = ?').get(row.project_id);
  const requester = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.requested_by);
  const stages = stagesFor(row.route);
  return {
    ...row,
    trail: trail.map(t => ({ ...t, stage_label: STAGE_LABELS[t.stage] || t.stage })),
    disbursement,
    project,
    requester_name: requester?.name,
    route_label: ROUTE_LABELS[row.route],
    current_stage_label: STAGE_LABELS[row.current_stage] || row.current_stage,
    route_stages: stages.map(s => ({ stage: s, label: STAGE_LABELS[s] || s })),
    is_terminal_step: isTerminalStep(row.route, row.route_step),
  };
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

// Project Lead files a fund request, addressed through their Director.
router.post('/', authenticate, authorize('project_lead'), (req, res) => {
  const { project_id, amount, purpose, category } = req.body;
  if (!project_id || !amount || !purpose) return res.status(400).json({ error: 'project_id, amount and purpose are required.' });
  const cat = CATEGORIES.includes(category) ? category : 'other';

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (project.project_lead_id !== req.user.id) return res.status(403).json({ error: 'You can only request funds for your own projects.' });
  if (project.status !== 'active') return res.status(400).json({ error: `This project is ${project.status} and cannot take new requisitions.` });

  const ref_no = genRef('REQ', project.institute_id);
  const info = db.prepare(
    `INSERT INTO requisitions (institute_id, ref_no, project_id, requested_by, amount, category, purpose) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(project.institute_id, ref_no, project_id, req.user.id, amount, cat, purpose);

  notify(project.director_id, `New fund request ${ref_no} (GHS ${amount}) from ${req.user.name} awaiting your approval.`, `/requisitions/${info.lastInsertRowid}`);

  res.status(201).json(attachTrail(db.prepare('SELECT * FROM requisitions WHERE id = ?').get(info.lastInsertRowid)));
});

// List requisitions relevant to the logged-in user's role, scoped to their own institute.
router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  const { status, project_id } = req.query;
  let rows;

  if (role === 'project_lead') {
    rows = db.prepare('SELECT * FROM requisitions WHERE requested_by = ? ORDER BY created_at DESC').all(id);
  } else if (role === 'admin') {
    rows = db.prepare('SELECT * FROM requisitions ORDER BY created_at DESC').all();
  } else {
    rows = db.prepare('SELECT * FROM requisitions WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  }

  if (status) rows = rows.filter(r => r.status === status);
  if (project_id) rows = rows.filter(r => String(r.project_id) === String(project_id));

  res.json(rows.map(attachTrail));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM requisitions WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Requisition not found.' });
  if (!assertInstituteAccess(req, row.institute_id) && row.requested_by !== req.user.id) {
    return res.status(403).json({ error: 'This requisition belongs to a different institute.' });
  }
  res.json(attachTrail(row));
});

// Approve or reject at whichever office the requisition currently sits with. At the first
// Accountant checkpoint (route not yet selected), 'route' must be supplied to choose where the
// request goes next: direct (straight to Cashier), procurement, imprest, payroll, or audit.
router.post('/:id/decision', authenticate, authorize(
  'director', 'administration_officer', 'accountant', 'procurement_officer',
  'accountable_imprest_officer', 'payroll_officer', 'auditor', 'admin'
), (req, res) => {
  const { decision, comment, route } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const reqRow = db.prepare('SELECT * FROM requisitions WHERE id = ?').get(req.params.id);
  if (!reqRow) return res.status(404).json({ error: 'Requisition not found.' });
  if (!assertInstituteAccess(req, reqRow.institute_id)) return res.status(403).json({ error: 'This requisition belongs to a different institute.' });
  if (['disbursed', 'completed', 'rejected'].includes(reqRow.status)) return res.status(400).json({ error: 'This requisition is already closed out.' });
  if (reqRow.current_stage === 'cashier') return res.status(400).json({ error: 'Cashier action is recorded via disbursement, not a decision. Use the disburse endpoint.' });
  if (reqRow.current_stage !== req.user.role) {
    return res.status(403).json({ error: `This requisition is currently awaiting ${STAGE_LABELS[reqRow.current_stage] || reqRow.current_stage}, not you.` });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(reqRow.project_id);
  if (req.user.role === 'director' && project.director_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not the director assigned to this project.' });
  }

  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('requisition', ?, ?, ?, ?, ?, ?)`
  ).run(reqRow.id, reqRow.current_stage, req.user.id, req.user.role, decision, comment || null);

  if (decision === 'rejected') {
    db.prepare(`UPDATE requisitions SET status = 'rejected', updated_at = datetime('now') WHERE id = ?`).run(reqRow.id);
    notify(reqRow.requested_by, `Your fund request ${reqRow.ref_no} was rejected at the ${STAGE_LABELS[reqRow.current_stage] || reqRow.current_stage} stage. Reason: ${comment || 'no reason given'}.`, `/requisitions/${reqRow.id}`);
    return res.json(attachTrail(db.prepare('SELECT * FROM requisitions WHERE id = ?').get(reqRow.id)));
  }

  // --- Approved ---

  // The routing decision: the first time the request reaches the Accountant.
  if (reqRow.current_stage === 'accountant' && reqRow.route_selected === 0) {
    const validRoutes = ['direct', 'procurement', 'imprest', 'payroll', 'audit'];
    if (!validRoutes.includes(route)) {
      return res.status(400).json({ error: `route is required at this checkpoint and must be one of: ${validRoutes.join(', ')}.` });
    }
    const stages = stagesFor(route);
    const nextStep = stages.indexOf('accountant') + 1; // one past the shared Accountant checkpoint
    const nextStage = stages[nextStep];
    const newStatus = nextStage === 'cashier' ? 'pending_cashier' : 'pending';

    db.prepare(
      `UPDATE requisitions SET route = ?, route_selected = 1, route_step = ?, current_stage = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(route, nextStep, nextStage, newStatus, reqRow.id);

    if (nextStage !== 'cashier') notifyRole(nextStage, reqRow.institute_id, `Fund request ${reqRow.ref_no} (GHS ${reqRow.amount}) routed to ${STAGE_LABELS[nextStage]} — ${ROUTE_LABELS[route]}.`, `/requisitions/${reqRow.id}`);
    else notifyRole('cashier', reqRow.institute_id, `Fund request ${reqRow.ref_no} (GHS ${reqRow.amount}) is cleared and awaiting disbursement.`, `/requisitions/${reqRow.id}`);
    notify(reqRow.requested_by, `Your fund request ${reqRow.ref_no} was approved by the Accountant and routed via ${ROUTE_LABELS[route]}. Now with ${STAGE_LABELS[nextStage]}.`, `/requisitions/${reqRow.id}`);

    return res.json(attachTrail(db.prepare('SELECT * FROM requisitions WHERE id = ?').get(reqRow.id)));
  }

  // The final stage of the payroll route (Head Office / Admin) has no further office and no
  // Cashier disbursement step — approving here simply completes the request.
  if (isTerminalStep(reqRow.route, reqRow.route_step) && reqRow.current_stage !== 'cashier') {
    db.prepare(`UPDATE requisitions SET status = 'completed', updated_at = datetime('now') WHERE id = ?`).run(reqRow.id);
    notify(reqRow.requested_by, `Your fund request ${reqRow.ref_no} has been fully processed via ${STAGE_LABELS[reqRow.current_stage]}.`, `/requisitions/${reqRow.id}`);
    return res.json(attachTrail(db.prepare('SELECT * FROM requisitions WHERE id = ?').get(reqRow.id)));
  }

  // Otherwise: a normal hand-off to the next office in the already-chosen route.
  const stages = stagesFor(reqRow.route);
  const nextStep = reqRow.route_step + 1;
  const nextStage = stages[nextStep];
  const newStatus = nextStage === 'cashier' ? 'pending_cashier' : 'pending';

  db.prepare(`UPDATE requisitions SET route_step = ?, current_stage = ?, status = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(nextStep, nextStage, newStatus, reqRow.id);

  if (nextStage === 'director') {
    if (project.director_id) notify(project.director_id, `Fund request ${reqRow.ref_no} (GHS ${reqRow.amount}) is back with you for a further approval (${ROUTE_LABELS[reqRow.route]} route).`, `/requisitions/${reqRow.id}`);
  } else {
    notifyRole(nextStage, reqRow.institute_id, `Fund request ${reqRow.ref_no} (GHS ${reqRow.amount}) awaits your action (${ROUTE_LABELS[reqRow.route]} route).`, `/requisitions/${reqRow.id}`);
  }
  notify(reqRow.requested_by, `Your fund request ${reqRow.ref_no} was approved by ${STAGE_LABELS[reqRow.current_stage]} and is now with ${STAGE_LABELS[nextStage]}.`, `/requisitions/${reqRow.id}`);

  res.json(attachTrail(db.prepare('SELECT * FROM requisitions WHERE id = ?').get(reqRow.id)));
});

// Cashier records that money has actually left the till / been transferred. This is the only
// route-terminal action the Cashier can take — reached from every route except payroll.
router.post('/:id/disburse', authenticate, authorize('cashier'), (req, res) => {
  const { method, reference } = req.body;
  if (!method) return res.status(400).json({ error: 'method is required (cash, bank_transfer, or mobile_money).' });

  const reqRow = db.prepare('SELECT * FROM requisitions WHERE id = ?').get(req.params.id);
  if (!reqRow) return res.status(404).json({ error: 'Requisition not found.' });
  if (!assertInstituteAccess(req, reqRow.institute_id)) return res.status(403).json({ error: 'This requisition belongs to a different institute.' });
  if (reqRow.status !== 'pending_cashier') return res.status(400).json({ error: 'This requisition is not awaiting disbursement.' });

  db.prepare(
    `INSERT INTO disbursements (requisition_id, method, reference, disbursed_by) VALUES (?, ?, ?, ?)`
  ).run(reqRow.id, method, reference || null, req.user.id);

  db.prepare(`UPDATE requisitions SET status = 'disbursed', updated_at = datetime('now') WHERE id = ?`).run(reqRow.id);
  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('requisition', ?, 'cashier', ?, 'cashier', 'approved', ?)`
  ).run(reqRow.id, req.user.id, `Disbursed via ${method}${reference ? ' (' + reference + ')' : ''}`);

  notify(reqRow.requested_by, `Funds for ${reqRow.ref_no} have been disbursed via ${method}. Please retire this amount once spent.`, `/requisitions/${reqRow.id}`);

  res.json(attachTrail(db.prepare('SELECT * FROM requisitions WHERE id = ?').get(reqRow.id)));
});

module.exports = router;
