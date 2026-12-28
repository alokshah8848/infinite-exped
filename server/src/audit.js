import { AuditLog } from './models.js';

// One line per sign-in and per change. Nothing in the site can edit or delete these; MongoDB removes them after a year.
export async function audit(req, action, target = '', email = req.admin?.email ?? '') {
  try { await AuditLog.create({ action, target: String(target ?? '').slice(0, 160), email, ip: req.ip }); }
  catch (e) { console.error('Audit log failed:', action, e.message); }
}
