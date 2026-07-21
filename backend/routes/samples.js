const express = require('express');
const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify, notifyRole } = require('../notify');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

function genNo(prefix, table, institute_id, dateCol = 'created_at') {
  const year = new Date().getFullYear();
  const inst = db.prepare('SELECT code FROM institutes WHERE id = ?').get(institute_id);
  const row = db.prepare(`SELECT COUNT(*) as n FROM ${table} WHERE institute_id = ? AND strftime('%Y', ${dateCol}) = ?`).get(institute_id, String(year));
  return `${prefix}-${inst?.code || 'CSIR'}-${year}-${String(row.n + 1).padStart(4, '0')}`;
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

function attachSample(row) {
  const client = db.prepare('SELECT id, name, client_type FROM clients WHERE id = ?').get(row.client_id);
  const receiver = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.received_by);
  const project = row.project_id ? db.prepare('SELECT id, code, title FROM projects WHERE id = ?').get(row.project_id) : null;
  const testRequests = db.prepare('SELECT * FROM test_requests WHERE sample_id = ? ORDER BY created_at').all(row.id).map(attachTestRequest);
  const certificate = db.prepare('SELECT * FROM certificates WHERE sample_id = ?').get(row.id);
  return { ...row, client, received_by_name: receiver?.name, project, test_requests: testRequests, certificate };
}

function attachTestRequest(row) {
  const analyst = row.assigned_to ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.assigned_to) : null;
  const reviewer = row.reviewed_by ? db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.reviewed_by) : null;
  const results = db.prepare('SELECT * FROM test_results WHERE test_request_id = ? ORDER BY entered_at').all(row.id);
  return { ...row, assigned_to_name: analyst?.name, reviewed_by_name: reviewer?.name, results };
}

// ---- Samples ----

