/**
 * Seed script — 2 hospitals, each with:
 *   150 patients, 15 doctors, 8 departments, 300 appointments,
 *   reports and transactions spread over the last 60 days.
 *
 * Deterministic: a seeded random generator gives the same shape of data on every run
 * (dates are relative to "today", so the dashboard always has recent data).
 *
 * Usage:
 *   npm run db:seed                      → wipes all tables and reseeds
 *   node src/db/seed.js --if-empty       → seeds only if there are no hospitals (used by Docker)
 */
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const { pool, withTransaction } = require('./pool');

// ---------------------------------------------------------------- helpers
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rand = mulberry32(42);
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;
const weighted = (items) => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) if ((r -= w) <= 0) return item;
  return items[items.length - 1][0];
};

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date();
const todayUtc = new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth(), NOW.getUTCDate()));
/** Never stamp past-tense records (payments, reports) in the future. */
const notAfterNow = (d) => (d > NOW ? new Date(NOW) : d);
/** A timestamp `dayOffset` days from today (negative = past) at a clinic hour (~08:30–18:15 IST). */
const atClinicHour = (dayOffset) => {
  const d = new Date(todayUtc.getTime() + dayOffset * DAY_MS);
  d.setUTCHours(int(3, 12), pick([0, 15, 30, 45]), 0, 0);
  return d;
};

/**
 * Inserts many rows with one statement and returns the new ids (in order).
 * Values are always passed as $n parameters.
 */
