import { Mars, Venus } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { useGenderSplit } from '../../hooks/useDashboard';
import { formatNumber } from '../../lib/format';
import { ChangePill } from '../ui/Badge';
import Card from '../ui/Card';
import WidgetState, { Skeleton } from '../ui/WidgetState';

const MALE = '#1f5fd6';
const FEMALE = '#7c3aed';

function Row({ icon: Icon, color, label, stat }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-7 place-items-center rounded-full text-white" style={{ background: color }}>
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink">{label} <span className="font-normal text-muted">({formatNumber(stat.count)})</span></p>
        <p className="text-[10px] text-muted">
          <ChangePill value={stat.changePct} className="mr-1 px-1.5" />
          vs previous period
        </p>
      </div>
      <p className="text-sm font-bold text-ink">{stat.percentage}%</p>
    </div>
  );
}

/** "Patient Visits" in the design → gender split donut. */
export default function PatientVisits({ range }) {
  const query = useGenderSplit(range);
  return (
    <Card title="Patient Visits" refreshing={query.isPlaceholderData}>
      <WidgetState
        query={query}
        isEmpty={(d) => d.total === 0}
        skeleton={
          <div className="space-y-4">
            <Skeleton className="mx-auto size-36 rounded-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        }
      >
        {(d) => (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="relative mx-auto h-40 w-40" role="img" aria-label={`Male ${d.male.percentage}%, female ${d.female.percentage}%`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Male', value: d.male.count },
                      { name: 'Female', value: d.female.count },
                    ]}
                    dataKey="value"
                    innerRadius="74%"
                    outerRadius="100%"
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={3}
                    cornerRadius={4}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    <Cell fill={MALE} />
                    <Cell fill={FEMALE} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-[10px] text-muted">All Patients</p>
                  <p className="text-xl font-bold text-ink">{formatNumber(d.total)}</p>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <Row icon={Mars} color={MALE} label="Male" stat={d.male} />
              <Row icon={Venus} color={FEMALE} label="Female" stat={d.female} />
            </div>
          </div>
        )}
      </WidgetState>
    </Card>
  );
}
