const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify, notifyRole } = require('../notify');

const router = express.Router();

function attach(row) {
  const staff = db.prepare('SELECT id, name, role, department FROM users WHERE id = ?').get(row.user_id);
  const decider = row.decided_by ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.decided_by) : null;
  return { ...row, staff_name: staff?.name, staff_role: staff?.role, staff_department: staff?.department, decided_by_name: decider?.name };
}

// Any staff member requests leave.
router.post('/', authenticate, (req, res) => {
  const { leave_type, start_date, end_date, reason } = req.body;
  if (!leave_type || !start_date || !end_date) return res.status(400).json({ error: 'leave_type, start_date and end_date are required.' });
  if (!req.user.institute_id) return res.status(400).json({ error: 'Council-wide accounts cannot file leave requests here.' });

  const info = db.prepare(
    `INSERT INTO leave_requests (institute_id, user_id, leave_type, start_date, end_date, reason) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(req.user.institute_id, req.user.id, leave_type, start_date, end_date, reason || null);

  notifyRole('hr', req.user.institute_id, `${req.user.name} has requested ${leave_type} leave (${start_date} to ${end_date}).`, `/leave/${info.lastInsertRowid}`);

  res.status(201).json(attach(db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(info.lastInsertRowid)));
});

// HR/Admin see everyone in-institute; everyone else sees only their own requests.
router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  let rows;
  if (role === 'hr' || role === 'admin') {
    rows = role === 'admin'
      ? db.prepare('SELECT * FROM leave_requests ORDER BY created_at DESC').all()
      : db.prepare('SELECT * FROM leave_requests WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  } else {
    rows = db.prepare('SELECT * FROM leave_requests WHERE user_id = ? ORDER BY created_at DESC').all(id);
  }
  res.json(rows.map(attach));
});

router.post('/:id/decision', authenticate, authorize('hr', 'admin'), (req, res) => {
  const { decision, comment } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const row = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Leave request not found.' });
  if (req.user.role === 'hr' && row.institute_id !== req.user.institute_id) return res.status(403).json({ error: 'This leave request belongs to a different institute.' });
  if (row.status !== 'pending') return res.status(400).json({ error: 'This leave request has already been decided.' });

  db.prepare(
    `UPDATE leave_requests SET status = ?, decided_by = ?, decision_comment = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(decision, req.user.id, comment || null, row.id);

  notify(row.user_id, `Your ${row.leave_type} leave request was ${decision}${comment ? ': ' + comment : '.'}`, `/leave/${row.id}`);

  res.json(attach(db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(row.id)));
});

module.exports = router;
