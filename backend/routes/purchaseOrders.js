const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { notify, notifyRole } = require('../notify');
const { nextStage, statusFor } = require('../workflow');

const router = express.Router();
const CATEGORIES = ['personnel_allowances', 'equipment', 'materials_supplies', 'travel', 'consultancy', 'works', 'utilities', 'other'];

function genRef(institute_id) {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) as n FROM purchase_orders WHERE ref_no LIKE ? AND institute_id = ?`).get(`PO-${year}-%`, institute_id);
  return `PO-${year}-${String(row.n + 1).padStart(4, '0')}`;
}

function genAssetNo(institute_id) {
  const inst = db.prepare('SELECT code FROM institutes WHERE id = ?').get(institute_id);
  const row = db.prepare(`SELECT COUNT(*) as n FROM assets WHERE institute_id = ?`).get(institute_id);
  return `${inst?.code || 'AST'}-A${String(row.n + 1).padStart(4, '0')}`;
}

function attachTrail(row) {
  const trail = db.prepare(
    `SELECT a.*, u.name as actor_name FROM approval_actions a JOIN users u ON u.id = a.actor_id
     WHERE entity_type = 'purchase_order' AND entity_id = ? ORDER BY a.created_at ASC`
  ).all(row.id);
  const payment = db.prepare('SELECT * FROM po_payments WHERE purchase_order_id = ?').get(row.id);
  const receipt = db.prepare('SELECT gr.*, u.name as received_by_name FROM goods_receipts gr JOIN users u ON u.id = gr.received_by WHERE purchase_order_id = ?').get(row.id);
  const project = db.prepare('SELECT id, code, title, director_id FROM projects WHERE id = ?').get(row.project_id);
  const vendor = db.prepare('SELECT id, name, contact_person, phone FROM vendors WHERE id = ?').get(row.vendor_id);
  const requester = db.prepare('SELECT id, name FROM users WHERE id = ?').get(row.requested_by);
  return { ...row, trail, payment, receipt, project, vendor, requester_name: requester?.name };
}

function assertInstituteAccess(req, institute_id) {
  return req.user.role === 'admin' || req.user.institute_id === institute_id;
}

// Project Lead or Registry raises a purchase order against a project and vendor.
router.post('/', authenticate, authorize('project_lead', 'registry'), (req, res) => {
  const { project_id, vendor_id, amount, description, category, is_capital_asset } = req.body;
  if (!project_id || !vendor_id || !amount || !description) {
    return res.status(400).json({ error: 'project_id, vendor_id, amount and description are required.' });
  }
  const cat = CATEGORIES.includes(category) ? category : 'other';

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (req.user.role === 'project_lead' && project.project_lead_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only raise purchase orders for your own projects.' });
  }
  if (!assertInstituteAccess(req, project.institute_id)) return res.status(403).json({ error: 'This project belongs to a different institute.' });

  const vendor = db.prepare('SELECT * FROM vendors WHERE id = ? AND institute_id = ?').get(vendor_id, project.institute_id);
  if (!vendor) return res.status(400).json({ error: 'Unknown vendor for this institute.' });

  const ref_no = genRef(project.institute_id);
  const info = db.prepare(
    `INSERT INTO purchase_orders (institute_id, ref_no, project_id, vendor_id, requested_by, amount, category, description, is_capital_asset)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(project.institute_id, ref_no, project_id, vendor_id, req.user.id, amount, cat, description, is_capital_asset ? 1 : 0);

  notify(project.director_id, `New purchase order ${ref_no} (GHS ${amount}, ${vendor.name}) awaiting your approval.`, `/purchase-orders/${info.lastInsertRowid}`);

  res.status(201).json(attachTrail(db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(info.lastInsertRowid)));
});

router.get('/', authenticate, (req, res) => {
  const { role, id, institute_id } = req.user;
  const { status, project_id } = req.query;
  let rows;
  if (role === 'project_lead') {
    rows = db.prepare('SELECT * FROM purchase_orders WHERE requested_by = ? ORDER BY created_at DESC').all(id);
  } else if (role === 'admin') {
    rows = db.prepare('SELECT * FROM purchase_orders ORDER BY created_at DESC').all();
  } else {
    rows = db.prepare('SELECT * FROM purchase_orders WHERE institute_id = ? ORDER BY created_at DESC').all(institute_id);
  }
  if (status) rows = rows.filter(r => r.status === status);
  if (project_id) rows = rows.filter(r => String(r.project_id) === String(project_id));
  res.json(rows.map(attachTrail));
});

router.get('/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Purchase order not found.' });
  if (!assertInstituteAccess(req, row.institute_id) && row.requested_by !== req.user.id) {
    return res.status(403).json({ error: 'This purchase order belongs to a different institute.' });
  }
  res.json(attachTrail(row));
});

