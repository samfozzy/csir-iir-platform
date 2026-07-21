import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'registered', label: 'Registered' },
  { key: 'in_testing', label: 'In Testing' },
  { key: 'completed', label: 'Completed' },
  { key: 'certified', label: 'Certified' },
];

export default function Samples() {
  const { user } = useAuth();
  const [samples, setSamples] = useState(null);
  const [filter, setFilter] = useState('all');
  const canRegister = ['registry', 'lab_analyst', 'quality_manager', 'admin'].includes(user.role);

  useEffect(() => { api.get('/samples').then(setSamples).catch(() => setSamples([])); }, []);

  const filtered = samples ? (filter === 'all' ? samples : samples.filter(s => s.status === filter)) : [];

  return (
    <div>
      <PageHeader
        eyebrow="Laboratory"
        title="Samples"
        action={canRegister && (
          <Link to="/samples/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + Register sample
          </Link>
        )}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)} className={`focus-ring rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${filter === f.key ? 'bg-forest-600 text-white' : 'bg-white text-slate-500 border border-ink/10 hover:bg-forest-50'}`}>
            {f.label}
          </button>
        ))}
      </div>

      {!samples ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : filtered.length === 0 ? (
        <EmptyState title="No samples" detail="No samples match this filter." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {filtered.map(s => (
              <Link key={s.id} to={`/samples/${s.id}`} className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 hover:bg-forest-50">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-slate-500">{s.sample_no}</span>
                  <p className="truncate font-medium text-ink">{s.description}</p>
                  <p className="truncate text-xs text-slate-500">{s.client?.name} &middot; {s.test_requests.length} test{s.test_requests.length === 1 ? '' : 's'}</p>
                </div>
                <StatusPill status={s.status} />
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
