# Situs web PT Geo ACE

Situs statis (HTML, CSS, JavaScript, tanpa server dan tanpa database). Folder **`public/`** berisi situs yang sudah jadi dan siap diunggah ke hosting mana pun.

```
public/            ← situs siap deploy (hasil build, ikut di-commit)
  index.html         halaman utama, semua halaman ada di sini (#/about, #/projects, ...)
  assets/media/      foto, logo, video hero, scan profil perusahaan
  geoace-company-profile-2021.pdf
  404.html, robots.txt, favicon.png, apple-touch-icon.png, og-image.jpg
  _redirects, _headers   aturan untuk Netlify dan Cloudflare Pages
  soil-investigation/, study/, environmental/, design/, career/
                     pengalihan dari alamat situs lama
src/               sumber: HTML, CSS, JS, foto (photos.json), kamus bahasa Indonesia (id.json)
assets/            logo, video, PDF company profile
tools/             build_deploy.py (membuat public/), build_ebook.py (e-book profil perusahaan),
                   gen_id.py + id_dict.py (kamus EN→ID)
tests/             uji otomatis Playwright
functions/api/     chat.js: asisten AI untuk Cloudflare Pages
build.py           menggabungkan src/ menjadi satu file prototipe di dist/
netlify.toml, vercel.json, .github/workflows/deploy-pages.yml   konfigurasi hosting
```

## Penting: mode staging dan live

`public/` di repo ini dibangun dalam **mode staging**:
- ada tag `noindex` dan `robots.txt` memblokir Google;
- banner "Redesign concept" dan catatan "Logos are shown for review only" masih tampil.

Ini disengaja. Izin logo klien dan hak pakai beberapa foto belum dikonfirmasi GeoACE. Setelah semuanya disetujui, bangun versi live:

```bash
python3 tools/build_deploy.py --live
git add public && git commit -m "Build live" && git push
```

Mode live menghapus `noindex`, banner, dan catatan logo, lalu membuat `sitemap.xml` dan `robots.txt` yang mengizinkan Google.

## 1. Unggah ke Git (GitHub)

Buat repositori kosong di GitHub, misalnya `geoace-website`, **tanpa** README. Lalu dari folder ini jalankan:

```bash
git init
git add .
git commit -m "Situs PT Geo ACE: build staging"
git branch -M main
git remote add origin https://github.com/USERNAME/geoace-website.git
git push -u origin main
```

Ukuran total sekitar 29 MB, yang terbesar adalah PDF 8 MB (ada dua salinan: assets/ dan public/). Tidak perlu Git LFS.

## 2. Hubungkan ke hosting (pilih salah satu)

Semua opsi di bawah tidak menjalankan build. Hosting cukup menyajikan folder `public/`.

### A. Cloudflare Pages (disarankan: gratis, CDN cepat di Indonesia)
1. dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git → pilih repo.
2. Framework preset: **None**. Build command: *(kosong)*. Build output directory: **`public`**.
3. Save and Deploy. `_redirects` dan `_headers` otomatis terbaca.

### B. Netlify
1. app.netlify.com → Add new site → Import from Git → pilih repo.
2. Setelan sudah terbaca dari `netlify.toml` (publish = `public`). Klik Deploy.

### C. Vercel
1. vercel.com → Add New → Project → pilih repo.
2. Setelan sudah terbaca dari `vercel.json` (output `public`). Klik Deploy.

### D. GitHub Pages
1. Repo → Settings → Pages → Source: **GitHub Actions**.
2. Workflow `.github/workflows/deploy-pages.yml` akan deploy `public/` setiap push ke `main`.
3. Catatan: GitHub Pages tidak membaca `_redirects`. Pengalihan alamat lama tetap jalan lewat halaman kecil di `public/soil-investigation/` dan seterusnya. Pakai domain sendiri (geoace.co.id), bukan `username.github.io/geoace-website`, supaya pengalihan dan favicon benar.

### E. Hosting lama (cPanel / FTP)
Unggah **isi** folder `public/` (atau ekstrak `geoace-upload-hosting.zip`) ke `public_html/`. File `.htaccess` mengatur pengalihan alamat lama, halaman 404, dan noindex selama staging. Pastikan file tersembunyi `.htaccess` ikut terunggah.

## 3. Domain geoace.co.id

1. Coba dulu di alamat bawaan hosting (misalnya `geoace-website.pages.dev`). Mode staging membuatnya tidak terindeks Google.
2. Simpan cadangan situs lama sebelum mengganti apa pun.
3. Di panel hosting baru tambahkan custom domain `geoace.co.id` dan `www.geoace.co.id`, lalu ikuti instruksi DNS (CNAME atau A record).
4. **Jangan ubah record MX** kalau email @geoace.co.id masih berjalan di server lama. Cukup ubah record untuk web (`@` dan `www`).
5. SSL/HTTPS aktif otomatis di Cloudflare, Netlify, Vercel, dan GitHub Pages.

