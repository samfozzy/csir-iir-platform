import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { PageHeader, Card } from '../components/Card.jsx';

export default function NewClosure() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(params.get('project') || '');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get('/projects').then(ps => setProjects(ps.filter(p => p.status === 'active'))); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!file) { setError('Please attach the final project report.'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('project_id', projectId);
      fd.append('report', file);
      const closure = await api.post('/closures', fd, { isForm: true });
      navigate(`/closures/${closure.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg">
      <PageHeader eyebrow="Project closure" title="Request project closure" />
      <Card>
        <p className="mb-4 text-sm text-slate-500">
          Closure requires all fund requests to be disbursed-and-retired first. Once you upload the final report,
          the request goes to Director, Accountant, Auditor, Registry and HR in turn for sign-off.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project</span>
            <select required value={projectId} onChange={e => setProjectId(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none">
              <option value="">Select a project&hellip;</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.title}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Final project report</span>
            <input required type="file" onChange={e => setFile(e.target.files[0])} className="focus-ring mt-1.5 w-full rounded-lg border border-dashed border-ink/20 bg-forest-50/50 px-3 py-3 text-sm outline-none" />
          </label>

          {error && <p className="rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

          <button type="submit" disabled={saving} className="focus-ring w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
            {saving ? 'Submitting…' : 'Submit for closure sign-off'}
          </button>
        </form>
      </Card>
    </div>
  );
}
