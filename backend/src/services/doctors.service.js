const defaultDb = require('../db/pool');

const AVAILABILITY = ['AVAILABLE', 'UNAVAILABLE', 'ON_LEAVE'];

function createDoctorsService(db = defaultDb) {
  return {
    /**
     * Doctors with department, availability, shift and appointment count in the range.
     * departmentId is only a filter; combined with hospital_id, another hospital's
     * department id simply returns an empty list.
     */
    async list(hospitalId, range, { page, limit, availability, departmentId }) {
      const params = [hospitalId];
      let where = 'doc.hospital_id = $1';
      if (availability) {
        params.push(availability);
        where += ` AND doc.availability = $${params.length}`;
      }
      if (departmentId) {
        params.push(departmentId);
        where += ` AND doc.department_id = $${params.length}`;
      }
      const n = params.length;

      const [count, rows] = await Promise.all([
        db.query(`SELECT COUNT(*)::int AS n FROM doctors doc WHERE ${where}`, params),
        db.query(
          `SELECT doc.id, doc.name, doc.specialization, doc.email, doc.phone,
                  doc.experience_yrs AS "experienceYrs", doc.availability,
                  doc.shift_start AS "shiftStart", doc.shift_end AS "shiftEnd",
                  json_build_object('id', d.id, 'name', d.name) AS department,
                  (doc.availability = 'AVAILABLE') AS "isAvailable",
                  (SELECT COUNT(*)::int FROM appointments a
                    WHERE a.doctor_id = doc.id AND a.hospital_id = $1
                      AND a.scheduled_at >= $${n + 1} AND a.scheduled_at < $${n + 2}) AS "appointmentsInRange"
           FROM doctors doc
           JOIN departments d ON d.id = doc.department_id
           WHERE ${where}
           ORDER BY CASE doc.availability WHEN 'AVAILABLE' THEN 0 WHEN 'UNAVAILABLE' THEN 1 ELSE 2 END, doc.name
           LIMIT $${n + 3} OFFSET $${n + 4}`,
          [...params, range.start, range.end, limit, (page - 1) * limit],
        ),
      ]);
      const total = count.rows[0].n;
      return {
        range: { from: range.from, to: range.to },
        data: rows.rows,
        meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },
  };
}

module.exports = { createDoctorsService, doctorsService: createDoctorsService(), AVAILABILITY };
