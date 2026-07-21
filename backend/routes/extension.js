const express = require('express');
const path = require('path');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify } = require('../notify');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', 'uploads');

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

// ---- Advisory bulletins ----

router.post('/advisories', authenticate, authorize('extension_officer', 'director', 'admin'), (req, res) => {
  const { title, content, category } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'title and content are required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can publish advisories.' });

  const info = db.prepare(
    `INSERT INTO advisories (institute_id, title, content, category, created_by) VALUES (?, ?, ?, ?, ?)`
  ).run(institute_id, title, content, category || 'general', req.user.id);

  res.status(201).json(db.prepare('SELECT * FROM advisories WHERE id = ?').get(info.lastInsertRowid));
});

router.get('/advisories', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const rows = role === 'admin'
    ? db.prepare('SELECT * FROM advisories ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM advisories WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  res.json(rows);
});

router.get('/advisories/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM advisories WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Advisory not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This advisory belongs to a different institute.' });
  res.json(row);
});

router.patch('/advisories/:id', authenticate, authorize('extension_officer', 'director', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM advisories WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Advisory not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This advisory belongs to a different institute.' });

  const { title, content, category } = req.body;
  db.prepare(
    `UPDATE advisories SET title = COALESCE(?, title), content = COALESCE(?, content), category = COALESCE(?, category), updated_at = datetime('now') WHERE id = ?`
  ).run(title || null, content || null, category || null, row.id);

  res.json(db.prepare('SELECT * FROM advisories WHERE id = ?').get(row.id));
});

router.post('/advisories/:id/publish', authenticate, authorize('extension_officer', 'director', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM advisories WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Advisory not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This advisory belongs to a different institute.' });

  db.prepare(`UPDATE advisories SET status = 'published', published_by = ?, published_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(req.user.id, row.id);
  res.json(db.prepare('SELECT * FROM advisories WHERE id = ?').get(row.id));
});

router.post('/advisories/:id/unpublish', authenticate, authorize('extension_officer', 'director', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM advisories WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Advisory not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This advisory belongs to a different institute.' });

  db.prepare(`UPDATE advisories SET status = 'draft', updated_at = datetime('now') WHERE id = ?`).run(row.id);
  res.json(db.prepare('SELECT * FROM advisories WHERE id = ?').get(row.id));
});

// ---- Farmer queries ----

function attachQuery(row) {
  const assignee = row.assigned_to ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.assigned_to) : null;
  const responder = row.responded_by ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.responded_by) : null;
  return { ...row, assigned_to_name: assignee?.name, responded_by_name: responder?.name };
}

router.get('/queries', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const { status } = req.query;
  let rows = role === 'admin'
    ? db.prepare('SELECT * FROM farmer_queries ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM farmer_queries WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  if (status) rows = rows.filter(q => q.status === status);
  res.json(rows.map(attachQuery));
});

router.get('/queries/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM farmer_queries WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Query not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This query belongs to a different institute.' });
  res.json(attachQuery(row));
});

router.get('/queries/:id/photo', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM farmer_queries WHERE id = ?').get(req.params.id);
  if (!row || !row.photo_path) return res.status(404).json({ error: 'No photo on this query.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This query belongs to a different institute.' });
  res.sendFile(path.join(uploadDir, row.photo_path));
});

router.patch('/queries/:id/assign', authenticate, authorize('extension_officer', 'director', 'admin'), (req, res) => {
  const { assigned_to } = req.body;
  const row = db.prepare('SELECT * FROM farmer_queries WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Query not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This query belongs to a different institute.' });

  const officer = db.prepare(`SELECT id FROM users WHERE id = ? AND role = 'extension_officer' AND institute_id = ?`).get(assigned_to, row.institute_id);
  if (!officer) return res.status(400).json({ error: 'assigned_to must be an Extension Officer in this institute.' });

  db.prepare(`UPDATE farmer_queries SET assigned_to = ?, status = 'in_review', updated_at = datetime('now') WHERE id = ?`).run(assigned_to, row.id);
  notify(assigned_to, `Farmer query ${row.ref_no} assigned to you: "${row.question.slice(0, 60)}${row.question.length > 60 ? '…' : ''}"`, `/queries/${row.id}`);

  res.json(attachQuery(db.prepare('SELECT * FROM farmer_queries WHERE id = ?').get(row.id)));
});

router.post('/queries/:id/respond', authenticate, authorize('extension_officer', 'director', 'admin'), (req, res) => {
  const { response_text } = req.body;
  if (!response_text) return res.status(400).json({ error: 'response_text is required.' });

  const row = db.prepare('SELECT * FROM farmer_queries WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Query not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This query belongs to a different institute.' });

  db.prepare(
    `UPDATE farmer_queries SET status = 'answered', response_text = ?, responded_by = ?, responded_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
  ).run(response_text, req.user.id, row.id);

  res.json(attachQuery(db.prepare('SELECT * FROM farmer_queries WHERE id = ?').get(row.id)));
});

module.exports = router;
