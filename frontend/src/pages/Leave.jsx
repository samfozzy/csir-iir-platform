import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';

const TYPES = [['annual', 'Annual'], ['sick', 'Sick'], ['maternity', 'Maternity'], ['paternity', 'Paternity'], ['study', 'Study'], ['unpaid', 'Unpaid'], ['other', 'Other']];

export default function Leave() {
  const { user } = useAuth();
  const [leaves, setLeaves] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const isHR = user.role === 'hr' || user.role === 'admin';
  const [form, setForm] = useState({ leave_type: 'annual', start_date: '', end_date: '', reason: '' });

  const load = () => api.get('/leave').then(setLeaves);
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/leave', form);
      setForm({ leave_type: 'annual', start_date: '', end_date: '', reason: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function decide(id, decision) {
    await api.post(`/leave/${id}/decision`, { decision });
    await load();
  }

  return (
    <div>
      <PageHeader eyebrow="Human Resources" title={isHR ? 'Leave requests' : 'My leave'} />
      <div className="grid gap-6 lg:grid-cols-3">
        {!isHR && (
          <Card className="lg:col-span-1">
            <p className="mb-3 font-display text-base font-semibold text-ink">Request leave</p>
            <form onSubmit={handleSubmit} className="space-y-3">
              <select value={form.leave_type} onChange={e => setForm(f => ({ ...f, leave_type: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
                <input required type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              </div>
              <textarea placeholder="Reason (optional)" rows={3} value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
              {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
              <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
                {saving ? 'Submitting…' : 'Submit request'}
              </button>
            </form>
          </Card>
        )}

        <Card className={isHR ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <p className="mb-3 font-display text-base font-semibold text-ink">{isHR ? 'All requests' : 'My requests'}</p>
          {!leaves ? <p className="text-sm text-slate-500">Loading&hellip;</p> : leaves.length === 0 ? (
            <EmptyState title="No leave requests" />
          ) : (
            <div className="divide-y divide-ink/5">
              {leaves.map(l => (
                <div key={l.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    {isHR && <p className="text-sm font-medium text-ink">{l.staff_name} <span className="text-xs text-slate-500">({l.staff_role})</span></p>}
                    <p className="text-sm text-ink">{TYPES.find(t => t[0] === l.leave_type)?.[1]} leave &middot; {l.start_date} to {l.end_date}</p>
                    {l.reason && <p className="text-xs text-slate-500">{l.reason}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {isHR && l.status === 'pending' ? (
                      <>
                        <button onClick={() => decide(l.id, 'approved')} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700">Approve</button>
                        <button onClick={() => decide(l.id, 'rejected')} className="focus-ring rounded-lg bg-rust-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rust-600">Reject</button>
                      </>
                    ) : (
                      <StatusPill status={l.status === 'pending' ? 'pending_hr' : l.status === 'approved' ? 'cleared' : 'rejected'} />
                    )}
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
