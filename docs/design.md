# AI Ops: Desain

Dokumen ini adalah sumber kebenaran untuk tampilan AI Ops. Bagian 1 sampai 6 diambil dari kode yang berjalan (`web/src/styles/*.css`, `AppShell.tsx`), jadi angkanya bisa dipercaya. Bagian 7 mencatat halaman beserta status kepastian isinya. Bagian 8 berisi prompt untuk membuat PNG.

## 1. Tujuan dan pengguna

AI Ops dipakai satu orang yang bertanggung jawab atas beberapa server (admin, DevOps). Pekerjaannya: memantau, memberi perintah lewat agen AI dengan persetujuan manusia, dan belajar. Karena perintah bisa mengubah server nyata, **kejelasan lebih penting daripada hiasan**.

Tiga hal yang harus selalu jelas di layar mana pun:
1. Apa yang sedang terjadi, dan apakah butuh tindakan saya.
2. Perintah apa yang akan dijalankan, apa dampaknya, dan tombol setujui atau tolak.
3. Server mana yang sedang saya urus.

## 2. Prinsip

- **Lembar kerja teknisi:** kertas hangat, tinta grafit, satu aksen oranye bata. Tanpa gradasi dan tanpa bayangan (satu pengecualian: daftar pop-over).
- **Satu aksen:** oranye hanya untuk "perhatian" (perlu persetujuan, langkah aktif, tombol utama sekunder). Status memakai warna status (hijau, kuning, merah, biru), bukan oranye.
- **Padat tetapi terbaca:** teks 15 px, banyak data per layar, tetapi jarak dan garis tipis menjaga keterbacaan.
- **Status tidak boleh hanya warna:** selalu ada teks atau ikon (lencana "ubah", "selesai", "gagal (exit 1)").
- **Kode dan perintah selalu monospace** di blok gelap.
- **Terang dan gelap** sama-sama kelas satu (ikut pengaturan sistem).

## 3. Token

### Warna

| Token | Terang | Gelap | Pemakaian |
|---|---|---|---|
| `--bg` | `#f3f2ee` | `#141619` | Latar halaman |
| `--panel` | `#faf9f6` | `#1a1d21` | Kartu, sidebar, input |
| `--panel-2` | `#edece7` | `#22262b` | Latar sekunder, hover, baris tabel terpilih |
| `--ink` | `#1d1f23` | `#e7e5e0` | Teks utama, tombol utama |
| `--muted` | `#5f636b` | `#9a9ea6` | Teks sekunder, label |
| `--line` | `#d9d7cf` | `#2e3238` | Garis tipis |
| `--line-strong` | `#bcb9ae` | `#444950` | Garis tombol dan input |
| `--accent` | `#b4541a` | `#e0955a` | Perhatian, fokus, langkah aktif |
| `--accent-soft` | `#f1e2d5` | `#34271d` | Latar item aktif |
| `--ok` | `#2c7a55` | `#5fb98a` | Sehat, selesai |
| `--warn` | `#9c6b0c` | `#d9a441` | Peringatan |
| `--bad` | `#b23a31` | `#e2766c` | Gagal, diblokir, bahaya |
| `--info` | `#2f6fd6` | `#7aa7f0` | Informasi, jaringan |
| `--code-bg` / `--code-ink` | `#121418` / `#e7e5e0` | sama | Blok kode dan perintah |

### Tipografi

- UI: **IBM Plex Sans** (cadangan: system-ui). Mono: **IBM Plex Mono**.
- Dasar 15 px, tinggi baris 1,5. Judul halaman (h1) 1,2 rem, semibold. Judul seksi (h2) 0,95 rem, semibold. Label kecil 0,78 rem, `--muted`.
- Label kategori: huruf besar, 0,68 sampai 0,72 rem, jarak huruf 0,06 sampai 0,08 em, `--muted`.

### Bentuk

- Radius: **5 px** (tombol, kartu, input), 6 sampai 8 px (panel besar, pop-over). Tidak ada sudut sangat bulat, kecuali lencana dan chip (pil).
- Garis tipis 1 px, tanpa bayangan. Pop-over boleh bayangan lembut.
- Ikon: **Lucide**, garis tipis, 16 px di teks, 18 px di judul halaman. Tanpa emoji.

## 4. Tata letak

