const defaultDb = require('../db/pool');
const { cache: defaultCache } = require('../utils/cache');
const { notFound, conflict } = require('../utils/httpError');
const { broadcastToHospital } = require('../ws');
const { enqueueEmail } = require('../queues/email.queue');
const { appointmentDecisionEmail } = require('../services/email.service');

const STATUSES = ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
const REQUEST_DECISIONS = ['SCHEDULED', 'CANCELLED']; // approve / reject

const SELECT_APPOINTMENT = `
  SELECT a.id, a.scheduled_at AS "scheduledAt", a.duration_min AS "durationMin",
         a.session_type AS "sessionType", a.status, a.diagnosis, a.fee::float AS fee,
         a.scheduled_at + make_interval(mins => a.duration_min) AS "endsAt",
         json_build_object('id', p.id, 'code', p.code, 'name', p.name, 'gender', p.gender) AS patient,
         json_build_object('id', doc.id, 'name', doc.name, 'specialization', doc.specialization, 'email', doc.email) AS doctor,
         json_build_object('id', d.id, 'name', d.name) AS department
  FROM appointments a
  JOIN patients p    ON p.id = a.patient_id
  JOIN doctors doc   ON doc.id = a.doctor_id
  JOIN departments d ON d.id = a.department_id`;

function createAppointmentsService(db = defaultDb, cache = defaultCache) {
  return {
    /** Latest appointments first, paginated, optional status filter. */
    async list(hospitalId, range, { page, limit, status }) {
      const params = [hospitalId, range.start, range.end];
      let where = 'a.hospital_id = $1 AND a.scheduled_at >= $2 AND a.scheduled_at < $3';
      if (status) {
        params.push(status);
        where += ` AND a.status = $${params.length}`;
      }
      const [count, rows] = await Promise.all([
        db.query(`SELECT COUNT(*)::int AS n FROM appointments a WHERE ${where}`, params),
        db.query(
          `${SELECT_APPOINTMENT} WHERE ${where}
           ORDER BY a.scheduled_at DESC, a.id DESC
           LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, limit, (page - 1) * limit],
        ),
      ]);
      const total = count.rows[0].n;
      return {
        range: { from: range.from, to: range.to },
        data: rows.rows,
        meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },

    /**
     * One appointment. Looked up by id AND hospital_id: another hospital's id
     * behaves exactly like a missing one (404), so it isn't even confirmed to exist.
     */
    async findOne(hospitalId, id) {
      const { rows } = await db.query(`${SELECT_APPOINTMENT} WHERE a.id = $1 AND a.hospital_id = $2`, [id, hospitalId]);
      if (!rows[0]) throw notFound('Appointment not found');
      return rows[0];
    },

    /** Approve (SCHEDULED) or reject (CANCELLED) a PENDING request. The UPDATE itself is scoped to the hospital. */
    async decideRequest(hospitalId, id, status) {
      const existing = await db.query('SELECT status FROM appointments WHERE id = $1 AND hospital_id = $2', [id, hospitalId]);
      if (!existing.rows[0]) throw notFound('Appointment not found');

      const updated = await db.query(
        `UPDATE appointments SET status = $3
         WHERE id = $1 AND hospital_id = $2 AND status = 'PENDING'`,
        [id, hospitalId, status],
      );
      if (updated.rowCount === 0) {
        throw conflict(`Appointment is ${existing.rows[0].status}; only PENDING requests can be updated`);
      }
      await cache.invalidatePrefix(`summary:${hospitalId}:`);

      const appointment = await this.findOne(hospitalId, id);

      // Real-time: every dashboard open for this hospital refreshes without polling.
      broadcastToHospital(hospitalId, 'appointment:updated', appointment);

      // Queued (BullMQ) so the HTTP response doesn't wait on SMTP.
      enqueueEmail(appointmentDecisionEmail(appointment.doctor, appointment, status)).catch((err) => {
        console.error('[appointments] failed to queue decision email:', err.message);
      });

      return appointment;
    },
  };
}

module.exports = { createAppointmentsService, appointmentsService: createAppointmentsService(), STATUSES, REQUEST_DECISIONS };
