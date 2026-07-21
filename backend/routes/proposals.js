const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify } = require('../notify');

const router = express.Router();

function genRef(institute_id) {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) as n FROM proposals WHERE institute_id = ? AND strftime('%Y', created_at) = ?`).get(institute_id, String(year));
  return `PROP-${year}-${String(row.n + 1).padStart(4, '0')}`;
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

function attach(row) {
  const lead = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.lead_id);
  const endorser = row.endorsed_by ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.endorsed_by) : null;
  const partners = db.prepare('SELECT * FROM proposal_partners WHERE proposal_id = ? ORDER BY created_at').all(row.id);
  const trail = db.prepare(
    `SELECT a.*, u.name as actor_name FROM approval_actions a JOIN users u ON u.id = a.actor_id
     WHERE entity_type = 'proposal' AND entity_id = ? ORDER BY a.created_at ASC`
  ).all(row.id);
  const project = row.converted_project_id ? db.prepare('SELECT id, code, title FROM projects WHERE id = ?').get(row.converted_project_id) : null;
  return { ...row, lead_name: lead?.name, endorsed_by_name: endorser?.name, partners, trail, converted_project: project };
}

// Project Lead drafts a proposal.
router.post('/', authenticate, authorize('project_lead'), (req, res) => {
  const { title, description, funder_target, amount_requested, currency, call_reference, submission_deadline } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required.' });
  const institute_id = req.user.institute_id;

  const ref_no = genRef(institute_id);
  const info = db.prepare(
    `INSERT INTO proposals (institute_id, ref_no, title, lead_id, description, funder_target, amount_requested, currency, call_reference, submission_deadline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, ref_no, title, req.user.id, description || null, funder_target || null, amount_requested || null, currency || 'GHS', call_reference || null, submission_deadline || null);

  res.status(201).json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  let rows;
  if (role === 'project_lead') rows = db.prepare('SELECT * FROM proposals WHERE lead_id = ? ORDER BY created_at DESC').all(id);
  else if (role === 'admin') rows = db.prepare('SELECT * FROM proposals ORDER BY created_at DESC').all();
  else rows = db.prepare('SELECT * FROM proposals WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  res.json(rows.map(attach));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (!assertInstituteAccess(req, row.institute_id) && row.lead_id !== req.user.id) return res.status(403).json({ error: 'This proposal belongs to a different institute.' });
  res.json(attach(row));
});

// Draft editing (only while still a draft or sent back).
router.patch('/:id', authenticate, authorize('project_lead'), (req, res) => {
  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (row.lead_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own proposals.' });
  if (!['draft', 'rejected'].includes(row.status)) return res.status(400).json({ error: 'This proposal can no longer be edited.' });

  const { title, description, funder_target, amount_requested, currency, call_reference, submission_deadline } = req.body;
  db.prepare(
    `UPDATE proposals SET title = COALESCE(?, title), description = COALESCE(?, description), funder_target = COALESCE(?, funder_target),
     amount_requested = COALESCE(?, amount_requested), currency = COALESCE(?, currency), call_reference = COALESCE(?, call_reference),
     submission_deadline = COALESCE(?, submission_deadline), updated_at = datetime('now') WHERE id = ?`
  ).run(title || null, description || null, funder_target || null, amount_requested || null, currency || null, call_reference || null, submission_deadline || null, row.id);

  res.json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(row.id)));
});