router.post('/', authenticate, authorize('registry', 'lab_analyst', 'quality_manager', 'admin'), (req, res) => {
  const { client_id, project_id, description, matrix } = req.body;
  if (!client_id || !description) return res.status(400).json({ error: 'client_id and description are required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can register samples.' });

  const client = db.prepare('SELECT * FROM clients WHERE id = ? AND institute_id = ?').get(client_id, institute_id);
  if (!client) return res.status(400).json({ error: 'Unknown client for this institute.' });

  const sample_no = genNo('SAMP', 'samples', institute_id);
  const info = db.prepare(
    `INSERT INTO samples (institute_id, sample_no, client_id, project_id, description, matrix, received_by) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(institute_id, sample_no, client_id, project_id || null, description, matrix || null, req.user.id);

  res.status(201).json(attachSample(db.prepare('SELECT * FROM samples WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const { status } = req.query;
  let rows = role === 'admin'
    ? db.prepare('SELECT * FROM samples ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM samples WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  if (status) rows = rows.filter(s => s.status === status);
  res.json(rows.map(attachSample));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM samples WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Sample not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This sample belongs to a different institute.' });
  res.json(attachSample(row));
});

// ---- Test requests ----

router.post('/:id/test-requests', authenticate, authorize('registry', 'lab_analyst', 'quality_manager', 'admin'), (req, res) => {
  const { test_name, method_reference, assigned_to, due_date } = req.body;
  if (!test_name) return res.status(400).json({ error: 'test_name is required.' });

  const sample = db.prepare('SELECT * FROM samples WHERE id = ?').get(req.params.id);
  if (!sample) return res.status(404).json({ error: 'Sample not found.' });
  if (!assertInstituteAccess(req, sample.institute_id)) return res.status(403).json({ error: 'This sample belongs to a different institute.' });
  if (sample.status === 'certified') return res.status(400).json({ error: 'This sample has already been certified.' });

  if (assigned_to) {
    const analyst = db.prepare(`SELECT id FROM users WHERE id = ? AND role = 'lab_analyst' AND institute_id = ?`).get(assigned_to, sample.institute_id);
    if (!analyst) return res.status(400).json({ error: 'assigned_to must be a Lab Analyst in this institute.' });
  }

  const info = db.prepare(
    `INSERT INTO test_requests (institute_id, sample_id, test_name, method_reference, assigned_to, due_date) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(sample.institute_id, sample.id, test_name, method_reference || null, assigned_to || null, due_date || null);

  if (sample.status === 'registered') db.prepare(`UPDATE samples SET status = 'in_testing' WHERE id = ?`).run(sample.id);
  if (assigned_to) notify(assigned_to, `New test assigned: ${test_name} on sample ${sample.sample_no}.`, `/samples/${sample.id}`);
  else notifyRole('lab_analyst', sample.institute_id, `New unassigned test request: ${test_name} on sample ${sample.sample_no}.`, `/samples/${sample.id}`);

  res.status(201).json(attachSample(db.prepare('SELECT * FROM samples WHERE id = ?').get(sample.id)));
});

router.patch('/test-requests/:trId/assign', authenticate, authorize('registry', 'quality_manager', 'admin'), (req, res) => {
  const { assigned_to } = req.body;
  const tr = db.prepare('SELECT * FROM test_requests WHERE id = ?').get(req.params.trId);
  if (!tr) return res.status(404).json({ error: 'Test request not found.' });
  if (!assertInstituteAccess(req, tr.institute_id)) return res.status(403).json({ error: 'This test request belongs to a different institute.' });

  const analyst = db.prepare(`SELECT id FROM users WHERE id = ? AND role = 'lab_analyst' AND institute_id = ?`).get(assigned_to, tr.institute_id);
  if (!analyst) return res.status(400).json({ error: 'assigned_to must be a Lab Analyst in this institute.' });

  db.prepare(`UPDATE test_requests SET assigned_to = ?, updated_at = datetime('now') WHERE id = ?`).run(assigned_to, tr.id);
  notify(assigned_to, `Test assigned: ${tr.test_name}.`, `/samples/${tr.sample_id}`);
  res.json(attachTestRequest(db.prepare('SELECT * FROM test_requests WHERE id = ?').get(tr.id)));
});

// Lab Analyst enters one or more results and submits for review.
router.post('/test-requests/:trId/results', authenticate, authorize('lab_analyst', 'admin'), (req, res) => {
  const { results, submit } = req.body; // results: [{ parameter, result_value, unit }]
  const tr = db.prepare('SELECT * FROM test_requests WHERE id = ?').get(req.params.trId);
  if (!tr) return res.status(404).json({ error: 'Test request not found.' });
  if (!assertInstituteAccess(req, tr.institute_id)) return res.status(403).json({ error: 'This test request belongs to a different institute.' });
  if (tr.assigned_to && tr.assigned_to !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'This test is assigned to a different analyst.' });
  if (['awaiting_review', 'reviewed'].includes(tr.status)) return res.status(400).json({ error: 'Results have already been submitted for review.' });

  if (Array.isArray(results) && results.length) {
    const stmt = db.prepare(`INSERT INTO test_results (test_request_id, parameter, result_value, unit, entered_by) VALUES (?, ?, ?, ?, ?)`);
    results.forEach(r => stmt.run(tr.id, r.parameter, String(r.result_value), r.unit || null, req.user.id));
  }

  const newStatus = submit ? 'awaiting_review' : 'in_progress';
  db.prepare(`UPDATE test_requests SET status = ?, updated_at = datetime('now'), assigned_to = COALESCE(assigned_to, ?) WHERE id = ?`).run(newStatus, req.user.id, tr.id);

  if (submit) {
    const sample = db.prepare('SELECT * FROM samples WHERE id = ?').get(tr.sample_id);
    notifyRole('quality_manager', tr.institute_id, `Test results for "${tr.test_name}" (sample ${sample.sample_no}) await your review.`, `/samples/${tr.sample_id}`);
  }

  res.json(attachTestRequest(db.prepare('SELECT * FROM test_requests WHERE id = ?').get(tr.id)));
});

