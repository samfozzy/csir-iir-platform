import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, Card } from '../components/Card.jsx';

export default function NewProject() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [institutes, setInstitutes] = useState([]);
  const [leads, setLeads] = useState([]);
  const [directors, setDirectors] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    institute_id: '', code: '', title: '', project_lead_id: '', director_id: '', funder: '', total_budget: '', currency: 'GHS', start_date: '', end_date: '',
  });

  useEffect(() => {
    if (user.role === 'admin') api.get('/institutes').then(setInstitutes).catch(() => {});
    api.get('/users?role=project_lead').then(setLeads).catch(() => {});
    api.get('/users?role=director').then(setDirectors).catch(() => {});
  }, [user.role]);

  function set(field, value) { setForm(f => ({ ...f, [field]: value })); }

  const scopedLeads = user.role === 'admin' && form.institute_id ? leads.filter(u => u.institute_id === Number(form.institute_id)) : leads;
  const scopedDirectors = user.role === 'admin' && form.institute_id ? directors.filter(u => u.institute_id === Number(form.institute_id)) : directors;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const project = await api.post('/projects', {
        ...form,
        institute_id: form.institute_id ? Number(form.institute_id) : undefined,
        total_budget: Number(form.total_budget), project_lead_id: Number(form.project_lead_id), director_id: Number(form.director_id),
      });
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader eyebrow="Projects" title="Log a won project" />
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          {user.role === 'admin' && (
            <Field label="Institute">
              <select required value={form.institute_id} onChange={e => set('institute_id', e.target.value)} className={inputClass}>
                <option value="">Select&hellip;</option>
                {institutes.map(i => <option key={i.id} value={i.id}>{i.code} — {i.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Project code">
            <input required value={form.code} onChange={e => set('code', e.target.value)} placeholder="e.g. PWALUGU-SOLAR-P2" className={inputClass} />
          </Field>
          <Field label="Project title">
            <input required value={form.title} onChange={e => set('title', e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Project Lead">
              <select required value={form.project_lead_id} onChange={e => set('project_lead_id', e.target.value)} className={inputClass}>
                <option value="">Select&hellip;</option>
                {scopedLeads.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </Field>
            <Field label="Director">
              <select required value={form.director_id} onChange={e => set('director_id', e.target.value)} className={inputClass}>
                <option value="">Select&hellip;</option>
                {scopedDirectors.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Funder">
            <input value={form.funder} onChange={e => set('funder', e.target.value)} placeholder="e.g. VRA, AfDB, SGCI" className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Total budget (GHS)">
              <input required type="number" min="0" step="0.01" value={form.total_budget} onChange={e => set('total_budget', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Currency">
              <select value={form.currency} onChange={e => set('currency', e.target.value)} className={inputClass}>
                <option value="GHS">GHS</option>
                <option value="USD">USD</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start date"><input type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)} className={inputClass} /></Field>
            <Field label="End date"><input type="date" value={form.end_date} onChange={e => set('end_date', e.target.value)} className={inputClass} /></Field>
          </div>

          {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Saving…' : 'Log project'}
          </button>
        </form>
      </Card>
    </div>
  );
}

const inputClass = 'focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none';

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      {children}
    </label>
  );
}
