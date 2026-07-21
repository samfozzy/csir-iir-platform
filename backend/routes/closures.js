const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify, notifyRole } = require('../notify');
const { nextStage, statusFor } = require('../workflow');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`),
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

function attachTrail(row) {
  const trail = db.prepare(
    `SELECT a.*, u.name as actor_name FROM approval_actions a JOIN users u ON u.id = a.actor_id
     WHERE entity_type = 'closure' AND entity_id = ? ORDER BY a.created_at ASC`
  ).all(row.id);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
  return { ...row, trail, project };
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

// Project Lead starts closeout by uploading the final project report.
router.post('/', authenticate, authorize('project_lead'), upload.single('report'), (req, res) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id is required.' });
  if (!req.file) return res.status(400).json({ error: 'The final project report file is required.' });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (project.project_lead_id !== req.user.id) return res.status(403).json({ error: 'You can only close out your own projects.' });

  const existing = db.prepare('SELECT * FROM closures WHERE project_id = ?').get(project_id);
  if (existing) return res.status(409).json({ error: 'A closure request for this project already exists.', closure: attachTrail(existing) });

  const openRequisitions = db.prepare(
    `SELECT COUNT(*) as n FROM requisitions WHERE project_id = ? AND status NOT IN ('disbursed', 'rejected')`
  ).get(project_id).n;
  const unretired = db.prepare(
    `SELECT COUNT(*) as n FROM requisitions r WHERE r.project_id = ? AND r.status = 'disbursed'
     AND NOT EXISTS (SELECT 1 FROM retirements ret WHERE ret.requisition_id = r.id AND ret.status = 'cleared')`
  ).get(project_id).n;
  const openPOs = db.prepare(
    `SELECT COUNT(*) as n FROM purchase_orders WHERE project_id = ? AND status NOT IN ('paid', 'rejected')`
  ).get(project_id).n;
  if (openRequisitions > 0 || unretired > 0 || openPOs > 0) {
    return res.status(400).json({ error: `This project still has ${openRequisitions} pending requisition(s), ${openPOs} pending purchase order(s), and ${unretired} disbursement(s) not yet retired. Clear these before requesting closure.` });
  }

  const info = db.prepare(
    `INSERT INTO closures (institute_id, project_id, submitted_by, final_report_path, final_report_name) VALUES (?, ?, ?, ?, ?)`
  ).run(project.institute_id, project_id, req.user.id, req.file.filename, req.file.originalname);

  db.prepare(`UPDATE projects SET status = 'closing' WHERE id = ?`).run(project_id);
  notify(project.director_id, `Project "${project.title}" (${project.code}) has submitted its final report and requests closure sign-off.`, `/closures/${info.lastInsertRowid}`);

  res.status(201).json(attachTrail(db.prepare('SELECT * FROM closures WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  let rows;
  if (role === 'project_lead') {
    rows = db.prepare('SELECT * FROM closures WHERE submitted_by = ? ORDER BY created_at DESC').all(id);
  } else if (role === 'admin') {
    rows = db.prepare('SELECT * FROM closures ORDER BY created_at DESC').all();
  } else {
    rows = db.prepare('SELECT * FROM closures WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  }
  res.json(rows.map(attachTrail));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM closures WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Closure request not found.' });
  if (!assertInstituteAccess(req, row.institute_id) && row.submitted_by !== req.user.id) {
    return res.status(403).json({ error: 'This closure request belongs to a different institute.' });
  }
  res.json(attachTrail(row));
});

router.get('/:id/report', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM closures WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Closure request not found.' });
  res.download(path.join(uploadDir, row.final_report_path), row.final_report_name);
});

router.post('/:id/decision', authenticate, authorize('director', 'accountant', 'auditor', 'registry', 'hr'), (req, res) => {
  const { decision, comment } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const row = db.prepare('SELECT * FROM closures WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Closure request not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This closure request belongs to a different institute.' });
  if (['closed', 'rejected'].includes(row.status)) return res.status(400).json({ error: 'This closure request is already finalized.' });
  if (row.current_stage !== req.user.role) return res.status(403).json({ error: `This closure request is currently awaiting the ${row.current_stage}, not you.` });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
  if (req.user.role === 'director' && project.director_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not the director assigned to this project.' });
  }

  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('closure', ?, ?, ?, ?, ?, ?)`
  ).run(row.id, row.current_stage, req.user.id, req.user.role, decision, comment || null);

  if (decision === 'rejected') {
    db.prepare(`UPDATE closures SET status = 'rejected', updated_at = datetime('now') WHERE id = ?`).run(row.id);
    db.prepare(`UPDATE projects SET status = 'active' WHERE id = ?`).run(row.project_id);
    notify(row.submitted_by, `Closure of your project was rejected at the ${req.user.role} stage. Reason: ${comment || 'no reason given'}. The project is reopened.`, `/closures/${row.id}`);
    return res.json(attachTrail(db.prepare('SELECT * FROM closures WHERE id = ?').get(row.id)));
  }

  const next = nextStage('closure', row.current_stage);
  if (next) {
    const newStatus = statusFor('closure', next);
    db.prepare(`UPDATE closures SET status = ?, current_stage = ?, updated_at = datetime('now') WHERE id = ?`).run(newStatus, next, row.id);
    notifyRole(next, row.institute_id, `Project closure for "${project.title}" (${project.code}) awaits your sign-off.`, `/closures/${row.id}`);
    notify(row.submitted_by, `Project closure approved by the ${req.user.role}, now with ${next}.`, `/closures/${row.id}`);
  } else {
    db.prepare(`UPDATE closures SET status = 'closed', updated_at = datetime('now') WHERE id = ?`).run(row.id);
    db.prepare(`UPDATE projects SET status = 'closed' WHERE id = ?`).run(row.project_id);
    notify(row.submitted_by, `Project "${project.title}" (${project.code}) is now fully closed. All five sign-offs are complete.`, `/closures/${row.id}`);
  }

  res.json(attachTrail(db.prepare('SELECT * FROM closures WHERE id = ?').get(row.id)));
});

module.exports = router;
