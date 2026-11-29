import { CalendarDays, Check, Clock3, X } from 'lucide-react';
import { useState } from 'react';
import { errorMessage } from '../../api/client';
import { useAppointmentRequests, useDecideRequest } from '../../hooks/useDashboard';
import { deptTone } from '../../lib/colors';
import { formatDate, formatTime } from '../../lib/format';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Card, { CardAction } from '../ui/Card';
import WidgetState, { EmptyState } from '../ui/WidgetState';

export default function AppointmentRequests({ range, onViewAll }) {
  const query = useAppointmentRequests(range);
  const decide = useDecideRequest();
  const [error, setError] = useState(null);

  const act = (id, status) => {
    setError(null);
    decide.mutate({ id, status }, { onError: (e) => setError(errorMessage(e)) });
  };

  return (
    <Card
      title="Appointment Request"
      refreshing={query.isPlaceholderData || decide.isPending}
      action={<CardAction onClick={onViewAll}>All Appointments</CardAction>}
    >
      {error && <p className="mb-2 rounded-md bg-red-50 px-2 py-1 text-[11px] text-red-600">{error}</p>}
      <WidgetState
        query={query}
        isEmpty={(d) => d.data.length === 0}
        empty={<EmptyState title="No pending requests" hint="New appointment requests in this period will show up here." />}
      >
        {(d) => (
          <ul className="divide-y divide-line">
            {d.data.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <Avatar name={a.patient.name} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink">{a.patient.name}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-[10px] text-muted">
                    <span className="flex items-center gap-1"><CalendarDays className="size-3" />{formatDate(a.scheduledAt)}</span>
                    <span className="flex items-center gap-1"><Clock3 className="size-3" />{formatTime(a.scheduledAt)}</span>
                  </p>
                </div>
                <Badge tone={deptTone(a.department.name)} className="hidden sm:inline-flex">{a.department.name}</Badge>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    title="Reject request"
                    aria-label={`Reject request from ${a.patient.name}`}
                    disabled={decide.isPending}
                    onClick={() => act(a.id, 'CANCELLED')}
                    className="grid size-6 place-items-center rounded-full border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                  >
                    <X className="size-3" />
                  </button>
                  <button
                    type="button"
                    title="Approve request"
                    aria-label={`Approve request from ${a.patient.name}`}
                    disabled={decide.isPending}
                    onClick={() => act(a.id, 'SCHEDULED')}
                    className="grid size-6 place-items-center rounded-full border border-slate-200 text-slate-400 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                  >
                    <Check className="size-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </WidgetState>
    </Card>
  );
}