- **Kerangka:** sidebar tetap 224 px di kiri (sticky), konten di kanan dengan lebar maksimum 1180 px (halaman lebar seperti Arsitektur: 1560 px). Padding konten 22 px atas, 16 sampai 36 px samping.
- **Sidebar** dikelompokkan: *Pantau* (Ringkasan, Monitor, Insiden, Server, Layanan), *Kelola* (Pemeliharaan, Inventaris, Cek CVE, Chat, Setup, Standar), *Uji* (Arsitektur, Playground, Uji beban), *Lainnya* (Pemakaian token, Panduan, Belajar, Pengaturan). Item aktif: latar `--ink`, teks `--bg`. Lencana angka oranye (merah untuk bahaya) di kanan item. "Keluar" di dasar.
- **Kolom:** satu kolom di layar sempit, dua kolom sama lebar mulai 980 px, atau 1,4 : 1 untuk halaman bertipe "isi utama + panel samping".
- **Responsif:** di bawah 800 px sidebar menjadi laci dari kiri (lebar 290 px) dengan bilah atas 52 px dan tombol menu. Target sentuh minimal 40 px.
- **Kepala halaman:** judul dengan ikon di kiri, aksi (pilih server, tombol) di kanan, jarak bawah 18 px.

## 5. Komponen

| Komponen | Aturan |
|---|---|
| **Tombol** | Garis `--line-strong`, latar transparan, radius 5 px, teks 0,86 rem. **Utama:** latar `--ink`, teks `--bg`. Hover: latar `--panel-2`. Nonaktif: 50% buram. Fokus: kontur 2 px `--accent`. |
| **Lencana (badge)** | Ikon + teks kecil, warna sesuai status (`ok`, `warn`, `bad`, `info`, `mute`). Dipakai untuk kelas perintah (baca, ubah, diblokir) dan status (selesai, gagal, menunggu). |
| **Kartu** | Garis `--line`, latar `--panel`, radius 5 px, kepala (`hd`) berisi lencana dan ID, badan (`bd`). Varian **menunggu persetujuan:** garis oranye + cincin tipis. Varian **diblokir:** garis merah. |
| **Blok perintah** | Latar gelap, mono, bisa digulir. Di atasnya satu baris "tujuan" dalam bahasa awam. |
| **Penjelasan perintah** | Lipatan di bawah blok perintah: arti tiap baris, dampak, cara membatalkan. Terbuka otomatis saat menunggu persetujuan. |
| **Keluaran** | Lipatan "Keluaran (exit N)", mono, stderr dipisah. |
| **Input** | Latar `--panel`, garis `--line-strong`, radius 5 px. |
| **Tabel** | Kepala huruf besar kecil abu-abu, garis tipis antar-baris, baris terpilih `--accent-soft`, isi data mono bila teknis. |
| **Panel samping** | Garis tipis, judul kecil huruf besar, daftar kunci-nilai dua kolom. |
| **Kosong, memuat, galat** | Kosong: satu kalimat + satu aksi. Memuat: kerangka abu-abu. Galat: teks `--bad` + cara mengatasi. |
| **Toast** | Pojok kanan bawah, hilang sendiri, merah untuk galat. |

## 6. Pola interaksi

- **Persetujuan perintah:** perintah "ubah" tidak jalan sampai manusia menekan **Setujui dan jalankan**. Ada juga **Tolak** dengan alasan opsional. Perintah "baca" jalan otomatis. Perintah "diblokir" tidak pernah jalan.
- **Warna status yang konsisten di seluruh aplikasi:** hijau = sehat/selesai, kuning = peringatan, merah = gagal/diblokir, biru = informasi/jaringan, oranye = perlu perhatian atau aktif.
- **Penjaga audit (Chat):** setiap perintah diberi vonis (`allow`, `deny`, `halt`). `halt` mengunci sesi dan harus tampil sangat jelas, dengan alasan dan jalan keluar (buka riwayat, sesi baru dengan ringkasan).
- **Pemutaran (Belajar):** tombol PUTAR, LANGKAH, ULANG. Animasi hormat `prefers-reduced-motion`.

## 7. Halaman

Kolom **Kepastian** menunjukkan seberapa yakin isi bagian ini: *kode* = saya baca dari kode atau lihat langsung di layar, *nama* = hanya disimpulkan dari nama menu dan perlu dicek ke halaman nyata sebelum didesain.

