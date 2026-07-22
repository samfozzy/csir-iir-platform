import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api.js';
import { Card, EmptyState, PageHeader } from '../components/Card.jsx';
import EntityRow from '../components/EntityRow.jsx';
import Money from '../components/Money.jsx';
import QuickRequisitionAction from '../components/QuickRequisitionAction.jsx';

export default function Dashboard() {
  const { user, institute } = useAuth();
  const [reqs, setReqs] = useState(null);
  const [rets, setRets] = useState(null);
  const [closures, setClosures] = useState(null);
  const [pos, setPos] = useState(null);
  const [projects, setProjects] = useState(null);
  const [leave, setLeave] = useState(null);
  const [samples, setSamples] = useState(null);
  const [proposals, setProposals] = useState(null);
  const [farmerQueries, setFarmerQueries] = useState(null);
  const [repositoryItems, setRepositoryItems] = useState(null);

  const needsSamples = ['lab_analyst', 'quality_manager'].includes(user.role);
  const needsProposals = user.role === 'registry';
  const needsFarmerQueries = user.role === 'extension_officer';
  const needsRepository = user.role === 'information_officer';

  useEffect(() => {
    api.get('/requisitions').then(setReqs).catch(() => setReqs([]));
    api.get('/retirements').then(setRets).catch(() => setRets([]));
    api.get('/closures').then(setClosures).catch(() => setClosures([]));
    api.get('/purchase-orders').then(setPos).catch(() => setPos([]));
    api.get('/projects').then(setProjects).catch(() => setProjects([]));
    if (user.role === 'hr' || user.role === 'admin') api.get('/leave').then(setLeave).catch(() => setLeave([]));
    if (needsSamples) api.get('/samples').then(setSamples).catch(() => setSamples([]));
    if (needsProposals) api.get('/proposals').then(setProposals).catch(() => setProposals([]));
    if (needsFarmerQueries) api.get('/extension/queries').then(setFarmerQueries).catch(() => setFarmerQueries([]));
    if (needsRepository) api.get('/repository').then(setRepositoryItems).catch(() => setRepositoryItems([]));
  }, [user.role]);

  const loading = !reqs || !rets || !closures || !pos || !projects
    || (['hr', 'admin'].includes(user.role) && !leave)
    || (needsSamples && !samples)
    || (needsProposals && !proposals)
    || (needsFarmerQueries && !farmerQueries)
    || (needsRepository && !repositoryItems);
  if (loading) return <p className="text-sm text-slate-500">Loading your dashboard&hellip;</p>;

  const reloadReqs = () => api.get('/requisitions').then(setReqs);

  const role = user.role;
  const myQueueReqs = reqs.filter(r => r.current_stage === role && !['disbursed', 'completed', 'rejected'].includes(r.status));
  const myQueuePOs = pos.filter(p => p.current_stage === role && !['paid', 'rejected'].includes(p.status));
  const myQueueRets = rets.filter(r => r.current_stage === role && !['cleared', 'rejected'].includes(r.status));
  const myQueueClosures = closures.filter(c => c.current_stage === role && !['closed', 'rejected'].includes(c.status));
  const readyToDisburse = role === 'cashier' ? reqs.filter(r => r.status === 'pending_cashier') : [];
  const readyToPay = role === 'cashier' ? pos.filter(p => p.status === 'pending_cashier') : [];
  const pendingLeave = (role === 'hr' || role === 'admin') ? leave.filter(l => l.status === 'pending') : [];

  // Lab Analyst: tests assigned to them, or unassigned and up for grabs, not yet submitted for review.
  const myTestRequests = needsSamples && role === 'lab_analyst'
    ? samples.flatMap(s => s.test_requests.map(tr => ({ ...tr, sample: s })))
        .filter(tr => (tr.assigned_to === user.id || !tr.assigned_to) && !['awaiting_review', 'reviewed', 'rejected'].includes(tr.status))
    : [];
  // Quality Manager: results submitted by an analyst, awaiting their sign-off.
  const myReviewQueue = needsSamples && role === 'quality_manager'
    ? samples.flatMap(s => s.test_requests.map(tr => ({ ...tr, sample: s }))).filter(tr => tr.status === 'awaiting_review')
    : [];
  // Registry: a funder decision needs recording, or an awarded proposal still needs converting to a project.
  const myProposalsQueue = needsProposals ? proposals.filter(p => ['submitted', 'awarded'].includes(p.status)) : [];
  // Extension Officer: farmer/industry queries not yet answered.
  const myFarmerQueries = needsFarmerQueries ? farmerQueries.filter(q => q.status !== 'answered') : [];
  // Information Officer: deposits still sitting at "internal" visibility, awaiting the public-release check.
  const myRepositoryQueue = needsRepository ? repositoryItems.filter(r => r.visibility === 'internal') : [];

  const isProjectLead = role === 'project_lead';
  const totalQueueCount = myQueueReqs.length + myQueuePOs.length + myQueueRets.length + myQueueClosures.length + pendingLeave.length
    + myTestRequests.length + myReviewQueue.length + myProposalsQueue.length + myFarmerQueries.length + myRepositoryQueue.length;

  return (
    <div>
      <PageHeader
        eyebrow={institute ? institute.name : 'Council-wide'}
        title={isProjectLead ? `Welcome, ${user.name.split(' ')[0]}` : `Your approval queue`}
        action={isProjectLead && (
          <Link to="/requisitions/new" className="focus-ring rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700">
            + New fund request
          </Link>
        )}
      />

      {isProjectLead ? (
        <ProjectLeadDashboard projects={projects} reqs={reqs} rets={rets} pos={pos} closures={closures} />
      ) : (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <Card className="!p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Awaiting your action</p>
              <p className="mt-1 font-display text-3xl font-semibold text-ochre-600">{totalQueueCount + readyToDisburse.length + readyToPay.length}</p>
            </Card>
            <Card className="!p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fund requests in this institute</p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">{reqs.length}</p>
            </Card>
            <Card className="!p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Disbursed / completed</p>
              <p className="mt-1 font-display text-3xl font-semibold text-forest-600">{reqs.filter(r => ['disbursed', 'completed'].includes(r.status)).length}</p>
            </Card>
          </div>

          {totalQueueCount === 0 && !readyToDisburse.length && !readyToPay.length && (
            <EmptyState title="Nothing waiting on you" detail="You're all caught up. New items will appear here as they reach your stage." />
          )}

          {role === 'cashier' && (readyToDisburse.length > 0 || readyToPay.length > 0) && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Ready for payment</p>
              <div className="divide-y divide-ink/5">
                {readyToDisburse.map(r => (
                  <QuickRequisitionAction key={`r${r.id}`} req={r} role={role} onChange={reloadReqs} />
                ))}
                {readyToPay.map(p => (
                  <EntityRow key={`p${p.id}`} to={`/purchase-orders/${p.id}`} refNo={p.ref_no} title={p.description} subtitle={p.vendor?.name} amount={p.amount} status={p.status} />
                ))}
              </div>
            </Card>
          )}

          {myQueueReqs.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Fund requests awaiting your decision</p>
              <div className="divide-y divide-ink/5">
                {myQueueReqs.map(r => (
                  <QuickRequisitionAction key={r.id} req={r} role={role} onChange={reloadReqs} />
                ))}
              </div>
            </Card>
          )}

          {myQueuePOs.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Purchase orders awaiting your decision</p>
              <div className="divide-y divide-ink/5">
                {myQueuePOs.map(p => (
                  <EntityRow key={p.id} to={`/purchase-orders/${p.id}`} refNo={p.ref_no} title={p.description} subtitle={`${p.project?.title} · ${p.vendor?.name}`} amount={p.amount} status={p.status} />
                ))}
              </div>
            </Card>
          )}

          {myQueueRets.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Retirements awaiting your decision</p>
              <div className="divide-y divide-ink/5">
                {myQueueRets.map(r => (
                  <EntityRow key={r.id} to={`/retirements/${r.id}`} refNo={r.ref_no} title={r.description} subtitle={r.project?.title} amount={r.amount_retired} status={r.status} />
                ))}
              </div>
            </Card>
          )}

          {myQueueClosures.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Project closures awaiting your sign-off</p>
              <div className="divide-y divide-ink/5">
                {myQueueClosures.map(c => (
                  <EntityRow key={c.id} to={`/closures/${c.id}`} refNo={`CLOSE-${c.id}`} title={c.project?.title} subtitle={c.project?.code} status={c.status} />
                ))}
              </div>
            </Card>
          )}

          {pendingLeave.length > 0 && (
            <Card>
              <p className="mb-2 font-display text-base font-semibold text-ink">Leave requests awaiting your decision</p>
              <div className="divide-y divide-ink/5">
                {pendingLeave.map(l => (
                  <Link key={l.id} to="/leave" className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 hover:bg-forest-50">
                    <p className="text-sm text-ink">{l.staff_name} &middot; {l.leave_type} leave &middot; {l.start_date} to {l.end_date}</p>
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {myTestRequests.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Tests assigned to you</p>
              <div className="divide-y divide-ink/5">
                {myTestRequests.map(tr => (
                  <EntityRow key={tr.id} to={`/samples/${tr.sample.id}`} refNo={tr.sample.sample_no} title={tr.test_name} subtitle={tr.sample.description} status={tr.status} />
                ))}
              </div>
            </Card>
          )}

          {myReviewQueue.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Test results awaiting your review</p>
              <div className="divide-y divide-ink/5">
                {myReviewQueue.map(tr => (
                  <EntityRow key={tr.id} to={`/samples/${tr.sample.id}`} refNo={tr.sample.sample_no} title={tr.test_name} subtitle={`${tr.sample.description} · entered by ${tr.assigned_to_name || 'an analyst'}`} status={tr.status} />
                ))}
              </div>
            </Card>
          )}

          {myProposalsQueue.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Proposals awaiting registry action</p>
              <div className="divide-y divide-ink/5">
                {myProposalsQueue.map(p => (
                  <EntityRow
                    key={p.id}
                    to={`/proposals/${p.id}`}
                    refNo={p.ref_no || `PROP-${p.id}`}
                    title={p.title}
                    subtitle={p.status === 'submitted' ? "Funder decision needs recording" : "Awarded — needs converting to a project"}
                    status={p.status}
                  />
                ))}
              </div>
            </Card>
          )}

          {myFarmerQueries.length > 0 && (
            <Card className="mb-5">
              <p className="mb-2 font-display text-base font-semibold text-ink">Farmer &amp; industry queries needing a response</p>
              <div className="divide-y divide-ink/5">
                {myFarmerQueries.map(q => (
                  <EntityRow key={q.id} to="/ext/queries" refNo={q.ref_no} title={q.question} subtitle={`${q.farmer_name} · ${q.category}`} status={q.status} />
                ))}
              </div>
            </Card>
          )}

          {myRepositoryQueue.length > 0 && (
            <Card>
              <p className="mb-2 font-display text-base font-semibold text-ink">Repository deposits awaiting the public-release check</p>
              <div className="divide-y divide-ink/5">
                {myRepositoryQueue.map(r => (
                  <EntityRow key={r.id} to="/ext/repository" refNo={r.item_type} title={r.title} subtitle={`Deposited by ${r.uploaded_by_name}`} status={r.visibility} />
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function ProjectLeadDashboard({ projects, reqs, rets, pos, closures }) {
  const active = projects.filter(p => p.status === 'active');
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active projects</p>
        <p className="mt-1 font-display text-3xl font-semibold text-forest-600">{active.length}</p>
      </Card>
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fund requests &amp; POs in flight</p>
        <p className="mt-1 font-display text-3xl font-semibold text-ochre-600">
          {reqs.filter(r => !['disbursed', 'completed', 'rejected'].includes(r.status)).length + pos.filter(p => !['paid', 'rejected'].includes(p.status)).length}
        </p>
      </Card>
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Retirements pending clearance</p>
        <p className="mt-1 font-display text-3xl font-semibold text-ochre-600">{rets.filter(r => !['cleared', 'rejected'].includes(r.status)).length}</p>
      </Card>

      <Card className="md:col-span-3">
        <p className="mb-2 font-display text-base font-semibold text-ink">Your projects</p>
        {projects.length === 0 ? (
          <EmptyState title="No projects yet" detail="Once Registry logs a won project against your name, it will appear here." />
        ) : (
          <div className="divide-y divide-ink/5">
            {projects.map(p => (
              <Link key={p.id} to={`/projects/${p.id}`} className="focus-ring flex items-center justify-between gap-4 rounded-xl px-3 py-3 hover:bg-forest-50">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-slate-500">{p.code}</span>
                  <p className="truncate font-medium text-ink">{p.title}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Money amount={p.total_budget} className="text-sm text-slate-500" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="md:col-span-3">
        <p className="mb-2 font-display text-base font-semibold text-ink">Recent activity</p>
        <div className="divide-y divide-ink/5">
          {reqs.slice(0, 5).map(r => (
            <EntityRow key={`r${r.id}`} to={`/requisitions/${r.id}`} refNo={r.ref_no} title={r.purpose} subtitle={r.project?.title} amount={r.amount} status={r.status} />
          ))}
          {reqs.length === 0 && <p className="py-4 text-sm text-slate-500">No fund requests filed yet.</p>}
        </div>
      </Card>

      {closures.length > 0 && (
        <Card className="md:col-span-3">
          <p className="mb-2 font-display text-base font-semibold text-ink">Closures</p>
          <div className="divide-y divide-ink/5">
            {closures.map(c => (
              <EntityRow key={c.id} to={`/closures/${c.id}`} refNo={`CLOSE-${c.id}`} title={c.project?.title} status={c.status} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
