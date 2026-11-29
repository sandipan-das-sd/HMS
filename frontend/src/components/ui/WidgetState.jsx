import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import { errorMessage } from '../../api/client';

export function Skeleton({ className = '', ...props }) {
  return <div className={`skeleton rounded-md ${className}`} {...props} />;
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-2.5 w-2/5" />
            <Skeleton className="h-2 w-3/5" />
          </div>
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 220 }) {
  return (
    <div className="flex items-end gap-2" style={{ height }} aria-busy="true" aria-label="Loading chart">
      {[55, 35, 70, 45, 90, 40, 65, 50, 80, 30].map((h, i) => (
        <Skeleton key={i} className="flex-1 rounded-t-md" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({ title = 'No data for this period', hint = 'Try a wider date range.', compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-6' : 'py-10'}`}>
      <div className="mb-2 grid size-10 place-items-center rounded-full bg-slate-100 text-slate-400">
        <Inbox className="size-5" />
      </div>
      <p className="text-xs font-medium text-slate-600">{title}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry, compact = false }) {
  return (
    <div role="alert" className={`flex flex-col items-center justify-center text-center ${compact ? 'py-6' : 'py-10'}`}>
      <div className="mb-2 grid size-10 place-items-center rounded-full bg-red-50 text-red-500">
        <AlertTriangle className="size-5" />
      </div>
      <p className="text-xs font-medium text-slate-700">Couldn’t load this widget</p>
      <p className="mt-0.5 max-w-[260px] text-[11px] text-muted">{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-ghost mt-2 px-2.5 py-1 text-xs">
          <RotateCw className="size-3" /> Retry
        </button>
      )}
    </div>
  );
}

/**
 * Renders loading / error / empty / content for a react-query result.
 *   <WidgetState query={q} isEmpty={(d) => !d.data.length} skeleton={<ListSkeleton/>}>
 *     {(data) => ...}
 *   </WidgetState>
 */
export default function WidgetState({ query, isEmpty, skeleton = <ListSkeleton />, empty, compact, children }) {
  if (query.isPending) return skeleton;
  if (query.isError && !query.data) return <ErrorState error={query.error} onRetry={() => query.refetch()} compact={compact} />;
  if (isEmpty?.(query.data)) return empty ?? <EmptyState compact={compact} />;
  return children(query.data);
}
