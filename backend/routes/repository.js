const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`),
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

function attach(row) {
  const uploader = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.uploaded_by);
  const project = row.project_id ? db.prepare('SELECT id, code, title FROM projects WHERE id = ?').get(row.project_id) : null;
  return { ...row, uploaded_by_name: uploader?.name, project };
}

// Any staff member can deposit their own report/publication/dataset. New items start as
// "internal" — an Information Officer promotes them to "public" after a quick sanity check,
// mirroring how a real institutional repository moderates what goes out publicly.
router.post('/', authenticate, upload.single('file'), (req, res) => {
  const { title, item_type, authors, abstract, keywords, year, project_id } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can deposit items.' });

  const info = db.prepare(
    `INSERT INTO repository_items (institute_id, title, item_type, authors, abstract, keywords, year, project_id, file_path, file_name, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, title, item_type || 'report', authors || null, abstract || null, keywords || null, year ? Number(year) : null, project_id || null, req.file?.filename || null, req.file?.originalname || null, req.user.id);

  res.status(201).json(attach(db.prepare('SELECT * FROM repository_items WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const { query, item_type } = req.query;
  let rows = role === 'admin'
    ? db.prepare('SELECT * FROM repository_items ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM repository_items WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  if (item_type) rows = rows.filter(r => r.item_type === item_type);
  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter(r => [r.title, r.authors, r.abstract, r.keywords].filter(Boolean).some(f => f.toLowerCase().includes(q)));
  }
  res.json(rows.map(attach));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM repository_items WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Item not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This item belongs to a different institute.' });
  res.json(attach(row));
});

router.get('/:id/file', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM repository_items WHERE id = ?').get(req.params.id);
  if (!row || !row.file_path) return res.status(404).json({ error: 'No file attached to this item.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This item belongs to a different institute.' });
  res.download(path.join(uploadDir, row.file_path), row.file_name);
});

router.patch('/:id', authenticate, authorize('information_officer', 'registry', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM repository_items WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Item not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This item belongs to a different institute.' });

  const { title, abstract, keywords, visibility } = req.body;
  db.prepare(
    `UPDATE repository_items SET title = COALESCE(?, title), abstract = COALESCE(?, abstract), keywords = COALESCE(?, keywords),
     visibility = COALESCE(?, visibility), updated_at = datetime('now') WHERE id = ?`
  ).run(title || null, abstract || null, keywords || null, visibility || null, row.id);

  res.json(attach(db.prepare('SELECT * FROM repository_items WHERE id = ?').get(row.id)));
});

module.exports = router;