| Halaman (rute) | Tujuan | Isi utama | Kepastian |
|---|---|---|---|
| Masuk (`/login`) | Masuk dengan password | Kartu tengah, kolom password, ganti password paksa saat pertama | nama |
| Ringkasan (`/ringkasan`) | Pusat perhatian harian | Perintah yang menunggu persetujuan, insiden, alert, server tak terjangkau, tugas pemeliharaan terlambat, kredensial lewat rotasi | kode |
| Monitor, semua server (`/monitor`) | Pusat komando satu halaman untuk seluruh armada. Susunan mengikuti bagian 7.3 | **Atas:** kepala halaman (judul, ringkasan armada, pil status agen, pilih cakupan, Periksa semua server, Analisis AI, tombol tema), empat kartu tingkat yang juga berfungsi sebagai filter, lalu "Status server terdaftar" berupa kartu atau kotak kecil dengan pencarian dan saringan "perlu dilihat". **Bawah kiri:** aliran insiden lintas server. **Bawah kanan, bertumpuk:** laporan analisis AI, pemeriksaan layanan, lalu Riwayat dan Arti tingkat yang bisa dilipat. Data dimuat ulang tiap 30 detik | kode |
| Monitor, satu server (`/monitor/:id`) | Kondisi rinci satu server | Tautan "Semua server", pilih server, spanduk vonis, "Perlu ditangani" dengan **Tandai dilihat**, Minor dan Info yang dilipat, pemeriksaan layanan, riwayat peringatan, Laporan AI | kode |
| Insiden (`/insiden`, `/insiden/:id`) | Catatan kejadian lintas server | Daftar **Terbuka** (menurut tingkat) dan **Pulih** (cari dan halaman); baris berisi tingkat, server, jumlah kejadian, status rekomendasi, penanda "ada catatan". Detail memuat rekomendasi dan catatan | kode |
| Server (`/server`) | Daftar server | Kartu atau tabel server, status terjangkau, kunci SSH | nama |
| Layanan (`/layanan`) | Pemeriksaan web | Daftar cek situs | nama |
| Pemeliharaan (`/pemeliharaan`) | Tugas berkala | Jadwal dan yang terlambat | nama |
| Inventaris (`/inventaris`, `/inventaris/:id`) | Dokumentasi server | Profil, fungsi, pemilik, kredensial, ekspor | kode |
| Cek CVE (`/cve`) | Kerentanan | Daftar CVE dan server terdampak | nama |
| **Chat** (`/chat`) | Diskusi dan investigasi satu server | Percakapan, kartu perintah dengan lencana kelas dan vonis audit, tombol setujui/tolak, riwayat sesi, "Sesi baru dengan ringkasan" | kode |
| **Setup** (`/setup`, `/setup/:id`) | Menyiapkan server dari repo GitHub | Analisis repo, rencana langkah, halaman proses (lihat di bawah) | kode |
| Standar (`/standar`) | Standar konfigurasi | Aturan baku | nama |
| Arsitektur (`/arsitektur`) | Lab simulasi | Panggung diagram, kontrol, perbandingan | kode |
| Playground (`/playground`) | Uji coba deploy | Kartu templat, editor | nama |
| Uji beban (`/uji-beban`) | Tes beban | Daftar uji, buat baru, bandingkan, detail | nama |
| Pemakaian token (`/token`) | Biaya model | Grafik pemakaian | nama |
| Panduan (`/panduan`) | Cara memakai | Isi bernomor + daftar isi di kanan | kode |
| **Belajar** (`/belajar`) | Belajar alur aplikasi | Lihat bagian 7.2 | kode |
| Pengaturan (`/pengaturan`) | Pengaturan | Model, kunci, preferensi | nama |

### 7.1 Setup, halaman proses (`/setup/:id`)

Dua kolom. **Kiri: "Jalannya agen"** berupa tumpukan giliran, terbaru di atas, perintah yang menunggu persetujuan selalu di atas. Tiap giliran: catatan agen, lalu kartu perintah (lencana kelas, status, ID, tujuan, blok perintah, penjelasan, keluaran). **Kanan: "Rencana"** berupa bilah progres berwarna dan daftar langkah bernomor dengan ikon status (selesai, berjalan, menunggu). Di atas ada kotak **Arahan untuk agen**. Status "Perlu dicek" memunculkan tombol **Lanjutkan** dan sisa anggaran.

