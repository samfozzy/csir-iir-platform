// Creates two demo institutes (so multi-institute isolation is visible immediately) and
// one starter account per role in each. Run once with: npm run seed
// IMPORTANT: change every password immediately after first login in production.
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

const DEFAULT_PASSWORD = 'ChangeMe123!';
const hash = bcrypt.hashSync(DEFAULT_PASSWORD, 10);

const institutes = [
  { code: 'IIR', name: 'CSIR - Institute of Industrial Research' },
  { code: 'WRI', name: 'CSIR - Water Research Institute' },
];

const insertInstitute = db.prepare('INSERT OR IGNORE INTO institutes (code, name, device_api_key) VALUES (?, ?, ?)');
institutes.forEach(i => insertInstitute.run(i.code, i.name, crypto.randomBytes(24).toString('hex')));

const instituteIds = Object.fromEntries(
  institutes.map(i => [i.code, db.prepare('SELECT id FROM institutes WHERE code = ?').get(i.code).id])
);

const insertUser = db.prepare(
  `INSERT OR IGNORE INTO users (institute_id, name, email, password_hash, role, department, position, must_reset_password)
   VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
);

function staffFor(code, emailPrefix) {
  return [
    { name: `Dr. Samiuel C. Atuahene`, email: `lead@${emailPrefix}.csir.gov.gh`, role: 'project_lead', department: 'R&D', position: 'Research Scientist' },
    { name: `Director, CSIR-${code}`, email: `director@${emailPrefix}.csir.gov.gh`, role: 'director', department: "Director's Office", position: 'Institute Director' },
    { name: `Chief Accountant, ${code}`, email: `accountant@${emailPrefix}.csir.gov.gh`, role: 'accountant', department: 'Accounts', position: 'Chief Accountant' },
    { name: `Cashier, ${code}`, email: `cashier@${emailPrefix}.csir.gov.gh`, role: 'cashier', department: 'Accounts', position: 'Cashier' },
    { name: `Internal Auditor, ${code}`, email: `auditor@${emailPrefix}.csir.gov.gh`, role: 'auditor', department: 'Audit', position: 'Internal Auditor' },
    { name: `Registry Officer, ${code}`, email: `registry@${emailPrefix}.csir.gov.gh`, role: 'registry', department: 'Registry', position: 'Registrar' },
    { name: `HR Officer, ${code}`, email: `hr@${emailPrefix}.csir.gov.gh`, role: 'hr', department: 'Human Resources', position: 'HR Officer' },
    { name: `Lab Analyst, ${code}`, email: `analyst@${emailPrefix}.csir.gov.gh`, role: 'lab_analyst', department: 'Laboratory', position: 'Lab Analyst' },
    { name: `Quality Manager, ${code}`, email: `quality@${emailPrefix}.csir.gov.gh`, role: 'quality_manager', department: 'Laboratory', position: 'Quality Manager' },
    { name: `Extension Officer, ${code}`, email: `extension@${emailPrefix}.csir.gov.gh`, role: 'extension_officer', department: 'Extension Services', position: 'Extension Officer' },
    { name: `Information Officer, ${code}`, email: `info@${emailPrefix}.csir.gov.gh`, role: 'information_officer', department: 'Scientific & Technological Information', position: 'Information Officer' },
    { name: `Administration Officer, ${code}`, email: `administration@${emailPrefix}.csir.gov.gh`, role: 'administration_officer', department: 'Administration', position: 'Administration Officer' },
    { name: `Procurement Officer, ${code}`, email: `procurement@${emailPrefix}.csir.gov.gh`, role: 'procurement_officer', department: 'Procurement', position: 'Procurement Officer' },
    { name: `Accountable Imprest Officer, ${code}`, email: `imprest@${emailPrefix}.csir.gov.gh`, role: 'accountable_imprest_officer', department: 'Accounts', position: 'Accountable Imprest Officer' },
    { name: `Payroll Officer, ${code}`, email: `payroll@${emailPrefix}.csir.gov.gh`, role: 'payroll_officer', department: 'Accounts', position: 'Payroll Officer' },
  ];
}

const roster = [
  ...staffFor('IIR', 'iir').map(s => ({ ...s, institute: 'IIR' })),
  ...staffFor('WRI', 'wri').map(s => ({ ...s, institute: 'WRI' })),
];

roster.forEach(s => insertUser.run(instituteIds[s.institute], s.name, s.email, hash, s.role, s.department, s.position));

// One council-wide Admin account (Director-General's office / platform administrator) with no institute.
insertUser.run(null, 'Platform Admin (Council)', 'admin@csir.gov.gh', hash, 'admin', 'IT / Council Office', 'System Administrator');

console.log('Seeded institutes:', institutes.map(i => i.code).join(', '));
console.log('Every account uses the password:', DEFAULT_PASSWORD, '(forced reset on first login)\n');
console.log('Accounts created:');
roster.concat([{ email: 'admin@csir.gov.gh', role: 'admin', institute: 'Council-wide' }]).forEach(s => {
  console.log(`  [${s.institute.padEnd(11)}] ${s.role.padEnd(14)} ${s.email}`);
});
