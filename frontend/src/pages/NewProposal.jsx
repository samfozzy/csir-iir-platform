import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { PageHeader, Card } from '../components/Card.jsx';

export default function NewProposal() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', funder_target: '', amount_requested: '', currency: 'GHS', call_reference: '', submission_deadline: '' });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const proposal = await api.post('/proposals', { ...form, amount_requested: form.amount_requested ? Number(form.amount_requested) : undefined });
      navigate(`/proposals/${proposal.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader eyebrow="Research & Grants" title="Draft a proposal" />
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Title</span>
            <input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Description / summary</span>
            <textarea rows={4} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Target funder</span>
              <input value={form.funder_target} onChange={e => setForm(f => ({ ...f, funder_target: e.target.value }))} placeholder="e.g. SGCI, AfDB" className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Call reference</span>
              <input value={form.call_reference} onChange={e => setForm(f => ({ ...f, call_reference: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount requested</span>
              <input type="number" min="0" value={form.amount_requested} onChange={e => setForm(f => ({ ...f, amount_requested: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Currency</span>
              <select value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
                <option value="GHS">GHS</option>
                <option value="USD">USD</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submission deadline</span>
            <input type="date" value={form.submission_deadline} onChange={e => setForm(f => ({ ...f, submission_deadline: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Saving…' : 'Save draft'}
          </button>
          <p className="text-center text-xs text-slate-500">You can add consortium partners and submit for endorsement from the proposal page.</p>
        </form>
      </Card>
    </div>
  );
}
