import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { PageHeader, Card } from '../components/Card.jsx';

const CATEGORIES = [
  ['equipment', 'Equipment'],
  ['materials_supplies', 'Materials & Supplies'],
  ['works', 'Works'],
  ['consultancy', 'Consultancy'],
  ['utilities', 'Utilities'],
  ['travel', 'Travel'],
  ['personnel_allowances', 'Personnel & Allowances'],
  ['other', 'Other'],
];

export default function NewPurchaseOrder() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    project_id: params.get('project') || '', vendor_id: '', amount: '', category: 'equipment', description: '', is_capital_asset: true,
  });

  useEffect(() => {
    api.get('/projects').then(ps => setProjects(ps.filter(p => p.status === 'active')));
    api.get('/vendors').then(setVendors);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const po = await api.post('/purchase-orders', { ...form, project_id: Number(form.project_id), vendor_id: Number(form.vendor_id), amount: Number(form.amount) });
      navigate(`/purchase-orders/${po.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg">
      <PageHeader eyebrow="Procurement" title="Raise a purchase order" />
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</span>
            <select required value={form.project_id} onChange={e => setForm(f => ({ ...f, project_id: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">Select a project&hellip;</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.title}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vendor</span>
            <select required value={form.vendor_id} onChange={e => setForm(f => ({ ...f, vendor_id: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">Select a vendor&hellip;</option>
              {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            {vendors.length === 0 && <p className="mt-1 text-xs text-slate-500">No vendors yet — add one on the Vendors page first.</p>}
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
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">What's being purchased</span>
            <textarea required rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={form.is_capital_asset} onChange={e => setForm(f => ({ ...f, is_capital_asset: e.target.checked }))} className="h-4 w-4 rounded border-ink/30" />
            This is equipment that should be added to the fixed asset register once received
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
