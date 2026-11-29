import clsx from 'clsx';
import { ChevronLeft, ChevronRight, MoreVertical } from 'lucide-react';
import { forwardRef, useEffect, useState } from 'react';
import { useAppointments } from '../../hooks/useDashboard';
import { STATUS_LABELS, STATUS_TONES } from '../../lib/colors';
import { formatDateTimeRange, titleCase } from '../../lib/format';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import WidgetState, { EmptyState, ListSkeleton } from '../ui/WidgetState';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];
const PAGE_SIZE = 8;

const LatestAppointments = forwardRef(function LatestAppointments({ range }, ref) {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  // New range or filter → back to page 1
  useEffect(() => setPage(1), [range.from, range.to, status]);

  const query = useAppointments(range, { page, limit: PAGE_SIZE, status: status || undefined });
  const meta = query.data?.meta;

  return (
    <div ref={ref} className="scroll-mt-20">
      <Card
        title="Latest Appointments"
        refreshing={query.isPlaceholderData}
        bodyClassName="px-0 pb-0"
        action={
          <div className="scroll-thin -mr-1 flex gap-1 overflow-x-auto" role="tablist" aria-label="Filter by status">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={status === f.value}
                onClick={() => setStatus(f.value)}
                className={clsx(
                  'rounded-full px-2.5 py-1 text-[11px] whitespace-nowrap transition-colors',
                  status === f.value ? 'bg-brand-900 font-medium text-white' : 'text-slate-500 hover:bg-slate-100',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        <WidgetState
          query={query}
          isEmpty={(d) => d.data.length === 0}
          skeleton={<div className="px-4 pb-4"><ListSkeleton rows={6} /></div>}
          empty={<EmptyState title="No appointments found" hint={status ? 'Try another status or a wider date range.' : 'Try a wider date range.'} />}
        >
          {(d) => (
            <div className="scroll-thin overflow-x-auto px-4">
              <table className="w-full min-w-[820px]">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="th rounded-l-lg">Patient ID</th>
                    <th className="th">Patient Name</th>
                    <th className="th">Session Type</th>
                    <th className="th">Doctor Name</th>
                    <th className="th">Department</th>
                    <th className="th">Status</th>
                    <th className="th">Date &amp; Time</th>
                    <th className="th rounded-r-lg"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.data.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/60">
                      <td className="td font-medium text-slate-500">{a.patient.code}</td>
                      <td className="td">
                        <span className="flex items-center gap-2">
                          <Avatar name={a.patient.name} size={24} rounded="rounded-md" />
                          <span className="font-medium text-ink">{a.patient.name}</span>
                        </span>
                      </td>
                      <td className="td">{titleCase(a.sessionType)}</td>
                      <td className="td">
                        <span className="flex items-center gap-2">
                          <Avatar name={a.doctor.name} size={24} rounded="rounded-md" />
                          {a.doctor.name}
                        </span>
                      </td>
                      <td className="td">{a.department.name}</td>
                      <td className="td"><Badge tone={STATUS_TONES[a.status]}>{STATUS_LABELS[a.status]}</Badge></td>
                      <td className="td">{formatDateTimeRange(a.scheduledAt, a.endsAt)}</td>
                      <td className="td text-right">
                        <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Row actions">
                          <MoreVertical className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </WidgetState>

        {meta && meta.total > 0 && (
          <footer className="flex items-center justify-between border-t border-line px-4 py-3 text-[11px] text-muted">
            <span>
              Showing {(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)} of {meta.total}
            </span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn-ghost px-2 py-1 text-[11px]" disabled={meta.page <= 1 || query.isFetching} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="px-1">Page {meta.page} / {meta.totalPages}</span>
              <button type="button" className="btn-ghost px-2 py-1 text-[11px]" disabled={meta.page >= meta.totalPages || query.isFetching} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </footer>
        )}
      </Card>
    </div>
  );
});

export default LatestAppointments;
