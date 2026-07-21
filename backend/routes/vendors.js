const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('registry', 'accountant', 'admin'), (req, res) => {
  const { name, contact_person, phone, email, tin, category } = req.body;
  if (!name) return res.status(400).json({ error: 'Vendor name is required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can register vendors.' });

  const info = db.prepare(
    `INSERT INTO vendors (institute_id, name, contact_person, phone, email, tin, category) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, name, contact_person || null, phone || null, email || null, tin || null, category || null);

  res.status(201).json(db.prepare('SELECT * FROM vendors WHERE id = ?').get(info.lastInsertRowid));
});

router.get('/', authenticate, (req, res) => {
  const { institute_id, role } = req.user;
  const rows = role === 'admin'
    ? db.prepare('SELECT * FROM vendors WHERE active = 1 ORDER BY name').all()
    : db.prepare('SELECT * FROM vendors WHERE institute_id = ? AND active = 1 ORDER BY name').all(institute_id);
  res.json(rows);
});

router.patch('/:id/deactivate', authenticate, authorize('registry', 'accountant', 'admin'), (req, res) => {
  db.prepare('UPDATE vendors SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
