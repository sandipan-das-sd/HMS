import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboardApi } from '../api/endpoints';

/**
 * Every widget's query key includes the date range, so changing the range
 * refetches every widget. `keepPreviousData` keeps the old numbers visible
 * (dimmed) while the new range loads instead of flashing skeletons.
 */
const rangeQuery = (name, fn, range, extra) => ({
  queryKey: ['dashboard', name, range.from, range.to, extra ?? null],
  queryFn: fn,
  placeholderData: keepPreviousData,
});

export const useSummary = (range) => useQuery(rangeQuery('summary', () => dashboardApi.summary(range), range));
export const usePatientStats = (range) => useQuery(rangeQuery('patient-stats', () => dashboardApi.patientStats(range), range));
export const useGenderSplit = (range) => useQuery(rangeQuery('gender-split', () => dashboardApi.genderSplit(range), range));
export const useTopDepartments = (range) =>
  useQuery(rangeQuery('top-departments', () => dashboardApi.topDepartments(range), range));
export const useAppointmentRequests = (range) =>
  useQuery(rangeQuery('appointment-requests', () => dashboardApi.appointmentRequests(range, 5), range));
export const usePatientReports = (range) =>
  useQuery(rangeQuery('patient-reports', () => dashboardApi.patientReports(range, 5), range));
export const usePatientRecords = (range) =>
  useQuery(rangeQuery('patient-records', () => dashboardApi.patientRecords(range, 5), range));
export const useDoctors = (range, limit) =>
  useQuery(rangeQuery('doctors', () => dashboardApi.doctors(range, { limit }), range, { limit }));
export const useAppointments = (range, opts) =>
  useQuery(rangeQuery('appointments', () => dashboardApi.appointments(range, opts), range, opts));

/** Approve / reject a pending request, then refresh every dashboard widget. */
export function useDecideRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => dashboardApi.decideRequest(id, status),
    onSettled: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  });
}
