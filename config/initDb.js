// config/initDb.js
const { getDb } = require('./database');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

function initDb() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      grade INTEGER NOT NULL,
      major TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','kepsek','wali_kelas','bk','scanner','guru_piket','orang_tua')),
      class_id TEXT REFERENCES classes(id),
      phone TEXT,
      email TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      nis TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      birth_date TEXT NOT NULL,
      class_id TEXT NOT NULL REFERENCES classes(id),
      qr_token TEXT UNIQUE NOT NULL,
      total_points INTEGER DEFAULT 100,
      late_count INTEGER DEFAULT 0,
      absent_streak INTEGER DEFAULT 0,
      status TEXT DEFAULT 'aktif',
      parent_phone TEXT,
      parent_name TEXT,
      address TEXT,
      photo TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      id TEXT PRIMARY KEY,
      session_date TEXT NOT NULL,
      session_type TEXT DEFAULT 'pagi',
      label TEXT DEFAULT 'Absensi Pagi',
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      late_after TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_by TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_logs (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES students(id),
      session_id TEXT REFERENCES attendance_sessions(id),
      scan_date TEXT NOT NULL,
      scan_time TEXT NOT NULL,
      scan_type TEXT DEFAULT 'masuk',
      status TEXT NOT NULL CHECK(status IN ('hadir','terlambat','izin','sakit','alpha')),
      late_minutes INTEGER DEFAULT 0,
      point_deduction INTEGER DEFAULT 0,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bk_monitoring (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES students(id),
      total_late INTEGER DEFAULT 0,
      status TEXT DEFAULT 'aktif' CHECK(status IN ('aktif','proses','selesai')),
      action_notes TEXT,
      counselor_id TEXT REFERENCES users(id),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      student_id TEXT REFERENCES students(id),
      target_role TEXT DEFAULT 'bk',
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES students(id),
      request_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      type TEXT DEFAULT 'izin',
      attachment_url TEXT,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      reviewed_by TEXT REFERENCES users(id),
      reviewed_at TEXT,
      parent_note TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_calendar (
      id TEXT PRIMARY KEY,
      event_date TEXT NOT NULL,
      event_name TEXT NOT NULL,
      event_type TEXT DEFAULT 'libur',
      description TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      action TEXT NOT NULL,
      table_name TEXT,
      record_id TEXT,
      old_data TEXT,
      new_data TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ekskul (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      coach_id TEXT REFERENCES users(id),
      schedule TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ekskul_members (
      id TEXT PRIMARY KEY,
      ekskul_id TEXT REFERENCES ekskul(id),
      student_id TEXT REFERENCES students(id),
      joined_at TEXT DEFAULT (datetime('now'))
    );
  `);

  const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get();
  if (existing.cnt > 0) {
    console.log('✅ Database already initialized');
    return;
  }

  // ─── CLASSES: 10-1 to 10-11, 11-1 to 11-11, 12-1 to 12-11 ───
  const classes = [];
  [10, 11, 12].forEach(grade => {
    for (let i = 1; i <= 11; i++) {
      classes.push({
        id: uuidv4(),
        name: `${grade}-${i}`,
        grade,
        major: i <= 4 ? 'MIPA' : i <= 8 ? 'IPS' : 'Bahasa'
      });
    }
  });

  const insertClass = db.prepare('INSERT INTO classes (id, name, grade, major) VALUES (?, ?, ?, ?)');
  classes.forEach(c => insertClass.run(c.id, c.name, c.grade, c.major));

  // ─── SYSTEM USERS ───
  const users = [
    { id: uuidv4(), username: 'admin', password: bcrypt.hashSync('admin123', 10), name: 'Administrator Sistem', role: 'admin', class_id: null, phone: '081234567890' },
    { id: uuidv4(), username: 'kepsek', password: bcrypt.hashSync('kepsek123', 10), name: 'Drs. H. Ahmad Suryana, M.Pd', role: 'kepsek', class_id: null, phone: '081234567891' },
    { id: uuidv4(), username: 'bk1', password: bcrypt.hashSync('bk123', 10), name: 'Ibu Sari Dewi Rahayu, S.Pd', role: 'bk', class_id: null, phone: '081234567892' },
    { id: uuidv4(), username: 'bk2', password: bcrypt.hashSync('bk123', 10), name: 'Bpk. Dedi Kurniawan, S.Psi', role: 'bk', class_id: null, phone: '081234567893' },
    { id: uuidv4(), username: 'scanner', password: bcrypt.hashSync('scanner123', 10), name: 'Petugas Scanner Gerbang', role: 'scanner', class_id: null },
    { id: uuidv4(), username: 'piket', password: bcrypt.hashSync('piket123', 10), name: 'Guru Piket', role: 'guru_piket', class_id: null },
  ];

  // ─── WALI KELAS: one per class ───
  const waliNames = [
    'Bpk. Andi Santoso','Ibu Rina Kartika','Bpk. Hendra Wijaya','Ibu Dewi Lestari',
    'Bpk. Fajar Nugroho','Ibu Siti Aminah','Bpk. Doni Pratama','Ibu Yuni Astuti',
    'Bpk. Reza Maulana','Ibu Fitri Handayani','Bpk. Agus Setiawan',
    'Ibu Lina Kusuma','Bpk. Wahyu Hidayat','Ibu Maya Sari','Bpk. Eko Prasetyo',
    'Ibu Nita Rahayu','Bpk. Bambang Irawan','Ibu Sri Wahyuni','Bpk. Rizki Fauzi',
    'Ibu Endah Purnama','Bpk. Taufik Rahman',
    'Ibu Ani Suryani','Bpk. Yusuf Hakim','Ibu Citra Dewi','Bpk. Galih Prabowo',
    'Ibu Mira Santoso','Bpk. Dika Wicaksono','Ibu Ratna Sari','Bpk. Iwan Setiadi',
    'Ibu Putri Cahyani','Bpk. Arif Budiman','Ibu Hana Permata','Bpk. Bayu Nugraha',
  ];

  classes.forEach((cls, i) => {
    const grade = cls.grade;
    const num = (i % 11) + 1;
    const username = `wali${grade}_${num}`;
    const waliName = waliNames[i % waliNames.length];
    users.push({
      id: uuidv4(),
      username,
      password: bcrypt.hashSync('wali123', 10),
      name: waliName,
      role: 'wali_kelas',
      class_id: cls.id,
      phone: `0812${String(10000000 + i).slice(1)}`
    });
  });

  const insertUser = db.prepare('INSERT INTO users (id, username, password, name, role, class_id, phone) VALUES (?, ?, ?, ?, ?, ?, ?)');
  users.forEach(u => insertUser.run(u.id, u.username, u.password, u.name, u.role, u.class_id || null, u.phone || null));

  // ─── STUDENTS: 30 per class, NO attendance logs ───
  const firstNames = [
    'Aldi','Budi','Citra','Dian','Eka','Fajar','Gita','Hana','Ilham','Joko',
    'Kiki','Lina','Mira','Nanda','Oki','Putri','Qodir','Rina','Sari','Tono',
    'Udin','Vina','Wati','Yoga','Yuni','Zaki','Arif','Bella','Candra','Dewi'
  ];
  const lastNames = [
    'Pratama','Sari','Wijaya','Kusuma','Santoso','Rahayu','Wibowo','Nugroho','Utama','Handoko',
    'Permana','Lestari','Hidayat','Setiawan','Prasetyo','Kurniawan','Firmansyah','Anggraini','Purnama','Susanto'
  ];
  const parentNames = ['Bpk. Suparman','Ibu Sunarti','Bpk. Ridwan','Ibu Sumiati','Bpk. Heri','Ibu Rohani'];

  const insertStudent = db.prepare(`
    INSERT INTO students (id, nis, name, birth_date, class_id, qr_token, parent_name, parent_phone, address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let nisCounter = 20260001;
  classes.forEach((cls, ci) => {
    for (let i = 0; i < 30; i++) {
      const id = uuidv4();
      const nis = String(nisCounter++);
      const fn = firstNames[i % firstNames.length];
      const ln = lastNames[(ci + Math.floor(i / 5)) % lastNames.length];
      const name = `${fn} ${ln}`;
      const year = 2007 + Math.floor(cls.grade - 10);
      const month = String((i % 12) + 1).padStart(2, '0');
      const day = String((i % 28) + 1).padStart(2, '0');
      const qrToken = crypto.createHash('sha256').update(`${id}${nis}${name}${Date.now()}`).digest('hex');
      const pName = parentNames[i % parentNames.length];
      const pPhone = `0813${String(10000000 + nisCounter).slice(1)}`;
      const address = `Jl. Cikancung No. ${i + 1}, Bandung`;
      insertStudent.run(id, nis, name, `${year}-${month}-${day}`, cls.id, qrToken, pName, pPhone, address);
    }
  });

  // ─── TODAY SESSION ───
  const today = new Date().toISOString().split('T')[0];
  db.prepare(`INSERT INTO attendance_sessions (id, session_date, label, start_time, end_time, late_after, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(uuidv4(), today, 'Absensi Pagi', '06:00', '09:00', '07:15', users[0].id);

  // ─── ACADEMIC CALENDAR 2026 ───
  const holidays = [
    { date: '2026-01-01', name: 'Tahun Baru 2026', type: 'libur_nasional' },
    { date: '2026-01-27', name: 'Isra Mi\'raj', type: 'libur_nasional' },
    { date: '2026-02-17', name: 'Tahun Baru Imlek', type: 'libur_nasional' },
    { date: '2026-03-22', name: 'Hari Raya Nyepi', type: 'libur_nasional' },
    { date: '2026-04-02', name: 'Wafat Yesus Kristus', type: 'libur_nasional' },
    { date: '2026-04-04', name: 'Hari Paskah', type: 'libur_nasional' },
    { date: '2026-05-01', name: 'Hari Buruh Internasional', type: 'libur_nasional' },
    { date: '2026-05-14', name: 'Kenaikan Yesus Kristus', type: 'libur_nasional' },
    { date: '2026-05-23', name: 'Hari Raya Waisak', type: 'libur_nasional' },
    { date: '2026-06-01', name: 'Hari Lahir Pancasila', type: 'libur_nasional' },
    { date: '2026-06-19', name: 'Idul Adha 1447 H', type: 'libur_nasional' },
    { date: '2026-07-09', name: 'Tahun Baru Islam 1448 H', type: 'libur_nasional' },
    { date: '2026-08-17', name: 'HUT Kemerdekaan RI', type: 'libur_nasional' },
    { date: '2026-09-17', name: 'Maulid Nabi Muhammad SAW', type: 'libur_nasional' },
    { date: '2026-12-25', name: 'Hari Raya Natal', type: 'libur_nasional' },
    // School events
    { date: '2026-03-16', name: 'Ujian Akhir Semester', type: 'ujian' },
    { date: '2026-06-15', name: 'Penerimaan Rapor', type: 'akademik' },
    { date: '2026-07-13', name: 'Masa Orientasi Siswa Baru', type: 'akademik' },
    { date: '2026-10-05', name: 'Peringatan HUT Sekolah', type: 'sekolah' },
    { date: '2026-12-14', name: 'Ujian Semester Ganjil', type: 'ujian' },
  ];

  const insertHoliday = db.prepare('INSERT INTO academic_calendar (id, event_date, event_name, event_type) VALUES (?, ?, ?, ?)');
  holidays.forEach(h => insertHoliday.run(uuidv4(), h.date, h.name, h.type));

  console.log(`
✅ Database initialized successfully!
📚 Classes: ${classes.length} (33 kelas)
👥 Users: ${users.length}
   - 1 Admin, 1 Kepsek, 2 BK, 1 Scanner, 1 Piket
   - 33 Wali Kelas (wali10_1 s/d wali12_11)
🎓 Students: ${classes.length * 30} (30 per kelas, NO absensi)
📅 Calendar: ${holidays.length} event

🔑 Login Accounts:
   admin     / admin123
   kepsek    / kepsek123
   bk1       / bk123
   scanner   / scanner123
   piket     / piket123
   wali10_1  s/d wali12_11 / wali123
  `);
}

initDb();
