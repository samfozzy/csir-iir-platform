const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify } = require('../notify');

const router = express.Router();

const CATEGORIES = ['personnel_allowances', 'equipment', 'materials_supplies', 'travel', 'consultancy', 'works', 'utilities', 'other'];

function projectWithNames(row) {
  if (!row) return row;
  const lead = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.project_lead_id);
  const director = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.director_id);
  const institute = db.prepare('SELECT id, code, name FROM institutes WHERE id = ?').get(row.institute_id);
  return { ...row, project_lead_name: lead?.name, director_name: director?.name, institute };
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

// Registry logs a won project into the system once funds have landed.
// Project leads may also register their own project, naming their director.
// Always scoped to the creator's own institute (Admin may specify one explicitly).
router.post('/', authenticate, authorize('registry', 'admin', 'hr', 'project_lead'), (req, res) => {
  const { code, title, project_lead_id, director_id, funder, total_budget, currency, start_date, end_date } = req.body;
  let institute_id = req.user.role === 'admin' ? (req.body.institute_id || null) : req.user.institute_id;
  if (!code || !title || !project_lead_id || !director_id || !total_budget) {
    return res.status(400).json({ error: 'code, title, project_lead_id, director_id and total_budget are required.' });
  }
  if (!institute_id) return res.status(400).json({ error: 'institute_id is required.' });

  const lead = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'project_lead' AND institute_id = ?").get(project_lead_id, institute_id);
  const director = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'director' AND institute_id = ?").get(director_id, institute_id);
  if (!lead) return res.status(400).json({ error: 'project_lead_id does not refer to a Project Lead account in this institute.' });
  if (!director) return res.status(400).json({ error: 'director_id does not refer to a Director account in this institute.' });

  try {
    const info = db.prepare(
      `INSERT INTO projects (institute_id, code, title, project_lead_id, director_id, funder, total_budget, currency, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(institute_id, code, title, project_lead_id, director_id, funder || null, total_budget, currency || 'GHS', start_date || null, end_date || null);
    notify(project_lead_id, `Project "${title}" (${code}) has been set up on the platform. You can now request funds against it.`, `/projects/${info.lastInsertRowid}`);
    res.status(201).json(projectWithNames(db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid)));
  } catch (e) {
    if (String(e).includes('UNIQUE')) return res.status(409).json({ error: 'A project with this code already exists.' });
    throw e;
  }
});

router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  let rows;
  if (role === 'project_lead') {
    rows = db.prepare('SELECT * FROM projects WHERE project_lead_id = ? ORDER BY created_at DESC').all(id);
  } else if (role === 'director') {
    rows = db.prepare('SELECT * FROM projects WHERE director_id = ? ORDER BY created_at DESC').all(id);
  } else if (role === 'admin') {
    rows = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
  } else {
    rows = db.prepare('SELECT * FROM projects WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  }
  res.json(rows.map(projectWithNames));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This project belongs to a different institute.' });
  res.json(projectWithNames(row));
});

// Budget lines: category-level planned spend for the project.
router.get('/:id/budget', authenticate, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (!assertInstituteAccess(req, project.institute_id)) return res.status(403).json({ error: 'This project belongs to a different institute.' });

  const lines = db.prepare('SELECT * FROM budget_lines WHERE project_id = ? ORDER BY category').all(req.params.id);

  const actualByCategory = {};
  CATEGORIES.forEach(c => { actualByCategory[c] = 0; });
  db.prepare(`SELECT category, COALESCE(SUM(amount),0) as total FROM requisitions WHERE project_id = ? AND status = 'disbursed' GROUP BY category`)
    .all(req.params.id).forEach(r => { actualByCategory[r.category] = (actualByCategory[r.category] || 0) + r.total; });
  db.prepare(`SELECT category, COALESCE(SUM(amount),0) as total FROM purchase_orders WHERE project_id = ? AND status = 'paid' GROUP BY category`)
    .all(req.params.id).forEach(r => { actualByCategory[r.category] = (actualByCategory[r.category] || 0) + r.total; });

  const byCategory = Object.fromEntries(lines.map(l => [l.category, l]));
  const table = CATEGORIES.map(cat => ({
    category: cat,
    planned_amount: byCategory[cat]?.planned_amount || 0,
    actual_amount: actualByCategory[cat] || 0,
    variance: (byCategory[cat]?.planned_amount || 0) - (actualByCategory[cat] || 0),
    notes: byCategory[cat]?.notes || null,
  })).filter(row => row.planned_amount > 0 || row.actual_amount > 0);

  const totalPlanned = table.reduce((s, r) => s + r.planned_amount, 0);
  const totalActual = table.reduce((s, r) => s + r.actual_amount, 0);

  res.json({ lines: table, total_planned: totalPlanned, total_actual: totalActual, project_total_budget: project.total_budget });
});

// Director/Accountant/Registry/Admin set or update the planned budget for a category.
router.put('/:id/budget', authenticate, authorize('director', 'accountant', 'registry', 'admin'), (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (!assertInstituteAccess(req, project.institute_id)) return res.status(403).json({ error: 'This project belongs to a different institute.' });

  const { category, planned_amount, notes } = req.body;
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Unknown budget category.' });
  if (planned_amount == null || planned_amount < 0) return res.status(400).json({ error: 'planned_amount must be a non-negative number.' });

  db.prepare(
    `INSERT INTO budget_lines (project_id, category, planned_amount, notes) VALUES (?, ?, ?, ?)
     ON CONFLICT(project_id, category) DO UPDATE SET planned_amount = excluded.planned_amount, notes = excluded.notes`
  ).run(req.params.id, category, planned_amount, notes || null);

  res.json({ ok: true });
});

// A quick financial summary: budget vs. disbursed vs. retired vs. procurement, so anyone
// looking at a project can see its paper trail at a glance.
router.get('/:id/summary', authenticate, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (!assertInstituteAccess(req, project.institute_id)) return res.status(403).json({ error: 'This project belongs to a different institute.' });

  const disbursed = db.prepare(
    `SELECT COALESCE(SUM(r.amount), 0) as total FROM requisitions r
     JOIN disbursements d ON d.requisition_id = r.id WHERE r.project_id = ?`
  ).get(req.params.id).total;

  const procured = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM purchase_orders WHERE project_id = ? AND status = 'paid'`).get(req.params.id).total;

  const retired = db.prepare(
    `SELECT COALESCE(SUM(amount_retired), 0) as total FROM retirements WHERE project_id = ? AND status = 'cleared'`
  ).get(req.params.id).total;

  const pendingRequisitions = db.prepare(
    `SELECT COUNT(*) as n FROM requisitions WHERE project_id = ? AND status NOT IN ('disbursed', 'rejected')`
  ).get(req.params.id).n;

  const totalSpent = disbursed + procured;

  res.json({
    total_budget: project.total_budget,
    disbursed,
    procured,
    total_spent: totalSpent,
    retired,
    balance_remaining: project.total_budget - totalSpent,
    pending_requisitions: pendingRequisitions,
    status: project.status,
  });
});

module.exports = router;
