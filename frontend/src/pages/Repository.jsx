import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';

const TYPES = [['report', 'Report'], ['publication', 'Publication'], ['thesis', 'Thesis'], ['dataset', 'Dataset'], ['policy_brief', 'Policy Brief'], ['other', 'Other']];

export default function Repository() {
  const { user } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const canModerate = ['information_officer', 'registry', 'admin'].includes(user.role);
  const [form, setForm] = useState({ title: '', item_type: 'report', authors: '', abstract: '', keywords: '', year: '' });
  const [file, setFile] = useState(null);

  const load = () => api.get('/repository').then(setItems);
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      await api.post('/repository', fd, { isForm: true });
      setForm({ title: '', item_type: 'report', authors: '', abstract: '', keywords: '', year: '' });
      setFile(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleVisibility(item) {
    await api.patch(`/repository/${item.id}`, { visibility: item.visibility === 'public' ? 'internal' : 'public' });
    await load();
  }

  return (
    <div>
      <PageHeader eyebrow="Knowledge Repository" title="Institutional repository" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <p className="mb-3 font-display text-base font-semibold text-ink">Deposit an item</p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <select value={form.item_type} onChange={e => setForm(f => ({ ...f, item_type: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <input placeholder="Authors" value={form.authors} onChange={e => setForm(f => ({ ...f, authors: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input type="number" placeholder="Year" value={form.year} onChange={e => setForm(f => ({ ...f, year: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <textarea rows={3} placeholder="Abstract" value={form.abstract} onChange={e => setForm(f => ({ ...f, abstract: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Keywords, comma separated" value={form.keywords} onChange={e => setForm(f => ({ ...f, keywords: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input type="file" onChange={e => setFile(e.target.files[0])} className="focus-ring w-full rounded-lg border border-dashed border-ink/20 bg-forest-50/50 px-3 py-2 text-sm outline-none" />
            {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
            <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
              {saving ? 'Depositing…' : 'Deposit'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <p className="mb-3 font-display text-base font-semibold text-ink">All items</p>
          {!items ? <p className="text-sm text-slate-500">Loading&hellip;</p> : items.length === 0 ? (
            <EmptyState title="Nothing deposited yet" />
          ) : (
            <div className="divide-y divide-ink/5">
              {items.map(item => (
                <div key={item.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.authors}{item.year ? ` · ${item.year}` : ''} &middot; {item.uploaded_by_name}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.file_path && (
                        <button onClick={() => api.download(`/repository/${item.id}/file`, item.file_name)} className="focus-ring text-xs font-semibold text-forest-600 hover:underline">Download</button>
                      )}
                      {canModerate ? (
                        <button onClick={() => toggleVisibility(item)} className={`focus-ring rounded-full px-2.5 py-1 text-xs font-semibold ${item.visibility === 'public' ? 'bg-forest-100 text-forest-700 hover:bg-rust-100 hover:text-rust-600' : 'bg-slate-100 text-slate-600 hover:bg-forest-100 hover:text-forest-700'}`}>
                          {item.visibility === 'public' ? 'Public — make internal' : 'Internal — publish'}
                        </button>
                      ) : (
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.visibility === 'public' ? 'bg-forest-100 text-forest-700' : 'bg-slate-100 text-slate-600'}`}>{item.visibility}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
