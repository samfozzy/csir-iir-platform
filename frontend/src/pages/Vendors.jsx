import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';

export default function Vendors() {
  const [vendors, setVendors] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', contact_person: '', phone: '', email: '', tin: '', category: '' });

  const load = () => api.get('/vendors').then(setVendors);
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/vendors', form);
      setForm({ name: '', contact_person: '', phone: '', email: '', tin: '', category: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Procurement" title="Vendor register" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <p className="mb-3 font-display text-base font-semibold text-ink">Add a vendor</p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Company name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Contact person" value={form.contact_person} onChange={e => setForm(f => ({ ...f, contact_person: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input type="email" placeholder="Email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="TIN" value={form.tin} onChange={e => setForm(f => ({ ...f, tin: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Category (e.g. lab equipment)" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
            <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
              {saving ? 'Adding…' : 'Add vendor'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <p className="mb-3 font-display text-base font-semibold text-ink">Registered vendors</p>
          {!vendors ? <p className="text-sm text-slate-500">Loading&hellip;</p> : vendors.length === 0 ? (
            <EmptyState title="No vendors yet" detail="Add a vendor before raising a purchase order against them." />
          ) : (
            <div className="divide-y divide-ink/5">
              {vendors.map(v => (
                <div key={v.id} className="py-2.5">
                  <p className="text-sm font-medium text-ink">{v.name}</p>
                  <p className="text-xs text-slate-500">{[v.contact_person, v.phone, v.email, v.category].filter(Boolean).join(' · ') || 'No contact details on file'}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
