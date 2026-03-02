// controllers/dashboardController.js
const { getDb } = require('../config/database');
const moment = require('moment-timezone');
const TZ = 'Asia/Jakarta';

exports.mainDashboard = (req, res) => {
  const map = { admin: '/dashboard/admin', kepsek: '/dashboard/kepsek', wali_kelas: '/dashboard/wali', bk: '/dashboard/bk', scanner: '/scanner', guru_piket: '/piket' };
  res.redirect(map[req.session.user.role] || '/dashboard/admin');
};

exports.kepsekDashboard = (req, res) => {
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');

  const todayStats = db.prepare(`SELECT COUNT(CASE WHEN status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN status='terlambat' THEN 1 END) as terlambat, COUNT(CASE WHEN status='izin' THEN 1 END) as izin, COUNT(CASE WHEN status='sakit' THEN 1 END) as sakit, COUNT(CASE WHEN status='alpha' THEN 1 END) as alpha FROM attendance_logs WHERE scan_date=?`).get(today);
  const totalStudents = db.prepare('SELECT COUNT(*) as cnt FROM students WHERE status="aktif"').get().cnt;
  const totalClasses = db.prepare('SELECT COUNT(*) as cnt FROM classes').get().cnt;
  const bkCount = db.prepare('SELECT COUNT(*) as cnt FROM bk_monitoring WHERE status="aktif"').get().cnt;

  const classRanking = db.prepare(`SELECT c.name as class_name, c.grade, COUNT(CASE WHEN al.status IN ('hadir','terlambat') THEN 1 END) as hadir, COUNT(CASE WHEN al.status='terlambat' THEN 1 END) as terlambat, COUNT(DISTINCT s.id) as total_siswa, ROUND(COUNT(CASE WHEN al.status IN ('hadir','terlambat') THEN 1 END)*100.0/MAX(COUNT(DISTINCT s.id),1),1) as pct_hadir FROM classes c LEFT JOIN students s ON s.class_id=c.id AND s.status='aktif' LEFT JOIN attendance_logs al ON al.student_id=s.id AND al.scan_date=? GROUP BY c.id ORDER BY pct_hadir DESC`).all(today);

  const weeklyTrend = db.prepare(`SELECT scan_date, COUNT(CASE WHEN status IN ('hadir','terlambat') THEN 1 END) as total_hadir, COUNT(CASE WHEN status='terlambat' THEN 1 END) as terlambat, COUNT(*) as total FROM attendance_logs WHERE scan_date >= date(?,' -14 days') GROUP BY scan_date ORDER BY scan_date`).all(today);

  const topLate = db.prepare(`SELECT s.name, s.nis, c.name as class_name, s.late_count FROM students s JOIN classes c ON s.class_id=c.id WHERE s.late_count>0 ORDER BY s.late_count DESC LIMIT 10`).all();

  const gradeStats = db.prepare(`SELECT c.grade, COUNT(CASE WHEN al.status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN al.status='terlambat' THEN 1 END) as terlambat, COUNT(CASE WHEN al.status='izin' THEN 1 END) as izin, COUNT(CASE WHEN al.status='sakit' THEN 1 END) as sakit, COUNT(CASE WHEN al.status='alpha' THEN 1 END) as alpha FROM classes c LEFT JOIN students s ON s.class_id=c.id LEFT JOIN attendance_logs al ON al.student_id=s.id AND al.scan_date=? GROUP BY c.grade ORDER BY c.grade`).all(today);

  res.render('dashboard-kepsek', { user: req.session.user, todayStats, totalStudents, totalClasses, bkCount, classRanking, weeklyTrend: JSON.stringify(weeklyTrend), topLate, gradeStats: JSON.stringify(gradeStats), today: moment().tz(TZ).locale('id').format('dddd, DD MMMM YYYY') });
};

exports.waliDashboard = (req, res) => {
  const db = getDb();
  const user = req.session.user;
  const today = moment().tz(TZ).format('YYYY-MM-DD');
  if (!user.class_id) return res.render('error', { user, message: 'Belum Ada Kelas', detail: 'Akun Anda belum terhubung ke kelas manapun.' });

  const myClass = db.prepare('SELECT * FROM classes WHERE id=?').get(user.class_id);
  const todayStats = db.prepare(`SELECT COUNT(CASE WHEN al.status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN al.status='terlambat' THEN 1 END) as terlambat, COUNT(CASE WHEN al.status='izin' THEN 1 END) as izin, COUNT(CASE WHEN al.status='sakit' THEN 1 END) as sakit, COUNT(CASE WHEN al.status='alpha' THEN 1 END) as alpha, COUNT(DISTINCT s.id) as total_siswa FROM students s LEFT JOIN attendance_logs al ON al.student_id=s.id AND al.scan_date=? WHERE s.class_id=? AND s.status='aktif'`).get(today, user.class_id);

  const students = db.prepare(`SELECT s.*, al.status as today_status, al.scan_time as today_scan_time, al.late_minutes, (SELECT COUNT(*) FROM attendance_logs WHERE student_id=s.id AND status='hadir') as total_hadir, (SELECT COUNT(*) FROM attendance_logs WHERE student_id=s.id AND status='terlambat') as total_terlambat, (SELECT COUNT(*) FROM attendance_logs WHERE student_id=s.id AND status='izin') as total_izin, (SELECT COUNT(*) FROM attendance_logs WHERE student_id=s.id AND status='sakit') as total_sakit, (SELECT COUNT(*) FROM attendance_logs WHERE student_id=s.id AND status='alpha') as total_alpha, (SELECT COUNT(*) FROM bk_monitoring WHERE student_id=s.id AND status='aktif') as bk_active FROM students s LEFT JOIN attendance_logs al ON al.student_id=s.id AND al.scan_date=? WHERE s.class_id=? AND s.status='aktif' ORDER BY s.name`).all(today, user.class_id);

  const weekTrend = db.prepare(`SELECT scan_date, COUNT(CASE WHEN status IN ('hadir','terlambat') THEN 1 END) as hadir FROM attendance_logs WHERE student_id IN (SELECT id FROM students WHERE class_id=?) AND scan_date >= date(?,' -7 days') GROUP BY scan_date ORDER BY scan_date`).all(user.class_id, today);

  const pendingLeave = db.prepare(`SELECT lr.*, s.name as student_name FROM leave_requests lr JOIN students s ON s.id=lr.student_id WHERE s.class_id=? AND lr.status='pending' ORDER BY lr.created_at DESC`).all(user.class_id);

  res.render('dashboard-wali', { user, myClass, todayStats, students, weekTrend: JSON.stringify(weekTrend), pendingLeave, today: moment().tz(TZ).locale('id').format('dddd, DD MMMM YYYY') });
};

