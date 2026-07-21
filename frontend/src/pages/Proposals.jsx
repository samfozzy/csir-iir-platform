import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Money from '../components/Money.jsx';

export default function Proposals() {
  const { user } = useAuth();
  const [proposals, setProposals] = useState(null);

  useEffect(() => { api.get('/proposals').then(setProposals).catch(() => setProposals([])); }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Research & Grants"
        title={user.role === 'project_lead' ? 'My proposals' : 'Grant proposals'}
        action={user.role === 'project_lead' && (
          <Link to="/proposals/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + Draft proposal
          </Link>
        )}
      />
      {!proposals ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : proposals.length === 0 ? (
        <EmptyState title="No proposals yet" detail="Draft a proposal to start the endorsement and submission process." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {proposals.map(p => (
              <Link key={p.id} to={`/proposals/${p.id}`} className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 hover:bg-forest-50">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-slate-500">{p.ref_no}</span>
                  <p className="truncate font-medium text-ink">{p.title}</p>
                  <p className="truncate text-xs text-slate-500">{p.funder_target || 'No funder specified'} &middot; {p.lead_name}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  {p.amount_requested != null && <Money amount={p.amount_requested} currency={p.currency} className="text-sm font-semibold text-ink" />}
                  <StatusPill status={p.status} />
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
