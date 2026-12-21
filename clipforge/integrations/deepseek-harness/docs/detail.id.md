![Bahasa Indonesia](banner.id.jpg)

Plugin DeepSeek Harness yang mengubah tautan produk atau beberapa gambar produk menjadi video penjualan pendek. Outputnya 720P, dengan 56 bahasa dan subtitle opsional.

## Lima mode

|  Mode  |  Apa yang dihasilkannya  |  Panjang  |
| --- | --- | --- |
|  Kepala yang berbicara  |  Seorang presenter memegang produk dan menjelaskan nilai jualnya, dengan sinkronisasi bibir asli  |  15–30 detik  |
|  Mode  |  Pembingkaian fesyen bergaya jalanan dan close-up material, tanpa narasi  |  6–30 detik  |
|  Membuat ulang  |  Mengambil ulang adegan video referensi, pencahayaan, dan pekerjaan kamera dengan produk dan presenter baru  |  6–120 detik  |
|  Pertunjukan transisi  |  Menyusun 2–9 klip yang ada menjadi satu video dengan transisi; tidak ada model generasi yang dipanggil  |  2–10 detik per klip  |
|  Promosi web  |  Menganalisis fitur dan gaya visual halaman web publik, mengklasifikasikan sumber dan menyusun ringkasan, mengumpulkan tangkapan layar serta aset merek, memilih 1 dari 3 konsep kreatif, menulis papan cerita berjangka waktu, lalu menghasilkan video promosi  |  6–30 detik  |

Contoh lengkap dari setiap mode ada di etalase di bagian bawah halaman ini. Letakkan penunjuk pada klip untuk memutarnya.

## Memasang

1. Buka halaman Plugin di Harness dan klik Tambahkan plugin.
2. Masukkan alamat paket dan konfirmasi: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

Paket ini hanya membawa kode plugin dan manifesnya saja; FFmpeg dan komponen gambar diunduh untuk sistem saat ini pada penggunaan pertama (sekitar 47–66 MB, diverifikasi checksum dan di-cache setelahnya). Tidak diperlukan langkah manual.

## Instal dari baris perintah

Instal versi terbaru dari sumber plugin berdasarkan nama paket:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Memperbarui

- **Dalam Harness**: buka halaman detail plugin ini di halaman Plugin dan klik Perbarui di bagian Versi di bagian bawah.
- **Dari baris perintah**: jalankan kembali perintah install untuk berpindah ke versi terbaru:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

Memperbarui unduhan dan memverifikasi paket baru terlebih dahulu, dan sementara itu plugin tetap berfungsi. Jangan menambahkan alamat paket yang sama lagi untuk memperbarui: beberapa versi Harness kemudian melaporkan bahwa mereka tidak dapat membedakan paket mana yang diinstal perubahan ketergantungan. Jika Anda melihat pesan tersebut, hapus plugin ini dan tambahkan lagi, atau gunakan tombol Perbarui di atas.

## Menggunakan

1. Di panel Iklan Dagang di sebelah kiri, pilih mode, bahasa, jenis kelamin penyaji, durasi, dan subjudul.
2. Berikan link produk dalam percakapan, atau unggah gambar produk dan gambar referensi presenter.
3. Sebelum setiap langkah berbayar (pembuatan gambar atau video), plugin mencantumkan model, tujuan, dan biaya, dan hanya berjalan setelah Anda mengonfirmasi.

Kemajuan ditampilkan di panel Produksi di sebelah kanan. Video yang sudah selesai dan laporan kualitasnya disampaikan dalam percakapan. Musik latar belakang dan subtitle dinonaktifkan secara default.

## Konfigurasi

Isi model dan titik akhir di panel Iklan Dagang, atau tulis ke file `.env` lokal (`CLIPFORGE_ENV_FILE` memilih jalurnya). Nama model, titik akhir, dan parameter semuanya dapat disesuaikan dan tidak terikat pada satu penyedia. Kunci tetap ada di mesin ini dan tidak pernah dikirimkan bersama plugin. Antarmuka mendukung 17 bahasa umum (Cina Sederhana, Cina Tradisional, Inggris, Jepang, Korea, Spanyol, Prancis, Jerman, Portugis, Rusia, Italia, Arab, Hindi, Thailand, Vietnam, Indonesia, dan Turki), mengikuti lokal Harness secara default, dan dapat dialihkan secara manual di bawah Bahasa antarmuka di panel. Halaman detail plugin juga mengikuti bahasa antarmuka yang dipilih.

|  Tujuan  |  Bidang panel/awalan lingkungan  |
| --- | --- |
|  Skrip, review, analisis  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Terjemahan gambar  |  `CLIPFORGE_TRANSLATION_*`  |
|  Penyempurnaan gambar referensi  |  `CLIPFORGE_IMAGE_*`  |
|  Video  |  `CLIPFORGE_VIDEO_*`  |

Persyaratan: Node 22 atau lebih baru; Windows x64, macOS (Intel / Apple silikon), Linux x64 / arm64.
