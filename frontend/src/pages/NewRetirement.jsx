import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { PageHeader, Card } from '../components/Card.jsx';
import Money from '../components/Money.jsx';

export default function NewRetirement() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [requisitions, setRequisitions] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({
    project_id: params.get('project') || '',
    requisition_id: params.get('requisition') || '',
    amount_retired: '', description: '',
  });

  useEffect(() => { api.get('/projects').then(setProjects); }, []);

  useEffect(() => {
    if (!form.project_id) { setRequisitions([]); return; }
    api.get(`/requisitions?project_id=${form.project_id}&status=disbursed`).then(setRequisitions);
  }, [form.project_id]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('project_id', form.project_id);
      if (form.requisition_id) fd.append('requisition_id', form.requisition_id);
      fd.append('amount_retired', form.amount_retired);
      fd.append('description', form.description);
      files.forEach(f => fd.append('receipts', f));
      const ret = await api.post('/retirements', fd, { isForm: true });
      navigate(`/retirements/${ret.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg">
      <PageHeader eyebrow="Retirements" title="Retire expenditure" />
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</span>
            <select required value={form.project_id} onChange={e => setForm(f => ({ ...f, project_id: e.target.value, requisition_id: '' }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">Select a project&hellip;</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.title}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Against which fund request?</span>
            <select value={form.requisition_id} onChange={e => setForm(f => ({ ...f, requisition_id: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">General project expenditure (no specific requisition)</option>
              {requisitions.map(r => <option key={r.id} value={r.id}>{r.ref_no} — {r.purpose} ({r.amount})</option>)}
            </select>
            {form.project_id && requisitions.length === 0 && <p className="mt-1 text-xs text-slate-500">No disbursed fund requests found for this project yet.</p>}
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount retired (GHS)</span>
            <input required type="number" min="0.01" step="0.01" value={form.amount_retired} onChange={e => setForm(f => ({ ...f, amount_retired: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Description / accounting for expenditure</span>
            <textarea required rows={4} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Itemize what the money was spent on." className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Receipts / supporting documents</span>
            <input type="file" multiple onChange={e => setFiles(Array.from(e.target.files))} className="focus-ring mt-1.5 w-full rounded-lg border border-dashed border-ink/20 bg-forest-50/50 px-3 py-3 text-sm outline-none" />
            {files.length > 0 && <p className="mt-1 text-xs text-slate-500">{files.length} file(s) attached</p>}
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
