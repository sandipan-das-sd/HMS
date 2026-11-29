import { api } from './client';

const get = (url, params) => api.get(url, { params }).then((r) => r.data);

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  me: () => get('/auth/me'),
};

/** Every dashboard call takes the same { from, to } range. */
export const dashboardApi = {
  summary: (range) => get('/dashboard/summary', range),
  patientStats: (range) => get('/dashboard/patient-stats', range),
  genderSplit: (range) => get('/dashboard/gender-split', range),
  topDepartments: (range) => get('/dashboard/top-departments', range),
  appointmentRequests: (range, limit = 5) => get('/dashboard/appointment-requests', { ...range, limit }),
  patientReports: (range, limit = 5) => get('/dashboard/patient-reports', { ...range, limit }),
  patientRecords: (range, limit = 5) => get('/dashboard/patient-records', { ...range, limit }),
  appointments: (range, { page = 1, limit = 8, status } = {}) =>
    get('/appointments', { ...range, page, limit, ...(status ? { status } : {}) }),
  doctors: (range, { page = 1, limit = 5 } = {}) => get('/doctors', { ...range, page, limit }),
  decideRequest: (id, status) => api.patch(`/appointments/${id}/status`, { status }).then((r) => r.data),
};

/** Downloads a report with the auth header and triggers a browser save. */
export async function downloadReport(id) {
  const res = await api.get(`/reports/${id}/download`, { responseType: 'blob' });
  const disposition = res.headers['content-disposition'] || '';
  const name = /filename="?([^"]+)"?/.exec(disposition)?.[1] || `report-${id}.txt`;
  const url = URL.createObjectURL(res.data);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