// Quality Manager reviews submitted results.
router.post('/test-requests/:trId/review', authenticate, authorize('quality_manager', 'admin'), (req, res) => {
  const { decision, comment } = req.body; // 'approved' | 'rejected'
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const tr = db.prepare('SELECT * FROM test_requests WHERE id = ?').get(req.params.trId);
  if (!tr) return res.status(404).json({ error: 'Test request not found.' });
  if (!assertInstituteAccess(req, tr.institute_id)) return res.status(403).json({ error: 'This test request belongs to a different institute.' });
  if (tr.status !== 'awaiting_review') return res.status(400).json({ error: 'This test request is not awaiting review.' });

  const newStatus = decision === 'approved' ? 'reviewed' : 'rejected';
  db.prepare(`UPDATE test_requests SET status = ?, reviewed_by = ?, review_comment = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(newStatus, req.user.id, comment || null, tr.id);

  const sample = db.prepare('SELECT * FROM samples WHERE id = ?').get(tr.sample_id);
  if (tr.assigned_to) notify(tr.assigned_to, `Your results for "${tr.test_name}" were ${decision}${comment ? ': ' + comment : '.'}`, `/samples/${sample.id}`);

  const allTr = db.prepare('SELECT status FROM test_requests WHERE sample_id = ?').all(sample.id);
  if (allTr.length && allTr.every(t => t.status === 'reviewed')) {
    db.prepare(`UPDATE samples SET status = 'completed' WHERE id = ?`).run(sample.id);
    notifyRole('quality_manager', sample.institute_id, `All tests reviewed for sample ${sample.sample_no} — ready for certificate issuance.`, `/samples/${sample.id}`);
  }

  res.json(attachTestRequest(db.prepare('SELECT * FROM test_requests WHERE id = ?').get(tr.id)));
});

// ---- Certificate issuance ----

router.post('/:id/certificate', authenticate, authorize('quality_manager', 'admin'), (req, res) => {
  const sample = db.prepare('SELECT * FROM samples WHERE id = ?').get(req.params.id);
  if (!sample) return res.status(404).json({ error: 'Sample not found.' });
  if (!assertInstituteAccess(req, sample.institute_id)) return res.status(403).json({ error: 'This sample belongs to a different institute.' });
  if (sample.status !== 'completed') return res.status(400).json({ error: 'All test requests on this sample must be reviewed before a certificate can be issued.' });
  const existing = db.prepare('SELECT * FROM certificates WHERE sample_id = ?').get(sample.id);
  if (existing) return res.status(409).json({ error: 'A certificate has already been issued for this sample.' });

  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(sample.client_id);
  const institute = db.prepare('SELECT * FROM institutes WHERE id = ?').get(sample.institute_id);
  const testRequests = db.prepare('SELECT * FROM test_requests WHERE sample_id = ?').all(sample.id).map(attachTestRequest);
  const issuer = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

  const certificate_no = genNo('CERT', 'certificates', sample.institute_id, 'issued_at');
  const filename = `${certificate_no.replace(/\//g, '-')}.pdf`;
  const filepath = path.join(uploadDir, filename);

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const writeStream = fs.createWriteStream(filepath);
  doc.pipe(writeStream);

  doc.fontSize(16).font('Helvetica-Bold').text(institute.name, { align: 'center' });
  doc.fontSize(10).font('Helvetica').text('Council for Scientific and Industrial Research, Ghana', { align: 'center' });
  doc.moveDown(1);
  doc.fontSize(14).font('Helvetica-Bold').text('CERTIFICATE OF ANALYSIS', { align: 'center' });
  doc.moveDown(1);

  doc.fontSize(10).font('Helvetica');
  doc.text(`Certificate No: ${certificate_no}`);
  doc.text(`Sample No: ${sample.sample_no}`);
  doc.text(`Client: ${client.name}`);
  doc.text(`Sample Description: ${sample.description}`);
  if (sample.matrix) doc.text(`Matrix: ${sample.matrix}`);
  doc.text(`Date Received: ${sample.date_received}`);
  doc.text(`Date Issued: ${new Date().toISOString().slice(0, 10)}`);
  doc.moveDown(1);

  doc.font('Helvetica-Bold').text('Test Results');
  doc.moveDown(0.5);
  testRequests.forEach(tr => {
    doc.font('Helvetica-Bold').fontSize(10).text(`${tr.test_name}${tr.method_reference ? ' (' + tr.method_reference + ')' : ''}`);
    doc.font('Helvetica').fontSize(9);
    tr.results.forEach(r => doc.text(`   ${r.parameter}: ${r.result_value}${r.unit ? ' ' + r.unit : ''}`));
    doc.moveDown(0.3);
  });

  doc.moveDown(1);
  doc.fontSize(9).text(`Authorized by: ${issuer.name}${issuer.position ? ', ' + issuer.position : ''}`);
  doc.text('This certificate relates only to the sample(s) tested and shall not be reproduced except in full without written approval.');
  doc.end();

  writeStream.on('finish', () => {
    const info = db.prepare(
      `INSERT INTO certificates (institute_id, sample_id, certificate_no, issued_by, file_path) VALUES (?, ?, ?, ?, ?)`
    ).run(sample.institute_id, sample.id, certificate_no, req.user.id, filename);

    db.prepare(`UPDATE samples SET status = 'certified' WHERE id = ?`).run(sample.id);

    res.status(201).json(db.prepare('SELECT * FROM certificates WHERE id = ?').get(info.lastInsertRowid));
  });
  writeStream.on('error', (err) => {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate certificate PDF.' });
  });
});

router.get('/:id/certificate/download', authenticate, (req, res) => {
  const cert = db.prepare('SELECT * FROM certificates WHERE sample_id = ?').get(req.params.id);
  if (!cert) return res.status(404).json({ error: 'No certificate issued for this sample yet.' });
  res.download(path.join(uploadDir, cert.file_path), `${cert.certificate_no}.pdf`);
});

module.exports = router;
