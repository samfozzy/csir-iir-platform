import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Money from './Money.jsx';

const ROUTES = [
  ['direct', 'Direct → Cashier'],
  ['procurement', 'Procurement'],
  ['imprest', 'Imprest'],
  ['payroll', 'Payroll'],
  ['audit', 'Audit'],
];

export default function QuickRequisitionAction({ req, role, onChange }) {
  const [comment, setComment] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const isBranchPoint = role === 'accountant' && req.current_stage === 'accountant' && req.route_selected === 0;
  const isCashier = role === 'cashier' && req.status === 'pending_cashier';

  async function decide(decision, route) {
    setBusy(true); setError('');
    try {
      await api.post(`/requisitions/${req.id}/decision`, { decision, comment: comment || undefined, route });
      setComment('');
      await onChange();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function disburse() {
    setBusy(true); setError('');
    try {
      await api.post(`/requisitions/${req.id}/disburse`, { method, reference: reference || undefined });
      await onChange();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="rounded-xl px-3 py-3 hover:bg-forest-50/60">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <span className="font-mono text-xs text-slate-500">{req.ref_no}</span>
          <p className="truncate font-medium text-ink">{req.purpose}</p>
          <p className="truncate text-xs text-slate-500">{req.project?.title} &middot; from {req.requester_name}{req.route_selected ? ` · ${req.route_label} route` : ''}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Money amount={req.amount} className="text-sm font-semibold text-ink" />
          <button onClick={() => setOpen(o => !o)} className="focus-ring text-xs font-semibold text-forest-600 hover:underline">
            {open ? 'Hide' : 'Act now'}
          </button>
          <Link to={`/requisitions/${req.id}`} className="focus-ring text-xs text-slate-500 hover:text-ink">Details</Link>
        </div>
      </div>

      {open && (
        <div className="mt-3 rounded-lg bg-white p-3 ring-1 ring-ink/10">
          {isBranchPoint ? (
            <>
              <p className="mb-2 text-xs text-slate-500">Route this request based on its purpose:</p>
              <input value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" className="focus-ring mb-2 w-full rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
              <div className="flex flex-wrap gap-1.5">
                {ROUTES.map(([key, label]) => (
                  <button key={key} disabled={busy} onClick={() => decide('approved', key)} className="focus-ring rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-forest-400 hover:bg-forest-50 disabled:opacity-60">
                    {label}
                  </button>
                ))}
                <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg bg-rust-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
              </div>
            </>
          ) : isCashier ? (
            <div className="flex flex-wrap items-center gap-2">
              <select value={method} onChange={e => setMethod(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none">
                <option value="bank_transfer">Bank transfer</option>
                <option value="mobile_money">Mobile money</option>
                <option value="cash">Cash</option>
              </select>
              <input value={reference} onChange={e => setReference(e.target.value)} placeholder="Reference (optional)" className="focus-ring flex-1 rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
              <button disabled={busy} onClick={disburse} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Disburse</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" className="focus-ring min-w-[180px] flex-1 rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
              <button disabled={busy} onClick={() => decide('approved')} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Approve</button>
              <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg bg-rust-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
            </div>
          )}
          {error && <p className="mt-2 rounded-lg bg-rust-100 px-2 py-1.5 text-xs text-rust-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