async function insertMany(client, table, columns, rows) {
  if (!rows.length) return [];
  const ids = [];
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const params = [];
    const values = chunk.map((row) => {
      const placeholders = columns.map((c) => {
        params.push(row[c] ?? null);
        return `$${params.length}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    const { rows: inserted } = await client.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${values.join(', ')} RETURNING id`,
      params,
    );
    ids.push(...inserted.map((r) => r.id));
  }
  return ids;
}

// --------------------------------------------------------- reference data
const MALE_FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Rohan', 'Kabir', 'Ishaan', 'Rahul', 'Sourav', 'Amit', 'Sandeep', 'Vikram', 'Anirban', 'Debashis', 'Rajesh', 'Karan', 'Nikhil', 'Pranav', 'Siddharth', 'Manish', 'James', 'Michael', 'David', 'Thomas', 'Daniel'];
const FEMALE_FIRST = ['Ananya', 'Diya', 'Priya', 'Sneha', 'Riya', 'Pooja', 'Neha', 'Kavya', 'Ishita', 'Meera', 'Sanjana', 'Tanvi', 'Shreya', 'Payel', 'Moumita', 'Aditi', 'Nandini', 'Ritika', 'Swati', 'Emily', 'Olivia', 'Sophia', 'Emma', 'Charlotte', 'Greta'];
const LAST = ['Sharma', 'Das', 'Banerjee', 'Mukherjee', 'Chatterjee', 'Gupta', 'Iyer', 'Reddy', 'Nair', 'Singh', 'Patel', 'Bose', 'Sen', 'Ghosh', 'Roy', 'Mehta', 'Kapoor', 'Verma', 'Carter', 'Foster', 'Bennett', 'Sullivan', 'Thompson', 'Tucker', 'Davis'];

const DEPARTMENTS = [
  { name: 'Cardiology', specialization: 'Cardiologist', fee: [900, 1500], diagnoses: ['Hypertension', 'Arrhythmia', 'Coronary artery disease', 'Chest pain evaluation'] },
  { name: 'Neurology', specialization: 'Neurologist', fee: [900, 1400], diagnoses: ['Migraine', 'Epilepsy', 'Peripheral neuropathy', 'Vertigo'] },
  { name: 'Dermatology', specialization: 'Dermatologist', fee: [500, 900], diagnoses: ['Eczema', 'Psoriasis', 'Acne vulgaris', 'Fungal infection'] },
  { name: 'Orthopedics', specialization: 'Orthopedic Surgeon', fee: [700, 1200], diagnoses: ['Fracture follow-up', 'Osteoarthritis', 'Lower back pain', 'Ligament tear'] },
  { name: 'Urology', specialization: 'Urologist', fee: [700, 1200], diagnoses: ['Kidney stones', 'UTI', 'Prostate enlargement'] },
  { name: 'Radiology', specialization: 'Radiologist', fee: [600, 1000], diagnoses: ['Imaging review', 'Ultrasound assessment'] },
  { name: 'ENT Surgery', specialization: 'ENT Surgeon', fee: [600, 1100], diagnoses: ['Sinusitis', 'Tonsillitis', 'Hearing loss'] },
  { name: 'Pediatrics', specialization: 'Pediatrician', fee: [500, 900], diagnoses: ['Viral fever', 'Vaccination', 'Growth assessment'] },
];

const REPORT_TITLES = {
  BLOOD_TEST: 'Blood test', HEMOGLOBIN: 'Hemoglobin', X_RAY: 'X Ray', MRI_SCAN: 'MRI Scan',
  CT_SCAN: 'CT Scan', ECG: 'ECG', ULTRASOUND: 'Ultrasound',
};
const REPORT_TYPES = Object.keys(REPORT_TITLES);
const METHODS = ['CASH', 'CARD', 'UPI', 'INSURANCE'];

const HOSPITALS = [
  { name: 'CityCare Multispeciality Hospital', code: 'CITYCARE', city: 'Kolkata', admin: { email: 'admin@citycare.com', name: 'CityCare Admin' }, seed: 101 },
  { name: 'Sunrise General Hospital', code: 'SUNRISE', city: 'Bengaluru', admin: { email: 'admin@sunrise.com', name: 'Sunrise Admin' }, seed: 202 },
];

const PATIENTS_PER_HOSPITAL = 150;
const DOCTORS_PER_HOSPITAL = 15;
const APPOINTMENTS_PER_HOSPITAL = 300;
const UPCOMING_APPOINTMENTS = 15; // part of the 300: next 7 days (requests / scheduled)
const HISTORY_DAYS = 60;

const fullName = (gender) => `${pick(gender === 'MALE' ? MALE_FIRST : FEMALE_FIRST)} ${pick(LAST)}`;
const phone = () => `+91 ${int(70000, 99999)} ${int(10000, 99999)}`;

// ----------------------------------------------------------------- seeding
async function seedHospital(client, def, passwordHash) {
  rand = mulberry32(def.seed);

  const [hospitalId] = await insertMany(client, 'hospitals', ['name', 'code', 'city', 'currency'], [
    { name: def.name, code: def.code, city: def.city, currency: 'INR' },
  ]);
  await insertMany(client, 'users', ['hospital_id', 'email', 'name', 'password_hash'], [
    { hospital_id: hospitalId, email: def.admin.email, name: def.admin.name, password_hash: passwordHash },
  ]);

  // Departments
  const deptIds = await insertMany(client, 'departments', ['hospital_id', 'name'], DEPARTMENTS.map((d) => ({ hospital_id: hospitalId, name: d.name })));
  const departments = deptIds.map((id, i) => ({ id, ...DEPARTMENTS[i] }));

  // Doctors (spread across departments; a few unavailable / on leave)
  const doctorRows = Array.from({ length: DOCTORS_PER_HOSPITAL }, (_, i) => {
    const dept = departments[i % departments.length];
    const name = fullName(chance(0.5) ? 'MALE' : 'FEMALE');
    const start = pick(['08:00', '09:00', '10:00']);
    return {
      hospital_id: hospitalId,
      department_id: dept.id,
      name: `Dr. ${name}`,
      specialization: dept.specialization,
      email: `${name.toLowerCase().replace(/\s+/g, '.')}${i}@${def.code.toLowerCase()}.com`,
      phone: phone(),
      experience_yrs: int(3, 28),
      availability: i % 7 === 3 ? 'UNAVAILABLE' : i % 11 === 5 ? 'ON_LEAVE' : 'AVAILABLE',
      shift_start: start,
      shift_end: start === '08:00' ? '16:00' : start === '09:00' ? '17:00' : '18:00',
    };
  });
  const doctorIds = await insertMany(client, 'doctors',
    ['hospital_id', 'department_id', 'name', 'specialization', 'email', 'phone', 'experience_yrs', 'availability', 'shift_start', 'shift_end'],
    doctorRows);
  const doctors = doctorIds.map((id, i) => ({ id, ...doctorRows[i], dept: departments[i % departments.length] }));

  // Patients
  const patientRows = Array.from({ length: PATIENTS_PER_HOSPITAL }, (_, i) => {
    const gender = chance(0.53) ? 'MALE' : 'FEMALE';
    return {
      hospital_id: hospitalId,
      code: `PT${String(i + 1).padStart(4, '0')}`,
      name: fullName(gender),
      gender,
      date_of_birth: `${int(1950, 2020)}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`,
      phone: phone(),
      blood_group: pick(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']),
      created_at: new Date(todayUtc.getTime() - HISTORY_DAYS * DAY_MS),
    };
  });
  const patientIds = await insertMany(client, 'patients',
    ['hospital_id', 'code', 'name', 'gender', 'date_of_birth', 'phone', 'blood_group', 'created_at'], patientRows);

  // Appointments:
  //  1) every patient gets a first visit on a random past day  → "new patient" days
  //  2) the rest are repeat visits on/after that first day      → "old patients"
  //  3) a few are upcoming (next 7 days) as requests / scheduled
  const firstDay = new Map();
  const plan = [];
  for (const pid of patientIds) {
    const d = -int(0, HISTORY_DAYS - 1);
    firstDay.set(pid, d);
    plan.push({ patientId: pid, dayOffset: d });
  }
  for (let i = 0; i < APPOINTMENTS_PER_HOSPITAL - patientIds.length - UPCOMING_APPOINTMENTS; i++) {
    const pid = pick(patientIds);
    plan.push({ patientId: pid, dayOffset: int(firstDay.get(pid), 0) });
  }
  for (let i = 0; i < UPCOMING_APPOINTMENTS; i++) plan.push({ patientId: pick(patientIds), dayOffset: int(1, 7) });

  const apptRows = plan.map(({ patientId, dayOffset }) => {
    const doctor = pick(doctors);
    const meta = doctor.dept;
    const scheduledAt = atClinicHour(dayOffset);
    // A first visit must stay the patient's earliest visit → pin it to the morning.
    if (dayOffset === firstDay.get(patientId)) scheduledAt.setUTCHours(3, 0, 0, 0);

    let status;
    if (dayOffset > 0) status = weighted([['PENDING', 6], ['SCHEDULED', 4]]);
    else if (dayOffset === 0)
      status = scheduledAt > NOW ? weighted([['SCHEDULED', 3], ['PENDING', 2]]) : weighted([['COMPLETED', 3], ['IN_PROGRESS', 2]]);
    else if (dayOffset >= -2) status = weighted([['COMPLETED', 7], ['IN_PROGRESS', 1], ['CANCELLED', 1], ['PENDING', 1]]);
    else status = weighted([['COMPLETED', 85], ['CANCELLED', 15]]);

    return {
      hospital_id: hospitalId,
      patient_id: patientId,
      doctor_id: doctor.id,
      department_id: meta.id,
      scheduled_at: scheduledAt,
      duration_min: pick([30, 45, 60]),
      session_type: weighted([['VISIT', 5], ['CONSULTATION', 4], ['FOLLOW_UP', 3], ['EMERGENCY', 1]]),
      status,
      diagnosis: status === 'COMPLETED' || status === 'IN_PROGRESS' ? pick(meta.diagnoses) : null,
      fee: int(meta.fee[0], meta.fee[1]),
      created_at: new Date(scheduledAt.getTime() - int(1, 10) * DAY_MS),
    };
  });
  const apptIds = await insertMany(client, 'appointments',
    ['hospital_id', 'patient_id', 'doctor_id', 'department_id', 'scheduled_at', 'duration_min', 'session_type', 'status', 'diagnosis', 'fee', 'created_at'],
    apptRows);

  // Transactions + reports
  const txRows = [];
  const reportRows = [];
  apptRows.forEach((a, i) => {
    const appointmentId = apptIds[i];
    const paidAt = notAfterNow(new Date(a.scheduled_at.getTime() + a.duration_min * 60_000));
    if (a.status === 'COMPLETED') {
      txRows.push({
        hospital_id: hospitalId, patient_id: a.patient_id, appointment_id: appointmentId, type: 'PAYMENT',
        status: chance(0.97) ? 'SUCCESS' : 'FAILED', method: pick(METHODS), amount: a.fee, description: 'Consultation fee', created_at: paidAt,
      });
      if (chance(0.5)) {
        const type = pick(REPORT_TYPES);
        const ready = new Date(paidAt.getTime() + int(1, 48) * 3600_000);
        reportRows.push({
          hospital_id: hospitalId, patient_id: a.patient_id, appointment_id: appointmentId, type,
          title: REPORT_TITLES[type], created_at: ready > NOW ? paidAt : ready,
        });
      }
    } else if (a.status === 'CANCELLED' && chance(0.4)) {
      // Prepaid then refunded
      txRows.push({ hospital_id: hospitalId, patient_id: a.patient_id, appointment_id: appointmentId, type: 'PAYMENT', status: 'SUCCESS', method: pick(METHODS), amount: a.fee, description: 'Advance booking', created_at: a.created_at });
      txRows.push({ hospital_id: hospitalId, patient_id: a.patient_id, appointment_id: appointmentId, type: 'REFUND', status: 'SUCCESS', method: pick(METHODS), amount: a.fee, description: 'Cancellation refund', created_at: notAfterNow(a.scheduled_at) });
    }
  });
  // Pharmacy / lab sales not tied to an appointment
  for (let i = 0; i < 80; i++) {
    txRows.push({
      hospital_id: hospitalId, patient_id: pick(patientIds), appointment_id: null, type: 'PAYMENT', status: 'SUCCESS',
      method: pick(METHODS), amount: int(150, 4500), description: pick(['Pharmacy', 'Lab tests', 'Diagnostics']),
      created_at: notAfterNow(atClinicHour(-int(0, HISTORY_DAYS - 1))),
    });
  }
  await insertMany(client, 'transactions', ['hospital_id', 'patient_id', 'appointment_id', 'type', 'status', 'method', 'amount', 'description', 'created_at'], txRows);
  await insertMany(client, 'patient_reports', ['hospital_id', 'patient_id', 'appointment_id', 'type', 'title', 'created_at'], reportRows);

  console.log(
    `  ✓ ${def.name}: ${patientIds.length} patients, ${doctorIds.length} doctors, ${deptIds.length} departments, ` +
      `${apptIds.length} appointments, ${txRows.length} transactions, ${reportRows.length} reports`,
  );
}

async function seed({ ifEmpty = false } = {}) {
  if (ifEmpty) {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM hospitals');
    if (rows[0].n > 0) {
      console.log('Database already has data — skipping seed (--if-empty).');
      return;
    }
  }
  console.log('Seeding HMS database…');
  const passwordHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 10);
  await withTransaction(async (client) => {
    await client.query(
      'TRUNCATE transactions, patient_reports, appointments, patients, doctors, departments, users, hospitals RESTART IDENTITY CASCADE',
    );
    for (const h of HOSPITALS) await seedHospital(client, h, passwordHash);
  });
  console.log(`\nAdmin logins (password: ${env.SEED_ADMIN_PASSWORD})`);
  for (const h of HOSPITALS) console.log(`  ${h.admin.email}  →  ${h.name}`);
}

if (require.main === module) {
  seed({ ifEmpty: process.argv.includes('--if-empty') })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { seed };
