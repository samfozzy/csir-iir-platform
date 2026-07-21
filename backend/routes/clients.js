const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('registry', 'lab_analyst', 'quality_manager', 'admin'), (req, res) => {
  const { name, client_type, contact_person, phone, email, address } = req.body;
  if (!name) return res.status(400).json({ error: 'Client name is required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can register clients.' });

  const info = db.prepare(
    `INSERT INTO clients (institute_id, name, client_type, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, name, client_type === 'internal' ? 'internal' : 'external', contact_person || null, phone || null, email || null, address || null);

  res.status(201).json(db.prepare('SELECT * FROM clients WHERE id = ?').get(info.lastInsertRowid));
});

router.get('/', authenticate, (req, res) => {
  const { institute_id, role } = req.user;
  const rows = role === 'admin'
    ? db.prepare('SELECT * FROM clients WHERE active = 1 ORDER BY name').all()
    : db.prepare('SELECT * FROM clients WHERE institute_id = ? AND active = 1 ORDER BY name').all(institute_id);
  res.json(rows);
});

module.exports = router;
