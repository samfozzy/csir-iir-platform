// The requisition approval route, as specified by the institute:
//
//   Project Lead -> Director -> Administration -> Accountant
//
// At that first Accountant checkpoint, the Accountant decides where the request goes next,
// based on its purpose. Every route shares the same three-stage prefix; only what happens
// after the Accountant's routing decision differs.
//
//   direct:      Accountant -> Cashier
//   procurement: Accountant -> Procurement -> Accountant -> Director -> Administration -> Accountant -> Cashier
//   imprest:     Accountant -> Accountable Imprest Officer -> Accountant -> Cashier
//   payroll:     Accountant -> Payroll -> Accountant -> Administration -> Head Office   (ends here, no Cashier)
//   audit:       Accountant -> Audit -> Accountant -> Cashier
//
// "Head Office" is the council-wide Admin role, since that's the platform's existing seat for
// Director-General's-office-level authority (see Layout/AuthContext ROLE_LABELS).

const PREFIX = ['director', 'administration_officer', 'accountant'];

const ROUTES = {
  direct: [...PREFIX, 'cashier'],
  procurement: [...PREFIX, 'procurement_officer', 'accountant', 'director', 'administration_officer', 'accountant', 'cashier'],
  imprest: [...PREFIX, 'accountable_imprest_officer', 'accountant', 'cashier'],
  payroll: [...PREFIX, 'payroll_officer', 'accountant', 'administration_officer', 'admin'],
  audit: [...PREFIX, 'auditor', 'accountant', 'cashier'],
};

// The index (within PREFIX) of the Accountant's routing-decision checkpoint. Every route's
// stage list agrees on this prefix, so it's safe to use PREFIX itself before a route is chosen.
const BRANCH_STEP = PREFIX.indexOf('accountant'); // 2

function stagesFor(route) {
  return ROUTES[route] || ROUTES.direct;
}

function stageAt(route, step) {
  return stagesFor(route)[step];
}

function isTerminalStep(route, step) {
  return step === stagesFor(route).length - 1;
}

const ROUTE_LABELS = {
  direct: 'Direct to Cashier',
  procurement: 'Procurement',
  imprest: 'Accountable Imprest',
  payroll: 'Payroll',
  audit: 'Audit',
};

const STAGE_LABELS = {
  director: 'Director',
  administration_officer: 'Administration',
  accountant: 'Accountant',
  procurement_officer: 'Procurement',
  accountable_imprest_officer: 'Accountable Imprest Officer',
  payroll_officer: 'Payroll Officer',
  auditor: 'Audit',
  cashier: 'Cashier',
  admin: 'Head Office',
};

module.exports = { ROUTES, PREFIX, BRANCH_STEP, stagesFor, stageAt, isTerminalStep, ROUTE_LABELS, STAGE_LABELS };
