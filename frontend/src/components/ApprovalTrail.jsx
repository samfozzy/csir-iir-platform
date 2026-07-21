const STAGE_LABELS = {
  director: 'Director',
  accountant: 'Accountant',
  cashier: 'Cashier',
  auditor: 'Auditor',
  registry: 'Registry',
  hr: 'Human Resources',
};

function fmt(dt) {
  if (!dt) return '';
  return new Date(dt.replace(' ', 'T') + 'Z').toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/**
 * chain: ordered array of stage keys, e.g. ['director','accountant','cashier']
 * trail: approval_actions rows already made (stage, actor_name, decision, comment, created_at)
 * currentStage: the stage still pending (null if fully resolved)
 * status: overall status string, used to detect 'rejected' / terminal states
 * finalNote: optional extra row to render after the chain completes (e.g. disbursement details)
 */
export default function ApprovalTrail({ chain, trail, currentStage, status, finalNote }) {
  const byStage = Object.fromEntries(trail.map(t => [t.stage, t]));
  const rejected = status === 'rejected';
  const rejectedAt = rejected ? trail[trail.length - 1] : null;

  return (
    <div className="relative pl-1">
      {chain.map((stage, i) => {
        const action = byStage[stage];
        const isRejectedHere = rejected && rejectedAt && rejectedAt.stage === stage;
        const isDone = !!action && action.decision === 'approved';
        const isPending = !action && !rejected && stage === currentStage;
        const isFuture = !action && !isPending;
        const isLast = i === chain.length - 1;

        let dotClass = 'border-2 border-slate-500/30 bg-paper';
        let icon = null;
        if (isDone) { dotClass = 'bg-forest-600 border-forest-600'; icon = <CheckIcon />; }
        else if (isRejectedHere) { dotClass = 'bg-rust-500 border-rust-500'; icon = <CrossIcon />; }
        else if (isPending) { dotClass = 'bg-ochre-100 border-2 border-ochre-400'; icon = <ClockIcon />; }

        return (
          <div key={stage} className="relative flex gap-4 pb-8 last:pb-0">
            {!isLast && (
              <span className={`absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-px ${isDone ? 'bg-forest-600' : 'bg-slate-500/20'}`} />
            )}
            <div className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${dotClass}`}>
              {icon}
            </div>
            <div className="flex-1 pt-0.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-display text-[15px] font-semibold text-ink">{STAGE_LABELS[stage] || stage}</p>
                {action && <span className="font-mono text-[11px] text-slate-500">{fmt(action.created_at)}</span>}
              </div>
              {action ? (
                <>
                  <p className="text-sm text-slate-500">{action.actor_name} &middot; {action.decision === 'approved' ? 'Approved' : 'Rejected'}</p>
                  {action.comment && <p className="mt-1 rounded-md bg-forest-50 px-3 py-1.5 text-sm text-ink/80">&ldquo;{action.comment}&rdquo;</p>}
                </>
              ) : isPending ? (
                <p className="text-sm text-ochre-600">Awaiting decision</p>
              ) : (
                <p className="text-sm text-slate-500/60">Not yet reached</p>
              )}
            </div>
          </div>
        );
      })}
      {finalNote && !rejected && (
        <div className="relative flex gap-4">
          <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-600 border-forest-600">
            <CheckIcon />
          </div>
          <div className="flex-1 pt-0.5">
            <p className="font-display text-[15px] font-semibold text-ink">{finalNote.title}</p>
            <p className="text-sm text-slate-500">{finalNote.detail}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function CheckIcon() {
  return <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 4.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function CrossIcon() {
  return <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M4 4L12 12M12 4L4 12" stroke="white" strokeWidth="2" strokeLinecap="round" /></svg>;
}
function ClockIcon() {
  return <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="#a87b1e" strokeWidth="1.5" /><path d="M8 5V8L10 9.5" stroke="#a87b1e" strokeWidth="1.5" strokeLinecap="round" /></svg>;
}
