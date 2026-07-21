import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import EntityRow from '../components/EntityRow.jsx';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending_director', label: 'Awaiting Director' },
  { key: 'pending_accountant', label: 'Awaiting Accountant' },
  { key: 'pending_auditor', label: 'Awaiting Auditor' },
  { key: 'cleared', label: 'Cleared' },
  { key: 'rejected', label: 'Rejected' },
];

export default function Retirements() {
  const { user } = useAuth();
  const [rets, setRets] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => { api.get('/retirements').then(setRets).catch(() => setRets([])); }, []);

  const filtered = rets ? (filter === 'all' ? rets : rets.filter(r => r.status === filter)) : [];

  return (
    <div>
      <PageHeader
        eyebrow="Retirements"
        title={user.role === 'project_lead' ? 'My retirements' : 'Expenditure retirements'}
        action={user.role === 'project_lead' && (
          <Link to="/retirements/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + Retire funds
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

      {!rets ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing here" detail="No retirements match this filter." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {filtered.map(r => (
              <EntityRow key={r.id} to={`/retirements/${r.id}`} refNo={r.ref_no} title={r.description} subtitle={r.project?.title} amount={r.amount_retired} status={r.status} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
