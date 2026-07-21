const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

router.post('/stations', authenticate, authorize('registry', 'information_officer', 'admin'), (req, res) => {
  const { station_code, name, station_type, latitude, longitude, location_name } = req.body;
  if (!station_code || !name) return res.status(400).json({ error: 'station_code and name are required.' });
  const institute_id = req.user.institute_id;
  if (!institute_id) return res.status(400).json({ error: 'Only institute-level staff can register stations.' });

  try {
    const info = db.prepare(
      `INSERT INTO monitoring_stations (institute_id, station_code, name, station_type, latitude, longitude, location_name, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(institute_id, station_code, name, station_type || 'water_quality', latitude || null, longitude || null, location_name || null, req.user.id);
    res.status(201).json(db.prepare('SELECT * FROM monitoring_stations WHERE id = ?').get(info.lastInsertRowid));
  } catch (e) {
    if (String(e).includes('UNIQUE')) return res.status(409).json({ error: 'A station with this code already exists.' });
    throw e;
  }
});

router.get('/stations', authenticate, (req, res) => {
  const { role, institute_id } = req.user;
  const rows = role === 'admin'
    ? db.prepare('SELECT * FROM monitoring_stations ORDER BY name').all()
    : db.prepare('SELECT * FROM monitoring_stations WHERE institute_id = ? ORDER BY name').all(institute_id);
  res.json(rows);
});

router.get('/stations/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM monitoring_stations WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Station not found.' });
  if (!assertInstituteAccess(req, row.institute_id)) return res.status(403).json({ error: 'This station belongs to a different institute.' });
  const readings = db.prepare('SELECT * FROM station_readings WHERE station_id = ? ORDER BY recorded_at DESC LIMIT 100').all(row.id);
  res.json({ ...row, readings });
});

// Manual field-data entry by staff.
router.post('/stations/:id/readings', authenticate, (req, res) => {
  const { parameter, value, unit, recorded_at } = req.body;
  if (!parameter || value == null) return res.status(400).json({ error: 'parameter and value are required.' });

  const station = db.prepare('SELECT * FROM monitoring_stations WHERE id = ?').get(req.params.id);
  if (!station) return res.status(404).json({ error: 'Station not found.' });
  if (!assertInstituteAccess(req, station.institute_id)) return res.status(403).json({ error: 'This station belongs to a different institute.' });

  const info = db.prepare(
    `INSERT INTO station_readings (station_id, parameter, value, unit, source, recorded_by, recorded_at) VALUES (?, ?, ?, ?, 'manual', ?, COALESCE(?, datetime('now')))`
  ).run(station.id, parameter, Number(value), unit || null, req.user.id, recorded_at || null);

  res.status(201).json(db.prepare('SELECT * FROM station_readings WHERE id = ?').get(info.lastInsertRowid));
});

// Automated ingestion endpoint for a future IoT sensor/gateway — authenticated with the
// institute's device API key instead of a staff login, so no human account is needed in the field.
router.post('/ingest', (req, res) => {
  const deviceKey = req.headers['x-device-key'];
  if (!deviceKey) return res.status(401).json({ error: 'X-Device-Key header is required.' });

  const institute = db.prepare('SELECT id FROM institutes WHERE device_api_key = ?').get(deviceKey);
  if (!institute) return res.status(401).json({ error: 'Invalid device key.' });

  const { station_code, parameter, value, unit, recorded_at } = req.body;
  if (!station_code || !parameter || value == null) return res.status(400).json({ error: 'station_code, parameter and value are required.' });

  const station = db.prepare('SELECT * FROM monitoring_stations WHERE station_code = ? AND institute_id = ?').get(station_code, institute.id);
  if (!station) return res.status(404).json({ error: 'Unknown station_code for this institute.' });

  const info = db.prepare(
    `INSERT INTO station_readings (station_id, parameter, value, unit, source, recorded_at) VALUES (?, ?, ?, ?, 'device', COALESCE(?, datetime('now')))`
  ).run(station.id, parameter, Number(value), unit || null, recorded_at || null);

  res.status(201).json({ ok: true, reading_id: info.lastInsertRowid });
});

module.exports = router;
