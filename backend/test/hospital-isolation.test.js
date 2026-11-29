process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://unused/unused';

const { createAppointmentsService } = require('../src/services/appointments.service');
const { createDashboardService } = require('../src/services/dashboard.service');
const { createDoctorsService } = require('../src/services/doctors.service');
const { createReportsService } = require('../src/services/reports.service');
const { Cache } = require('../src/utils/cache');
const { resolveDateRange } = require('../src/utils/dateRange');
const { HttpError } = require('../src/utils/httpError');
const { check } = require('../src/middleware/validate');

/**
 * Fake database with two hospitals' appointments. It honours the
 * "id = $1 AND hospital_id = $2" lookups used by the services, and records
 * every query so we can assert each one is scoped to the caller's hospital.
 */
const APPOINTMENTS = [
  { id: 1, hospital_id: 1, status: 'PENDING' },
  { id: 2, hospital_id: 2, status: 'PENDING' },
];

function fakeDb() {
  const calls = [];
  return {
    calls,
    async query(sql, params = []) {
      calls.push({ sql, params });
      // single-row lookups by (id, hospital_id)
      if (/WHERE a\.id = \$1 AND a\.hospital_id = \$2/.test(sql) || /WHERE id = \$1 AND hospital_id = \$2/.test(sql)) {
        const rows = APPOINTMENTS.filter((a) => a.id === params[0] && a.hospital_id === params[1]);
        return { rows: rows.map((a) => ({ ...a, scheduledAt: new Date() })), rowCount: rows.length };
      }
      if (/WHERE r\.id = \$1 AND r\.hospital_id = \$2/.test(sql)) return { rows: [], rowCount: 0 };
      if (/^\s*UPDATE appointments/.test(sql)) {
        const n = APPOINTMENTS.filter((a) => a.id === params[0] && a.hospital_id === params[1] && a.status === 'PENDING').length;
        return { rows: [], rowCount: n };
      }
      // generic aggregate / list queries
      return { rows: [{ appointments: 0, patients: 0, doctors: 0, net: '0', count: 0, n: 0 }], rowCount: 1 };
    },
  };
}

const range = resolveDateRange('2026-11-01', '2026-11-30');

describe('Hospital isolation', () => {
  describe('appointments by id', () => {
    it('admin of hospital 1 can read their own appointment', async () => {
      const svc = createAppointmentsService(fakeDb(), new Cache());
      await expect(svc.findOne(1, 1)).resolves.toMatchObject({ id: 1 });
    });

    it("gets 404 when changing the URL id to hospital 2's appointment", async () => {
      const db = fakeDb();
      const svc = createAppointmentsService(db, new Cache());
      await expect(svc.findOne(1, 2)).rejects.toMatchObject({ statusCode: 404 });
      expect(db.calls[0].params).toEqual([2, 1]); // id = 2 but hospital_id = 1 (from the token)
    });

    it("cannot approve another hospital's request (no UPDATE runs)", async () => {
      const db = fakeDb();
      const svc = createAppointmentsService(db, new Cache());
      await expect(svc.decideRequest(1, 2, 'SCHEDULED')).rejects.toBeInstanceOf(HttpError);
      expect(db.calls.some((c) => /UPDATE/.test(c.sql))).toBe(false);
    });

    it("cannot download another hospital's report", async () => {
      const svc = createReportsService(fakeDb());
      await expect(svc.download(1, 999)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('every list / dashboard query is filtered by the caller hospital', () => {
    const HOSPITAL = 7;
    const assertScoped = (calls) => {
      expect(calls.length).toBeGreaterThan(0);
      for (const { sql, params } of calls) {
        expect(sql).toMatch(/hospital_id = \$1/);
        expect(params[0]).toBe(HOSPITAL);
      }
    };

    it.each([
      ['summary', (s) => s.summary(HOSPITAL, range)],
      ['patientStats', (s) => s.patientStats(HOSPITAL, range)],
      ['genderSplit', (s) => s.genderSplit(HOSPITAL, range)],
      ['topDepartments', (s) => s.topDepartments(HOSPITAL, range)],
      ['appointmentRequests', (s) => s.appointmentRequests(HOSPITAL, range, 5)],
      ['patientReports', (s) => s.patientReports(HOSPITAL, range, 5)],
      ['patientRecords', (s) => s.patientRecords(HOSPITAL, range, 5)],
    ])('dashboard.%s', async (_, run) => {
      const db = fakeDb();
      await run(createDashboardService(db, new Cache()));
      assertScoped(db.calls);
    });

    it('appointments.list', async () => {
      const db = fakeDb();
      await createAppointmentsService(db, new Cache()).list(HOSPITAL, range, { page: 1, limit: 10, status: 'PENDING' });
      assertScoped(db.calls);
    });

    it("doctors.list (even when filtering by another hospital's department id)", async () => {
      const db = fakeDb();
      await createDoctorsService(db).list(HOSPITAL, range, { page: 1, limit: 10, departmentId: 999 });
      assertScoped(db.calls);
    });
  });

  describe('request input cannot choose the hospital', () => {
    it('rejects an unknown hospitalId query param', () => {
      expect(() => check({ from: { type: 'date' } }, { hospitalId: '2' })).toThrow(/hospitalId should not exist/);
    });
  });

  describe('summary cache', () => {
    it('is keyed per hospital, so one hospital never gets another hospital’s cached summary', async () => {
      const cache = new Cache();
      const svc = createDashboardService(fakeDb(), cache);
      await svc.summary(1, range);
      expect(cache.get(`summary:1:${range.from}:${range.to}`)).toBeDefined();
      expect(cache.get(`summary:2:${range.from}:${range.to}`)).toBeUndefined();
      const again = await svc.summary(1, range);
      expect(again.cached).toBe(true);
    });
  });
});
