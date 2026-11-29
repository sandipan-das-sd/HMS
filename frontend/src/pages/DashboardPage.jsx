import { useRef } from 'react';
import { useAuth } from '../auth/AuthContext';
import AppointmentRequests from '../components/dashboard/AppointmentRequests';
import DoctorsList from '../components/dashboard/DoctorsList';
import KpiCards from '../components/dashboard/KpiCards';
import LatestAppointments from '../components/dashboard/LatestAppointments';
import PatientRecords from '../components/dashboard/PatientRecords';
import PatientReports from '../components/dashboard/PatientReports';
import PatientStatistics from '../components/dashboard/PatientStatistics';
import PatientVisits from '../components/dashboard/PatientVisits';
import TopDepartments from '../components/dashboard/TopDepartments';
import DateRangePicker from '../components/ui/DateRangePicker';
import { useSummary } from '../hooks/useDashboard';
import { useDateRange } from '../hooks/useDateRange';

export default function DashboardPage() {
  const { user } = useAuth();
  const { range, setRange } = useDateRange();
  const summary = useSummary(range);
  const appointmentsRef = useRef(null);
  const todayVisits = summary.data?.todayVisits;
  const firstName = user?.name?.split(' ').slice(-1)[0] ?? 'Admin';

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-ink">Welcome, {firstName}</h1>
          <p className="text-[11px] text-muted">
            {todayVisits === undefined ? ' ' : `Today you have ${todayVisits} visit${todayVisits === 1 ? '' : 's'} · ${user?.hospital?.name}`}
          </p>
        </div>
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <KpiCards query={summary} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <AppointmentRequests range={range} onViewAll={() => appointmentsRef.current?.scrollIntoView({ behavior: 'smooth' })} />
        </div>
        <div className="lg:col-span-7"><PatientStatistics range={range} /></div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <PatientReports range={range} />
        <PatientVisits range={range} />
        <div className="md:col-span-2 xl:col-span-1"><DoctorsList range={range} /></div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5"><TopDepartments range={range} /></div>
        <div className="lg:col-span-7"><PatientRecords range={range} /></div>
      </div>

      <LatestAppointments ref={appointmentsRef} range={range} />
    </div>
  );
}
