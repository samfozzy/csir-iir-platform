import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Money from '../components/Money.jsx';
import ApprovalTrail from '../components/ApprovalTrail.jsx';

const CHAIN = ['director', 'accountant', 'auditor'];

export default function RetirementDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [ret, setRet] = useState(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.get(`/retirements/${id}`).then(setRet);
  useEffect(() => { load(); }, [id]);

  if (!ret) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  const canDecide = CHAIN.includes(user.role) && user.role === ret.current_stage && !['cleared', 'rejected'].includes(ret.status);

  async function decide(decision) {
    setBusy(true); setError('');
    try {
      await api.post(`/retirements/${id}/decision`, { decision, comment: comment || undefined });
      setComment('');
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={ret.ref_no} title={ret.description} action={<StatusPill status={ret.status} />} />

      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount retired</p><Money amount={ret.amount_retired} className="mt-1 text-lg font-semibold text-ink" /></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</p><Link to={`/projects/${ret.project_id}`} className="mt-1 block text-sm font-medium text-forest-600 hover:underline">{ret.project?.title}</Link></Card>
      </div>

      {ret.documents?.length > 0 && (
        <Card className="mb-5">
          <p className="mb-2 font-display text-base font-semibold text-ink">Receipts &amp; supporting documents</p>
          <div className="flex flex-wrap gap-2">
            {ret.documents.map(d => (
              <button key={d.id} onClick={() => api.download(`/retirements/${ret.id}/documents/${d.id}`, d.filename)} className="focus-ring rounded-lg border border-ink/15 bg-white px-3 py-1.5 text-sm text-ink hover:bg-forest-50">
                &#128206; {d.filename}
              </button>
            ))}
          </div>
        </Card>
      )}

      {canDecide && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="mb-3 font-display text-base font-semibold text-ink">Your decision is needed</p>
          <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => decide('approved')} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Approve</button>
            <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
          </div>
          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
        </Card>
      )}

      <Card>
        <p className="mb-4 font-display text-base font-semibold text-ink">Approval trail</p>
        <ApprovalTrail
          chain={CHAIN}
          trail={ret.trail}
          currentStage={ret.current_stage}
          status={ret.status}
          finalNote={ret.status === 'cleared' ? { title: 'Cleared', detail: 'This expenditure is fully accounted for.' } : null}
        />
      </Card>
    </div>
  );
}
