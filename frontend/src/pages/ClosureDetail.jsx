import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import ApprovalTrail from '../components/ApprovalTrail.jsx';

const CHAIN = ['director', 'accountant', 'auditor', 'registry', 'hr'];

export default function ClosureDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [closure, setClosure] = useState(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.get(`/closures/${id}`).then(setClosure);
  useEffect(() => { load(); }, [id]);

  if (!closure) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  const canDecide = CHAIN.includes(user.role) && user.role === closure.current_stage && !['closed', 'rejected'].includes(closure.status);

  async function decide(decision) {
    setBusy(true); setError('');
    try {
      await api.post(`/closures/${id}/decision`, { decision, comment: comment || undefined });
      setComment('');
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={closure.project?.code} title={`Closure — ${closure.project?.title}`} action={<StatusPill status={closure.status} />} />

      <Card className="mb-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Final project report</p>
            <p className="mt-1 text-sm font-medium text-ink">{closure.final_report_name}</p>
          </div>
          <button onClick={() => api.download(`/closures/${closure.id}/report`, closure.final_report_name)} className="focus-ring rounded-lg border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-forest-50">
            Download report
          </button>
        </div>
      </Card>

      {canDecide && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="mb-3 font-display text-base font-semibold text-ink">Your sign-off is needed</p>
          <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => decide('approved')} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Approve</button>
            <button disabled={busy} onClick={() => decide('rejected')} className="focus-ring rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Reject</button>
          </div>
          {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
        </Card>
      )}

      <Card>
        <p className="mb-4 font-display text-base font-semibold text-ink">Sign-off trail</p>
        <ApprovalTrail
          chain={CHAIN}
          trail={closure.trail}
          currentStage={closure.current_stage}
          status={closure.status}
          finalNote={closure.status === 'closed' ? { title: 'Project closed', detail: 'All five sign-offs are complete.' } : null}
        />
      </Card>
    </div>
  );
}