### 7.2 Belajar

- Atas: **pemilih topik** (tombol berisi kategori, judul, "n dari N", plus tombol sebelumnya dan berikutnya). Membuka daftar berkelompok dengan pencarian.
- Tengah: kartu **"Masalah yang dipecahkan"** dengan lipatan "Salah kaprah", lalu **diagram isometrik 3D** di atas lantai berpetak, lalu **tabel langkah** dengan tombol PUTAR, LANGKAH, ULANG, kecepatan.
- Kanan: panel **Ringkasan**, atau **Detail langkah** (judul, penjelasan, kartu paket, tabel kunci-nilai, "Kenapa dirancang begitu", "Contoh nyata" blok gelap, "Kalau gagal" kartu bergaris merah, "Coba sendiri").
- Ikon isometrik: laptop, rak server, router, awan, silinder, peti kemas, berkas, mesin. Simpul aktif oranye, simpul mati merah dengan tulisan **MATI** atau **BERMASALAH**. Bola warna bergerak: biru = jaringan, kuning = data, oranye = proses, hijau = selesai.

### 7.3 Komponen Monitor (acuan gambar Gemini)

Acuan: gambar "Monitor Insiden Infrastruktur" dari pengguna. Sudah diterapkan di halaman `/monitor`. Contoh statis ada di [komponen-monitor.html](komponen-monitor.html) (tangkapan: [komponen-monitor.png](komponen-monitor.png)). Semua memakai token tema gelap `.gem` di `web/src/styles/fleet.css`. Warna tingkat lewat satu variabel `--lv`: Critical `#f43f5e`, Major `#f97316`, Minor `#fbbf24`, Info `#38bdf8`, Normal/Sehat `#34d399`. Bingkai, latar (tinted 6 sampai 7%), tag, dan chip semuanya diturunkan dari `--lv`, jadi satu kelas `lv-*` cukup.

| Komponen | Isi dan aturan | Padanan di kode | Data |
|---|---|---|---|
| **PageHeader** | Ikon 44 px (radius 12, ungu), judul + lencana "N server dipantau", subjudul (ringkasan armada, cara pemeriksaan, cakupan). Kanan: pil status agen, pilih cakupan, Periksa semua server, tombol utama ungu Analisis AI, tombol tema | `.ghead` di `FleetPage` | Semua nyata. Pil agen: "Agen: N online dari M terpasang" (hijau bila semua online, kuning bila ada yang offline, abu bila belum ada agen) |
| **SeverityCard** (4 varian) | Garis atas 3 px + bingkai berwarna tingkat. Atas: titik + nama tingkat, chip kanan (Respon segera, Segera investigasi, Lihat kalau sempat, Catatan). Tengah: angka 40 px, judul tebal, sub berwarna. Bawah: "N di server-A • M di server-B" (maksimal tiga server, sisanya "+N server lain"). Juga filter | `.gsevcard`, `breakdownText` | Angka dan rincian server nyata. Chip adalah teks tetap (tidak ada janji SLA) |
| **ServerCard** | Bingkai dan latar mengikuti tingkat terparah. Nama + tag (CRITICAL, MAJOR, MINOR, PERIKSA, MATI, SEHAT, BELUM DIPERIKSA); "alamat • OS"; peran bila diisi; chip (N Crit, N Major, N Minor, atau "0 insiden", lalu "N Normal" dari pemeriksaan layanan); titik + waktu: "Push terakhir: X lalu" untuk server beragen (ditambah "(agen offline)"), selain itu "Diperiksa X lalu" | `ServerCard` (`.gcard`) | Nyata. Baris spesifikasi CPU/RAM **tidak ada** karena `facts` server masih kosong |
| **IncidentStream** | Panel dengan judul + jumlah aktif (tanpa Info), subjudul urutan keparahan, pil Semua/Critical/Major/Minor/Informational (aktif biru), lalu baris alat: cari, Perlu ditangani, Sudah dilihat, Urut tingkat/Per server, Tandai semua | `FleetStream` | Nyata |
| **IncidentRow** | Garis kiri 5 px berwarna tingkat. Baris atas: lencana tingkat, chip server (mono), judul, "sumber • #nomor" (mono kecil), waktu, tombol **Tandai dilihat** atau tulisan **Sudah dilihat**. Bawah: blok isi (mono, biru muda) berjudul **PAYLOAD AGEN** bila sumbernya agen, selain itu **RINCIAN**. "Selengkapnya" membuka waktu, kunci, sumber | `AlertRow` | Nyata (kolom `detail`) |
| **MinorDigest** | Dua Minor atau lebih diringkas jadi satu baris: "N insiden minor: judul, judul, ...", chip "N server", tombol "Buka N minor", isi "Mencakup 1 minor di A & 2 minor di B". Hanya saat filter tingkat = Semua; memilih Minor menampilkan satu per satu | `MinorDigest`, `withMinorDigest` | Turunan dari data nyata |
| **AIReportPanel** | Bingkai ungu + cincin tipis, latar gradasi. Judul + bintang, chip "Terakhir: N lalu", kalimat pembuka, butir bernomor berurutan (**1. Akar masalah**, **2. Dampak berantai**, ...) bergaris kiri berwarna dan menyebut `[server]`, lalu urutan pemulihan, catatan "ini dugaan AI", tombol Buat/Perbarui | `Correlation` di `FleetSide` | Nyata, dibuat atas permintaan. Server yang tak dikenal dibuang |
| **ServiceCheckList** | Judul, ringkasan ("N pemeriksaan • M tidak normal"). Baris: nama tebal, "— server" mono abu-abu, status berwarna di kanan; rincian hanya untuk yang tidak normal. Delapan baris pertama, sisanya lewat "Tampilkan semua" | `Services` di `FleetSide` | Nyata |
| **Riwayat dan Arti tingkat** | Dua panel yang dilipat di bawah panel layanan | `History`, `Legend` | Nyata |

