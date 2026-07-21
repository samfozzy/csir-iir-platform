import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Money from '../components/Money.jsx';

export default function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState(null);
  const canLogProject = ['registry', 'hr', 'admin', 'project_lead'].includes(user.role);

  useEffect(() => { api.get('/projects').then(setProjects).catch(() => setProjects([])); }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Projects"
        title={user.role === 'project_lead' ? 'My projects' : 'Institute projects'}
        action={canLogProject && (
          <Link to="/projects/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + Log new project
          </Link>
        )}
      />
      {!projects ? (
        <p className="text-sm text-slate-500">Loading&hellip;</p>
      ) : projects.length === 0 ? (
        <EmptyState title="No projects logged yet" detail="Won projects are entered here once funds have landed." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map(p => (
            <Link key={p.id} to={`/projects/${p.id}`} className="focus-ring block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-xs text-slate-500">{p.code}</span>
                    <p className="mt-0.5 truncate font-display text-base font-semibold text-ink">{p.title}</p>
                  </div>
                  <StatusPill status={p.status} />
                </div>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-slate-500">{p.funder || 'No funder specified'}</span>
                  <Money amount={p.total_budget} className="font-semibold text-ink" />
                </div>
                <div className="mt-3 flex gap-4 border-t border-ink/5 pt-3 text-xs text-slate-500">
                  <span>Lead: {p.project_lead_name}</span>
                  <span>Director: {p.director_name}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