router.post('/:id/partners', authenticate, authorize('project_lead'), (req, res) => {
  const { partner_name, partner_type, country, role, contact_person, contact_email } = req.body;
  if (!partner_name) return res.status(400).json({ error: 'partner_name is required.' });

  const proposal = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!proposal) return res.status(404).json({ error: 'Proposal not found.' });
  if (proposal.lead_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own proposals.' });

  db.prepare(
    `INSERT INTO proposal_partners (proposal_id, partner_name, partner_type, country, role, contact_person, contact_email) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(proposal.id, partner_name, partner_type || 'institute', country || null, role || null, contact_person || null, contact_email || null);

  res.status(201).json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(proposal.id)));
});

// Send to Director for endorsement.
router.post('/:id/submit-for-endorsement', authenticate, authorize('project_lead'), (req, res) => {
  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (row.lead_id !== req.user.id) return res.status(403).json({ error: 'You can only submit your own proposals.' });
  if (!['draft', 'rejected'].includes(row.status)) return res.status(400).json({ error: 'This proposal is not in a state that can be submitted for endorsement.' });

  db.prepare(`UPDATE proposals SET status = 'pending_endorsement', updated_at = datetime('now') WHERE id = ?`).run(row.id);
  const director = db.prepare(`SELECT id FROM users WHERE role = 'director' AND institute_id = ?`).get(row.institute_id);
  if (director) notify(director.id, `Proposal "${row.title}" (${row.ref_no}) awaits your endorsement.`, `/proposals/${row.id}`);

  res.json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(row.id)));
});

router.post('/:id/endorse', authenticate, authorize('director', 'admin'), (req, res) => {
  const { decision, comment } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This proposal belongs to a different institute.' });
  if (row.status !== 'pending_endorsement') return res.status(400).json({ error: 'This proposal is not awaiting endorsement.' });

  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('proposal', ?, 'director', ?, ?, ?, ?)`
  ).run(row.id, req.user.id, req.user.role, decision, comment || null);

  const newStatus = decision === 'approved' ? 'endorsed' : 'rejected';
  db.prepare(`UPDATE proposals SET status = ?, endorsed_by = ?, endorsement_comment = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(newStatus, req.user.id, comment || null, row.id);

  notify(row.lead_id, `Your proposal "${row.title}" was ${decision === 'approved' ? 'endorsed' : 'sent back'}${comment ? ': ' + comment : '.'}`, `/proposals/${row.id}`);

  res.json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(row.id)));
});

// Project Lead records that the endorsed proposal has actually been sent to the funder.
router.post('/:id/mark-submitted', authenticate, authorize('project_lead'), (req, res) => {
  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (row.lead_id !== req.user.id) return res.status(403).json({ error: 'You can only update your own proposals.' });
  if (row.status !== 'endorsed') return res.status(400).json({ error: 'This proposal has not been endorsed yet.' });

  db.prepare(`UPDATE proposals SET status = 'submitted', submitted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(row.id);
  res.json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(row.id)));
});

// Record the funder's decision.
router.post('/:id/outcome', authenticate, authorize('project_lead', 'registry', 'admin'), (req, res) => {
  const { outcome, notes } = req.body; // 'awarded' | 'rejected' | 'withdrawn'
  if (!['awarded', 'rejected', 'withdrawn'].includes(outcome)) return res.status(400).json({ error: "outcome must be 'awarded', 'rejected', or 'withdrawn'." });

  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (!assertInstituteAccess(req, row.institute_id) && row.lead_id !== req.user.id) return res.status(403).json({ error: 'This proposal belongs to a different institute.' });
  if (row.status !== 'submitted') return res.status(400).json({ error: 'Only submitted proposals can have an outcome recorded.' });

  db.prepare(`UPDATE proposals SET status = ?, outcome_notes = ?, updated_at = datetime('now') WHERE id = ?`).run(outcome, notes || null, row.id);
  if (outcome === 'awarded') {
    const director = db.prepare(`SELECT id FROM users WHERE role = 'director' AND institute_id = ?`).get(row.institute_id);
    if (director) notify(director.id, `Proposal "${row.title}" (${row.ref_no}) was awarded! It can now be converted into a project.`, `/proposals/${row.id}`);
  }
  res.json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(row.id)));
});

// Turn an awarded proposal into a live project in the ERP.
router.post('/:id/convert-to-project', authenticate, authorize('registry', 'admin'), (req, res) => {
  const { code, director_id, total_budget, start_date, end_date } = req.body;
  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Proposal not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This proposal belongs to a different institute.' });
  if (row.status !== 'awarded') return res.status(400).json({ error: 'Only awarded proposals can be converted to a project.' });
  if (row.converted_project_id) return res.status(409).json({ error: 'This proposal has already been converted to a project.' });
  if (!code || !director_id || !total_budget) return res.status(400).json({ error: 'code, director_id and total_budget are required.' });

  const director = db.prepare(`SELECT id FROM users WHERE id = ? AND role = 'director' AND institute_id = ?`).get(director_id, row.institute_id);
  if (!director) return res.status(400).json({ error: 'director_id does not refer to a Director account in this institute.' });

  try {
    const info = db.prepare(
      `INSERT INTO projects (institute_id, code, title, project_lead_id, director_id, funder, total_budget, currency, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(row.institute_id, code, row.title, row.lead_id, director_id, row.funder_target, total_budget, row.currency, start_date || null, end_date || null);

    db.prepare(`UPDATE proposals SET converted_project_id = ?, updated_at = datetime('now') WHERE id = ?`).run(info.lastInsertRowid, row.id);
    notify(row.lead_id, `Proposal "${row.title}" has been converted into project ${code}. You can now request funds against it.`, `/projects/${info.lastInsertRowid}`);

    res.status(201).json(attach(db.prepare('SELECT * FROM proposals WHERE id = ?').get(row.id)));
  } catch (e) {
    if (String(e).includes('UNIQUE')) return res.status(409).json({ error: 'A project with this code already exists.' });
    throw e;
  }
});

module.exports = router;
