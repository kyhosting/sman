// middlewares/auth.js
exports.requireAuth = (req, res, next) => {
  if (!req.session.user) return res.redirect('/login');
  next();
};

exports.requireRole = (...roles) => (req, res, next) => {
  if (!req.session.user) return res.redirect('/login');
  if (!roles.includes(req.session.user.role)) {
    return res.status(403).render('error', { 
      user: req.session.user,
      message: 'Akses Ditolak', 
      detail: 'Anda tidak memiliki izin untuk mengakses halaman ini.' 
    });
  }
  next();
};
