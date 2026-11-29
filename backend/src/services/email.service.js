const nodemailer = require('nodemailer');
const { env } = require('../config/env');

let transporter; // built lazily so a missing SMTP_HOST never crashes app startup

function getTransporter() {
  if (!env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE, // true for port 465, false for 587/STARTTLS
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

/**
 * Sends one email. If SMTP isn't configured (local dev with no .env values),
 * it logs instead of sending — callers (routes, the email worker) don't need
 * to care which mode they're in.
 */
async function sendMail({ to, subject, html, text }) {
  const t = getTransporter();
  if (!t) {
    console.log(`[email:skipped, no SMTP_HOST] to=${to} subject="${subject}"`);
    return { skipped: true };
  }
  return t.sendMail({ from: env.SMTP_FROM, to, subject, html, text });
}

/** Notifies the assigned doctor when their PENDING appointment request is approved or rejected. */
function appointmentDecisionEmail(doctor, appointment, status) {
  const approved = status === 'SCHEDULED';
  const when = new Date(appointment.scheduledAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  return {
    to: doctor.email,
    subject: `Appointment #${appointment.id} ${approved ? 'approved' : 'cancelled'}`,
    html: `
      <p>Hi ${doctor.name},</p>
      <p>The appointment request <strong>#${appointment.id}</strong> for patient
         <strong>${appointment.patient.name}</strong> (${when}) has been
         <strong>${approved ? 'approved' : 'cancelled'}</strong>.</p>
      <p>— HMS 360</p>`,
  };
}

module.exports = { sendMail, appointmentDecisionEmail };
