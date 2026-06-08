# DigiBank Media

DigiBank Media adalah website simulasi transaksi perbankan digital untuk tugas mata kuliah Sistem Multimedia. Aplikasi berjalan langsung di browser tanpa database, backend, atau framework berat, dan menggunakan LocalStorage untuk menyimpan data.

## Role

### User / Nasabah

- Login dan register.
- Dashboard mobile banking.
- Cek saldo.
- Transfer dengan OTP simulasi.
- Aktivitas transaksi.
- Profil dan kompresi foto profil.
- Teknologi Media.
- Guidebook.

### Admin

- Dashboard admin.
- CRUD data nasabah.
- CRUD data rekening.
- CRUD data bank tujuan.
- CRUD data transaksi.
- CRUD promo / informasi banking.
- Statistik dan laporan transaksi.

## Akun Demo

User:
- Username: `demo`
- Password: `demo12345`
- Role: `user`
- Saldo awal: `Rp 5.000.000`

Admin:
- Username: `admin`
- Password: `admin12345`
- Role: `admin`

## Fitur User

- Landing page modern.
- Register dan login role-based.
- Dashboard dengan saldo, quick access, promo aktif, chart, dan aktivitas terbaru.
- Transfer digital dengan validasi saldo, status akun/rekening, OTP, animasi proses, audio sukses/error, dan bukti transaksi.
- Riwayat transaksi dengan filter dan pencarian.
- Profil dengan upload foto dan image compression memakai canvas.
- Teknologi Media dengan demo audio, chart, compression, security, dan signal visualization.
- Guidebook siap cetak atau simpan PDF.

## Fitur Admin CRUD

- `admin-dashboard.html`: statistik nasabah, rekening, transaksi, saldo, bank tujuan, promo aktif, chart, dan transaksi terbaru.
- `admin-nasabah.html`: tambah, lihat, edit, hapus, dan cari nasabah.
- `admin-rekening.html`: tambah, lihat, edit, hapus, update saldo, blokir/aktifkan rekening.
- `admin-bank.html`: tambah, lihat, edit, hapus bank tujuan.
- `admin-transaksi.html`: lihat semua transaksi, tambah manual, edit status/data, hapus, filter, cari, dan cetak laporan.
- `admin-promo.html`: tambah, lihat, edit, hapus promo. Promo aktif tampil di dashboard user.

## Elemen Multimedia

- Teks: informasi saldo, transaksi, notifikasi, validasi, dan panduan.
- Gambar: logo, ikon, ilustrasi banking, avatar, dan preview foto.
- Audio: suara klik, login, sukses, error, dan notifikasi.
- Animasi: loading login, reveal dashboard, progress transfer, animasi saldo, fade-in transaksi, progress kompresi, dan modal admin.
- Grafik: saldo, pemasukan, pengeluaran, aktivitas transaksi, dan statistik admin.
- Interaktivitas: register, login, transfer, filter, search, upload foto, CRUD, demo audio, dan demo signal wave.

## Teknik Multimedia

- Audio Processing: Web Audio API dengan AudioContext, OscillatorNode, dan GainNode.
- Signal Processing: canvas wave line, equalizer bar, dan signal pulse.
- Image Compression: canvas JavaScript untuk mengecilkan foto profil.
- Data Visualization: Chart.js dengan fallback canvas sederhana.
- Animation: CSS keyframes, transition, transform, opacity, dan requestAnimationFrame.
- Security: role-based redirect, session login, password masking, validasi password, OTP transfer, masking rekening, proteksi halaman, status akun, dan status rekening.

## Struktur Folder

```text
digibank-media/
|-- index.html
|-- login.html
|-- register.html
|-- dashboard.html
|-- saldo.html
|-- transfer.html
|-- aktivitas.html
|-- profil.html
|-- teknologi-media.html
|-- guidebook.html
|-- admin-dashboard.html
|-- admin-nasabah.html
|-- admin-rekening.html
|-- admin-bank.html
|-- admin-transaksi.html
|-- admin-promo.html
|-- README.md
|-- assets/
    |-- css/
    |   |-- style.css
    |-- js/
    |   |-- script.js
    |   |-- admin.js
    |   |-- audio.js
    |   |-- animation.js
    |-- img/
    |   |-- banking-hero.png
    |-- audio/
        |-- login-success.mp3
        |-- transfer-success.mp3
        |-- transfer-error.mp3
        |-- click.mp3
        |-- notification.mp3
```

## Cara Menjalankan

1. Buka folder `digibank-media`.
2. Jalankan `index.html` langsung di browser.
3. Login sebagai user atau admin menggunakan akun demo.
4. Tidak perlu database, server, atau backend.

Audio utama tidak memakai file MP3. Suara dibuat langsung menggunakan JavaScript Web Audio API sehingga tetap berbunyi meskipun file audio placeholder tidak diganti.
