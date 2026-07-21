const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function genQueryRef(institute_id) {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) as n FROM farmer_queries WHERE institute_id = ? AND strftime('%Y', created_at) = ?`).get(institute_id, String(year));
  return `Q-${year}-${String(row.n + 1).padStart(5, '0')}`;
}

// No authentication on purpose: this is the public-facing "browse CSIR's bankable research"
// catalog. Only deliberately public fields are exposed — no internal staff names, no financials
// beyond what the institute chooses to show, no institute-internal identifiers.
router.get('/innovations', (req, res) => {
  const { category, institute } = req.query;

  let sql = `
    SELECT innovations.ref_no, innovations.title, innovations.description, innovations.category,
           innovations.filing_status, innovations.jurisdiction, institutes.name as institute_name, institutes.code as institute_code
    FROM innovations
    JOIN institutes ON institutes.id = innovations.institute_id
    WHERE innovations.commercialization_status = 'available'
  `;
  const params = [];
  if (category) { sql += ' AND innovations.category = ?'; params.push(category); }
  if (institute) { sql += ' AND institutes.code = ?'; params.push(institute); }
  sql += ' ORDER BY innovations.created_at DESC';

  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

router.get('/institutes', (req, res) => {
  res.json(db.prepare('SELECT code, name FROM institutes ORDER BY name').all());
});

// Published extension advisories — the digital replacement for printed bulletins.
router.get('/advisories', (req, res) => {
  const { category, institute } = req.query;
  let sql = `
    SELECT advisories.id, advisories.title, advisories.content, advisories.category, advisories.published_at,
           institutes.name as institute_name, institutes.code as institute_code
    FROM advisories JOIN institutes ON institutes.id = advisories.institute_id
    WHERE advisories.status = 'published'
  `;
  const params = [];
  if (category) { sql += ' AND advisories.category = ?'; params.push(category); }
  if (institute) { sql += ' AND institutes.code = ?'; params.push(institute); }
  sql += ' ORDER BY advisories.published_at DESC';
  res.json(db.prepare(sql).all(...params));
});

// A farmer (or a field agent / USSD gateway on their behalf) submits a question, optionally with a photo.
// This is deliberately unauthenticated and channel-agnostic: an SMS/USSD/WhatsApp gateway can call this
// exact endpoint later without any change to the data model.
router.post('/queries', upload.single('photo'), (req, res) => {
  const { institute_code, farmer_name, phone, location, category, question } = req.body;
  if (!institute_code || !farmer_name || !phone || !question) {
    return res.status(400).json({ error: 'institute_code, farmer_name, phone and question are required.' });
  }
  const institute = db.prepare('SELECT id FROM institutes WHERE code = ?').get(institute_code);
  if (!institute) return res.status(400).json({ error: 'Unknown institute_code.' });

  const validCategories = ['crop', 'livestock', 'soil', 'pest', 'weather', 'market', 'other'];
  const cat = validCategories.includes(category) ? category : 'other';
  const ref_no = genQueryRef(institute.id);

  const info = db.prepare(
    `INSERT INTO farmer_queries (institute_id, ref_no, farmer_name, phone, location, category, question, photo_path, photo_name)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(institute.id, ref_no, farmer_name, phone, location || null, cat, question, req.file?.filename || null, req.file?.originalname || null);

  res.status(201).json({
    ref_no,
    message: 'Your question has been received. Keep this reference number to check for a reply.',
  });
});

// Farmer checks back later using their reference number — the digital equivalent of an SMS/USSD status check.
router.get('/queries/:ref_no', (req, res) => {
  const row = db.prepare('SELECT ref_no, question, status, response_text, responded_at FROM farmer_queries WHERE ref_no = ?').get(req.params.ref_no);
  if (!row) return res.status(404).json({ error: 'No query found with that reference number.' });
  res.json(row);
});

// Public search across the institutional knowledge repository — only items an Information
// Officer has explicitly marked "public" are visible here.
router.get('/repository', (req, res) => {
  const { query, item_type, institute } = req.query;
  let sql = `
    SELECT repository_items.id, repository_items.title, repository_items.item_type, repository_items.authors,
           repository_items.abstract, repository_items.keywords, repository_items.year,
           institutes.name as institute_name, institutes.code as institute_code
    FROM repository_items JOIN institutes ON institutes.id = repository_items.institute_id
    WHERE repository_items.visibility = 'public'
  `;
  const params = [];
  if (item_type) { sql += ' AND repository_items.item_type = ?'; params.push(item_type); }
  if (institute) { sql += ' AND institutes.code = ?'; params.push(institute); }
  sql += ' ORDER BY repository_items.year DESC, repository_items.created_at DESC';

  let rows = db.prepare(sql).all(...params);
  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter(r => [r.title, r.authors, r.abstract, r.keywords].filter(Boolean).some(f => f.toLowerCase().includes(q)));
  }
  res.json(rows);
});

router.get('/repository/:id/file', (req, res) => {
  const row = db.prepare('SELECT * FROM repository_items WHERE id = ? AND visibility = ?').get(req.params.id, 'public');
  if (!row || !row.file_path) return res.status(404).json({ error: 'Not found.' });
  res.download(path.join(uploadDir, row.file_path), row.file_name);
});

// Public transparency view of environmental monitoring — latest readings per active station.
router.get('/monitoring/stations', (req, res) => {
  const { institute, station_type } = req.query;
  let sql = `
    SELECT monitoring_stations.id, monitoring_stations.station_code, monitoring_stations.name, monitoring_stations.station_type,
           monitoring_stations.latitude, monitoring_stations.longitude, monitoring_stations.location_name,
           institutes.name as institute_name, institutes.code as institute_code
    FROM monitoring_stations JOIN institutes ON institutes.id = monitoring_stations.institute_id
    WHERE monitoring_stations.status = 'active'
  `;
  const params = [];
  if (institute) { sql += ' AND institutes.code = ?'; params.push(institute); }
  if (station_type) { sql += ' AND monitoring_stations.station_type = ?'; params.push(station_type); }
  const stations = db.prepare(sql).all(...params);

  const withLatest = stations.map(s => {
    const latest = db.prepare('SELECT parameter, value, unit, recorded_at FROM station_readings WHERE station_id = ? ORDER BY recorded_at DESC LIMIT 5').all(s.id);
    return { ...s, latest_readings: latest };
  });
  res.json(withLatest);
});

module.exports = router;
