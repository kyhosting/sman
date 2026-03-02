// server.js
require('./config/initDb');
const express = require('express');
const session = require('express-session');
const path = require('path');
const moment = require('moment-timezone');
require('moment/locale/id');
moment.locale('id');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({ secret: 'sma-cikancung-kiki-faizal-2026', resave: false, saveUninitialized: false, cookie: { maxAge: 24 * 3600 * 1000 } }));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.use('/', require('./routes/index'));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { user: req.session?.user || null, message: 'Kesalahan Server', detail: err.message });
});

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════╗
║     🎓 SUPER SMART SCHOOL SYSTEM v2.0            ║
║     SMA NEGERI 1 CIKANCUNG                       ║
║     Support By: KIKI FAIZAL                      ║
╠══════════════════════════════════════════════════╣
║  🚀 http://localhost:${PORT}                        ║
║  📅 ${moment().tz('Asia/Jakarta').format('dddd, DD MMMM YYYY HH:mm')} WIB   ║
╠══════════════════════════════════════════════════╣
║  AKUN LOGIN:                                     ║
║  admin        / admin123                         ║
║  kepsek       / kepsek123                        ║
║  bk1          / bk123                            ║
║  scanner      / scanner123                       ║
║  piket        / piket123                         ║
║  wali10_1~11  / wali123 (Kelas 10)               ║
║  wali11_1~11  / wali123 (Kelas 11)               ║
║  wali12_1~11  / wali123 (Kelas 12)               ║
╚══════════════════════════════════════════════════╝
  `);
});
