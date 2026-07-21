const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

function genAssetNo(institute_id) {
  const inst = db.prepare('SELECT code FROM institutes WHERE id = ?').get(institute_id);
  const row = db.prepare(`SELECT COUNT(*) as n FROM assets WHERE institute_id = ?`).get(institute_id);
  return `${inst?.code || 'AST'}-A${String(row.n + 1).padStart(4, '0')}`;
}

function attach(row) {
  const custodian = row.custodian_id ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.custodian_id) : null;
  const project = row.project_id ? db.prepare('SELECT id, code, title FROM projects WHERE id = ?').get(row.project_id) : null;
  return { ...row, custodian_name: custodian?.name, project };
}

router.get('/', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const rows = role === 'admin'
    ? db.prepare('SELECT * FROM assets ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM assets WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  res.json(rows.map(attach));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Asset not found.' });
  if (req.user.role !== 'admin' && row.institute_id !== req.user.institute_id) return res.status(403).json({ error: 'This asset belongs to a different institute.' });
  res.json(attach(row));
});

// Manual registration, for assets acquired outside the procurement flow (donations, legacy equipment).
router.post('/', authenticate, authorize('hr', 'registry', 'admin'), (req, res) => {
  const { name, category, serial_no, purchase_amount, purchase_date, location, custodian_id } = req.body;
  if (!name || !category) return res.status(400).json({ error: 'name and category are required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can register assets.' });

  const asset_no = genAssetNo(institute_id);
  const info = db.prepare(
    `INSERT INTO assets (institute_id, asset_no, name, category, serial_no, purchase_amount, purchase_date, location, custodian_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, asset_no, name, category, serial_no || null, purchase_amount || null, purchase_date || null, location || null, custodian_id || null);

  res.status(201).json(attach(db.prepare('SELECT * FROM assets WHERE id = ?').get(info.lastInsertRowid)));
});

router.patch('/:id', authenticate, authorize('hr', 'registry', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Asset not found.' });
  if (req.user.role !== 'admin' && row.institute_id !== req.user.institute_id) return res.status(403).json({ error: 'This asset belongs to a different institute.' });

  const { status, location, custodian_id, is_lab_equipment, calibration_interval_months } = req.body;
  db.prepare(
    `UPDATE assets SET status = COALESCE(?, status), location = COALESCE(?, location), custodian_id = COALESCE(?, custodian_id),
     is_lab_equipment = COALESCE(?, is_lab_equipment), calibration_interval_months = COALESCE(?, calibration_interval_months) WHERE id = ?`
  ).run(status || null, location || null, custodian_id || null, is_lab_equipment == null ? null : (is_lab_equipment ? 1 : 0), calibration_interval_months || null, req.params.id);

  res.json(attach(db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id)));
});

// Log a calibration event and roll the next-due date forward.
router.post('/:id/calibrate', authenticate, authorize('lab_analyst', 'quality_manager', 'registry', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Asset not found.' });
  if (req.user.role !== 'admin' && row.institute_id !== req.user.institute_id) return res.status(403).json({ error: 'This asset belongs to a different institute.' });

  const { calibration_date, performed_by_external, certificate_ref, notes } = req.body;
  if (!calibration_date) return res.status(400).json({ error: 'calibration_date is required.' });
  const intervalMonths = row.calibration_interval_months || 12;
  const nextDue = new Date(calibration_date);
  nextDue.setMonth(nextDue.getMonth() + intervalMonths);
  const nextDueStr = nextDue.toISOString().slice(0, 10);

  db.prepare(
    `INSERT INTO calibration_records (asset_id, calibrated_by, calibration_date, next_due_date, performed_by_external, certificate_ref, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(row.id, req.user.id, calibration_date, nextDueStr, performed_by_external || null, certificate_ref || null, notes || null);

  db.prepare(`UPDATE assets SET is_lab_equipment = 1, last_calibration_date = ?, next_calibration_due = ? WHERE id = ?`).run(calibration_date, nextDueStr, row.id);

  res.json(attach(db.prepare('SELECT * FROM assets WHERE id = ?').get(row.id)));
});

router.get('/:id/calibration-history', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Asset not found.' });
  if (req.user.role !== 'admin' && row.institute_id !== req.user.institute_id) return res.status(403).json({ error: 'This asset belongs to a different institute.' });
  const history = db.prepare(
    `SELECT c.*, u.name as calibrated_by_name FROM calibration_records c JOIN users u ON u.id = c.calibrated_by WHERE asset_id = ? ORDER BY calibration_date DESC`
  ).all(req.params.id);
  res.json(history);
});

// Equipment whose calibration is due within 30 days (or already overdue) — the whole point of tracking this digitally.
router.get('/alerts/due-for-calibration', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + 30);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  let rows = role === 'admin'
    ? db.prepare(`SELECT * FROM assets WHERE is_lab_equipment = 1 AND next_calibration_due IS NOT NULL AND next_calibration_due <= ?`).all(cutoffStr)
    : db.prepare(`SELECT * FROM assets WHERE institute_id = ? AND is_lab_equipment = 1 AND next_calibration_due IS NOT NULL AND next_calibration_due <= ?`).all(institute_id, cutoffStr);

  res.json(rows.map(attach));
});

module.exports = router;
