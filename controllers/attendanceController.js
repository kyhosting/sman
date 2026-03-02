// controllers/attendanceController.js
const { getDb } = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment-timezone');
const TZ = 'Asia/Jakarta';

exports.scanQR = (req, res) => {
  const { qr_token } = req.body;
  const db = getDb();
  const now = moment().tz(TZ);
  const today = now.format('YYYY-MM-DD');
  const currentTime = now.format('HH:mm:ss');

  try {
    const student = db.prepare(`
      SELECT s.*, c.name as class_name 
      FROM students s JOIN classes c ON s.class_id = c.id 
      WHERE s.qr_token = ? AND s.status = 'aktif'
    `).get(qr_token);

    if (!student) return res.json({ success: false, message: 'QR Code tidak dikenali!', type: 'error' });

    const session = db.prepare('SELECT * FROM attendance_sessions WHERE session_date = ? AND is_active = 1').get(today);
    if (!session) return res.json({ success: false, message: 'Tidak ada sesi absensi aktif hari ini!', type: 'error' });

    const existing = db.prepare('SELECT * FROM attendance_logs WHERE student_id = ? AND scan_date = ? AND scan_type = "masuk"').get(student.id, today);
    if (existing) return res.json({ success: false, message: `${student.name} sudah absen hari ini (${existing.scan_time})`, type: 'duplicate', student: { name: student.name, class: student.class_name } });

    const lateAfter = moment.tz(`${today} ${session.late_after}`, 'YYYY-MM-DD HH:mm', TZ);
    const isLate = now.isAfter(lateAfter);
    const status = isLate ? 'terlambat' : 'hadir';
    const lateMinutes = isLate ? now.diff(lateAfter, 'minutes') : 0;
    const pointDeduction = isLate ? Math.min(Math.ceil(lateMinutes / 5) * 2, 20) : 0;

    db.prepare(`INSERT INTO attendance_logs (id,student_id,session_id,scan_date,scan_time,scan_type,status,late_minutes,point_deduction) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(uuidv4(), student.id, session.id, today, currentTime, 'masuk', status, lateMinutes, pointDeduction);

    if (isLate) {
      db.prepare('UPDATE students SET late_count=late_count+1, total_points=MAX(0,total_points-?) WHERE id=?').run(pointDeduction, student.id);
    }
    db.prepare('UPDATE students SET absent_streak=0 WHERE id=?').run(student.id);

    const updated = db.prepare('SELECT * FROM students WHERE id=?').get(student.id);
    let bkWarning = false, bkMessage = '';

    if (isLate && updated.late_count >= 3) {
      bkWarning = true;
      bkMessage = `⚠️ ${student.name} telah terlambat ${updated.late_count} kali! Segera koordinasi dengan guru BK.`;
      const existingBK = db.prepare('SELECT * FROM bk_monitoring WHERE student_id=? AND status!="selesai"').get(student.id);
      if (!existingBK) {
        db.prepare('INSERT INTO bk_monitoring (id,student_id,total_late,status) VALUES (?,?,?,"aktif")').run(uuidv4(), student.id, updated.late_count);
      } else {
        db.prepare('UPDATE bk_monitoring SET total_late=?, updated_at=datetime("now") WHERE id=?').run(updated.late_count, existingBK.id);
      }
      db.prepare('INSERT INTO notifications (id,type,message,student_id,target_role) VALUES (?,?,?,?,?)').run(uuidv4(), 'bk_warning', bkMessage, student.id, 'bk');
    }

    // AI Risk detection: 3+ absences in last 7 days
    const recentAbsent = db.prepare(`SELECT COUNT(*) as cnt FROM attendance_logs WHERE student_id=? AND scan_date >= date('now','-7 days') AND status IN ('alpha','sakit')`).get(student.id);
    if (recentAbsent.cnt >= 3) {
      db.prepare('INSERT INTO notifications (id,type,message,student_id,target_role) VALUES (?,?,?,?,?)').run(uuidv4(), 'risk_alert', `🔍 Siswa ${student.name} terdeteksi berisiko: ${recentAbsent.cnt} kali tidak hadir dalam 7 hari terakhir.`, student.id, 'bk');
    }

    return res.json({ success: true, type: status, bkWarning, bkMessage, student: { name: student.name, nis: student.nis, class: student.class_name, lateCount: updated.late_count, totalPoints: updated.total_points }, attendance: { status, scanTime: currentTime, lateMinutes, pointDeduction }, message: isLate ? `${student.name} TERLAMBAT ${lateMinutes} menit` : `${student.name} HADIR tepat waktu` });
  } catch (err) {
    console.error(err);
    return res.json({ success: false, message: 'Kesalahan sistem!', type: 'error' });
  }
};

exports.manualAbsence = (req, res) => {
  const { student_id, status, notes } = req.body;
  const db = getDb();
  const now = moment().tz(TZ);
  const today = now.format('YYYY-MM-DD');
  const session = db.prepare('SELECT * FROM attendance_sessions WHERE session_date=? AND is_active=1').get(today);
  if (!session) return res.json({ success: false, message: 'Tidak ada sesi aktif!' });
  const existing = db.prepare('SELECT * FROM attendance_logs WHERE student_id=? AND scan_date=?').get(student_id, today);
  if (existing) return res.json({ success: false, message: 'Siswa sudah diabsen!' });
  db.prepare('INSERT INTO attendance_logs (id,student_id,session_id,scan_date,scan_time,status,notes) VALUES (?,?,?,?,?,?,?)').run(uuidv4(), student_id, session.id, today, now.format('HH:mm:ss'), status, notes);
  // Audit
  db.prepare('INSERT INTO audit_logs (id,user_id,action,table_name,record_id,new_data) VALUES (?,?,?,?,?,?)').run(uuidv4(), null, 'manual_absence', 'attendance_logs', student_id, JSON.stringify({ status, notes }));
  res.json({ success: true, message: 'Absensi berhasil dicatat!' });
};

exports.getStats = (req, res) => {
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');
  const stats = db.prepare(`SELECT COUNT(CASE WHEN status='hadir' THEN 1 END) as hadir, COUNT(CASE WHEN status='terlambat' THEN 1 END) as terlambat, COUNT(CASE WHEN status='izin' THEN 1 END) as izin, COUNT(CASE WHEN status='sakit' THEN 1 END) as sakit, COUNT(CASE WHEN status='alpha' THEN 1 END) as alpha, COUNT(*) as total_scanned FROM attendance_logs WHERE scan_date=?`).get(today);
  const totalStudents = db.prepare('SELECT COUNT(*) as cnt FROM students WHERE status="aktif"').get().cnt;
  const bkCount = db.prepare('SELECT COUNT(*) as cnt FROM bk_monitoring WHERE status="aktif"').get().cnt;
  const pendingLeave = db.prepare('SELECT COUNT(*) as cnt FROM leave_requests WHERE status="pending"').get().cnt;
  res.json({ ...stats, totalStudents, bkCount, pendingLeave });
};

exports.leaveRequest = (req, res) => {
  const { student_id, reason, type, parent_note } = req.body;
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');
  db.prepare('INSERT INTO leave_requests (id,student_id,request_date,reason,type,parent_note) VALUES (?,?,?,?,?,?)').run(uuidv4(), student_id, today, reason, type, parent_note || null);
  res.json({ success: true, message: 'Permohonan izin berhasil dikirim!' });
};

exports.approveLeave = (req, res) => {
  const { request_id, action } = req.body;
  const db = getDb();
  const status = action === 'approve' ? 'approved' : 'rejected';
  db.prepare('UPDATE leave_requests SET status=?, reviewed_by=?, reviewed_at=datetime("now") WHERE id=?').run(status, req.session.user.id, request_id);
  if (status === 'approved') {
    const req2 = db.prepare('SELECT * FROM leave_requests WHERE id=?').get(request_id);
    if (req2) {
      const session = db.prepare('SELECT * FROM attendance_sessions WHERE session_date=? AND is_active=1').get(req2.request_date);
      const existing = db.prepare('SELECT * FROM attendance_logs WHERE student_id=? AND scan_date=?').get(req2.student_id, req2.request_date);
      if (!existing) db.prepare('INSERT INTO attendance_logs (id,student_id,session_id,scan_date,scan_time,status,notes) VALUES (?,?,?,?,?,?,?)').run(uuidv4(), req2.student_id, session?.id || null, req2.request_date, '07:00:00', req2.type, `Izin: ${req2.reason}`);
    }
  }
  res.json({ success: true });
};

exports.massAlpha = (req, res) => {
  const db = getDb();
  const today = moment().tz(TZ).format('YYYY-MM-DD');
  const session = db.prepare('SELECT * FROM attendance_sessions WHERE session_date=? AND is_active=1').get(today);
  if (!session) return res.json({ success: false, message: 'Tidak ada sesi aktif!' });
  const notScanned = db.prepare(`SELECT s.id FROM students s WHERE s.status='aktif' AND s.id NOT IN (SELECT student_id FROM attendance_logs WHERE scan_date=?)`).all(today);
  let count = 0;
  notScanned.forEach(s => {
    db.prepare('INSERT INTO attendance_logs (id,student_id,session_id,scan_date,scan_time,status,notes) VALUES (?,?,?,?,?,?,?)').run(uuidv4(), s.id, session.id, today, moment().tz(TZ).format('HH:mm:ss'), 'alpha', 'Auto: tidak hadir');
    count++;
  });
  res.json({ success: true, message: `${count} siswa ditandai alpha` });
};
