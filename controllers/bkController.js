// controllers/bkController.js
const { getDb } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

exports.updateAction = (req, res) => {
  const { bk_id, action_notes, status } = req.body;
  const db = getDb();
  db.prepare(`UPDATE bk_monitoring SET action_notes=?, status=?, counselor_id=?, updated_at=datetime('now') WHERE id=?`).run(action_notes, status, req.session.user.id, bk_id);
  res.json({ success: true });
};

exports.getStudentHistory = (req, res) => {
  const { student_id } = req.params;
  const db = getDb();
  const student = db.prepare(`SELECT s.*, c.name as class_name FROM students s JOIN classes c ON s.class_id=c.id WHERE s.id=?`).get(student_id);
  const logs = db.prepare(`SELECT * FROM attendance_logs WHERE student_id=? ORDER BY scan_date DESC, scan_time DESC LIMIT 90`).all(student_id);
  const summary = db.prepare(`SELECT status, COUNT(*) as count FROM attendance_logs WHERE student_id=? GROUP BY status`).all(student_id);
  res.json({ student, logs, summary });
};

exports.getNotifications = (req, res) => {
  const db = getDb();
  const notifications = db.prepare(`SELECT n.*, s.name as student_name, s.nis, c.name as class_name FROM notifications n JOIN students s ON s.id=n.student_id JOIN classes c ON s.class_id=c.id WHERE n.is_read=0 ORDER BY n.created_at DESC LIMIT 25`).all();
  res.json(notifications);
};

exports.markRead = (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read=1 WHERE id=?').run(req.params.id);
  res.json({ success: true });
};

exports.markAllRead = (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read=1').run();
  res.json({ success: true });
};

// controllers/studentController.js (merged here)
exports.getStudents = (req, res) => {
  const db = getDb();
  const { class_id, search } = req.query;
  let query = `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON s.class_id=c.id WHERE s.status='aktif'`;
  const params = [];
  if (class_id) { query += ' AND s.class_id=?'; params.push(class_id); }
  if (search) { query += ' AND (s.name LIKE ? OR s.nis LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  query += ' ORDER BY c.name, s.name';
  res.json(db.prepare(query).all(...params));
};

exports.addStudent = (req, res) => {
  const db = getDb();
  const { nis, name, birth_date, class_id, parent_name, parent_phone, address } = req.body;
  const crypto = require('crypto');
  const { v4: uuidv4 } = require('uuid');
  const id = uuidv4();
  const qrToken = crypto.createHash('sha256').update(`${id}${nis}${name}${Date.now()}`).digest('hex');
  try {
    db.prepare(`INSERT INTO students (id,nis,name,birth_date,class_id,qr_token,parent_name,parent_phone,address) VALUES (?,?,?,?,?,?,?,?,?)`).run(id, nis, name, birth_date, class_id, qrToken, parent_name, parent_phone, address);
    res.json({ success: true, id });
  } catch (e) {
    res.json({ success: false, message: e.message.includes('UNIQUE') ? 'NIS sudah terdaftar!' : e.message });
  }
};

exports.deleteStudent = (req, res) => {
  const db = getDb();
  db.prepare('UPDATE students SET status="tidak_aktif" WHERE id=?').run(req.params.id);
  res.json({ success: true });
};
