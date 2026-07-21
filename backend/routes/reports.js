const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

function csvEscape(v) {
  if (v == null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Produces a GIFMIS-reconciliation-friendly export of every payment (fund disbursements and
// procurement payments) made in a period. This does NOT push to GIFMIS directly — there is no
// API access configured — but the column layout mirrors GIFMIS transaction fields so Accounts
// can upload or reconcile it manually. See README for the integration note.
router.get('/gifmis-export', authenticate, authorize('accountant', 'director', 'auditor', 'admin'), (req, res) => {
  const { from, to, format } = req.query;
  const institute_id = req.user.institute_id;
  const dateFrom = from || '1970-01-01';
  const dateTo = to || '2999-12-31';

  const instClause = req.user.role === 'admin' ? '' : 'AND p.institute_id = @institute_id';
  const params = { dateFrom, dateTo, institute_id };

  const disbursements = db.prepare(`
    SELECT d.disbursed_at as transaction_date, 'Fund Disbursement' as transaction_type, r.ref_no,
           pr.code as project_code, pr.title as project_title, r.category, r.amount, d.method, d.reference,
           u.name as authorized_by
    FROM disbursements d
    JOIN requisitions r ON r.id = d.requisition_id
    JOIN projects pr ON pr.id = r.project_id
    JOIN users u ON u.id = d.disbursed_by
    WHERE date(d.disbursed_at) BETWEEN date(@dateFrom) AND date(@dateTo) ${instClause.replace('p.institute_id', 'pr.institute_id')}
  `).all(params);

  const poPayments = db.prepare(`
    SELECT pp.paid_at as transaction_date, 'Vendor Payment' as transaction_type, po.ref_no,
           pr.code as project_code, pr.title as project_title, po.category, po.amount, pp.method, pp.reference,
           u.name as authorized_by
    FROM po_payments pp
    JOIN purchase_orders po ON po.id = pp.purchase_order_id
    JOIN projects pr ON pr.id = po.project_id
    JOIN users u ON u.id = pp.paid_by
    WHERE date(pp.paid_at) BETWEEN date(@dateFrom) AND date(@dateTo) ${instClause.replace('p.institute_id', 'pr.institute_id')}
  `).all(params);

  const rows = [...disbursements, ...poPayments].sort((a, b) => new Date(a.transaction_date) - new Date(b.transaction_date));

  if (format === 'json') return res.json(rows);

  const headers = ['Transaction Date', 'Type', 'Reference No.', 'Project Code', 'Project Title', 'Budget Category', 'Amount (GHS)', 'Payment Method', 'Payment Reference', 'Authorized By'];
  const csvRows = [headers.join(',')];
  rows.forEach(r => {
    csvRows.push([r.transaction_date, r.transaction_type, r.ref_no, r.project_code, r.project_title, r.category, r.amount, r.method, r.reference, r.authorized_by].map(csvEscape).join(','));
  });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="gifmis-export-${dateFrom}-to-${dateTo}.csv"`);
  res.send(csvRows.join('\n'));
});

module.exports = router;
