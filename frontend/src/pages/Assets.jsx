import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import Money from '../components/Money.jsx';

const STATUS_STYLE = {
  in_use: 'bg-forest-100 text-forest-700',
  under_maintenance: 'bg-ochre-100 text-ochre-600',
  disposed: 'bg-rust-100 text-rust-600',
};

export default function Assets() {
  const { user } = useAuth();
  const [assets, setAssets] = useState(null);
  const [dueSoon, setDueSoon] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [calibratingId, setCalibratingId] = useState(null);
  const [calDate, setCalDate] = useState('');
  const [calRef, setCalRef] = useState('');
  const canRegister = ['hr', 'registry', 'admin'].includes(user.role);
  const canCalibrate = ['lab_analyst', 'quality_manager', 'registry', 'admin'].includes(user.role);
  const [form, setForm] = useState({ name: '', category: '', serial_no: '', purchase_amount: '', purchase_date: '', location: '' });

  const load = () => {
    api.get('/assets').then(setAssets);
    api.get('/assets/alerts/due-for-calibration').then(setDueSoon).catch(() => setDueSoon([]));
  };
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/assets', { ...form, purchase_amount: form.purchase_amount ? Number(form.purchase_amount) : null });
      setForm({ name: '', category: '', serial_no: '', purchase_amount: '', purchase_date: '', location: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(asset, status) {
    await api.patch(`/assets/${asset.id}`, { status });
    await load();
  }

  async function markLabEquipment(asset) {
    await api.patch(`/assets/${asset.id}`, { is_lab_equipment: true, calibration_interval_months: 12 });
    await load();
  }

  async function logCalibration(asset) {
    if (!calDate) return;
    await api.post(`/assets/${asset.id}/calibrate`, { calibration_date: calDate, certificate_ref: calRef || undefined });
    setCalibratingId(null); setCalDate(''); setCalRef('');
    await load();
  }

  return (
    <div>
      <PageHeader eyebrow="Institute operations" title="Fixed asset register" />

      {dueSoon.length > 0 && (
        <Card className="mb-5 border-rust-500/30 bg-rust-100/40">
          <p className="mb-2 font-display text-base font-semibold text-rust-600">Calibration due within 30 days</p>
          <div className="divide-y divide-ink/5">
            {dueSoon.map(a => (
              <div key={a.id} className="flex justify-between py-1.5 text-sm">
                <span className="text-ink">{a.asset_no} &middot; {a.name}</span>
                <span className="font-mono text-rust-600">{a.next_calibration_due}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className={`grid gap-6 ${canRegister ? 'lg:grid-cols-3' : ''}`}>
        {canRegister && (
          <Card className="lg:col-span-1">
            <p className="mb-3 font-display text-base font-semibold text-ink">Register an asset manually</p>
            <p className="mb-3 text-xs text-slate-500">Equipment purchased through a procurement purchase order is added here automatically once received — use this form only for donations or legacy equipment.</p>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input required placeholder="Asset name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <input required placeholder="Category (e.g. equipment, vehicle)" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <input placeholder="Serial number" value={form.serial_no} onChange={e => setForm(f => ({ ...f, serial_no: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <input type="number" placeholder="Value (GHS)" value={form.purchase_amount} onChange={e => setForm(f => ({ ...f, purchase_amount: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <input type="date" value={form.purchase_date} onChange={e => setForm(f => ({ ...f, purchase_date: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <input placeholder="Location" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
              <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
                {saving ? 'Registering…' : 'Register asset'}
              </button>
            </form>
          </Card>
        )}

        <Card className={canRegister ? 'lg:col-span-2' : ''}>
          <p className="mb-3 font-display text-base font-semibold text-ink">Register</p>
          {!assets ? <p className="text-sm text-slate-500">Loading&hellip;</p> : assets.length === 0 ? (
            <EmptyState title="No assets registered yet" detail="Assets appear here once purchased equipment is received, or are added manually." />
          ) : (
            <div className="divide-y divide-ink/5">
              {assets.map(a => (
                <div key={a.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono text-xs text-slate-500">{a.asset_no}</span>
                      <p className="truncate text-sm font-medium text-ink">{a.name}</p>
                      <p className="truncate text-xs text-slate-500">{[a.category, a.location, a.custodian_name].filter(Boolean).join(' · ')}</p>
                      {a.is_lab_equipment ? (
                        <p className="mt-0.5 text-xs text-slate-500">
                          Calibration: {a.last_calibration_date ? `last ${a.last_calibration_date}, next due ${a.next_calibration_due}` : 'not yet calibrated'}
                        </p>
                      ) : canCalibrate ? (
                        <button onClick={() => markLabEquipment(a)} className="focus-ring mt-0.5 text-xs font-semibold text-forest-600 hover:underline">Mark as lab equipment</button>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {a.purchase_amount != null && <Money amount={a.purchase_amount} className="text-sm text-slate-500" />}
                      {canRegister ? (
                        <select value={a.status} onChange={e => updateStatus(a, e.target.value)} className={`focus-ring rounded-full border-0 px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[a.status]}`}>
                          <option value="in_use">In use</option>
                          <option value="under_maintenance">Under maintenance</option>
                          <option value="disposed">Disposed</option>
                        </select>
                      ) : (
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[a.status]}`}>{a.status.replace('_', ' ')}</span>
                      )}
                      {a.is_lab_equipment && canCalibrate && (
                        <button onClick={() => setCalibratingId(calibratingId === a.id ? null : a.id)} className="focus-ring rounded-lg border border-ink/15 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-forest-50">
                          Log calibration
                        </button>
                      )}
                    </div>
                  </div>
                  {calibratingId === a.id && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-forest-50 p-2">
                      <input type="date" value={calDate} onChange={e => setCalDate(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-2 py-1 text-sm outline-none" />
                      <input placeholder="Certificate ref (optional)" value={calRef} onChange={e => setCalRef(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-2 py-1 text-sm outline-none" />
                      <button onClick={() => logCalibration(a)} className="focus-ring rounded-lg bg-forest-600 px-3 py-1 text-xs font-semibold text-white hover:bg-forest-700">Save</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
