# 🎓 SUPER SMART SCHOOL SYSTEM v2.0
## SMA NEGERI 1 CIKANCUNG
### Support By KIKI FAIZAL · © 2026

---

## 🚀 INSTALASI (3 Langkah)

```bash
# 1. Masuk ke folder
cd smart-sma-v2

# 2. Install dependencies
npm install

# 3. Jalankan server
npm start
```

Buka browser: **http://localhost:3000**

> Database & akun demo otomatis dibuat saat pertama kali dijalankan.

---

## 🏫 STRUKTUR KELAS (33 Kelas)

| Angkatan | Kelas |
|----------|-------|
| Kelas 10 | 10-1, 10-2, 10-3, 10-4, 10-5, 10-6, 10-7, 10-8, 10-9, 10-10, 10-11 |
| Kelas 11 | 11-1, 11-2, 11-3, 11-4, 11-5, 11-6, 11-7, 11-8, 11-9, 11-10, 11-11 |
| Kelas 12 | 12-1, 12-2, 12-3, 12-4, 12-5, 12-6, 12-7, 12-8, 12-9, 12-10, 12-11 |

**990 siswa total** (30 per kelas) — belum ada absensi sama sekali, siap pakai.

---

## 👤 AKUN LOGIN

| Username | Password | Role | Akses |
|----------|----------|------|-------|
| admin | admin123 | Administrator | Semua fitur |
| kepsek | kepsek123 | Kepala Sekolah | Dashboard Kepsek |
| bk1 | bk123 | Guru BK | Dashboard BK |
| bk2 | bk123 | Guru BK | Dashboard BK |
| scanner | scanner123 | Scanner | Scanner QR |
| piket | piket123 | Guru Piket | Dashboard Piket |
| **wali10_1** | wali123 | Wali Kelas 10-1 | Dashboard Wali |
| wali10_2 | wali123 | Wali Kelas 10-2 | Dashboard Wali |
| ... | ... | ... | ... |
| **wali10_11** | wali123 | Wali Kelas 10-11 | Dashboard Wali |
| **wali11_1** | wali123 | Wali Kelas 11-1 | Dashboard Wali |
| ... | ... | ... | ... |
| **wali12_11** | wali123 | Wali Kelas 12-11 | Dashboard Wali |

---

## ✨ FITUR LENGKAP v2.0

### 🌐 Landing Page
- Halaman beranda tentang sekolah
- Jam digital real-time WIB (tanpa refresh)
- Kalender akademik interaktif (browsable 2020–2040)
- Profil developer KIKI FAIZAL
- Statistik sekolah
- Animasi partikel & cursor custom

### 📷 Scanner QR
- Scan via kamera browser (mendukung kamera belakang HP)
- Input manual token
- Deteksi terlambat otomatis berdasarkan jam sesi
- Anti duplikat scan per hari
- Notifikasi BK muncul langsung saat scan siswa ≥3 terlambat

### 👑 Dashboard Kepala Sekolah
- Statistik real-time seluruh sekolah
- Grafik tren 14 hari, komposisi kehadiran (donut), per angkatan
- Ranking disiplin 33 kelas dengan progress bar
- Top 10 siswa paling sering terlambat

### 👨‍🏫 Dashboard Wali Kelas (33 akun)
- Hanya melihat kelas masing-masing
- Daftar 30 siswa dengan status hari ini
- Input absensi manual (izin/sakit/alpha)
- Approval surat izin digital dari orang tua
- Cetak QR Card per siswa atau seluruh kelas
- Status awal BERSIH — tidak ada absensi

### 🧑‍💼 Dashboard BK
- Otomatis menerima siswa terlambat ≥3 kali
- Deteksi risiko AI: pola absen berulang
- Input tindakan pembinaan per siswa
- Riwayat lengkap keterlambatan
- Filter status: Aktif / Proses / Selesai

### ⚙️ Dashboard Admin
- Kelola sesi absensi (buat/update)
- Lihat feed scan terbaru real-time
- Quick nav ke semua dashboard
- Daftar semua akun wali kelas

### 🏫 Dashboard Guru Piket
- Lihat daftar siswa yang belum scan
- Input absensi manual per siswa
- Alpha massal satu klik
- Feed scan real-time

### 📊 Laporan
- Filter per kelas, per periode
- Export-ready (print/PDF)
- Ringkasan statistik
- Persentase kehadiran per siswa

### 📅 Kalender Akademik
- Kalender interaktif browsable dari 2020–2040
- Hari libur nasional 2026 lengkap
- Event sekolah & ujian
- Sidebar event bulan ini

### 🔲 QR Card
- Print QR per siswa (single card)
- Print QR seluruh kelas (bulk, grid layout)
- Siap cetak / print

### 📝 Izin Digital
- Wali kelas bisa approve/reject dari dashboard
- Otomatis tercatat di absensi jika approved

### 🤖 Deteksi Risiko AI
- Otomatis flagging siswa absen ≥3 kali dalam 7 hari
- Muncul di dashboard BK sebagai peringatan

---

## 📡 API ENDPOINTS

| Method | URL | Deskripsi |
|--------|-----|-----------|
| POST | /api/scan | Proses scan QR |
| GET | /api/stats | Statistik hari ini |
| POST | /api/manual-absence | Input manual |
| POST | /api/mass-alpha | Alpha massal |
| POST | /api/leave | Kirim izin |
| POST | /api/leave/action | Approve/reject izin |
| POST | /api/bk/action | Update tindakan BK |
| GET | /api/bk/history/:id | Riwayat siswa |
| GET | /api/notifications | Notifikasi baru |
| POST | /api/notifications/read-all | Tandai semua baca |
| GET | /api/students | Daftar siswa |
| POST | /api/students | Tambah siswa |
| POST | /api/session | Buat sesi absensi |
| GET | /api/report | Data laporan |

---

## 🎨 DESAIN SISTEM

- **Tema**: Dark Premium — `#020617` base
- **Aksen**: Neon Biru `#00c8ff`
- **Font**: Syne (display) + DM Sans (body) + JetBrains Mono (kode)
- **UI Style**: Glassmorphism + Gradient mesh + Animasi smooth
- **Responsif**: Desktop, Tablet, Mobile

---

*© 2026 Smart School System — SMA Negeri 1 Cikancung — Support By KIKI FAIZAL*
