import { useState } from 'react';
import { useDoctors } from '../../hooks/useDashboard';
import { AVAILABILITY } from '../../lib/colors';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Card, { CardAction } from '../ui/Card';
import WidgetState, { EmptyState } from '../ui/WidgetState';

export default function DoctorsList({ range }) {
  const [expanded, setExpanded] = useState(false);
  const query = useDoctors(range, expanded ? 50 : 5);

  return (
    <Card
      title="Doctors"
      refreshing={query.isPlaceholderData}
      action={<CardAction onClick={() => setExpanded((e) => !e)}>{expanded ? 'Show less' : 'View All'}</CardAction>}
    >
      <WidgetState query={query} isEmpty={(d) => d.data.length === 0} empty={<EmptyState title="No doctors found" hint={null} />}>
        {(d) => (
          <ul className={`space-y-2.5 ${expanded ? 'scroll-thin max-h-[300px] overflow-y-auto pr-1' : ''}`}>
            {d.data.map((doc) => {
              const a = AVAILABILITY[doc.availability] ?? AVAILABILITY.AVAILABLE;
              return (
                <li key={doc.id} className="flex items-center gap-3">
                  <Avatar name={doc.name} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink">{doc.name}</p>
                    <p className="truncate text-[10px] text-muted">
                      {doc.department.name} · {doc.shiftStart}–{doc.shiftEnd}
                      {doc.appointmentsInRange > 0 && ` · ${doc.appointmentsInRange} appts`}
                    </p>
                  </div>
                  <Badge tone={a.tone}>{a.label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </WidgetState>
    </Card>
  );
}
