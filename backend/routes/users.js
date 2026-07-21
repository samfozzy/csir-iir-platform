const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

function scopeRows(req, rows) {
  if (req.user.role === 'admin') return rows;
  return rows.filter(u => u.institute_id === req.user.institute_id);
}

// Any authenticated staff member can look up a short directory (needed for dropdowns,
// e.g. a project lead picking their director). Passwords never leave the server.
// Scoped to the caller's own institute, except for Admin (council-wide).
router.get('/', authenticate, (req, res) => {
  const { role, include_inactive } = req.query;
  let sql = 'SELECT id, name, email, role, department, position, staff_id, institute_id, active FROM users WHERE 1=1';
  const params = [];
  if (role) { sql += ' AND role = ?'; params.push(role); }
  if (!include_inactive) { sql += ' AND active = 1'; }
  sql += ' ORDER BY name';
  const rows = db.prepare(sql).all(...params);
  res.json(scopeRows(req, rows));
});

// HR/Admin: deactivate a staff account instead of deleting (preserves audit history)
router.patch('/:id/deactivate', authenticate, authorize('hr', 'admin'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'Staff account not found.' });
  if (req.user.role === 'hr' && target.institute_id !== req.user.institute_id) {
    return res.status(403).json({ error: 'You can only manage staff within your own institute.' });
  }
  db.prepare('UPDATE users SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

router.patch('/:id/reactivate', authenticate, authorize('hr', 'admin'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'Staff account not found.' });
  if (req.user.role === 'hr' && target.institute_id !== req.user.institute_id) {
    return res.status(403).json({ error: 'You can only manage staff within your own institute.' });
  }
  db.prepare('UPDATE users SET active = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// HR/Admin: issue a one-time temporary password for a staff member who is locked out.
// There is no email delivery configured yet, so the temporary password is returned once
// in this response for HR to relay to the staff member directly (phone/in person).
router.post('/:id/reset-password', authenticate, authorize('hr', 'admin'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'Staff account not found.' });
  if (req.user.role === 'hr' && target.institute_id !== req.user.institute_id) {
    return res.status(403).json({ error: 'You can only manage staff within your own institute.' });
  }
  const tempPassword = crypto.randomBytes(6).toString('base64url');
  const hash = bcrypt.hashSync(tempPassword, 10);
  db.prepare('UPDATE users SET password_hash = ?, must_reset_password = 1 WHERE id = ?').run(hash, req.params.id);
  res.json({ ok: true, temporary_password: tempPassword });
});

module.exports = router;
