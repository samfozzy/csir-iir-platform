import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Money from '../components/Money.jsx';

const PARTNER_TYPES = ['institute', 'university', 'company', 'ngo', 'government', 'other'];

export default function ProposalDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [proposal, setProposal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [partnerForm, setPartnerForm] = useState({ partner_name: '', partner_type: 'institute', country: '' });
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [directors, setDirectors] = useState([]);
  const [convForm, setConvForm] = useState({ code: '', director_id: '', total_budget: '' });

  const load = () => api.get(`/proposals/${id}`).then(setProposal);
  useEffect(() => {
    load();
    api.get('/users?role=director').then(setDirectors).catch(() => {});
  }, [id]);

  if (!proposal) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  const isOwner = proposal.lead_id === user.id;

  async function act(fn) {
    setBusy(true); setError('');
    try { await fn(); await load(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={proposal.ref_no} title={proposal.title} action={<StatusPill status={proposal.status} />} />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Target funder</p><p className="mt-1 text-sm font-medium text-ink">{proposal.funder_target || '—'}</p></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount requested</p>{proposal.amount_requested != null ? <Money amount={proposal.amount_requested} currency={proposal.currency} className="mt-1 text-sm font-semibold text-ink" /> : <p className="mt-1 text-sm text-ink">—</p>}</Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Deadline</p><p className="mt-1 text-sm font-medium text-ink">{proposal.submission_deadline || '—'}</p></Card>
      </div>

      {proposal.description && <Card className="mb-5"><p className="text-sm text-ink/80">{proposal.description}</p></Card>}

      <Card className="mb-5">
        <p className="mb-2 font-display text-base font-semibold text-ink">Consortium partners</p>
        {proposal.partners.length === 0 ? (
          <p className="text-sm text-slate-500">No partners added yet.</p>
        ) : (
          <div className="divide-y divide-ink/5">
            {proposal.partners.map(p => (
              <div key={p.id} className="py-2 text-sm">
                <span className="font-medium text-ink">{p.partner_name}</span>
                <span className="text-slate-500"> — {p.partner_type}{p.country ? `, ${p.country}` : ''}{p.role ? ` (${p.role})` : ''}</span>
              </div>
            ))}
          </div>
        )}
        {isOwner && ['draft', 'rejected'].includes(proposal.status) && (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-ink/5 pt-3">
            <input placeholder="Partner name" value={partnerForm.partner_name} onChange={e => setPartnerForm(f => ({ ...f, partner_name: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            <select value={partnerForm.partner_type} onChange={e => setPartnerForm(f => ({ ...f, partner_type: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none">
              {PARTNER_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <input placeholder="Country" value={partnerForm.country} onChange={e => setPartnerForm(f => ({ ...f, country: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            <button
              onClick={() => act(async () => { await api.post(`/proposals/${id}/partners`, partnerForm); setPartnerForm({ partner_name: '', partner_type: 'institute', country: '' }); })}
              disabled={!partnerForm.partner_name || busy}
              className="focus-ring col-span-3 rounded-lg border border-ink/15 py-1.5 text-xs font-semibold text-ink hover:bg-forest-50 disabled:opacity-50"
            >
              + Add partner
            </button>
          </div>
        )}
      </Card>

      {error && <p className="mb-4 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

      {isOwner && ['draft', 'rejected'].includes(proposal.status) && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="text-sm text-ink">Ready to send this to your Director for endorsement?</p>
          <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/submit-for-endorsement`))} className="focus-ring mt-2 rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            Submit for endorsement
          </button>
        </Card>
      )}

      {user.role === 'director' && proposal.status === 'pending_endorsement' && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="mb-2 text-sm font-semibold text-ink">Endorsement needed</p>
          <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Optional comment" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
          <div className="mt-2 flex gap-2">
            <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/endorse`, { decision: 'approved', comment: comment || undefined }))} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Endorse</button>
            <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/endorse`, { decision: 'rejected', comment: comment || undefined }))} className="focus-ring rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Send back</button>
          </div>
        </Card>
      )}

      {isOwner && proposal.status === 'endorsed' && (
        <Card className="mb-5 border-forest-400/30 bg-forest-50">
          <p className="text-sm text-ink">Endorsed. Once you've actually sent this to the funder, record it here.</p>
          <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/mark-submitted`))} className="focus-ring mt-2 rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            Mark as submitted to funder
          </button>
        </Card>
      )}

      {(isOwner || ['registry', 'admin'].includes(user.role)) && proposal.status === 'submitted' && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="mb-2 text-sm font-semibold text-ink">Record the funder's decision</p>
          <textarea value={outcomeNotes} onChange={e => setOutcomeNotes(e.target.value)} placeholder="Notes (optional)" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm outline-none" />
          <div className="mt-2 flex gap-2">
            <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/outcome`, { outcome: 'awarded', notes: outcomeNotes || undefined }))} className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Awarded</button>
            <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/outcome`, { outcome: 'rejected', notes: outcomeNotes || undefined }))} className="focus-ring rounded-lg bg-rust-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Not funded</button>
            <button disabled={busy} onClick={() => act(() => api.post(`/proposals/${id}/outcome`, { outcome: 'withdrawn', notes: outcomeNotes || undefined }))} className="focus-ring rounded-lg border border-ink/15 px-4 py-2 text-sm font-semibold text-ink hover:bg-forest-50 disabled:opacity-60">Withdraw</button>
          </div>
        </Card>
      )}

      {proposal.status === 'awarded' && !proposal.converted_project && ['registry', 'admin'].includes(user.role) && (
        <Card className="mb-5 border-forest-400/30 bg-forest-50">
          <p className="mb-2 text-sm font-semibold text-ink">Convert to a live project</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input placeholder="Project code" value={convForm.code} onChange={e => setConvForm(f => ({ ...f, code: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            <select value={convForm.director_id} onChange={e => setConvForm(f => ({ ...f, director_id: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none">
              <option value="">Select director&hellip;</option>
              {directors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input type="number" placeholder="Total budget" value={convForm.total_budget} onChange={e => setConvForm(f => ({ ...f, total_budget: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
          </div>
          <button
            disabled={busy || !convForm.code || !convForm.director_id || !convForm.total_budget}
            onClick={() => act(() => api.post(`/proposals/${id}/convert-to-project`, { ...convForm, director_id: Number(convForm.director_id), total_budget: Number(convForm.total_budget) }))}
            className="focus-ring mt-2 rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-50"
          >
            Create project
          </button>
        </Card>
      )}

      {proposal.converted_project && (
        <Card className="border-forest-400/30 bg-forest-50">
          <p className="text-sm text-ink">Converted to project <Link to={`/projects/${proposal.converted_project.id}`} className="font-semibold text-forest-600 underline">{proposal.converted_project.code}</Link>.</p>
        </Card>
      )}
    </div>
  );
}
