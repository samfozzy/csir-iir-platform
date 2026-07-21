const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'csir_iir.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS institutes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  device_api_key TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER REFERENCES institutes(id), -- NULL only for council-wide admin accounts
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('project_lead','director','accountant','cashier','auditor','registry','hr','admin','lab_analyst','quality_manager','extension_officer','information_officer','administration_officer','procurement_officer','accountable_imprest_officer','payroll_officer')),
  position TEXT,
  department TEXT,
  staff_id TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  must_reset_password INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  project_lead_id INTEGER NOT NULL REFERENCES users(id),
  director_id INTEGER NOT NULL REFERENCES users(id),
  funder TEXT,
  total_budget REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'GHS',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closing','closed')),
  start_date TEXT,
  end_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS budget_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  category TEXT NOT NULL CHECK (category IN ('personnel_allowances','equipment','materials_supplies','travel','consultancy','works','utilities','other')),
  planned_amount REAL NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(project_id, category)
);

CREATE TABLE IF NOT EXISTS requisitions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  ref_no TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  requested_by INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL,
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('personnel_allowances','equipment','materials_supplies','travel','consultancy','works','utilities','other')),
  purpose TEXT NOT NULL,
  -- 'direct' is the default/tentative route until the Accountant makes a routing decision at the
  -- first Accountant checkpoint; it is then either kept (straight to Cashier) or switched to one of
  -- procurement / imprest / payroll / audit, each of which defines its own onward sequence of offices.
  route TEXT NOT NULL DEFAULT 'direct' CHECK (route IN ('direct','procurement','imprest','payroll','audit')),
  route_selected INTEGER NOT NULL DEFAULT 0, -- set to 1 once the Accountant has made the routing decision
  route_step INTEGER NOT NULL DEFAULT 0, -- index into the chosen route's stage list (see requisitionWorkflow.js)
  current_stage TEXT NOT NULL DEFAULT 'director',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','pending_cashier','disbursed','completed','rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS disbursements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requisition_id INTEGER NOT NULL UNIQUE REFERENCES requisitions(id),
  method TEXT NOT NULL CHECK (method IN ('cash','bank_transfer','mobile_money')),
  reference TEXT,
  disbursed_by INTEGER NOT NULL REFERENCES users(id),
  disbursed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS retirements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  ref_no TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  requisition_id INTEGER REFERENCES requisitions(id),
  submitted_by INTEGER NOT NULL REFERENCES users(id),
  amount_retired REAL NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_director'
    CHECK (status IN ('pending_director','pending_accountant','pending_auditor','cleared','rejected')),
  current_stage TEXT NOT NULL DEFAULT 'director',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS closures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  project_id INTEGER NOT NULL UNIQUE REFERENCES projects(id),
  submitted_by INTEGER NOT NULL REFERENCES users(id),
  final_report_path TEXT,
  final_report_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending_director'
    CHECK (status IN ('pending_director','pending_accountant','pending_auditor','pending_registry','pending_hr','closed','rejected')),
  current_stage TEXT NOT NULL DEFAULT 'director',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Procurement ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS vendors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  tin TEXT,
  category TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  ref_no TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  requested_by INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL,
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('personnel_allowances','equipment','materials_supplies','travel','consultancy','works','utilities','other')),
  description TEXT NOT NULL,
  is_capital_asset INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_director'
    CHECK (status IN ('pending_director','pending_accountant','pending_cashier','paid','rejected')),
  current_stage TEXT NOT NULL DEFAULT 'director',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS po_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_order_id INTEGER NOT NULL UNIQUE REFERENCES purchase_orders(id),
  method TEXT NOT NULL CHECK (method IN ('cash','bank_transfer','mobile_money','cheque')),
  reference TEXT,
  paid_by INTEGER NOT NULL REFERENCES users(id),
  paid_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS goods_receipts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_order_id INTEGER NOT NULL UNIQUE REFERENCES purchase_orders(id),
  received_by INTEGER NOT NULL REFERENCES users(id),
  condition_notes TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Fixed assets ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  asset_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  serial_no TEXT,
  purchase_order_id INTEGER REFERENCES purchase_orders(id),
  project_id INTEGER REFERENCES projects(id),
  purchase_amount REAL,
  purchase_date TEXT,
  location TEXT,
  custodian_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'in_use' CHECK (status IN ('in_use','under_maintenance','disposed')),
  is_lab_equipment INTEGER NOT NULL DEFAULT 0,
  last_calibration_date TEXT,
  calibration_interval_months INTEGER,
  next_calibration_due TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS calibration_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL REFERENCES assets(id),
  calibrated_by INTEGER NOT NULL REFERENCES users(id),
  calibration_date TEXT NOT NULL,
  next_due_date TEXT NOT NULL,
  performed_by_external TEXT,
  certificate_ref TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- LIMS: clients, samples, test requests/results, certificates ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  name TEXT NOT NULL,
  client_type TEXT NOT NULL DEFAULT 'external' CHECK (client_type IN ('internal','external')),
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  sample_no TEXT NOT NULL UNIQUE,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  project_id INTEGER REFERENCES projects(id),
  description TEXT NOT NULL,
  matrix TEXT,
  date_received TEXT NOT NULL DEFAULT (date('now')),
  received_by INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered','in_testing','completed','certified','rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS test_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  sample_id INTEGER NOT NULL REFERENCES samples(id),
  test_name TEXT NOT NULL,
  method_reference TEXT,
  assigned_to INTEGER REFERENCES users(id),
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','awaiting_review','reviewed','rejected')),
  reviewed_by INTEGER REFERENCES users(id),
  review_comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS test_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_request_id INTEGER NOT NULL REFERENCES test_requests(id),
  parameter TEXT NOT NULL,
  result_value TEXT NOT NULL,
  unit TEXT,
  entered_by INTEGER NOT NULL REFERENCES users(id),
  entered_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  sample_id INTEGER NOT NULL UNIQUE REFERENCES samples(id),
  certificate_no TEXT NOT NULL UNIQUE,
  issued_by INTEGER NOT NULL REFERENCES users(id),
  file_path TEXT,
  issued_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- HR: leave management ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  leave_type TEXT NOT NULL CHECK (leave_type IN ('annual','sick','maternity','paternity','study','unpaid','other')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  decided_by INTEGER REFERENCES users(id),
  decision_comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Research, grants & IP / technology transfer ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  ref_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  lead_id INTEGER NOT NULL REFERENCES users(id),
  description TEXT,
  funder_target TEXT,
  amount_requested REAL,
  currency TEXT NOT NULL DEFAULT 'GHS',
  call_reference TEXT,
  submission_deadline TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','pending_endorsement','endorsed','submitted','awarded','rejected','withdrawn')),
  endorsed_by INTEGER REFERENCES users(id),
  endorsement_comment TEXT,
  submitted_at TEXT,
  outcome_notes TEXT,
  converted_project_id INTEGER REFERENCES projects(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS proposal_partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proposal_id INTEGER NOT NULL REFERENCES proposals(id),
  partner_name TEXT NOT NULL,
  partner_type TEXT NOT NULL DEFAULT 'institute' CHECK (partner_type IN ('institute','university','company','ngo','government','other')),
  country TEXT,
  role TEXT,
  contact_person TEXT,
  contact_email TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS innovations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  ref_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'know_how' CHECK (category IN ('patent','utility_model','trademark','copyright','trade_secret','know_how')),
  inventors TEXT,
  project_id INTEGER REFERENCES projects(id),
  filing_status TEXT NOT NULL DEFAULT 'not_filed' CHECK (filing_status IN ('not_filed','filed','granted','expired','abandoned')),
  filing_number TEXT,
  filing_date TEXT,
  grant_date TEXT,
  jurisdiction TEXT,
  commercialization_status TEXT NOT NULL DEFAULT 'not_available' CHECK (commercialization_status IN ('not_available','available','under_negotiation','licensed')),
  submitted_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS licenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  innovation_id INTEGER NOT NULL REFERENCES innovations(id),
  licensee_name TEXT NOT NULL,
  licensee_contact TEXT,
  license_type TEXT NOT NULL DEFAULT 'non_exclusive' CHECK (license_type IN ('exclusive','non_exclusive','option')),
  royalty_terms TEXT,
  start_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','terminated')),
  signed_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Digital extension & advisory services ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS advisories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('crop','livestock','soil','weather','pest_alert','market','general')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  published_by INTEGER REFERENCES users(id),
  published_at TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_queries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  ref_no TEXT NOT NULL UNIQUE,
  farmer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  location TEXT,
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('crop','livestock','soil','pest','weather','market','other')),
  question TEXT NOT NULL,
  photo_path TEXT,
  photo_name TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','in_review','answered')),
  assigned_to INTEGER REFERENCES users(id),
  response_text TEXT,
  responded_by INTEGER REFERENCES users(id),
  responded_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Institutional knowledge repository ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS repository_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  title TEXT NOT NULL,
  item_type TEXT NOT NULL DEFAULT 'report' CHECK (item_type IN ('report','publication','thesis','dataset','policy_brief','other')),
  authors TEXT,
  abstract TEXT,
  keywords TEXT,
  year INTEGER,
  visibility TEXT NOT NULL DEFAULT 'internal' CHECK (visibility IN ('internal','public')),
  project_id INTEGER REFERENCES projects(id),
  file_path TEXT,
  file_name TEXT,
  uploaded_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Environmental monitoring ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS monitoring_stations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institute_id INTEGER NOT NULL REFERENCES institutes(id),
  station_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  station_type TEXT NOT NULL DEFAULT 'water_quality' CHECK (station_type IN ('water_quality','weather','soil','forest_cover','air_quality','other')),
  latitude REAL,
  longitude REAL,
  location_name TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS station_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  station_id INTEGER NOT NULL REFERENCES monitoring_stations(id),
  parameter TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','device')),
  recorded_by INTEGER REFERENCES users(id),
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Shared audit / support tables ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS approval_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('requisition','retirement','closure','purchase_order','proposal')),
  entity_id INTEGER NOT NULL,
  stage TEXT NOT NULL,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  actor_role TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('requisition','retirement','closure','project')),
  entity_id INTEGER NOT NULL,
  filename TEXT NOT NULL,
  filepath TEXT NOT NULL,
  uploaded_by INTEGER NOT NULL REFERENCES users(id),
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  link TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_requisitions_project ON requisitions(project_id);
CREATE INDEX IF NOT EXISTS idx_retirements_project ON retirements(project_id);
CREATE INDEX IF NOT EXISTS idx_approval_entity ON approval_actions(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_users_institute ON users(institute_id);
CREATE INDEX IF NOT EXISTS idx_projects_institute ON projects(institute_id);
CREATE INDEX IF NOT EXISTS idx_po_project ON purchase_orders(project_id);
CREATE INDEX IF NOT EXISTS idx_assets_institute ON assets(institute_id);
CREATE INDEX IF NOT EXISTS idx_leave_user ON leave_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_samples_institute ON samples(institute_id);
CREATE INDEX IF NOT EXISTS idx_test_requests_sample ON test_requests(sample_id);
CREATE INDEX IF NOT EXISTS idx_calibration_asset ON calibration_records(asset_id);
CREATE INDEX IF NOT EXISTS idx_proposals_institute ON proposals(institute_id);
CREATE INDEX IF NOT EXISTS idx_proposal_partners_proposal ON proposal_partners(proposal_id);
CREATE INDEX IF NOT EXISTS idx_innovations_institute ON innovations(institute_id);
CREATE INDEX IF NOT EXISTS idx_licenses_innovation ON licenses(innovation_id);
CREATE INDEX IF NOT EXISTS idx_advisories_institute ON advisories(institute_id);
CREATE INDEX IF NOT EXISTS idx_farmer_queries_institute ON farmer_queries(institute_id);
CREATE INDEX IF NOT EXISTS idx_repository_institute ON repository_items(institute_id);
CREATE INDEX IF NOT EXISTS idx_stations_institute ON monitoring_stations(institute_id);
CREATE INDEX IF NOT EXISTS idx_readings_station ON station_readings(station_id, recorded_at);
`);

module.exports = db;
