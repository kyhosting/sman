// controllers/authController.js
const { getDb } = require('../config/database');
const bcrypt = require('bcryptjs');

exports.showLogin = (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.render('login', { error: null });
};

exports.login = (req, res) => {
  const { username, password } = req.body;
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.render('login', { error: 'Username atau password salah!' });
  }
  req.session.user = { id: user.id, username: user.username, name: user.name, role: user.role, class_id: user.class_id };
  const map = { admin: '/dashboard/admin', kepsek: '/dashboard/kepsek', wali_kelas: '/dashboard/wali', bk: '/dashboard/bk', scanner: '/scanner', guru_piket: '/piket', orang_tua: '/portal-ortu' };
  res.redirect(map[user.role] || '/dashboard/admin');
};

exports.logout = (req, res) => {
  req.session.destroy();
  res.redirect('/');
};
