const defaultDb = require('../db/pool');
const { notFound } = require('../utils/httpError');

function createReportsService(db = defaultDb) {
  return {
    /** Builds a plain-text report. Scoped by hospital: another hospital's report id → 404. */
    async download(hospitalId, id) {
      const { rows } = await db.query(
        `SELECT r.id, r.title, r.created_at, h.name AS hospital_name,
                p.code, p.name AS patient_name, p.gender, p.blood_group,
                a.diagnosis, doc.name AS doctor_name
         FROM patient_reports r
         JOIN hospitals h      ON h.id = r.hospital_id
         JOIN patients p       ON p.id = r.patient_id
         LEFT JOIN appointments a ON a.id = r.appointment_id
         LEFT JOIN doctors doc    ON doc.id = a.doctor_id
         WHERE r.id = $1 AND r.hospital_id = $2`,
        [id, hospitalId],
      );
      const r = rows[0];
      if (!r) throw notFound('Report not found');

      const body = [
        r.hospital_name,
        `PATIENT REPORT #${r.id}`,
        '----------------------------------------',
        `Report      : ${r.title}`,
        `Generated   : ${r.created_at.toISOString()}`,
        `Patient     : ${r.patient_name} (${r.code})`,
        `Gender      : ${r.gender}`,
        `Blood group : ${r.blood_group ?? '-'}`,
        `Doctor      : ${r.doctor_name ?? '-'}`,
        `Diagnosis   : ${r.diagnosis ?? '-'}`,
        '',
        'This is a generated demo report.',
      ].join('\n');
      return { filename: `report-${r.id}-${r.code}.txt`, body };
    },
  };
}

module.exports = { createReportsService, reportsService: createReportsService() };
