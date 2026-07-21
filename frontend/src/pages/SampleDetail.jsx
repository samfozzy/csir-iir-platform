import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';

export default function SampleDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [sample, setSample] = useState(null);
  const [analysts, setAnalysts] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const canAddTest = ['registry', 'lab_analyst', 'quality_manager', 'admin'].includes(user.role);
  const canIssueCert = user.role === 'quality_manager' || user.role === 'admin';

  const load = () => api.get(`/samples/${id}`).then(setSample);
  useEffect(() => {
    load();
    if (canAddTest) api.get('/users?role=lab_analyst').then(setAnalysts).catch(() => {});
  }, [id]);

  if (!sample) return <p className="text-sm text-slate-500">Loading&hellip;</p>;

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={sample.sample_no} title={sample.description} action={<StatusPill status={sample.status} />} />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Client</p><p className="mt-1 text-sm font-medium text-ink">{sample.client?.name}</p></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Matrix</p><p className="mt-1 text-sm font-medium text-ink">{sample.matrix || '—'}</p></Card>
        <Card className="!p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date received</p><p className="mt-1 text-sm font-medium text-ink">{sample.date_received}</p></Card>
      </div>

      {error && <p className="mb-4 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}

      {sample.certificate ? (
        <Card className="mb-5 border-forest-400/30 bg-forest-50">
          <div className="flex items-center justify-between">
            <p className="text-sm text-ink">Certificate <strong>{sample.certificate.certificate_no}</strong> issued.</p>
            <button
              onClick={() => api.download(`/samples/${sample.id}/certificate/download`, `${sample.certificate.certificate_no}.pdf`)}
              className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700"
            >
              Download PDF
            </button>
          </div>
        </Card>
      ) : canIssueCert && sample.status === 'completed' && (
        <Card className="mb-5 border-ochre-400/40 bg-ochre-100/30">
          <div className="flex items-center justify-between">
            <p className="text-sm text-ink">All tests reviewed. Ready to issue the certificate of analysis.</p>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true); setError('');
                try { await api.post(`/samples/${sample.id}/certificate`); await load(); }
                catch (err) { setError(err.message); } finally { setBusy(false); }
              }}
              className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60"
            >
              Issue certificate
            </button>
          </div>
        </Card>
      )}

      <div className="space-y-4">
        {sample.test_requests.map(tr => (
          <TestRequestCard key={tr.id} tr={tr} sampleId={sample.id} user={user} onChange={load} />
        ))}
      </div>

      {canAddTest && sample.status !== 'certified' && (
        <NewTestRequestForm sampleId={sample.id} analysts={analysts} onChange={load} />
      )}
    </div>
  );
}

function TestRequestCard({ tr, sampleId, user, onChange }) {
  const [rows, setRows] = useState([{ parameter: '', result_value: '', unit: '' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');

  const isMyTest = user.role === 'lab_analyst' && tr.assigned_to === user.id;
  const canEnterResults = isMyTest && ['pending', 'in_progress'].includes(tr.status);
  const canReview = (user.role === 'quality_manager' || user.role === 'admin') && tr.status === 'awaiting_review';

  function updateRow(i, field, value) {
    setRows(rs => rs.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
  }

  async function saveResults(submit) {
    setBusy(true); setError('');
    try {
      const validRows = rows.filter(r => r.parameter && r.result_value);
      await api.post(`/samples/test-requests/${tr.id}/results`, { results: validRows, submit });
      await onChange();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function review(decision) {
    setBusy(true); setError('');
    try {
      await api.post(`/samples/test-requests/${tr.id}/review`, { decision, comment: comment || undefined });
      await onChange();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-base font-semibold text-ink">{tr.test_name}</p>
          {tr.method_reference && <p className="text-xs text-slate-500">{tr.method_reference}</p>}
          <p className="mt-1 text-xs text-slate-500">Analyst: {tr.assigned_to_name || 'Unassigned'}</p>
        </div>
        <StatusPill status={tr.status} />
      </div>

      {tr.results.length > 0 && (
        <div className="mt-3 divide-y divide-ink/5 border-t border-ink/5 pt-2">
          {tr.results.map(r => (
            <div key={r.id} className="flex justify-between py-1.5 text-sm">
              <span className="text-slate-500">{r.parameter}</span>
              <span className="font-mono text-ink">{r.result_value}{r.unit ? ` ${r.unit}` : ''}</span>
            </div>
          ))}
        </div>
      )}
      {tr.review_comment && <p className="mt-2 rounded-md bg-forest-50 px-3 py-1.5 text-sm text-ink/80">&ldquo;{tr.review_comment}&rdquo;</p>}

      {canEnterResults && (
        <div className="mt-4 border-t border-ink/5 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Enter results</p>
          {rows.map((r, i) => (
            <div key={i} className="mb-2 grid grid-cols-3 gap-2">
              <input placeholder="Parameter" value={r.parameter} onChange={e => updateRow(i, 'parameter', e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
              <input placeholder="Value" value={r.result_value} onChange={e => updateRow(i, 'result_value', e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
              <input placeholder="Unit" value={r.unit} onChange={e => updateRow(i, 'unit', e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-2 py-1.5 text-sm outline-none" />
            </div>
          ))}
          <button onClick={() => setRows(rs => [...rs, { parameter: '', result_value: '', unit: '' }])} className="focus-ring text-xs font-semibold text-forest-600 hover:underline">+ Add another parameter</button>
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => saveResults(false)} className="focus-ring rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-forest-50 disabled:opacity-60">Save draft</button>
            <button disabled={busy} onClick={() => saveResults(true)} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Submit for review</button>
          </div>
        </div>
      )}

      {canReview && (
        <div className="mt-4 border-t border-ink/5 pt-4">
          <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Review comment (optional)" rows={2} className="focus-ring w-full rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
          <div className="mt-2 flex gap-2">
            <button disabled={busy} onClick={() => review('approved')} className="focus-ring rounded-lg bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-700 disabled:opacity-60">Approve results</button>
            <button disabled={busy} onClick={() => review('rejected')} className="focus-ring rounded-lg bg-rust-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rust-600 disabled:opacity-60">Send back</button>
          </div>
        </div>
      )}

      {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
    </Card>
  );
}

function NewTestRequestForm({ sampleId, analysts, onChange }) {
  const [testName, setTestName] = useState('');
  const [methodRef, setMethodRef] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.post(`/samples/${sampleId}/test-requests`, { test_name: testName, method_reference: methodRef || undefined, assigned_to: assignedTo ? Number(assignedTo) : undefined });
      setTestName(''); setMethodRef(''); setAssignedTo('');
      await onChange();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <Card className="mt-4 border-dashed">
      <p className="mb-2 font-display text-sm font-semibold text-ink">Add a test</p>
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-3">
        <input required placeholder="Test name" value={testName} onChange={e => setTestName(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none sm:col-span-1" />
        <input placeholder="Method reference" value={methodRef} onChange={e => setMethodRef(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none" />
        <select value={assignedTo} onChange={e => setAssignedTo(e.target.value)} className="focus-ring rounded-lg border border-ink/15 px-3 py-2 text-sm outline-none">
          <option value="">Assign later</option>
          {analysts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button disabled={busy} className="focus-ring rounded-lg bg-forest-600 px-3 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60 sm:col-span-3">
          {busy ? 'Adding…' : 'Add test'}
        </button>
      </form>
      {error && <p className="mt-2 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
    </Card>
  );
}
