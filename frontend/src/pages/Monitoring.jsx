import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';

const TYPES = [['water_quality', 'Water Quality'], ['weather', 'Weather'], ['soil', 'Soil'], ['forest_cover', 'Forest Cover'], ['air_quality', 'Air Quality'], ['other', 'Other']];

export default function Monitoring() {
  const { user } = useAuth();
  const [stations, setStations] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [detail, setDetail] = useState(null);
  const [deviceKey, setDeviceKey] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const canRegister = ['registry', 'information_officer', 'admin'].includes(user.role);
  const canSeeKey = ['registry', 'admin'].includes(user.role);
  const [form, setForm] = useState({ station_code: '', name: '', station_type: 'water_quality', latitude: '', longitude: '', location_name: '' });
  const [readingForm, setReadingForm] = useState({ parameter: '', value: '', unit: '' });

  const load = () => api.get('/monitoring/stations').then(setStations);
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (canSeeKey && user.institute_id) {
      api.get(`/institutes/${user.institute_id}/device-key`).then(setDeviceKey).catch(() => {});
    }
  }, [user.institute_id]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/monitoring/stations', { ...form, latitude: form.latitude ? Number(form.latitude) : undefined, longitude: form.longitude ? Number(form.longitude) : undefined });
      setForm({ station_code: '', name: '', station_type: 'water_quality', latitude: '', longitude: '', location_name: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function openStation(s) {
    if (expanded === s.id) { setExpanded(null); return; }
    setExpanded(s.id);
    const d = await api.get(`/monitoring/stations/${s.id}`);
    setDetail(d);
  }

  async function addReading(stationId) {
    if (!readingForm.parameter || !readingForm.value) return;
    await api.post(`/monitoring/stations/${stationId}/readings`, { ...readingForm, value: Number(readingForm.value) });
    setReadingForm({ parameter: '', value: '', unit: '' });
    const d = await api.get(`/monitoring/stations/${stationId}`);
    setDetail(d);
  }

  return (
    <div>
      <PageHeader eyebrow="Environmental Monitoring" title="Monitoring stations" />

      {canSeeKey && deviceKey && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Device API key (for field sensors)</p>
          <p className="mt-1 font-mono text-sm text-ink">{deviceKey.device_api_key}</p>
          <p className="mt-1 text-xs text-slate-500">Sensors POST to <code>/api/monitoring/ingest</code> with header <code>X-Device-Key</code> set to this value.</p>
        </Card>
      )}

      <div className={`grid gap-6 ${canRegister ? 'lg:grid-cols-3' : ''}`}>
        {canRegister && (
          <Card className="lg:col-span-1">
            <p className="mb-3 font-display text-base font-semibold text-ink">Register a station</p>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input required placeholder="Station code (e.g. IIR-WQ-01)" value={form.station_code} onChange={e => setForm(f => ({ ...f, station_code: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <input required placeholder="Station name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <select value={form.station_type} onChange={e => setForm(f => ({ ...f, station_type: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input placeholder="Location name" value={form.location_name} onChange={e => setForm(f => ({ ...f, location_name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Latitude" value={form.latitude} onChange={e => setForm(f => ({ ...f, latitude: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
                <input placeholder="Longitude" value={form.longitude} onChange={e => setForm(f => ({ ...f, longitude: e.target.value }))} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              </div>
              {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
              <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
                {saving ? 'Registering…' : 'Register station'}
              </button>
            </form>
          </Card>
        )}

        <Card className={canRegister ? 'lg:col-span-2' : ''}>
          <p className="mb-3 font-display text-base font-semibold text-ink">Stations</p>
          {!stations ? <p className="text-sm text-slate-500">Loading&hellip;</p> : stations.length === 0 ? (
            <EmptyState title="No stations yet" />
          ) : (
            <div className="divide-y divide-ink/5">
              {stations.map(s => (
                <div key={s.id} className="py-2.5">
                  <button onClick={() => openStation(s)} className="focus-ring flex w-full items-center justify-between gap-3 text-left">
                    <div>
                      <span className="font-mono text-xs text-slate-500">{s.station_code}</span>
                      <p className="text-sm font-medium text-ink">{s.name}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-forest-100 px-2.5 py-1 text-xs font-semibold text-forest-700">{TYPES.find(t => t[0] === s.station_type)?.[1]}</span>
                  </button>
                  {expanded === s.id && detail && (
                    <div className="mt-2 rounded-lg bg-forest-50 p-3">
                      {detail.readings.length === 0 ? <p className="text-sm text-slate-500">No readings yet.</p> : (
                        <div className="mb-3 divide-y divide-ink/5">
                          {detail.readings.slice(0, 10).map(r => (
                            <div key={r.id} className="flex justify-between py-1 text-sm">
                              <span className="text-slate-500">{r.parameter} {r.source === 'device' && <span className="text-[10px] uppercase text-ochre-600">device</span>}</span>
                              <span className="font-mono text-ink">{r.value}{r.unit ? ` ${r.unit}` : ''}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input placeholder="Parameter" value={readingForm.parameter} onChange={e => setReadingForm(f => ({ ...f, parameter: e.target.value }))} className="focus-ring w-1/3 rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
                        <input placeholder="Value" value={readingForm.value} onChange={e => setReadingForm(f => ({ ...f, value: e.target.value }))} className="focus-ring w-1/4 rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
                        <input placeholder="Unit" value={readingForm.unit} onChange={e => setReadingForm(f => ({ ...f, unit: e.target.value }))} className="focus-ring w-1/4 rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
                        <button onClick={() => addReading(s.id)} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700">Log</button>
                      </div>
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
