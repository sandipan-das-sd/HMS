/**
 * New vs old patients, per day.
 *
 * A patient is NEW on a day if their first appointment EVER (within the hospital)
 * falls on that day. Everyone else with an appointment that day is OLD.
 *
 * Pure function — no database — so it is easy to unit test.
 *
 * @param {string[]} days                       every day in the range ("YYYY-MM-DD")
 * @param {{patientId:number, day:string}[]} visits   appointments in the range (duplicates allowed)
 * @param {Map<number,string>} firstVisitDay    patientId → day of their first-ever appointment
 */
function buildDailyPatientStats(days, visits, firstVisitDay) {
  const perDay = new Map(days.map((d) => [d, { newSet: new Set(), oldSet: new Set() }]));
  const allPatients = new Set();
  const newPatients = new Set();

  for (const v of visits) {
    const bucket = perDay.get(v.day);
    if (!bucket) continue; // outside the range
    allPatients.add(v.patientId);
    if (firstVisitDay.get(v.patientId) === v.day) {
      bucket.newSet.add(v.patientId);
      newPatients.add(v.patientId);
    } else {
      bucket.oldSet.add(v.patientId);
    }
  }

  return {
    totalPatients: allPatients.size,
    totalNewPatients: newPatients.size,
    totalOldPatients: allPatients.size - newPatients.size,
    days: days.map((date) => {
      const b = perDay.get(date);
      return { date, newPatients: b.newSet.size, oldPatients: b.oldSet.size, total: b.newSet.size + b.oldSet.size };
    }),
  };
}

module.exports = { buildDailyPatientStats };
