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

function genRef(institute_id) {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) as n FROM retirements WHERE ref_no LIKE ? AND institute_id = ?`).get(`RET-${year}-%`, institute_id);
  return `RET-${year}-${String(row.n + 1).padStart(4, '0')}`;
}

function attachTrail(row) {
  const trail = db.prepare(
    `SELECT a.*, u.name as actor_name FROM approval_actions a JOIN users u ON u.id = a.actor_id
     WHERE entity_type = 'retirement' AND entity_id = ? ORDER BY a.created_at ASC`
  ).all(row.id);
  const documents = db.prepare(`SELECT * FROM documents WHERE entity_type = 'retirement' AND entity_id = ?`).all(row.id);
  const project = db.prepare('SELECT id, code, title, director_id FROM projects WHERE id = ?').get(row.project_id);
  return { ...row, trail, documents, project };
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

// Project Lead accounts for money already disbursed against a requisition, attaching receipts.
router.post('/', authenticate, authorize('project_lead'), upload.array('receipts', 10), (req, res) => {
  const { project_id, requisition_id, amount_retired, description } = req.body;
  if (!project_id || !amount_retired || !description) return res.status(400).json({ error: 'project_id, amount_retired and description are required.' });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (project.project_lead_id !== req.user.id) return res.status(403).json({ error: 'You can only retire funds for your own projects.' });

  if (requisition_id) {
    const reqRow = db.prepare('SELECT * FROM requisitions WHERE id = ?').get(requisition_id);
    if (!reqRow || reqRow.status !== 'disbursed') {
      return res.status(400).json({ error: 'That requisition has not been disbursed, so it cannot be retired yet.' });
    }
  }

  const ref_no = genRef(project.institute_id);
  const info = db.prepare(
    `INSERT INTO retirements (institute_id, ref_no, project_id, requisition_id, submitted_by, amount_retired, description) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(project.institute_id, ref_no, project_id, requisition_id || null, req.user.id, amount_retired, description);

  if (req.files && req.files.length) {
    const stmt = db.prepare(`INSERT INTO documents (entity_type, entity_id, filename, filepath, uploaded_by) VALUES ('retirement', ?, ?, ?, ?)`);
    req.files.forEach(f => stmt.run(info.lastInsertRowid, f.originalname, f.filename, req.user.id));
  }

  notify(project.director_id, `New expenditure retirement ${ref_no} (GHS ${amount_retired}) submitted for your approval.`, `/retirements/${info.lastInsertRowid}`);

  res.status(201).json(attachTrail(db.prepare('SELECT * FROM retirements WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/:id/documents/:docId', authenticate, (req, res) => {
  const doc = db.prepare(`SELECT * FROM documents WHERE id = ? AND entity_type = 'retirement' AND entity_id = ?`).get(req.params.docId, req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  res.download(path.join(uploadDir, doc.filepath), doc.filename);
});

router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  const { status, project_id } = req.query;
  let rows;
  if (role === 'project_lead') {
    rows = db.prepare('SELECT * FROM retirements WHERE submitted_by = ? ORDER BY created_at DESC').all(id);
  } else if (role === 'admin') {
    rows = db.prepare('SELECT * FROM retirements ORDER BY created_at DESC').all();
  } else {
    rows = db.prepare('SELECT * FROM retirements WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  }
  if (status) rows = rows.filter(r => r.status === status);
  if (project_id) rows = rows.filter(r => String(r.project_id) === String(project_id));
  res.json(rows.map(attachTrail));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM retirements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Retirement not found.' });
  if (!assertInstituteAccess(req, row.institute_id) && row.submitted_by !== req.user.id) {
    return res.status(403).json({ error: 'This retirement belongs to a different institute.' });
  }
  res.json(attachTrail(row));
});

router.post('/:id/decision', authenticate, authorize('director', 'accountant', 'auditor'), (req, res) => {
  const { decision, comment } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const row = db.prepare('SELECT * FROM retirements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Retirement not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This retirement belongs to a different institute.' });
  if (['cleared', 'rejected'].includes(row.status)) return res.status(400).json({ error: 'This retirement is already closed out.' });
  if (row.current_stage !== req.user.role) return res.status(403).json({ error: `This retirement is currently awaiting the ${row.current_stage}, not you.` });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
  if (req.user.role === 'director' && project.director_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not the director assigned to this project.' });
  }

  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('retirement', ?, ?, ?, ?, ?, ?)`
  ).run(row.id, row.current_stage, req.user.id, req.user.role, decision, comment || null);

  if (decision === 'rejected') {
    db.prepare(`UPDATE retirements SET status = 'rejected', updated_at = datetime('now') WHERE id = ?`).run(row.id);
    notify(row.submitted_by, `Your retirement ${row.ref_no} was rejected at the ${req.user.role} stage. Reason: ${comment || 'no reason given'}.`, `/retirements/${row.id}`);
    return res.json(attachTrail(db.prepare('SELECT * FROM retirements WHERE id = ?').get(row.id)));
  }

  const next = nextStage('retirement', row.current_stage);
  if (next) {
    const newStatus = statusFor('retirement', next);
    db.prepare(`UPDATE retirements SET status = ?, current_stage = ?, updated_at = datetime('now') WHERE id = ?`).run(newStatus, next, row.id);
    notifyRole(next, row.institute_id, `Retirement ${row.ref_no} (GHS ${row.amount_retired}) awaits your review.`, `/retirements/${row.id}`);
    notify(row.submitted_by, `Your retirement ${row.ref_no} was approved by the ${req.user.role} and is now with ${next}.`, `/retirements/${row.id}`);
  } else {
    db.prepare(`UPDATE retirements SET status = 'cleared', updated_at = datetime('now') WHERE id = ?`).run(row.id);
    notify(row.submitted_by, `Your retirement ${row.ref_no} has been cleared by the auditor. This expenditure is now fully accounted for.`, `/retirements/${row.id}`);
  }

  res.json(attachTrail(db.prepare('SELECT * FROM retirements WHERE id = ?').get(row.id)));
});

module.exports = router;
