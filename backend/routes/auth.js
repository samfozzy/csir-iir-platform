const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { authenticate, authorize, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const user = db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').get(email.toLowerCase().trim());
  if (!user) return res.status(401).json({ error: 'Incorrect email or password.' });

  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Incorrect email or password.' });

  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, institute_id: user.institute_id },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
  const institute = user.institute_id ? db.prepare('SELECT id, code, name FROM institutes WHERE id = ?').get(user.institute_id) : null;
  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, institute_id: user.institute_id, must_reset_password: !!user.must_reset_password },
    institute,
  });
});

router.get('/me', authenticate, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, department, staff_id FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

// Only HR or Admin can create new staff accounts on the platform.
// HR can only create staff within their own institute; Admin may specify any institute (or none, for a council-wide account).
router.post('/register', authenticate, authorize('hr', 'admin'), (req, res) => {
  const { name, email, password, role, department, staff_id, position } = req.body;
  let { institute_id } = req.body;
  const validRoles = ['project_lead', 'director', 'accountant', 'cashier', 'auditor', 'registry', 'hr', 'admin', 'lab_analyst', 'quality_manager', 'extension_officer', 'information_officer', 'administration_officer', 'procurement_officer', 'accountable_imprest_officer', 'payroll_officer'];
  if (!name || !email || !password || !role) return res.status(400).json({ error: 'Name, email, password and role are required.' });
  if (!validRoles.includes(role)) return res.status(400).json({ error: 'Unknown role.' });

  if (req.user.role === 'hr') {
    institute_id = req.user.institute_id;
  } else if (institute_id) {
    const inst = db.prepare('SELECT id FROM institutes WHERE id = ?').get(institute_id);
    if (!inst) return res.status(400).json({ error: 'Unknown institute_id.' });
  } else {
    institute_id = null; // admin explicitly creating a council-wide account
  }
  if (!institute_id && role !== 'admin') return res.status(400).json({ error: 'institute_id is required for this role.' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (existing) return res.status(409).json({ error: 'A staff account with this email already exists.' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare(
    'INSERT INTO users (institute_id, name, email, password_hash, role, department, staff_id, position, must_reset_password) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
  ).run(institute_id, name, email.toLowerCase().trim(), hash, role, department || null, staff_id || null, position || null);

  res.status(201).json({ id: info.lastInsertRowid, name, email, role, department, staff_id, institute_id });
});

router.patch('/me/password', authenticate, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) return res.status(400).json({ error: 'current_password and new_password are required.' });
  if (new_password.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(current_password, user.password_hash)) return res.status(401).json({ error: 'Current password is incorrect.' });

  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password_hash = ?, must_reset_password = 0 WHERE id = ?').run(hash, req.user.id);
  res.json({ ok: true });
});

module.exports = router;
