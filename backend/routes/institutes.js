const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, (req, res) => {
  const rows = db.prepare('SELECT id, code, name, created_at FROM institutes ORDER BY name').all();
  res.json(rows);
});

// Admin/Registry can see (and only Admin can regenerate) the device API key used by field sensors
// to push environmental readings without a staff login. Not returned by the general list above.
router.get('/:id/device-key', authenticate, authorize('registry', 'admin'), (req, res) => {
  const row = db.prepare('SELECT id, code, device_api_key FROM institutes WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Institute not found.' });
  if (req.user.role !== 'admin' && req.user.institute_id !== row.id) return res.status(403).json({ error: 'You can only view your own institute\'s device key.' });
  res.json(row);
});

router.post('/:id/device-key/regenerate', authenticate, authorize('admin'), (req, res) => {
  const key = crypto.randomBytes(24).toString('hex');
  db.prepare('UPDATE institutes SET device_api_key = ? WHERE id = ?').run(key, req.params.id);
  res.json({ id: Number(req.params.id), device_api_key: key });
});

// Only Admin (Council/DG-office level) can add a new institute to the platform.
router.post('/', authenticate, authorize('admin'), (req, res) => {
  const { code, name } = req.body;
  if (!code || !name) return res.status(400).json({ error: 'code and name are required.' });
  const device_api_key = crypto.randomBytes(24).toString('hex');
  try {
    const info = db.prepare('INSERT INTO institutes (code, name, device_api_key) VALUES (?, ?, ?)').run(code, name, device_api_key);
    res.status(201).json({ id: info.lastInsertRowid, code, name, device_api_key });
  } catch (e) {
    if (String(e).includes('UNIQUE')) return res.status(409).json({ error: 'An institute with this code already exists.' });
    throw e;
  }
});

module.exports = router;
