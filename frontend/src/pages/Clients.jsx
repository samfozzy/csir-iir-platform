import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';

export default function Clients() {
  const [clients, setClients] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', client_type: 'external', contact_person: '', phone: '', email: '', address: '' });

  const load = () => api.get('/clients').then(setClients);
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/clients', form);
      setForm({ name: '', client_type: 'external', contact_person: '', phone: '', email: '', address: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Laboratory" title="Client register" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <p className="mb-3 font-display text-base font-semibold text-ink">Add a client</p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Client / organization name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <select value={form.client_type} onChange={e => setForm(f => ({ ...f, client_type: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
              <option value="external">External client</option>
              <option value="internal">Internal (CSIR project)</option>
            </select>
            <input placeholder="Contact person" value={form.contact_person} onChange={e => setForm(f => ({ ...f, contact_person: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input type="email" placeholder="Email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
            <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
              {saving ? 'Adding…' : 'Add client'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <p className="mb-3 font-display text-base font-semibold text-ink">Registered clients</p>
          {!clients ? <p className="text-sm text-slate-500">Loading&hellip;</p> : clients.length === 0 ? (
            <EmptyState title="No clients yet" detail="Add a client before registering a sample for them." />
          ) : (
            <div className="divide-y divide-ink/5">
              {clients.map(c => (
                <div key={c.id} className="py-2.5">
                  <p className="text-sm font-medium text-ink">{c.name} <span className="text-xs font-normal text-slate-500">({c.client_type})</span></p>
                  <p className="text-xs text-slate-500">{[c.contact_person, c.phone, c.email].filter(Boolean).join(' · ') || 'No contact details on file'}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
