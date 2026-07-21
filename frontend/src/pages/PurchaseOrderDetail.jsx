import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Money from '../components/Money.jsx';
import ApprovalTrail from '../components/ApprovalTrail.jsx';

const CHAIN = ['director', 'accountant', 'cashier'];

export default function PurchaseOrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [po, setPo] = useState(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [conditionNotes, setConditionNotes] = useState('');
  const [location, setLocation] = useState('');

  const load = () => api.get(`/purchase-orders/${id}`).then(setPo);
  useEffect(() => { load(); }, [id]);

  if (!po) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  const canDecide = user.role === po.current_stage && user.role !== 'cashier' && !['paid', 'rejected'].includes(po.status);
  const canPay = user.role === 'cashier' && po.status === 'pending_cashier';
  const canReceive = po.status === 'paid' && !po.receipt && (user.role === 'registry' || user.role === 'admin' || (user.role === 'project_lead' && po.requested_by === user.id));

  async function decide(decision) {
    setBusy(true); setError('');
    try {
      await api.post(`/purchase-orders/${id}/decision`, { decision, comment: comment || undefined });
      setComment('');
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function pay() {
    setBusy(true); setError('');
    try {
      await api.post(`/purchase-orders/${id}/pay`, { method, reference: reference || undefined });
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function receive() {
    setBusy(true); setError('');
    try {
      await api.post(`/purchase-orders/${id}/receive`, { condition_notes: conditionNotes || undefined, location: location || undefined });
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={po.ref_no} title={po.description} action={<StatusPill status={po.status} />} />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount</p><Money amount={po.amount} className="mt-1 text-lg font-semibold text-ink" /></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</p><Link to={`/projects/${po.project_id}`} className="mt-1 block text-sm font-medium text-forest-600 hover:underline">{po.project?.title}</Link></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vendor</p><p className="mt-1 text-sm font-medium text-ink">{po.vendor?.name}</p></Card>
      </div>

      {(canDecide || canPay) && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="mb-3 font-display text-base font-semibold text-ink">Your decision is needed</p>

          {canDecide && (
            <>
              <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
              <div className="mt-3 flex gap-2">
                <button disabled={busy} onClick={() => decide('approved')} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Approve</button>
                <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
              </div>
            </>
          )}

          {canPay && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Method</span>
                  <select value={method} onChange={e => setMethod(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none">
                    <option value="bank_transfer">Bank transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="mobile_money">Mobile money</option>
                    <option value="cash">Cash</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reference (optional)</span>
                  <input value={reference} onChange={e => setReference(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
                </label>
              </div>
              <div className="flex gap-2">
                <button disabled={busy} onClick={pay} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Confirm payment</button>
                <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg border border-rust-500 px-4 py-2 text-sm font-semibold text-rust-600 hover:bg-rust-100 disabled:opacity-60">Reject</button>
              </div>
            </div>
          )}

          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
        </Card>
      )}

      {canReceive && (
        <Card className="mb-5 border-forest-400/30 bg-forest-50">
          <p className="mb-3 font-display text-base font-semibold text-ink">Confirm goods receipt</p>
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Location (e.g. Materials Lab)" value={location} onChange={e => setLocation(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Condition notes" value={conditionNotes} onChange={e => setConditionNotes(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
          </div>
          <button disabled={busy} onClick={receive} className="focus-ring mt-3 rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            Confirm received
          </button>
          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
        </Card>
      )}

      {po.receipt && (
        <Card className="mb-5">
          <p className="text-sm text-ink">Received by <strong>{po.receipt.received_by_name}</strong> on {new Date(po.receipt.received_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB')}.</p>
          {po.receipt.condition_notes && <p className="mt-1 text-sm text-slate-500">{po.receipt.condition_notes}</p>}
          {po.is_capital_asset && <p className="mt-2 text-sm text-forest-600">This item was capitalized to the asset register automatically.</p>}
        </Card>
      )}

      <Card>
        <p className="mb-4 font-display text-base font-semibold text-ink">Approval trail</p>
        <ApprovalTrail
          chain={CHAIN}
          trail={po.trail}
          currentStage={po.current_stage}
          status={po.status}
          finalNote={po.payment ? { title: 'Paid', detail: `${po.payment.method.replace('_', ' ')}${po.payment.reference ? ' · ref ' + po.payment.reference : ''}` } : null}
        />
      </Card>
    </div>
  );
}
