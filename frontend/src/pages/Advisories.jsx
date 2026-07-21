import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';

const CATEGORIES = [
  ['crop', 'Crop'], ['livestock', 'Livestock'], ['soil', 'Soil'], ['weather', 'Weather'],
  ['pest_alert', 'Pest Alert'], ['market', 'Market'], ['general', 'General'],
];

export default function Advisories() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: 'general' });

  const load = () => api.get('/extension/advisories').then(setItems);
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/extension/advisories', form);
      setForm({ title: '', content: '', category: 'general' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(item) {
    await api.post(`/extension/advisories/${item.id}/${item.status === 'published' ? 'unpublish' : 'publish'}`);
    await load();
  }

  return (
    <div>
      <PageHeader eyebrow="Extension Services" title="Advisory bulletins" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <p className="mb-3 font-display text-base font-semibold text-ink">Write a bulletin</p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
              {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <textarea required rows={6} placeholder="Advisory content — what farmers/industry need to know and do" value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
            <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save as draft'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <p className="mb-3 font-display text-base font-semibold text-ink">All bulletins</p>
          {!items ? <p className="text-sm text-slate-500">Loading&hellip;</p> : items.length === 0 ? (
            <EmptyState title="No bulletins yet" />
          ) : (
            <div className="divide-y divide-ink/5">
              {items.map(item => (
                <div key={item.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.category.replace('_', ' ')}</p>
                    </div>
                    <button
                      onClick={() => togglePublish(item)}
                      className={`focus-ring shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === 'published' ? 'bg-forest-100 text-forest-700 hover:bg-rust-100 hover:text-rust-600' : 'bg-slate-100 text-slate-600 hover:bg-forest-100 hover:text-forest-700'}`}
                    >
                      {item.status === 'published' ? 'Published — unpublish' : 'Draft — publish'}
                    </button>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
