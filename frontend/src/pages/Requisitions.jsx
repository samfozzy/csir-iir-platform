import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import EntityRow from '../components/EntityRow.jsx';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'In Progress' },
  { key: 'pending_cashier', label: 'Awaiting Cashier' },
  { key: 'disbursed', label: 'Disbursed' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
];

export default function Requisitions() {
  const { user } = useAuth();
  const [reqs, setReqs] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => { api.get('/requisitions').then(setReqs).catch(() => setReqs([])); }, []);

  const filtered = reqs ? (filter === 'all' ? reqs : reqs.filter(r => r.status === filter)) : [];

  return (
    <div>
      <PageHeader
        eyebrow="Fund requests"
        title={user.role === 'project_lead' ? 'My fund requests' : 'Fund requests'}
        action={user.role === 'project_lead' && (
          <Link to="/requisitions/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + New fund request
          </Link>
        )}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(f => (
          <button
            key={f.key} onClick={() => setFilter(f.key)}
            className={`focus-ring rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${filter === f.key ? 'bg-forest-600 text-white' : 'bg-white text-slate-500 border border-ink/10 hover:bg-forest-50'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!reqs ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing here" detail="No fund requests match this filter." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {filtered.map(r => (
              <EntityRow key={r.id} to={`/requisitions/${r.id}`} refNo={r.ref_no} title={r.purpose} subtitle={`${r.project?.title} · ${r.requester_name}${r.route_selected ? ' · ' + r.route_label : ''} · with ${r.current_stage_label}`} amount={r.amount} status={r.status} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
