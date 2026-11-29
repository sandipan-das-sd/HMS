const defaultDb = require('../db/pool');
const { env } = require('../config/env');
const { cache: defaultCache } = require('../utils/cache');
const { eachDay, previousPeriod, rangeOut, toDayKey } = require('../utils/dateRange');
const { percentChange, percentage, toMoney } = require('../utils/metrics');
const { buildDailyPatientStats } = require('../utils/patientClassification');

/**
 * Dashboard analytics. EVERY query has `hospital_id = $1`, and $1 is always the
 * hospitalId from the logged-in user's token (passed in by the route).
 *
 * Definitions:
 *  - Patients     = distinct patients with ≥1 appointment in the period
 *  - Appointments = appointments scheduled in the period (all statuses)
 *  - Doctors      = distinct doctors with ≥1 appointment in the period (active doctors)
 *  - Transactions = net revenue: successful payments − successful refunds in the period
 */
const DAY = (col) => `to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
const NET_AMOUNT = `COALESCE(SUM(CASE WHEN t.type = 'PAYMENT' THEN t.amount ELSE -t.amount END), 0)`;

function createDashboardService(db = defaultDb, cache = defaultCache) {
  // ---------------------------------------------------------------- helpers
  async function periodTotals(hospitalId, r) {
    const appt = await db.query(
      `SELECT COUNT(*)::int                 AS appointments,
              COUNT(DISTINCT patient_id)::int AS patients,
              COUNT(DISTINCT doctor_id)::int  AS doctors
       FROM appointments
       WHERE hospital_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3`,
      [hospitalId, r.start, r.end],
    );
    const tx = await db.query(
      `SELECT ${NET_AMOUNT} AS net, COUNT(*)::int AS count
       FROM transactions t
       WHERE t.hospital_id = $1 AND t.status = 'SUCCESS' AND t.created_at >= $2 AND t.created_at < $3`,
      [hospitalId, r.start, r.end],
    );
    return { ...appt.rows[0], transactions: toMoney(tx.rows[0].net), transactionCount: tx.rows[0].count };
  }

  async function dailySeries(hospitalId, r) {
    const appts = await db.query(
      `SELECT ${DAY('scheduled_at')} AS day,
              COUNT(*)::int AS appointments,
              COUNT(DISTINCT patient_id)::int AS patients,
              COUNT(DISTINCT doctor_id)::int AS doctors
       FROM appointments
       WHERE hospital_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3
       GROUP BY 1`,
      [hospitalId, r.start, r.end],
    );
    const txs = await db.query(
      `SELECT ${DAY('t.created_at')} AS day, ${NET_AMOUNT} AS net
       FROM transactions t
       WHERE t.hospital_id = $1 AND t.status = 'SUCCESS' AND t.created_at >= $2 AND t.created_at < $3
       GROUP BY 1`,
      [hospitalId, r.start, r.end],
    );
    const a = new Map(appts.rows.map((x) => [x.day, x]));
    const t = new Map(txs.rows.map((x) => [x.day, toMoney(x.net)]));
    return eachDay(r).map((date) => ({
      date,
      appointments: a.get(date)?.appointments ?? 0,
      patients: a.get(date)?.patients ?? 0,
      doctors: a.get(date)?.doctors ?? 0,
      transactions: t.get(date) ?? 0,
    }));
  }

  return {
    // ------------------------------------------------------------- summary
    async summary(hospitalId, range) {
      const cacheKey = `summary:${hospitalId}:${range.from}:${range.to}`;
      const cached = await cache.get(cacheKey);
      if (cached) return { ...cached, cached: true };

      const prev = previousPeriod(range);
      const todayStart = new Date(`${toDayKey(new Date())}T00:00:00.000Z`);
      const [current, previous, series, doctorTotal, today] = await Promise.all([
        periodTotals(hospitalId, range),
        periodTotals(hospitalId, prev),
        dailySeries(hospitalId, range),
        db.query('SELECT COUNT(*)::int AS n FROM doctors WHERE hospital_id = $1', [hospitalId]),
        db.query(
          `SELECT COUNT(*)::int AS n FROM appointments
           WHERE hospital_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3
             AND status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED')`,
          [hospitalId, todayStart, new Date(todayStart.getTime() + 86_400_000)],
        ),
      ]);

      const metric = (key) => ({
        value: current[key],
        previous: previous[key],
        changePct: percentChange(current[key], previous[key]),
        series: series.map((d) => ({ date: d.date, value: d[key] })),
      });

      const result = {
        range: rangeOut(range),
        previousRange: rangeOut(prev),
        patients: metric('patients'),
        appointments: metric('appointments'),
        doctors: { ...metric('doctors'), total: doctorTotal.rows[0].n },
        transactions: { ...metric('transactions'), count: current.transactionCount },
        todayVisits: today.rows[0].n,
        generatedAt: new Date().toISOString(),
      };
      await cache.set(cacheKey, result, env.SUMMARY_CACHE_TTL_SECONDS);
      return { ...result, cached: false };
    },

    // ------------------------------------------------------- patient stats
    async patientStats(hospitalId, range) {
      // Distinct (patient, day) visits in the range…
      const visits = await db.query(
        `SELECT DISTINCT patient_id AS "patientId", ${DAY('scheduled_at')} AS day
         FROM appointments
         WHERE hospital_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3`,
        [hospitalId, range.start, range.end],
      );
      // …and each of those patients' first appointment EVER (not limited to the range).
      const ids = [...new Set(visits.rows.map((v) => v.patientId))];
      const firsts = ids.length
        ? await db.query(
            `SELECT patient_id, ${DAY('MIN(scheduled_at)')} AS first_day
             FROM appointments
             WHERE hospital_id = $1 AND patient_id = ANY($2::int[])
             GROUP BY patient_id`,
            [hospitalId, ids],
          )
        : { rows: [] };
      const firstVisitDay = new Map(firsts.rows.map((f) => [f.patient_id, f.first_day]));
      return { range: rangeOut(range), ...buildDailyPatientStats(eachDay(range), visits.rows, firstVisitDay) };
    },

    // -------------------------------------------------------- gender split
    async genderSplit(hospitalId, range) {
      const prev = previousPeriod(range);
      const count = async (r) => {
        const { rows } = await db.query(
          `SELECT p.gender, COUNT(DISTINCT p.id)::int AS count
           FROM appointments a
           JOIN patients p ON p.id = a.patient_id AND p.hospital_id = $1
           WHERE a.hospital_id = $1 AND a.scheduled_at >= $2 AND a.scheduled_at < $3
           GROUP BY p.gender`,
          [hospitalId, r.start, r.end],
        );
        const male = rows.find((x) => x.gender === 'MALE')?.count ?? 0;
        const female = rows.find((x) => x.gender === 'FEMALE')?.count ?? 0;
        return { male, female, total: male + female };
      };
      const [cur, before] = await Promise.all([count(range), count(prev)]);
      return {
        range: rangeOut(range),
        previousRange: rangeOut(prev),
        total: cur.total,
        male: { count: cur.male, percentage: percentage(cur.male, cur.total), changePct: percentChange(cur.male, before.male) },
        female: { count: cur.female, percentage: percentage(cur.female, cur.total), changePct: percentChange(cur.female, before.female) },
      };
    },

    // ----------------------------------------------------- top departments
    async topDepartments(hospitalId, range) {
      const prev = previousPeriod(range);
      const [depts, prevCount] = await Promise.all([
        db.query(
          `SELECT d.id, d.name,
                  COALESCE(a.appointments, 0)::int AS appointments,
                  COALESCE(r.revenue, 0)           AS revenue
           FROM departments d
           LEFT JOIN (
             SELECT department_id, COUNT(*) AS appointments
             FROM appointments
             WHERE hospital_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3
             GROUP BY department_id
           ) a ON a.department_id = d.id
           LEFT JOIN (
             SELECT ap.department_id, ${NET_AMOUNT} AS revenue
             FROM transactions t
             JOIN appointments ap ON ap.id = t.appointment_id AND ap.hospital_id = $1
             WHERE t.hospital_id = $1 AND t.status = 'SUCCESS'
               AND ap.scheduled_at >= $2 AND ap.scheduled_at < $3
             GROUP BY ap.department_id
           ) r ON r.department_id = d.id
           WHERE d.hospital_id = $1
           ORDER BY appointments DESC, revenue DESC, d.name`,
          [hospitalId, range.start, range.end],
        ),
        db.query(
          'SELECT COUNT(*)::int AS n FROM appointments WHERE hospital_id = $1 AND scheduled_at >= $2 AND scheduled_at < $3',
          [hospitalId, prev.start, prev.end],
        ),
      ]);
      const totalAppointments = depts.rows.reduce((s, d) => s + d.appointments, 0);
      const departments = depts.rows.map((d) => ({
        id: d.id,
        name: d.name,
        appointments: d.appointments,
        revenue: toMoney(d.revenue),
        share: percentage(d.appointments, totalAppointments),
      }));
      return {
        range: rangeOut(range),
        totalAppointments,
        totalRevenue: toMoney(departments.reduce((s, d) => s + d.revenue, 0)),
        previousPeriodAppointments: prevCount.rows[0].n,
        departments,
      };
    },

    // ----------------------------------------------- appointment requests
    /** Pending requests received (created) in the range, newest first. */
    async appointmentRequests(hospitalId, range, limit) {
      const params = [hospitalId, range.start, range.end];
      const where = `a.hospital_id = $1 AND a.status = 'PENDING' AND a.created_at >= $2 AND a.created_at < $3`;
      const [total, rows] = await Promise.all([
        db.query(`SELECT COUNT(*)::int AS n FROM appointments a WHERE ${where}`, params),
        db.query(
          `SELECT a.id, a.scheduled_at AS "scheduledAt", a.session_type AS "sessionType", a.status, a.created_at AS "createdAt",
                  json_build_object('id', p.id, 'code', p.code, 'name', p.name, 'gender', p.gender) AS patient,
                  json_build_object('id', d.id, 'name', d.name) AS department,
                  json_build_object('id', doc.id, 'name', doc.name) AS doctor
           FROM appointments a
           JOIN patients p    ON p.id = a.patient_id
           JOIN departments d ON d.id = a.department_id
           JOIN doctors doc   ON doc.id = a.doctor_id
           WHERE ${where}
           ORDER BY a.created_at DESC
           LIMIT $4`,
          [...params, limit],
        ),
      ]);
      return { range: rangeOut(range), total: total.rows[0].n, data: rows.rows };
    },

    // ----------------------------------------------------- patient reports
    async patientReports(hospitalId, range, limit) {
      const params = [hospitalId, range.start, range.end];
      const where = 'r.hospital_id = $1 AND r.created_at >= $2 AND r.created_at < $3';
      const [total, rows] = await Promise.all([
        db.query(`SELECT COUNT(*)::int AS n FROM patient_reports r WHERE ${where}`, params),
        db.query(
          `SELECT r.id, r.type, r.title, r.created_at AS "createdAt",
                  json_build_object('id', p.id, 'code', p.code, 'name', p.name) AS patient
           FROM patient_reports r JOIN patients p ON p.id = r.patient_id
           WHERE ${where}
           ORDER BY r.created_at DESC
           LIMIT $4`,
          [...params, limit],
        ),
      ]);
      return { range: rangeOut(range), total: total.rows[0].n, data: rows.rows };
    },

    // ----------------------------------------------------- patient records
    /** Most recently seen patients in the range with their latest diagnosis / department. */
    async patientRecords(hospitalId, range, limit) {
      const { rows } = await db.query(
        `SELECT * FROM (
           SELECT DISTINCT ON (a.patient_id)
                  json_build_object('id', p.id, 'code', p.code, 'name', p.name, 'gender', p.gender) AS patient,
                  a.diagnosis,
                  json_build_object('id', d.id, 'name', d.name) AS department,
                  a.scheduled_at AS "lastVisit"
           FROM appointments a
           JOIN patients p    ON p.id = a.patient_id
           JOIN departments d ON d.id = a.department_id
           WHERE a.hospital_id = $1 AND a.scheduled_at >= $2 AND a.scheduled_at < $3
             AND a.status IN ('COMPLETED', 'IN_PROGRESS')
           ORDER BY a.patient_id, a.scheduled_at DESC
         ) latest
         ORDER BY "lastVisit" DESC
         LIMIT $4`,
        [hospitalId, range.start, range.end, limit],
      );
      return { range: rangeOut(range), data: rows };
    },
  };
}

module.exports = { createDashboardService, dashboardService: createDashboardService() };
