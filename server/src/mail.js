// Emails each new enquiry to the office. The enquiry is saved first, so a mail problem never loses one:
// anything unsent is tried again every five minutes for a week.
import nodemailer from 'nodemailer';
import { config } from './config.js';
import { Enquiry } from './models.js';

let transport, busy = false, again = false;
export const mailReady = () => Boolean(transport || (config.mail.user && config.mail.pass && config.mail.to));
export const useTransport = (t) => { transport = t; }; // tests

const line = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();
export function enquiryMail(e) {
  const rows = [['Name', e.name], ['Email', e.email], ['Phone', e.phone], ['Trip', e.tripTitle || 'Not sure yet'], ['Month', e.travelMonth], ['People', e.people]].filter(([, v]) => v);
  return {
    from: { name: 'Infinite Exped website', address: config.mail.user },
    to: config.mail.to, cc: config.mail.cc || undefined,
    replyTo: { name: line(e.name), address: e.email }, // pressing Reply answers the visitor
    subject: line(`New enquiry: ${e.tripTitle || 'trip not chosen'}, from ${e.name}`).slice(0, 180),
    // Plain text only, so nothing a visitor types can become a link or a script
    text: `${rows.map(([k, v]) => `${k}: ${line(v)}`).join('\n')}\n\n${e.message || 'No message was written.'}\n\nReply to this email to answer them. The enquiry is also saved in the admin panel, under Enquiries.\n`,
  };
}

export async function sendWaiting() {
  if (!mailReady()) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    transport ??= nodemailer.createTransport({ host: config.mail.host, port: config.mail.port, secure: config.mail.port === 465, requireTLS: true, auth: { user: config.mail.user, pass: config.mail.pass }, connectionTimeout: 15000, socketTimeout: 30000 });
    do {
      again = false;
      for (const e of await Enquiry.find({ mail: 'waiting', createdAt: { $gt: new Date(Date.now() - 7 * 86400000) } }).sort('createdAt').limit(50).lean()) {
        await transport.sendMail(enquiryMail(e));
        await Enquiry.updateOne({ _id: e._id }, { mail: 'sent' });
      }
    } while (again);
  } catch (e) { console.error('Enquiry email not sent, will try again:', e.code || e.message); } finally { busy = false; }
}

export function startMail() {
  if (!mailReady()) { console.warn('Enquiry emails are off: set SMTP_USER, SMTP_PASS and MAIL_TO in server/.env. Enquiries are still saved in the admin panel.'); return; }
  sendWaiting(); setInterval(sendWaiting, 5 * 60000).unref();
}
