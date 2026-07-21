const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notifyRole } = require('../notify');

const router = express.Router();

function genRef(institute_id) {
  const year = new Date().getFullYear();
  const inst = db.prepare('SELECT code FROM institutes WHERE id = ?').get(institute_id);
  const row = db.prepare(`SELECT COUNT(*) as n FROM innovations WHERE institute_id = ? AND strftime('%Y', created_at) = ?`).get(institute_id, String(year));
  return `IP-${inst?.code || 'CSIR'}-${year}-${String(row.n + 1).padStart(4, '0')}`;
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

function attach(row) {
  const submitter = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.submitted_by);
  const project = row.project_id ? db.prepare('SELECT id, code, title FROM projects WHERE id = ?').get(row.project_id) : null;
  const licenses = db.prepare('SELECT * FROM licenses WHERE innovation_id = ? ORDER BY created_at DESC').all(row.id);
  return { ...row, submitted_by_name: submitter?.name, project, licenses };
}

// Any staff can disclose an invention/innovation arising from their work.
router.post('/', authenticate, (req, res) => {
  const { title, description, category, inventors, project_id } = req.body;
  if (!title || !description) return res.status(400).json({ error: 'title and description are required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can disclose innovations.' });

  const ref_no = genRef(institute_id);
  const info = db.prepare(
    `INSERT INTO innovations (institute_id, ref_no, title, description, category, inventors, project_id, submitted_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, ref_no, title, description, category || 'know_how', inventors || null, project_id || null, req.user.id);

  notifyRole('registry', institute_id, `New innovation disclosure: "${title}" (${ref_no}).`, `/innovations/${info.lastInsertRowid}`);

  res.status(201).json(attach(db.prepare('SELECT * FROM innovations WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const rows = role === 'admin'
    ? db.prepare('SELECT * FROM innovations ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM innovations WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  res.json(rows.map(attach));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM innovations WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Innovation not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This record belongs to a different institute.' });
  res.json(attach(row));
});

// Registry/Admin progress the filing and commercialization status.
router.patch('/:id', authenticate, authorize('registry', 'admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM innovations WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Innovation not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This record belongs to a different institute.' });

  const { filing_status, filing_number, filing_date, grant_date, jurisdiction, commercialization_status } = req.body;
  db.prepare(
    `UPDATE innovations SET filing_status = COALESCE(?, filing_status), filing_number = COALESCE(?, filing_number),
     filing_date = COALESCE(?, filing_date), grant_date = COALESCE(?, grant_date), jurisdiction = COALESCE(?, jurisdiction),
     commercialization_status = COALESCE(?, commercialization_status), updated_at = datetime('now') WHERE id = ?`
  ).run(filing_status || null, filing_number || null, filing_date || null, grant_date || null, jurisdiction || null, commercialization_status || null, row.id);

  res.json(attach(db.prepare('SELECT * FROM innovations WHERE id = ?').get(row.id)));
});

router.post('/:id/licenses', authenticate, authorize('registry', 'admin'), (req, res) => {
  const { licensee_name, licensee_contact, license_type, royalty_terms, start_date, end_date } = req.body;
  if (!licensee_name) return res.status(400).json({ error: 'licensee_name is required.' });

  const row = db.prepare('SELECT * FROM innovations WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Innovation not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This record belongs to a different institute.' });

  db.prepare(
    `INSERT INTO licenses (innovation_id, licensee_name, licensee_contact, license_type, royalty_terms, start_date, end_date, signed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(row.id, licensee_name, licensee_contact || null, license_type || 'non_exclusive', royalty_terms || null, start_date || null, end_date || null, req.user.id);

  db.prepare(`UPDATE innovations SET commercialization_status = 'licensed', updated_at = datetime('now') WHERE id = ?`).run(row.id);

  res.status(201).json(attach(db.prepare('SELECT * FROM innovations WHERE id = ?').get(row.id)));
});

module.exports = router;
