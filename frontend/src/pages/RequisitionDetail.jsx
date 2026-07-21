import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Money from '../components/Money.jsx';

const ROUTES = [
  ['direct', 'Direct to Cashier', 'Straightforward request — no specialist office involved.'],
  ['procurement', 'Procurement', 'Goods or services need to be sourced before payment.'],
  ['imprest', 'Accountable Imprest', 'Retirable cash advance handled by the Imprest Officer.'],
  ['payroll', 'Payroll', 'Staff-related payment processed by Payroll, ending at Head Office.'],
  ['audit', 'Audit', 'Requires an audit check before payment.'],
];

function fmtDate(dt) {
  if (!dt) return '';
  return new Date(dt.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function RequisitionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [req, setReq] = useState(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');

  const load = () => api.get(`/requisitions/${id}`).then(setReq);
  useEffect(() => { load(); }, [id]);

  if (!req) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  const isBranchPoint = req.current_stage === 'accountant' && req.route_selected === 0;
  const canDecide = user.role === req.current_stage && req.current_stage !== 'cashier' && !['disbursed', 'completed', 'rejected'].includes(req.status);
  const canDisburse = user.role === 'cashier' && req.status === 'pending_cashier';
  const canRetire = user.role === 'project_lead' && req.status === 'disbursed' && req.requested_by === user.id;

  async function decide(decision, route) {
    setBusy(true); setError('');
    try {
      await api.post(`/requisitions/${id}/decision`, { decision, comment: comment || undefined, route });
      setComment('');
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function disburse() {
    setBusy(true); setError('');
    try {
      await api.post(`/requisitions/${id}/disburse`, { method, reference: reference || undefined });
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={req.ref_no} title={req.purpose} action={<StatusPill status={req.status} />} />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount</p><Money amount={req.amount} className="mt-1 text-lg font-semibold text-ink" /></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</p><Link to={`/projects/${req.project_id}`} className="mt-1 block text-sm font-medium text-forest-600 hover:underline">{req.project?.title}</Link></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Requested by</p><p className="mt-1 text-sm font-medium text-ink">{req.requester_name}</p></Card>
      </div>

      {req.route_selected === 1 && (
        <Card className="mb-5">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Route: {req.route_label}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {req.route_stages.map((s, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i < req.route_step ? 'bg-forest-100 text-forest-700' : i === req.route_step ? 'bg-ochre-100 text-ochre-600' : 'bg-slate-100 text-slate-400'}`}>
                  {s.label}
                </span>
                {i < req.route_stages.length - 1 && <span className="text-slate-300">&rarr;</span>}
              </span>
            ))}
          </div>
        </Card>
      )}

      {(canDecide || canDisburse) && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="mb-3 font-display text-base font-semibold text-ink">Your decision is needed</p>

          {isBranchPoint ? (
            <>
              <p className="mb-3 text-sm text-ink/80">Where should this request go next, based on its purpose?</p>
              <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" rows={2} className="focus-ring mb-3 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
              <div className="grid gap-2 sm:grid-cols-2">
                {ROUTES.map(([key, label, desc]) => (
                  <button
                    key={key} disabled={busy} onClick={() => decide('approved', key)}
                    className="focus-ring rounded-lg border border-ink/15 bg-white px-3 py-2.5 text-left text-sm hover:border-forest-400 hover:bg-forest-50 disabled:opacity-60"
                  >
                    <span className="block font-semibold text-ink">{label}</span>
                    <span className="block text-xs text-slate-500">{desc}</span>
                  </button>
                ))}
              </div>
              <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring mt-3 rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
            </>
          ) : canDecide ? (
            <>
              <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
              <div className="mt-3 flex gap-2">
                <button disabled={busy} onClick={() => decide('approved')} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Approve</button>
                <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
              </div>
            </>
          ) : null}

          {canDisburse && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Method</span>
                  <select value={method} onChange={e => setMethod(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none">
                    <option value="bank_transfer">Bank transfer</option>
                    <option value="mobile_money">Mobile money</option>
                    <option value="cash">Cash</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reference (optional)</span>
                  <input value={reference} onChange={e => setReference(e.target.value)} placeholder="Transaction ref." className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
                </label>
              </div>
              <button disabled={busy} onClick={disburse} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Confirm disbursement</button>
            </div>
          )}

          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
        </Card>
      )}

      {canRetire && (
        <Card className="mb-5 border-forest-400/30 bg-forest-50">
          <div className="flex items-center justify-between">
            <p className="text-sm text-ink">Funds have been disbursed. Once spent, retire this requisition with your receipts.</p>
            <button onClick={() => navigate(`/retirements/new?requisition=${req.id}&project=${req.project_id}`)} className="focus-ring shrink-0 rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">Retire this fund</button>
          </div>
        </Card>
      )}

      <Card>
        <p className="mb-4 font-display text-base font-semibold text-ink">Approval trail</p>
        {req.trail.length === 0 ? (
          <p className="text-sm text-slate-500">No decisions recorded yet — currently awaiting {req.current_stage_label}.</p>
        ) : (
          <div className="space-y-4">
            {req.trail.map(t => (
              <div key={t.id} className="flex gap-3">
                <div className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${t.decision === 'approved' ? 'bg-forest-600' : 'bg-rust-500'}`} />
                <div className="flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-semibold text-ink">{t.stage_label}</p>
                    <span className="font-mono text-[11px] text-slate-500">{fmtDate(t.created_at)}</span>
                  </div>
                  <p className="text-sm text-slate-500">{t.actor_name} &middot; {t.decision === 'approved' ? 'Approved' : 'Rejected'}</p>
                  {t.comment && <p className="mt-1 rounded-md bg-forest-50 px-3 py-1.5 text-sm text-ink/80">&ldquo;{t.comment}&rdquo;</p>}
                </div>
              </div>
            ))}
            {req.disbursement && (
              <div className="flex gap-3">
                <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-forest-600" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink">Disbursed</p>
                  <p className="text-sm text-slate-500">{req.disbursement.method.replace('_', ' ')}{req.disbursement.reference ? ` · ref ${req.disbursement.reference}` : ''}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
