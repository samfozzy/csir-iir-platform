import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';

const CATEGORY_LABELS = {
  patent: 'Patent', utility_model: 'Utility Model', trademark: 'Trademark',
  copyright: 'Copyright', trade_secret: 'Trade Secret', know_how: 'Know-How',
};

export default function Innovations() {
  const [items, setItems] = useState(null);

  useEffect(() => { api.get('/innovations').then(setItems).catch(() => setItems([])); }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Research & Grants"
        title="Innovations & IP registry"
        action={
          <Link to="/innovations/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + Disclose innovation
          </Link>
        }
      />
      {!items ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : items.length === 0 ? (
        <EmptyState title="Nothing disclosed yet" detail="Any staff member can disclose an invention or innovation arising from their work." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {items.map(i => (
              <Link key={i.id} to={`/innovations/${i.id}`} className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 hover:bg-forest-50">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-slate-500">{i.ref_no}</span>
                  <p className="truncate font-medium text-ink">{i.title}</p>
                  <p className="truncate text-xs text-slate-500">{CATEGORY_LABELS[i.category]} &middot; {i.submitted_by_name}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusPill status={i.filing_status} />
                  <StatusPill status={i.commercialization_status} />
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