**Yang sengaja tidak ada** (di gambar acuan tetapi tidak punya data di aplikasi ini): pil "Webhook Listener: Aktif (Port 9443)", "ID kejadian evt_...", spesifikasi CPU/RAM di kartu server, janji "SLA < 1 jam", dan baris "riwayat 94 insiden selesai" di aliran (riwayat ada di panel yang dilipat). Aplikasi ini memeriksa server lewat SSH atas permintaan, dengan agen opsional per server. Bila nanti ingin sama persis, agen perlu mengirim spesifikasi dan status pendengar.

## 8. Prompt untuk membuat PNG

**Saran:** `design.md` tetap perlu, karena gambar tidak menyimpan angka, status, dan perilaku. Buat PNG hanya untuk **halaman kunci**, bukan semua: Ringkasan, Chat, Setup (halaman proses), Belajar, Server, dan Masuk, masing-masing versi desktop terang. Tambahkan versi ponsel dan mode gelap untuk dua halaman saja (Ringkasan dan Chat) sebagai contoh. Halaman lain mengikuti komponen di bagian 5.

Ukuran: desktop **1440 x 900**, ponsel **390 x 844**.

### 8.1 Prompt utama (tempel di setiap permintaan)

```
Design a high-fidelity UI screen for "AI Ops", a web app for a sysadmin who manages
servers and approves commands proposed by an AI agent. All UI text must be in
Indonesian (labels given below in quotes).

Visual style: "technician's worksheet". Warm paper background (#f3f2ee), panels
#faf9f6, ink #1d1f23, muted text #5f636b, 1px hairline borders (#d9d7cf), ONE accent
color brick-orange (#b4541a) used only for "needs attention" and active items.
Status colors: green #2c7a55, amber #9c6b0c, red #b23a31, blue #2f6fd6. No gradients,
no drop shadows, no glassmorphism, no emoji. Corners 5px. Font IBM Plex Sans 15px;
commands and code in IBM Plex Mono on near-black blocks (#121418).
Icons: Lucide, thin line icons.

Layout: fixed left sidebar 224px (grouped nav: "Pantau", "Kelola", "Uji", "Lainnya",
active item = dark ink background with light text, small orange count badges), main
content max 1180px, page title with icon at top-left, actions at top-right.
Dense but readable, information-first, calm and serious. Show realistic Indonesian sample
data, no lorem ipsum.
```

### 8.2 Prompt tambahan per halaman

