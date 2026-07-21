import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { PageHeader, Card } from '../components/Card.jsx';

export default function NewSample() {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ client_id: '', project_id: '', description: '', matrix: '' });

  useEffect(() => {
    api.get('/clients').then(setClients);
    api.get('/projects').then(setProjects);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const sample = await api.post('/samples', { ...form, client_id: Number(form.client_id), project_id: form.project_id ? Number(form.project_id) : undefined });
      navigate(`/samples/${sample.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg">
      <PageHeader eyebrow="Laboratory" title="Register a sample" />
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Client</span>
            <select required value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">Select a client&hellip;</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {clients.length === 0 && <p className="mt-1 text-xs text-slate-500">No clients yet — add one on the Lab Clients page first.</p>}
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Related project (optional)</span>
            <select value={form.project_id} onChange={e => setForm(f => ({ ...f, project_id: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">None</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.title}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sample description</span>
            <textarea required rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="e.g. Borehole water sample, Tamale site" className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Matrix (optional)</span>
            <input value={form.matrix} onChange={e => setForm(f => ({ ...f, matrix: e.target.value }))} placeholder="e.g. Water, Soil, Food, Metal alloy" className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Registering…' : 'Register sample'}
          </button>
        </form>
      </Card>
    </div>
  );
}