exports.bkDashboard = (req, res) => {
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');

  const bkStudents = db.prepare(`SELECT bk.*, s.name, s.nis, s.late_count, s.total_points, s.absent_streak, c.name as class_name FROM bk_monitoring bk JOIN students s ON s.id=bk.student_id JOIN classes c ON s.class_id=c.id ORDER BY bk.total_late DESC`).all();
  const stats = { total_aktif: bkStudents.filter(s => s.status === 'aktif').length, total_proses: bkStudents.filter(s => s.status === 'proses').length, total_selesai: bkStudents.filter(s => s.status === 'selesai').length };

  const riskStudents = db.prepare(`SELECT s.name, s.nis, c.name as class_name, COUNT(*) as absent_count FROM attendance_logs al JOIN students s ON s.id=al.student_id JOIN classes c ON s.class_id=c.id WHERE al.status IN ('alpha','sakit') AND al.scan_date >= date(?,' -7 days') GROUP BY s.id HAVING absent_count >= 2 ORDER BY absent_count DESC LIMIT 10`).all(today);

  const classDistribution = db.prepare(`SELECT c.name as class_name, COUNT(bk.id) as count FROM bk_monitoring bk JOIN students s ON s.id=bk.student_id JOIN classes c ON s.class_id=c.id WHERE bk.status='aktif' GROUP BY c.id ORDER BY count DESC`).all();

  res.render('dashboard-bk', { user: req.session.user, bkStudents, stats, riskStudents, classDistribution: JSON.stringify(classDistribution), today: moment().tz(TZ).locale('id').format('dddd, DD MMMM YYYY') });
};

exports.adminDashboard = (req, res) => {
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');

  const todayStats = db.prepare(`SELECT COUNT(CASE WHEN status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN status='terlambat' THEN 1 END) as terlambat, COUNT(CASE WHEN status='izin' THEN 1 END) as izin, COUNT(CASE WHEN status='sakit' THEN 1 END) as sakit FROM attendance_logs WHERE scan_date=?`).get(today);
  const totalStudents = db.prepare('SELECT COUNT(*) as cnt FROM students WHERE status="aktif"').get().cnt;
  const totalClasses = db.prepare('SELECT COUNT(*) as cnt FROM classes').get().cnt;
  const totalUsers = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
  const bkCount = db.prepare('SELECT COUNT(*) as cnt FROM bk_monitoring WHERE status="aktif"').get().cnt;
  const pendingLeave = db.prepare('SELECT COUNT(*) as cnt FROM leave_requests WHERE status="pending"').get().cnt;
  const session = db.prepare('SELECT * FROM attendance_sessions WHERE session_date=? AND is_active=1').get(today);
  const recentLogs = db.prepare(`SELECT al.*, s.name as student_name, s.nis, c.name as class_name FROM attendance_logs al JOIN students s ON s.id=al.student_id JOIN classes c ON s.class_id=c.id WHERE al.scan_date=? ORDER BY al.created_at DESC LIMIT 15`).all(today);
  const allUsers = db.prepare('SELECT u.*, c.name as class_name FROM users u LEFT JOIN classes c ON u.class_id=c.id ORDER BY u.role, u.name').all();

  res.render('dashboard-admin', { user: req.session.user, todayStats, totalStudents, totalClasses, totalUsers, bkCount, pendingLeave, session, recentLogs, allUsers, today: moment().tz(TZ).locale('id').format('dddd, DD MMMM YYYY') });
};

exports.piketDashboard = (req, res) => {
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');
  const notScanned = db.prepare(`SELECT s.*, c.name as class_name FROM students s JOIN classes c ON s.class_id=c.id WHERE s.status='aktif' AND s.id NOT IN (SELECT student_id FROM attendance_logs WHERE scan_date=?) ORDER BY c.name, s.name`).all(today);
  const scannedToday = db.prepare(`SELECT al.*, s.name as student_name, c.name as class_name FROM attendance_logs al JOIN students s ON s.id=al.student_id JOIN classes c ON s.class_id=c.id WHERE al.scan_date=? ORDER BY al.scan_time DESC`).all(today);
  const stats = db.prepare(`SELECT COUNT(CASE WHEN status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN status='terlambat' THEN 1 END) as terlambat, COUNT(*) as total FROM attendance_logs WHERE scan_date=?`).get(today);
  res.render('dashboard-piket', { user: req.session.user, notScanned, scannedToday, stats, today: moment().tz(TZ).locale('id').format('dddd, DD MMMM YYYY') });
};