router.post('/:id/decision', authenticate, authorize('director', 'accountant', 'cashier'), (req, res) => {
  const { decision, comment } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: "decision must be 'approved' or 'rejected'." });

  const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
  if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
  if (!assertInstituteAccess(req, po.institute_id)) return res.status(403).json({ error: 'This purchase order belongs to a different institute.' });
  if (['paid', 'rejected'].includes(po.status)) return res.status(400).json({ error: 'This purchase order is already closed out.' });
  if (po.current_stage !== req.user.role) return res.status(403).json({ error: `This purchase order is currently awaiting the ${po.current_stage}, not you.` });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(po.project_id);
  if (req.user.role === 'director' && project.director_id !== req.user.id) {
    return res.status(403).json({ error: 'You are not the director assigned to this project.' });
  }

  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('purchase_order', ?, ?, ?, ?, ?, ?)`
  ).run(po.id, po.current_stage, req.user.id, req.user.role, decision, comment || null);

  if (decision === 'rejected') {
    db.prepare(`UPDATE purchase_orders SET status = 'rejected', updated_at = datetime('now') WHERE id = ?`).run(po.id);
    notify(po.requested_by, `Purchase order ${po.ref_no} was rejected at the ${req.user.role} stage. Reason: ${comment || 'no reason given'}.`, `/purchase-orders/${po.id}`);
    return res.json(attachTrail(db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(po.id)));
  }

  const next = nextStage('purchase_order', po.current_stage);
  if (next) {
    const newStatus = statusFor('purchase_order', next);
    db.prepare(`UPDATE purchase_orders SET status = ?, current_stage = ?, updated_at = datetime('now') WHERE id = ?`).run(newStatus, next, po.id);
    if (next === 'cashier') notifyRole('cashier', po.institute_id, `Purchase order ${po.ref_no} (GHS ${po.amount}) is cleared for payment.`, `/purchase-orders/${po.id}`);
    else if (next === 'accountant') notifyRole('accountant', po.institute_id, `Purchase order ${po.ref_no} (GHS ${po.amount}) has director approval and awaits yours.`, `/purchase-orders/${po.id}`);
    notify(po.requested_by, `Purchase order ${po.ref_no} was approved by the ${req.user.role} and is now with the ${next}.`, `/purchase-orders/${po.id}`);
  } else {
    notify(po.requested_by, `Purchase order ${po.ref_no} has been approved by the cashier and is ready for payment.`, `/purchase-orders/${po.id}`);
  }

  res.json(attachTrail(db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(po.id)));
});

// Cashier pays the vendor.
router.post('/:id/pay', authenticate, authorize('cashier'), (req, res) => {
  const { method, reference } = req.body;
  if (!method) return res.status(400).json({ error: 'method is required.' });

  const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
  if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
  if (!assertInstituteAccess(req, po.institute_id)) return res.status(403).json({ error: 'This purchase order belongs to a different institute.' });
  if (po.status !== 'pending_cashier') return res.status(400).json({ error: 'This purchase order is not awaiting payment.' });

  db.prepare(`INSERT INTO po_payments (purchase_order_id, method, reference, paid_by) VALUES (?, ?, ?, ?)`).run(po.id, method, reference || null, req.user.id);
  db.prepare(`UPDATE purchase_orders SET status = 'paid', updated_at = datetime('now') WHERE id = ?`).run(po.id);
  db.prepare(
    `INSERT INTO approval_actions (entity_type, entity_id, stage, actor_id, actor_role, decision, comment) VALUES ('purchase_order', ?, 'cashier', ?, 'cashier', 'approved', ?)`
  ).run(po.id, req.user.id, `Paid via ${method}${reference ? ' (' + reference + ')' : ''}`);

  notify(po.requested_by, `Vendor payment for ${po.ref_no} has been made via ${method}. Record goods receipt once delivered.`, `/purchase-orders/${po.id}`);
  notifyRole('registry', po.institute_id, `Purchase order ${po.ref_no} has been paid — awaiting goods receipt.`, `/purchase-orders/${po.id}`);

  res.json(attachTrail(db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(po.id)));
});

// Project Lead or Registry confirms delivery. If flagged as a capital asset, this auto-creates
// the fixed-asset register entry so equipment never has to be logged twice.
router.post('/:id/receive', authenticate, authorize('project_lead', 'registry', 'admin'), (req, res) => {
  const { condition_notes, location, custodian_id } = req.body;

  const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
  if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
  if (!assertInstituteAccess(req, po.institute_id)) return res.status(403).json({ error: 'This purchase order belongs to a different institute.' });
  if (po.status !== 'paid') return res.status(400).json({ error: 'Goods can only be received after payment is complete.' });
  const existing = db.prepare('SELECT * FROM goods_receipts WHERE purchase_order_id = ?').get(po.id);
  if (existing) return res.status(409).json({ error: 'Goods have already been received for this purchase order.' });

  db.prepare(`INSERT INTO goods_receipts (purchase_order_id, received_by, condition_notes) VALUES (?, ?, ?)`).run(po.id, req.user.id, condition_notes || null);

  let asset = null;
  if (po.is_capital_asset) {
    const asset_no = genAssetNo(po.institute_id);
    const info = db.prepare(
      `INSERT INTO assets (institute_id, asset_no, name, category, purchase_order_id, project_id, purchase_amount, purchase_date, location, custodian_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, date('now'), ?, ?)`
    ).run(po.institute_id, asset_no, po.description, 'equipment', po.id, po.project_id, po.amount, location || null, custodian_id || po.requested_by);
    asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(info.lastInsertRowid);
    notifyRole('hr', po.institute_id, `New capital asset ${asset_no} registered from purchase order ${po.ref_no}.`, `/assets`);
  }

  res.json({ ...attachTrail(db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(po.id)), created_asset: asset });
});

module.exports = router;
