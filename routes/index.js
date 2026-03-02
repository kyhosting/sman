// routes/index.js
const express = require('express');
const r = express.Router();
const auth = require('../controllers/authController');
const dash = require('../controllers/dashboardController');
const attend = require('../controllers/attendanceController');
const bk = require('../controllers/bkController');
const qrSvc = require('../services/qrService');
const { requireAuth, requireRole } = require('../middlewares/auth');
const { getDb } = require('../config/database');
const moment = require('moment-timezone');

// Landing page
r.get('/', (req, res) => res.render('landing'));

// Auth
r.get('/login', auth.showLogin);
r.post('/login', auth.login);
r.get('/logout', auth.logout);

// Dashboard routing
r.get('/dashboard', requireAuth, dash.mainDashboard);
r.get('/dashboard/admin', requireAuth, requireRole('admin'), dash.adminDashboard);
r.get('/dashboard/kepsek', requireAuth, requireRole('kepsek','admin'), dash.kepsekDashboard);
r.get('/dashboard/wali', requireAuth, requireRole('wali_kelas','admin'), dash.waliDashboard);
r.get('/dashboard/bk', requireAuth, requireRole('bk','admin'), dash.bkDashboard);
r.get('/piket', requireAuth, requireRole('guru_piket','admin'), dash.piketDashboard);

// Scanner
r.get('/scanner', requireAuth, requireRole('scanner','admin','guru_piket'), (req, res) => res.render('scanner', { user: req.session.user }));

// Students page
r.get('/students', requireAuth, requireRole('admin','wali_kelas'), (req, res) => {
  const db = getDb();
  const classes = db.prepare('SELECT * FROM classes ORDER BY grade, name').all();
  const classId = req.query.class_id || (req.session.user.class_id || classes[0]?.id);
  const students = db.prepare(`SELECT s.*, c.name as class_name FROM students s JOIN classes c ON s.class_id=c.id WHERE s.class_id=? AND s.status='aktif' ORDER BY s.name`).all(classId);
  const selectedClass = db.prepare('SELECT * FROM classes WHERE id=?').get(classId);
  res.render('students', { user: req.session.user, students, classes, selectedClass });
});

// Calendar page
r.get('/kalender', requireAuth, (req, res) => {
  const db = getDb();
  const events = db.prepare('SELECT * FROM academic_calendar ORDER BY event_date').all();
  res.render('kalender', { user: req.session.user, events: JSON.stringify(events) });
});

// API
r.post('/api/scan', requireAuth, attend.scanQR);
r.get('/api/stats', requireAuth, attend.getStats);
r.post('/api/manual-absence', requireAuth, requireRole('wali_kelas','admin','bk','guru_piket'), attend.manualAbsence);
r.post('/api/mass-alpha', requireAuth, requireRole('admin','guru_piket'), attend.massAlpha);
r.post('/api/leave', requireAuth, attend.leaveRequest);
r.post('/api/leave/action', requireAuth, requireRole('wali_kelas','admin'), attend.approveLeave);

// BK API
r.post('/api/bk/action', requireAuth, requireRole('bk','admin'), bk.updateAction);
r.get('/api/bk/history/:student_id', requireAuth, bk.getStudentHistory);
r.get('/api/notifications', requireAuth, bk.getNotifications);
r.post('/api/notifications/:id/read', requireAuth, bk.markRead);
r.post('/api/notifications/read-all', requireAuth, bk.markAllRead);

// Students API
r.get('/api/students', requireAuth, bk.getStudents);
r.post('/api/students', requireAuth, requireRole('admin'), bk.addStudent);
r.delete('/api/students/:id', requireAuth, requireRole('admin'), bk.deleteStudent);

// Session API
r.post('/api/session', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { label, start_time, end_time, late_after, session_date } = req.body;
  const { v4: uuidv4 } = require('uuid');
  db.prepare('UPDATE attendance_sessions SET is_active=0 WHERE session_date=?').run(session_date);
  db.prepare('INSERT INTO attendance_sessions (id,session_date,label,start_time,end_time,late_after,created_by) VALUES (?,?,?,?,?,?,?)').run(uuidv4(), session_date, label, start_time, end_time, late_after, req.session.user.id);
  res.json({ success: true });
});

// QR Generation
r.get('/qr/:student_id', requireAuth, requireRole('admin','wali_kelas'), async (req, res) => {
  try {
    const { qrImage, student } = await qrSvc.generateQR(req.params.student_id);
    res.render('qr-card', { qrImage, student });
  } catch (e) { res.status(404).send('Siswa tidak ditemukan'); }
});

// QR bulk class
r.get('/qr-class/:class_id', requireAuth, requireRole('admin'), async (req, res) => {
  const db = getDb();
  const students = db.prepare('SELECT * FROM students WHERE class_id=? AND status="aktif" ORDER BY name').all(req.params.class_id);
  const QRCode = require('qrcode');
  const results = [];
  for (const s of students) {
    const img = await QRCode.toDataURL(JSON.stringify({ token: s.qr_token, nis: s.nis }), { width: 200, margin: 1, color: { dark: '#0f172a', light: '#fff' } });
    results.push({ ...s, qrImage: img });
  }
  const cls = db.prepare('SELECT * FROM classes WHERE id=?').get(req.params.class_id);
  res.render('qr-bulk', { students: results, cls });
});

// Report page
r.get('/laporan', requireAuth, requireRole('admin','kepsek','wali_kelas','bk'), (req, res) => {
  const db = getDb();
  const classes = db.prepare('SELECT * FROM classes ORDER BY grade, name').all();
  res.render('laporan', { user: req.session.user, classes });
});

// Report API
r.get('/api/report', requireAuth, (req, res) => {
  const db = getDb();
  const { class_id, from, to } = req.query;
  let query = `SELECT s.name, s.nis, c.name as class_name, COUNT(CASE WHEN al.status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN al.status='terlambat' THEN 1 END) as terlambat, COUNT(CASE WHEN al.status='izin' THEN 1 END) as izin, COUNT(CASE WHEN al.status='sakit' THEN 1 END) as sakit, COUNT(CASE WHEN al.status='alpha' THEN 1 END) as alpha, COUNT(al.id) as total FROM students s JOIN classes c ON s.class_id=c.id LEFT JOIN attendance_logs al ON al.student_id=s.id AND al.scan_date BETWEEN ? AND ? WHERE s.status='aktif'`;
  const params = [from, to];
  if (class_id) { query += ' AND s.class_id=?'; params.push(class_id); }
  query += ' GROUP BY s.id ORDER BY c.name, s.name';
  res.json(db.prepare(query).all(...params));
});

module.exports = r;
