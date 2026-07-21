require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

require('./db'); // ensures schema exists before routes load

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors());
app.use(express.json());

// Slow down brute-force attempts against login without affecting normal use.
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many login attempts. Please wait a few minutes and try again.' } });
app.use('/api/auth/login', loginLimiter);

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'CSIR-IIR Fund Platform API' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/institutes', require('./routes/institutes'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/requisitions', require('./routes/requisitions'));
app.use('/api/retirements', require('./routes/retirements'));
app.use('/api/closures', require('./routes/closures'));
app.use('/api/vendors', require('./routes/vendors'));
app.use('/api/purchase-orders', require('./routes/purchaseOrders'));
app.use('/api/assets', require('./routes/assets'));
app.use('/api/leave', require('./routes/leave'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/samples', require('./routes/samples'));
app.use('/api/proposals', require('./routes/proposals'));
app.use('/api/innovations', require('./routes/innovations'));
app.use('/api/extension', require('./routes/extension'));
app.use('/api/repository', require('./routes/repository'));
app.use('/api/monitoring', require('./routes/monitoring'));
app.use('/api/public', require('./routes/public'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/notifications', require('./routes/notifications'));

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`CSIR-IIR Fund Platform API listening on port ${PORT}`));
