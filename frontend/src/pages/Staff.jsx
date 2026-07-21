import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, Card } from '../components/Card.jsx';
import { ROLE_LABELS } from '../context/AuthContext.jsx';

const ROLES = Object.keys(ROLE_LABELS);

export default function Staff() {
  const { user } = useAuth();
  const [users, setUsers] = useState(null);
  const [institutes, setInstitutes] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetInfo, setResetInfo] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'project_lead', department: '', position: '', staff_id: '', institute_id: '' });

  const load = () => api.get('/users?include_inactive=1').then(setUsers);
  useEffect(() => {
    load();
    if (user.role === 'admin') api.get('/institutes').then(setInstitutes).catch(() => {});
  }, [user.role]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/auth/register', { ...form, institute_id: form.institute_id ? Number(form.institute_id) : undefined });
      setForm({ name: '', email: '', password: '', role: 'project_lead', department: '', position: '', staff_id: '', institute_id: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(u, active) {
    await api.patch(`/users/${u.id}/${active ? 'reactivate' : 'deactivate'}`);
    await load();
  }

  async function resetPassword(u) {
    const res = await api.post(`/users/${u.id}/reset-password`);
    setResetInfo({ name: u.name, password: res.temporary_password });
  }

  return (
    <div>
      <PageHeader eyebrow="Human Resources" title="Staff accounts" />

      {resetInfo && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <p className="text-sm text-ink">
            Temporary password for <strong>{resetInfo.name}</strong>: <span className="font-mono font-semibold">{resetInfo.password}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Relay this to them directly — it won't be shown again. They'll be required to set a new password on next login.</p>
          <button onClick={() => setResetInfo(null)} className="focus-ring mt-2 text-xs font-semibold text-forest-600 hover:underline">Dismiss</button>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <p className="mb-3 font-display text-base font-semibold text-ink">Create a staff account</p>
          <form onSubmit={handleSubmit} className="space-y-3">
            {user.role === 'admin' && (
              <select required value={form.institute_id} onChange={e => setForm(f => ({ ...f, institute_id: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
                <option value="">Select institute&hellip;</option>
                {institutes.map(i => <option key={i.id} value={i.id}>{i.code} — {i.name}</option>)}
              </select>
            )}
            <input required placeholder="Full name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input required type="email" placeholder="Institute email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input required type="text" placeholder="Temporary password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
              {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
            <input placeholder="Position (optional)" value={form.position} onChange={e => setForm(f => ({ ...f, position: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Department (optional)" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            <input placeholder="Staff ID (optional)" value={form.staff_id} onChange={e => setForm(f => ({ ...f, staff_id: e.target.value }))} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
            {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
            <button disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
              {saving ? 'Creating…' : 'Create account'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <p className="mb-3 font-display text-base font-semibold text-ink">All staff</p>
          {!users ? <p className="text-sm text-slate-500">Loading&hellip;</p> : (
            <div className="divide-y divide-ink/5">
              {users.map(u => (
                <div key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-medium ${u.active ? 'text-ink' : 'text-slate-400 line-through'}`}>{u.name}</p>
                    <p className="truncate text-xs text-slate-500">{u.email} · {ROLE_LABELS[u.role]}{u.position ? ` · ${u.position}` : ''}{u.department ? ` · ${u.department}` : ''}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {u.active && (
                      <button onClick={() => resetPassword(u)} className="focus-ring rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-forest-50 hover:text-forest-600">
                        Reset password
                      </button>
                    )}
                    <button onClick={() => toggle(u, !u.active)} className={`focus-ring rounded-lg border px-3 py-1.5 text-xs font-semibold ${u.active ? 'border-ink/15 text-slate-500 hover:bg-rust-100 hover:text-rust-600' : 'border-forest-400/40 text-forest-600 hover:bg-forest-50'}`}>
                      {u.active ? 'Deactivate' : 'Reactivate'}
                    </button>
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
