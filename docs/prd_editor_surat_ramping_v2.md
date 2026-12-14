# PRD v2.0 (Versi Ramping): Editor Surat Web + Dual-Mode Headless AI/Bot

**Versi:** 2.0 (Lean Hybrid — Fokus Kebutuhan Rutin Mingguan)  
**Referensi UI:** [editor.digitaldesa.id](https://editor.digitaldesa.id/)  
**Tech Stack:** HTML5, CSS3, Vanilla JS (ES Modules) + Tiptap (ProseMirror) + Node.js (Express/Fastify) + Playwright (Headless Chromium)  
**Mode Akses:** Online Web Editor (Preview/Edit via Browser) + Headless API/MCP (Render PDF otomatis untuk AI/Bot)

## 1. Ringkasan & Fokus Produk

Aplikasi ini adalah **Editor Surat Berbasis Web versi ramping** yang dirancang untuk pembuatan surat rutin mingguan (seperti *Surat Tugas CFD*, undangan, atau surat keterangan) dengan tampilan dan tata letak presisi kertas A4/F4.

Alih-alih membangun seluruh kompleksitas sistem pelayanan desa sekaligus, versi 2.0 berfokus pada alur **Hybrid 1 Pintu**:
1. **Sekali Buat Templat (Manual / Prompt AI / Drop File Contoh):** Struktur surat baku (kop, judul, tabel tanpa garis, blok tanda tangan) dibuat sekali dan disimpan dengan variabel kosong (`[nomor_surat]`, `[perihal]`, `[nama]`, `[tempat]`, `[tanggal]`).
2. **Pemakaian Mingguan Tanpa Ribet:** Setiap minggu pengguna bisa mengisi langsung di Web Editor **atau** cukup mengirim chat ke AI/Bot → server langsung merender **file PDF presisi** secara headless sekaligus mengembalikan **tautan preview/edit online** jika ada revisi cepat.

### Pemisahan Ruang Lingkup (Agar Cepat Jadi)

| Masuk MVP (v2.0 — Dibangun Sekarang) | Ditunda (v2.1+ — Opsional Nanti) |
| :--- | :--- |
| Layout 4 zona ala DIGIDES (Top Bar, Toolbar, Kanvas Kertas, Sidebar `Isian`, Status Bar) | 50+ templat formulir kependudukan baku (F-1.01, KK, N1–N6) |
| Kanvas A4/F4/Letter + Modal Pengaturan Halaman (margin mm, orientasi, font default) | Kotak isian karakter grid 16 digit (NIK/KK) |
| Toolbar format teks penting + Bilah kontekstual Tabel (`data-border` 4 mode) | Kunci/proteksi blok (gembok ProseMirror) |
| 5 Blok Surat siap pakai (Kop Logo Kiri/Atas/Kiri-Kanan, Biodata, Tanda Tangan) | Impor langsung Excel (`.xlsx`) & PDF mentah |
| Variabel `[var]` / `{{var}}` + Sidebar `Isian` (`X/Y terisi`) + Simpan sebagai Templat | Ekspor `.docx` (bisa menyusul setelah PDF stabil) |
| 4 Endpoint REST API + Rute Cetak `/print/:id` (Headless PDF) + Wrapper MCP 4 Tool | Manajemen multi-user / database SQL berat (cukup file JSON dulu) |

## 2. Arsitektur Dual-Mode (Online + Headless)

Satu server Node.js melayani dua jalur sekaligus di atas **renderer HTML & `print.css` yang identik**:

1. **Jalur Online (User via Browser HP/Laptop):**
   - `GET /` — Membuka Web Editor kosong atau templat default.
   - `GET /?template=<id>` — Membuka templat untuk dicek atau dirapikan layout-nya.
   - `GET /?doc=<id>&token=<token>` — Membuka draf surat hasil isian AI/Bot untuk preview, edit cepat 5 detik, simpan, atau cetak manual (`window.print()`).
2. **Jalur Headless (AI / Bot via API & MCP):**
   - Bot memanggil API untuk membuat templat kosong, membuat draf terisi, atau mengambil PDF.
   - Untuk menghasilkan PDF, **Playwright (Headless Chromium)** di server membuka rute internal `GET /print/:docId` (hanya merender kanvas kertas + `print.css` tanpa UI editor) lalu menjalankan `page.pdf({ preferCSSPageSize: true, printBackground: true })`.
   - **Jaminan 1:1:** Karena memakai HTML dan `print.css` yang sama persis, PDF yang dikirim bot ke chat dijamin identik per milimeter dengan preview di Web Editor.

## 3. Spesifikasi Fitur Web Editor (5 Modul Inti)

### M1. Layout 4 Zona & Kanvas Kertas
- **Top Bar:** Input judul dokumen *inline-editable*, menu **File** (Dokumen Baru, Simpan sebagai Templat, Impor HTML/DOCX, Cetak/PDF), dropdown **Templat** (pencarian + kategori Bawaan & Kustom/AI), tombol **Pengaturan Halaman**, tombol utama **Cetak / PDF**, dan tombol toggle **Isian**.
- **Kanvas Tengah:** Lembar kertas putih berbayang di atas latar abu-abu lembut dengan ukuran fisik nyata (`210mm × 297mm` A4, `215mm × 330mm` F4, `216mm × 279mm` Letter).
- **Bilah Status Bawah:** Menampilkan `<jumlah> halaman · <ukuran kertas> · <jumlah> kata` secara real-time.

### M2. Toolbar Format & Bilah Tabel Kontekstual (`data-border`)
- **Baris 1:** Undo/Redo, Gaya teks (`Normal`, `Judul 1–3`), Jenis huruf (`Arial`, `Times New Roman`, `Calibri`, `Georgia`, `Courier New`), Ukuran huruf (`-`, input `pt`, `+`), Bold/Italic/Underline/Strike, Warna teks, Stabilo kuning, Perataan (kiri/tengah/kanan/justify), Spasi baris (`1`, `1.15`, `1.5`, `2`), Daftar berpoin/bernomor, Indentasi, Garis horizontal, Pemisah halaman, **Tabel (grid 8×8)**, **Gambar (upload lokal)**, **Variabel (`{}`)**.
- **Baris 2:** Dropdown **Blok & Kop Surat** (Kop Logo Kiri, Kop Logo Atas, Kop Logo Kiri & Kanan, Garis Pemisah Kop, Judul + Nomor Surat, Biodata Tanpa Garis, Blok Tanda Tangan) dan **Hapus Pemformatan (`Tx`)**.
- **Bilah Kontekstual Tabel (muncul otomatis saat kursor di dalam tabel):** Tambah/hapus baris & kolom, gabung/pisah sel, **4 mode `data-border`** (`full`, `none` dengan garis bantu putus-putus saat edit & hilang saat cetak, `header-only`, `horizontal`), perataan vertikal sel (atas/tengah/bawah), warna latar sel, lebar kolom (`mm`), dan hapus tabel.

### M3. Sistem Variabel (`[var]` & `{{var}}`) & Sidebar `Isian`
- Mendukung pengetikan `[nama_variabel]` maupun `{{nama_variabel}}` yang otomatis menjadi **Custom Inline Node** (`VariableNode`) di ProseMirror.
- **Sidebar Kanan (`Isian`):**
  - Header menampilkan counter `X/Y terisi`, tombol **`+`** (tambah isian manual: nama, placeholder, deskripsi), tombol **bersihkan nilai** (mengosongkan semua isian tanpa menghapus variabel), dan tombol tutup `×`.
  - Otomatis memindai seluruh variabel di kanvas, menampilkan jumlah kemunculan (`2×`, `3×`), dan menyinkronkan ketikan secara real-time ke seluruh kemunculan di kanvas.
  - Saat mode cetak (`@media print`), gaya chip/highlight variabel dihilangkan sehingga tercetak seperti teks biasa.

### M4. Pengaturan Halaman & Mesin Cetak (`@media print`)
- Modal **Pengaturan Halaman** mengatur: Ukuran kertas (A4, F4/Folio, Letter), Orientasi (Potret/Lanskap), Margin Atas/Bawah/Kiri/Kanan (`mm`, default `20–25.4`), Font & Ukuran default (`pt`), Header/Footer opsional, dan checkbox nomor halaman.
- Perubahan langsung memperbarui CSS variables kanvas dan menyuntikkan aturan `@page { size: ...; margin: ...; }` secara dinamis.

### M5. Fitur Hybrid: Drop File Contoh → Templat (AI-Assisted)
- Pengguna dapat menyalin/mengunggah 1 file contoh surat (`.docx` / `.html` / teks) ke AI/Bot lalu meminta: *"Jadikan file ini template di editor, kosongkan semua bagian nama, tanggal, dan tempat."*
- AI mengekstrak struktur kop, paragraf, tabel `data-border`, dan tanda tangan, mengganti bagian dinamis menjadi `[variabel]` kosong, lalu menyimpannya lewat `POST /api/templates`.

## 4. Spesifikasi API & Koneksi AI/Bot (4 Endpoint Inti)

Seluruh kebutuhan Web Editor, Bot (Telegram/WhatsApp/OpenBot/n8n), dan MCP Server dilayani oleh **4 endpoint utama**:

| Endpoint | Method | Fungsi | Input / Output Inti |
| :--- | :--- | :--- | :--- |
| `/api/templates` | `GET` | Melihat katalog templat & skema variabelnya (`?q=`, `?category=`). | Output: `[{ id, name, category, variables[], pageSettings }]` |
| `/api/templates` | `POST` | Menyimpan templat baru atau memperbarui templat lama. **Selalu mengosongkan nilai variabel** (`enforceEmptyValues: true`). | Input: `{ id?, name, category, html \| contentJson, variables[], pageSettings }` → Output: `{ templateId, editTemplateUrl, variables[] }` |
| `/api/documents` | `POST` | Membuat/memperbarui draf surat dari `templateId` + `variables` (boleh penuh, parsial, atau kosong). Tidak mengubah master templat. | Input: `{ docId?, templateId, title?, variables }` → Output: `{ docId, editUrl, pdfUrl, filledCount, missingVariables[] }` |
| `/api/documents/:id/pdf` | `GET` | Merender PDF presisi 1:1 lewat Playwright headless dari rute `/print/:id`. | Output: `application/pdf` (binary stream siap kirim ke chat bot) |

### Wrapper MCP Server (4 Tool 1-to-1)
Untuk AI Agent (Claude, Gemini, OpenBot, Antigravity IDE), disediakan wrapper MCP tipis (`server/mcp-server.js`) yang memanggil 4 endpoint di atas:
1. `list_templates(query?)` → `GET /api/templates`
2. `save_template(name, category, html, variables, pageSettings?)` → `POST /api/templates`
3. `fill_letter(templateId, variables, title?)` → `POST /api/documents`
4. `render_letter_pdf(docId)` → `GET /api/documents/:id/pdf`

### Contoh Alur Mingguan (Surat Tugas CFD)
1. **Minggu ke-1 (Sekali Saja — Buat Templat):** User: *"Buatkan template surat tugas CFD, kosongkan perihal, nama, tempat, tanggal."* → AI panggil `save_template` → Templat tersimpan di editor (`0/8 terisi`), muncul di menu `Templat`, dan AI kirim link preview jika user mau cek layout.
2. **Minggu ke-2 dst. (Rutin — Isi Cepat):** User: *"Isi surat tugas CFD minggu ini: perihal Pengamanan CFD, nama Andi & Budi, tempat Jl. Sudirman, Minggu 14 Des 2026."* → AI panggil `fill_letter` + `render_letter_pdf` → Bot langsung kirim **file PDF + link edit online** (`https://surat.domainmu.com/?doc=xyz&token=...`).

## 5. Penyimpanan, Keamanan Online, & Deploy

- **Penyimpanan File JSON (Zero-DB Setup):**
  - `data/templates/*.json` — Master templat (variabel selalu kosong).
  - `data/drafts/*.json` — Draf surat mingguan (berisi `templateId`, `variableValues`, `content`, `accessToken`, `updatedAt`).
- **Keamanan Akses Online:**
  - Header `Authorization: Bearer <API_KEY>` wajib untuk semua panggilan API bot.
  - Link edit online memakai `token` acak 32-karakter (`/?doc=<id>&token=<token>`) + halaman login sederhana (PIN/Password admin) jika membuka `/` langsung.
  - Sanitasi HTML (DOMPurify) pada semua input AI sebelum disimpan atau dirender.
- **Opsi Deploy:**
  - **Mulai Gratis (Lokal + Online):** Jalankan Node.js di Mac/PC lokal lalu ekspos dengan **Cloudflare Tunnel (`cloudflared`)** untuk akses HTTPS online instan.
  - **Produksi 24 Jam:** 1 container Docker (`node:20` + Playwright Chromium) di VPS ringan.

## 6. Struktur Folder Proyek Ramping

```text
surat-editor/
├── core/
│   ├── document-engine.js      # Scan variabel, substitusi, enforce empty template, sanitasi
│   └── block-snippets.js       # Blok kop surat, garis pemisah, judul, biodata, tanda tangan
├── data/
│   ├── templates/              # File JSON templat bawaan & buatan AI (mis. surat-tugas-cfd.json)
│   └── drafts/                 # File JSON draf surat hasil isian mingguan
├── web/
│   ├── index.html              # Antarmuka Web Editor (4 zona)
│   ├── print.html              # Halaman cetak bersih untuk rute /print/:id (headless & manual)
│   ├── css/
│   │   ├── editor.css          # Gaya UI, kanvas kertas, tabel data-border, chip variabel
│   │   └── print.css           # Aturan @media print & @page dinamis
│   └── js/
│       ├── app.js              # Bootstrap UI, sync API, load ?doc= atau ?template=
│       ├── editor-setup.js     # Tiptap + Custom Table (data-border) + VariableNode + PageBreak
│       ├── toolbar.js          # Binding toolbar baris 1, baris 2, & bilah tabel kontekstual
│       └── sidebar-isian.js    # Panel kanan Isian, counter X/Y, tambah/reset variabel
├── server/
│   ├── index.js                # Express/Fastify server: static Web UI + 4 endpoint API + /print/:id
│   ├── pdf-renderer.js         # Playwright headless Chromium → PDF buffer
│   └── mcp-server.js           # Wrapper MCP 4 tool (stdio / HTTP)
└── package.json
```

## 7. Roadmap Pengerjaan (3 Tahap Cepat)

| Tahap | Target | Kriteria Selesai |
| :--- | :--- | :--- |
| **Tahap 1: Web Editor Inti** | Layout 4 zona, Tiptap + toolbar format, kanvas A4/F4, tabel `data-border` (4 mode), 5 blok kop/TTD, `VariableNode` + sidebar `Isian`, modal Pengaturan Halaman, cetak `@media print`. | Editor nyaman dipakai manual di browser; tabel tanpa garis rapi di cetak; variabel sinkron real-time. |
| **Tahap 2: Server 4 Endpoint & Headless PDF** | Server Node.js menyajikan Web UI + penyimpanan JSON (`templates/` & `drafts/`) + rute `/print/:id` + Playwright PDF renderer + proteksi API Key & token URL. | `POST /api/templates` menyimpan templat kosong; `POST /api/documents` menghasilkan link online yang bisa dibuka di HP/laptop; `GET /api/documents/:id/pdf` menghasilkan PDF identik dengan preview. |
| **Tahap 3: Koneksi AI/Bot (MCP & Chat)** | Wrapper `mcp-server.js` (4 tool) + uji end-to-end dengan bot (buat templat *Surat Tugas CFD* kosong → isi atas perintah user → terima PDF & link edit). | Alur mingguan berjalan mulus dari chat bot hingga file PDF siap cetak tanpa meleset. |
