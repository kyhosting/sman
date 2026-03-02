// services/qrService.js
const QRCode = require('qrcode');
const { getDb } = require('../config/database');

exports.generateQR = async (studentId) => {
  const db = getDb();
  const student = db.prepare('SELECT s.*, c.name as class_name FROM students s JOIN classes c ON s.class_id=c.id WHERE s.id=?').get(studentId);
  if (!student) throw new Error('Student not found');
  const qrData = JSON.stringify({ token: student.qr_token, nis: student.nis });
  const qrImage = await QRCode.toDataURL(qrData, { errorCorrectionLevel: 'H', type: 'image/png', width: 300, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } });
  return { qrImage, student };
};
