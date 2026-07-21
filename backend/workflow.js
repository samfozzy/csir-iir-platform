// Single source of truth for the approval chains.
// Changing an institute policy (e.g. adding a stage) only ever happens here.

const CHAINS = {
  requisition: {
    stages: ['director', 'accountant', 'cashier'],
    statusForStage: {
      director: 'pending_director',
      accountant: 'pending_accountant',
      cashier: 'pending_cashier',
    },
    finalStatus: 'disbursed', // cashier approval alone doesn't disburse; disbursement is a separate explicit action
    rejectedStatus: 'rejected',
  },
  purchase_order: {
    stages: ['director', 'accountant', 'cashier'],
    statusForStage: {
      director: 'pending_director',
      accountant: 'pending_accountant',
      cashier: 'pending_cashier',
    },
    finalStatus: 'paid', // cashier approval alone doesn't pay the vendor; payment is a separate explicit action
    rejectedStatus: 'rejected',
  },
  retirement: {
    stages: ['director', 'accountant', 'auditor'],
    statusForStage: {
      director: 'pending_director',
      accountant: 'pending_accountant',
      auditor: 'pending_auditor',
    },
    finalStatus: 'cleared',
    rejectedStatus: 'rejected',
  },
  closure: {
    stages: ['director', 'accountant', 'auditor', 'registry', 'hr'],
    statusForStage: {
      director: 'pending_director',
      accountant: 'pending_accountant',
      auditor: 'pending_auditor',
      registry: 'pending_registry',
      hr: 'pending_hr',
    },
    finalStatus: 'closed',
    rejectedStatus: 'rejected',
  },
};

function nextStage(entityType, currentStage) {
  const chain = CHAINS[entityType].stages;
  const idx = chain.indexOf(currentStage);
  if (idx === -1) throw new Error('Unknown stage');
  return chain[idx + 1] || null; // null means this was the last stage
}

function statusFor(entityType, stage) {
  return CHAINS[entityType].statusForStage[stage];
}

module.exports = { CHAINS, nextStage, statusFor };
