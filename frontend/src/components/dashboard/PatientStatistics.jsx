import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { usePatientStats } from '../../hooks/useDashboard';
import { formatNumber, formatShortDate } from '../../lib/format';
import Card from '../ui/Card';
import WidgetState, { ChartSkeleton } from '../ui/WidgetState';

const NEW = '#1f5fd6';
const OLD = '#bfd3f2';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[11px] shadow-lg">
      <p className="mb-1 font-semibold text-ink">{formatShortDate(p.date)}</p>
      <p className="flex items-center gap-1.5 text-slate-600"><span className="size-2 rounded-full" style={{ background: NEW }} />New: {p.newPatients}</p>
      <p className="flex items-center gap-1.5 text-slate-600"><span className="size-2 rounded-full" style={{ background: OLD }} />Old: {p.oldPatients}</p>
    </div>
  );
}

export default function PatientStatistics({ range }) {
  const query = usePatientStats(range);
  return (
    <Card title="Patients Statistics" refreshing={query.isPlaceholderData}>
      <WidgetState query={query} skeleton={<ChartSkeleton height={240} />} isEmpty={(d) => d.totalPatients === 0}>
        {(d) => (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <p className="text-slate-600">
                Total No of Patients : <span className="font-semibold text-ink">{formatNumber(d.totalPatients)}</span>
                <span className="ml-2 text-muted">({d.totalNewPatients} new · {d.totalOldPatients} returning)</span>
              </p>
              <div className="flex items-center gap-3 text-slate-500">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: NEW }} />New Patients</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: OLD }} />Old Patients</span>
              </div>
            </div>
            <div className="h-[230px]" role="img" aria-label="Day-wise new versus old patients bar chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.days} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barCategoryGap="25%">
                  <CartesianGrid vertical={false} stroke="#eef1f6" />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10, fill: '#8a93a6' }} axisLine={false} tickLine={false} minTickGap={12} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#8a93a6' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f5f7fb' }} />
                  <Bar dataKey="newPatients" stackId="p" fill={NEW} maxBarSize={16} />
                  <Bar dataKey="oldPatients" stackId="p" fill={OLD} radius={[4, 4, 0, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </WidgetState>
    </Card>
  );
}
