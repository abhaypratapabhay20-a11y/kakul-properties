// ============================================================================
// MAILER.JS — sends you an email whenever a new lead comes in.
//
// Uses Resend (https://resend.com) via plain HTTPS — NOT SMTP.
// Why: many hosts (Render's free tier included) block outbound SMTP ports
// (587/465) to prevent spam abuse, which makes SMTP hang with "Connection
// timeout" no matter how correct the credentials are. Resend's API runs
// over normal HTTPS (port 443), which is never blocked.
//
// Setup: sign up at resend.com (free, no card needed), create an API key,
// and set it as the RESEND_API_KEY environment variable.
//
// Zero npm dependencies — uses Node's built-in https module.
// ============================================================================

const https = require('https');

const { RESEND_API_KEY, NOTIFY_EMAIL } = process.env;

const isConfigured = !!(RESEND_API_KEY && NOTIFY_EMAIL);

function callResendAPI(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request(
      {
        hostname: 'api.resend.com',
        path: '/emails',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Authorization: `Bearer ${RESEND_API_KEY}`
        }
      },
      res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(JSON.parse(data));
          } else {
            reject(new Error(`Resend API error ${res.statusCode}: ${data}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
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
    console.log('--- [mailer not configured — would have sent this email] ---');
    console.log(subjectLine);
    console.log(textBody);
    console.log('--- see backend/README.md "Email notifications" to enable real sending ---');
    return { sent: false, reason: 'not_configured' };
  }

  try {
    const result = await callResendAPI({
      from: 'Kakul Properties Website <onboarding@resend.dev>',
      to: [NOTIFY_EMAIL],
      reply_to: lead.email,
      subject: subjectLine,
      text: textBody
    });
    console.log(`Lead notification email sent via Resend. ID: ${result.id}`);
    return { sent: true };
  } catch (err) {
    console.error('Failed to send lead notification email:', err.message);
    return { sent: false, reason: 'send_failed', error: err.message };
  }
}

module.exports = { sendLeadNotification, isConfigured };
