import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';

export default function Closures() {
  const [closures, setClosures] = useState(null);
  useEffect(() => { api.get('/closures').then(setClosures).catch(() => setClosures([])); }, []);

  return (
    <div>
      <PageHeader eyebrow="Project closures" title="Closure requests" />
      {!closures ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : closures.length === 0 ? (
        <EmptyState title="No closure requests" detail="These appear once a Project Lead submits a final report." />
      ) : (
        <Card>
          <div className="divide-y divide-ink/5">
            {closures.map(c => (
              <Link key={c.id} to={`/closures/${c.id}`} className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 hover:bg-forest-50">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-slate-500">{c.project?.code}</span>
                  <p className="truncate font-medium text-ink">{c.project?.title}</p>
                </div>
                <StatusPill status={c.status} />
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
