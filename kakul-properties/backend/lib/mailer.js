// ============================================================================
// MAILER.JS — sends you an email whenever a new lead comes in.
//
// Uses Nodemailer (the standard, well-maintained email library for Node).
// This is the ONE file in this backend that needs an npm package, since
// sending real email requires either an SMTP connection or a provider API —
// there's no way to do this with Node's built-ins alone.
//
//   npm install nodemailer
//
// If nodemailer isn't installed, or the env vars below aren't set, this
// module just logs to the console instead of throwing — so the rest of the
// backend (leads still save to db.json) keeps working either way.
// ============================================================================

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch (e) {
  // Not installed yet — see the README for setup. We don't crash the server.
}

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  NOTIFY_EMAIL // the address YOU want to receive lead notifications at
} = process.env;

const isConfigured = !!(nodemailer && SMTP_HOST && SMTP_USER && SMTP_PASS && NOTIFY_EMAIL);

let transporter = null;
if (isConfigured) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465, // true for port 465, false for 587/25
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
}

async function sendLeadNotification(lead) {
  const subjectLine = `New ${lead.source} lead: ${lead.name || lead.email}`;
  const textBody = [
    `Source: ${lead.source}`,
    `Name: ${lead.name || '(not provided)'}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone || '(not provided)'}`,
    `Subject: ${lead.subject || '(not provided)'}`,
    '',
    'Message:',
    lead.message || '(no message)',
    '',
    `Received: ${lead.createdAt}`
  ].join('\n');

  if (!isConfigured) {
    // Nothing configured yet — just log it so you can still see it during dev.
    console.log('--- [mailer not configured — would have sent this email] ---');
    console.log(subjectLine);
    console.log(textBody);
    console.log('--- see backend/README.md "Email notifications" to enable real sending ---');
    return { sent: false, reason: 'not_configured' };
  }

  try {
    const info = await transporter.sendMail({
      from: `"Kakul Properties Website" <${SMTP_USER}>`,
      to: NOTIFY_EMAIL,
      replyTo: lead.email, // hit reply and you're emailing the lead directly
      subject: subjectLine,
      text: textBody
    });
    console.log(`Lead notification email sent. Message ID: ${info.messageId}, accepted: ${JSON.stringify(info.accepted)}, rejected: ${JSON.stringify(info.rejected)}`);
    return { sent: true };
  } catch (err) {
    console.error('Failed to send lead notification email:', err.message);
    return { sent: false, reason: 'send_failed', error: err.message };
  }
}

module.exports = { sendLeadNotification, isConfigured };
