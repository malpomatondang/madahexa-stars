# Madahexa Stars

Aplikasi booking lapangan futsal dan pencatatan keuangan. SvelteKit (file statis) + Supabase.

![Tampilan aplikasi](docs/tampilan.png)

Alur: pelanggan meminta jam, mengabari admin lewat WhatsApp, admin menyetujui, lalu jam terkunci.

## 1. Siapkan Supabase

1. Buat proyek baru di supabase.com, region Singapore.
2. Buka **SQL Editor**, tempel seluruh isi `supabase/schema.sql`, lalu **Run** satu kali.
3. Buka **Authentication > Users > Add user**, buat akun untuk pemilik dan penjaga lapangan, centang **Auto Confirm User**.
4. Buka `supabase/tambah-admin.sql`, ganti kedua emailnya, lalu jalankan di SQL Editor. Kedua akun harus muncul di hasilnya.

## 2. Hubungkan aplikasi

Buka `static/config.js`. Isi alamat proyek dan kunci **publishable** dari Supabase.
Jangan pernah memakai kunci **secret** atau **service_role** di sini, karena file ini bisa dibaca semua orang.

## 3. Tayangkan

- **Netlify:** impor repo ini. Pengaturan build sudah ada di `netlify.toml`.
- **Hostinger:** jalankan `npm run build`, lalu unggah isi folder `build` ke `public_html`, termasuk file tersembunyi `.htaccess`.

## 4. Setelah tayang

Buka `/admin`, masuk, lalu isi nomor WhatsApp, rekening, gambar QRIS, dan alamat di **Pengaturan**. Coba satu booking dari HP lain.

## Menjalankan di laptop

    npm install
    npm run dev

## Demo dengan data contoh

    npm run demo

Demo memakai tampilan yang sama dengan aplikasi asli, tetapi datanya contoh dan tidak memerlukan Supabase.
