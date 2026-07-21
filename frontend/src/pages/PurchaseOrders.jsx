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
  { key: 'pending_cashier', label: 'Awaiting Payment' },
  { key: 'paid', label: 'Paid' },
  { key: 'rejected', label: 'Rejected' },
];

export default function PurchaseOrders() {
  const { user } = useAuth();
  const [pos, setPos] = useState(null);
  const [filter, setFilter] = useState('all');
  const canRaise = ['project_lead', 'registry'].includes(user.role);

  useEffect(() => { api.get('/purchase-orders').then(setPos).catch(() => setPos([])); }, []);

  const filtered = pos ? (filter === 'all' ? pos : pos.filter(p => p.status === filter)) : [];

  return (
    <div>
      <PageHeader
        eyebrow="Procurement"
        title="Purchase orders"
        action={canRaise && (
          <Link to="/purchase-orders/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + Raise purchase order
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

      {!pos ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing here" detail="No purchase orders match this filter." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {filtered.map(p => (
              <EntityRow key={p.id} to={`/purchase-orders/${p.id}`} refNo={p.ref_no} title={p.description} subtitle={`${p.project?.title} · ${p.vendor?.name}`} amount={p.amount} status={p.status} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
