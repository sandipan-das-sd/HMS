import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

/**
 * Widget shell matching the design: title on the left, small "View All" action on the right.
 * `refreshing` shows a spinner + dims content while a new date range loads.
 */
export default function Card({ title, subtitle, action, refreshing = false, className, bodyClassName, children }) {
  return (
    <section className={clsx('card flex min-w-0 flex-col', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-[13px] font-semibold text-ink">{title}</h2>
            {refreshing && <Loader2 className="size-3.5 animate-spin text-brand-500" aria-label="Refreshing" />}
          </div>
          {subtitle && <span className="hidden text-[11px] text-muted sm:block">{subtitle}</span>}
          {action}
        </header>
      )}
      <div className={clsx('flex-1 px-4 pb-4 transition-opacity', refreshing && 'opacity-60', bodyClassName)}>{children}</div>
    </section>
  );
}

export function CardAction({ children = 'View All', ...props }) {
  return (
    <button type="button" className="link shrink-0" {...props}>
      {children}
    </button>
  );
}