## 4. Formulir, chat AI, dan alamat per halaman

**Alamat per halaman.** Setiap halaman punya URL sendiri (`/about/`, `/services/`, `/projects/`, `/equipment/`, `/clients/`, `/contact/`) dengan judul dan deskripsi masing-masing, jadi Google mengindeks semuanya. Tautan lama berbentuk `#/about` tetap berfungsi. Karena alamatnya dimulai dari akar domain, pakai domain sendiri atau subdomain hosting (misalnya `geoace-website.pages.dev`), bukan `username.github.io/geoace-website`.

**Formulir terkirim langsung.** Tanpa pengaturan, formulir membuka aplikasi email pengunjung. Agar pesan langsung masuk ke inbox:
1. Daftar di formspree.io dengan email info@geoace.co.id, lalu buat form baru dan salin endpoint-nya (misalnya `https://formspree.io/f/abcdwxyz`).
2. Build dengan `python3 tools/build_deploy.py --form-endpoint=https://formspree.io/f/abcdwxyz` (tambahkan `--live` bila sudah live), lalu commit dan push.
Kalau pengiriman gagal, situs otomatis membuka aplikasi email sebagai cadangan.

**Pencegah spam.** Kedua formulir memakai tiga lapis pemeriksaan sebelum terkirim: soal penjumlahan acak yang berganti setiap kali dijawab, kolom tersembunyi `_gotcha` yang hanya diisi robot (Formspree juga membuang kiriman dengan kolom ini terisi), dan batas waktu minimal 3 detik sejak mulai mengisi. Bila spam masih banyak, aktifkan juga filter spam bawaan Formspree.

**Chat AI.** Tombol chat di kanan bawah punya dua tab: *Pesan* (asisten AI) dan *Template* (lima template pesan yang bisa diedit lalu dikirim lewat WhatsApp atau email).
- Asisten AI berjalan di Cloudflare Pages lewat `functions/api/chat.js`. Di Cloudflare Pages → Settings → Environment variables, isi `ANTHROPIC_API_KEY` (rahasia, jangan pernah ditaruh di file situs) dan `ALLOWED_ORIGIN=https://geoace.co.id`. Model bawaan `claude-haiku-5-5`; bisa diganti lewat `CHAT_MODEL`.
- Tanpa kunci API, atau di hosting selain Cloudflare Pages, chat tetap jalan dengan jawaban bawaan (harga, cara minta survei, layanan, alat, proyek, kantor, profil, karier) dan selalu menawarkan lanjut ke WhatsApp.
- Pengetahuan asisten ada di `src/kb.json`. Setelah mengubahnya, jalankan `tools/build_deploy.py` supaya `functions/api/_kb.js` ikut diperbarui.
- Asisten dilarang menyebut harga atau berjanji atas nama perusahaan; penawaran selalu dari engineer. Pantau pemakaian dan tagihan API di console.anthropic.com, dan pasang batas pengeluaran bulanan di sana.

## 5. Setelah live

- Daftarkan situs ke Google Search Console dan kirim `https://geoace.co.id/sitemap.xml`.
- Uji pengalihan alamat lama, misalnya `https://geoace.co.id/soil-investigation/`.
- Uji formulir kontak dan chat (lihat bagian 4).
- Perbarui tautan situs di profil LinkedIn dan Google Business PT Geo ACE.

## E-book profil perusahaan

`assets/geoace-company-profile-2026.pdf` (17 halaman, A4 landscape) dibuat oleh `python3 tools/build_ebook.py` dari isi yang sama dengan situs. Setelah data dari GeoACE masuk (nama pimpinan, angka, sertifikat), ubah isinya di `tools/build_ebook.py`, jalankan ulang, lalu jalankan `tools/build_deploy.py`. E-book ini dibagikan terpisah dan belum dipasang di situs: flipbook dan tombol unduh di situs tetap memakai profil 2021 (`assets/geoace-company-profile-2021.pdf`).

## Mengubah isi situs

1. Edit file di `src/`. Teks halaman ada di `src/site.html`, data proyek di bagian `const projects` di file yang sama, foto di `src/photos.json`.
2. Kalau menambah atau mengubah teks berbahasa Inggris, tambahkan terjemahannya di `tools/id_dict.py`, lalu jalankan `python3 tools/gen_id.py`.
3. Bangun ulang dan cek:
   ```bash
   pip install pillow playwright && playwright install chromium   # sekali saja
   python3 tools/build_deploy.py          # atau --live
   python3 -m http.server 8000 -d public  # buka http://localhost:8000
   python3 build.py && python3 tests/test_site.py          # versi review satu file
   GEOACE_URL=http://localhost:8000/ python3 tests/test_deploy.py   # alamat per halaman, menu bahasa, chat, formulir
   ```
4. Commit dan push. Hosting akan deploy ulang otomatis.

Pembaruan wajib menjalankan `tools/build_deploy.py`, karena hosting hanya menyajikan `public/` dan tidak menjalankan build sendiri.
