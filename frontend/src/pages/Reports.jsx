import { useState } from 'react';
import { api } from '../api.js';
import { Card, PageHeader } from '../components/Card.jsx';

export default function Reports() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true); setError('');
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      await api.download(`/reports/gifmis-export?${params.toString()}`, `gifmis-export-${from || 'all'}-to-${to || 'all'}.csv`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader eyebrow="Financial reports" title="GIFMIS reconciliation export" />
      <Card>
        <p className="mb-4 text-sm text-slate-500">
          This platform doesn't have live API access to GIFMIS, so it can't post transactions there directly.
          Instead, this export lists every fund disbursement and vendor payment in the period you choose, in a
          column layout that matches GIFMIS transaction fields — ready for Accounts to upload or reconcile manually.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">From</span>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">To</span>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className="focus-ring mt-1.5 w-full rounded-lg border border-ink/15 px-3 py-2.5 text-sm outline-none" />
          </label>
        </div>
        {error && <p className="mt-3 rounded-lg bg-rust-100 px-3 py-2 text-sm text-rust-600">{error}</p>}
        <button onClick={download} disabled={busy} className="focus-ring mt-5 w-full rounded-lg bg-forest-600 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60">
          {busy ? 'Preparing…' : 'Download CSV'}
        </button>
      </Card>
    </div>
  );
}
