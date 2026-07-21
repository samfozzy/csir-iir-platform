import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { PageHeader, Card } from '../components/Card.jsx';

const CATEGORIES = [
  ['personnel_allowances', 'Personnel & Allowances'],
  ['equipment', 'Equipment'],
  ['materials_supplies', 'Materials & Supplies'],
  ['travel', 'Travel'],
  ['consultancy', 'Consultancy'],
  ['works', 'Works'],
  ['utilities', 'Utilities'],
  ['other', 'Other'],
];

export default function NewRequisition() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ project_id: params.get('project') || '', amount: '', category: 'personnel_allowances', purpose: '' });

  useEffect(() => { api.get('/projects').then(ps => setProjects(ps.filter(p => p.status === 'active'))); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const req = await api.post('/requisitions', { project_id: Number(form.project_id), amount: Number(form.amount), category: form.category, purpose: form.purpose });
      navigate(`/requisitions/${req.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg">
      <PageHeader eyebrow="Fund requests" title="Request project funds" />
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</span>
            <select required value={form.project_id} onChange={e => setForm(f => ({ ...f, project_id: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">Select a project&hellip;</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.title}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount (GHS)</span>
              <input required type="number" min="1" step="0.01" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Budget category</span>
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Purpose</span>
            <textarea required rows={4} value={form.purpose} onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))} placeholder="What is this money for? Be specific — this goes to your Director for approval." className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Submitting…' : 'Submit to Director'}
          </button>
        </form>
      </Card>
    </div>
  );
}
