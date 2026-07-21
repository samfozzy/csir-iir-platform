const db = require('./db');

function notify(userId, message, link = null) {
  if (!userId) return;
  db.prepare('INSERT INTO notifications (user_id, message, link) VALUES (?, ?, ?)').run(userId, message, link);
}

// Notify every active user holding a given role within a specific institute
// (e.g. all accountants at CSIR-IIR, not accountants across every institute).
function notifyRole(role, institute_id, message, link = null) {
  const users = db.prepare('SELECT id FROM users WHERE role = ? AND institute_id = ? AND active = 1').all(role, institute_id);
  const stmt = db.prepare('INSERT INTO notifications (user_id, message, link) VALUES (?, ?, ?)');
  users.forEach(u => stmt.run(u.id, message, link));
}

module.exports = { notify, notifyRole };