**Ringkasan**
```
Screen: "Ringkasan" (daily overview). Top: three summary tiles ("Menunggu
persetujuan 2", "Insiden aktif 1", "Server tak terjangkau 0"). Below: a card list
"Perintah menunggu persetujuan" where each card has an orange border, a badge "ubah",
a one-line purpose, a dark mono command block, and buttons "Setujui dan jalankan"
(primary, dark) and "Tolak". Next: "Insiden" list with severity badges, and
"Pemeliharaan terlambat" list. Sidebar item "Ringkasan" active.
```

**Chat**
```
Screen: "Chat" for server "srv-medvance-cloud". Left/center: conversation with user
messages and assistant answers. Between messages show command cards: badge "baca"
(green) and "ubah" (amber), badge "audit: allow", ID "#56", purpose line, dark mono
command, collapsible "Penjelasan perintah" (line-by-line meaning, "Dampak", "Cara
membatalkan") and collapsible "Keluaran (exit 0)". One card is waiting: orange border,
buttons "Setujui dan jalankan" / "Tolak". Bottom: message input with "Kirim". Also show a
locked-session variant banner: "Sesi terkunci: menyentuh akses login", with buttons
"Riwayat" and "Sesi baru dengan ringkasan".
```

**Setup (halaman proses)**
```
Screen: "Setup medvance-engine-rs". Two columns. Left "Jalannya agen": stacked turns,
newest on top; each turn = agent note paragraph + command card with badges "ubah",
"selesai", "#65", a dark mono block of a git clone / docker compose command, and a
collapsible "Keluaran (exit 0)". Right "Rencana": a segmented progress bar
(green done, orange running, grey pending) and a numbered step list with status icons
("1. Siapkan server", "2. Pasang Docker dan Compose", "3. Ambil kode dari GitHub",
"4. Siapkan konfigurasi (.env)", "5. Jalankan dengan Docker Compose", "6. Pasang
Nginx"). Top: textarea "Arahan untuk agen" with button "Kirim arahan".
```

**Belajar**
```
Screen: "Belajar" (interactive learning). Top: a topic picker bar: small orange
uppercase category "REDIS (CACHE)", bold title "Redis: data belum ada", "2 dari 13",
chevron, with previous/next arrow buttons. Center: card "Masalah yang dipecahkan"; then a
large isometric 3D diagram on a faint isometric grid floor: a laptop, an app server
(rack), a Redis cylinder with a lightning bolt, and a database cylinder, connected by dashed
lines; the active link is orange with a blue dot packet; node labels in bold with small
mono sublabels. Below: a step table with columns "No", "Jenis", "Dari", "Ke",
"Keterangan", "Ukuran" and controls "PUTAR", "LANGKAH", "ULANG", speed "1x". Right
panel: "Detail langkah" with "LANGKAH 3 DARI 7", title, short explanation, a packet card
with a pill "JARINGAN", a key-value table, then sections "Kenapa dirancang begitu",
"Contoh nyata" (dark code block), "Kalau gagal" (red left-border card), "Coba sendiri".
```

**Server**
```
Screen: "Server". A table or card grid of servers: name, host:port, user, OS, status
badge ("terjangkau" green / "tidak terjangkau" red), environment tag, and last check.
Top-right: button "Tambah server" (primary). Filter row with search and environment
select. One row expanded or hovered.
```

**Masuk**
```
Screen: "Masuk". Centered small card on the warm background: logo "AI Ops", a
password field, button "Masuk" (primary dark), small helper text. Calm, minimal.
```

### 8.3 Variasi

- **Gelap:** tambahkan di akhir prompt: `Dark theme: bg #141619, panels #1a1d21, ink #e7e5e0, accent #e0955a, borders #2e3238.`
- **Ponsel:** tambahkan: `Mobile 390x844: sidebar hidden behind a top bar (52px) with a menu button; single column; touch targets at least 40px.`

## 9. Daftar periksa serah-terima

- [ ] Tiap halaman kunci punya PNG terang desktop; Ringkasan dan Chat juga gelap dan ponsel.
- [ ] Setiap status punya teks atau ikon, bukan hanya warna.
- [ ] Tombol berbahaya selalu berpasangan dengan penjelasan dampak.
- [ ] Warna hanya dari token bagian 3; tidak ada warna baru tanpa memperbarui tabel.
- [ ] Kontras teks utama minimal 4,5 : 1 di kedua tema.
- [ ] Halaman yang berstatus "nama" pada bagian 7 dilengkapi dari tampilan nyata sebelum didesain.
