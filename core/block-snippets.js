/**
 * Ready-to-insert official Indonesian letter blocks (PRD M2).
 * Single-line HTML without inter-tag whitespace so ProseMirror/Tiptap
 * parses every table, divider, and paragraph cleanly without extra blank nodes.
 */
export const BLOCK_SNIPPETS = [
  {
    id: 'kop-kiri',
    name: 'Kop Surat — Logo Kiri',
    description: 'Logo instansi di kiri, teks kop rata tengah, dan garis pemisah ganda.',
    html: '<table data-border="none" data-layout="true" style="width: 100%;"><tbody><tr><td style="width: 72px; vertical-align: middle; text-align: center;"><p style="text-align: center;"><strong>[LOGO]</strong></p></td><td style="vertical-align: middle;"><p style="text-align: center;"><span style="font-size: 14pt;"><strong>PEMERINTAH KABUPATEN / KOTA</strong></span></p><p style="text-align: center;"><span style="font-size: 16pt;"><strong>DINAS / INSTANSI TERKAIT</strong></span></p><p style="text-align: center;"><span style="font-size: 10pt;">Jl. Alamat Kantor No. 1, Telp. (0411) 123456</span></p></td></tr></tbody></table><hr data-block="kop-divider" /><p></p>',
  },
  {
    id: 'kop-atas',
    name: 'Kop Surat — Logo Atas',
    description: 'Logo di tengah atas diikuti nama instansi dan alamat.',
    html: '<p style="text-align: center;"><strong>[LOGO]</strong></p><p style="text-align: center;"><span style="font-size: 14pt;"><strong>PEMERINTAH KABUPATEN / KOTA</strong></span></p><p style="text-align: center;"><span style="font-size: 16pt;"><strong>DINAS / INSTANSI TERKAIT</strong></span></p><p style="text-align: center;"><span style="font-size: 10pt;">Jl. Alamat Kantor No. 1, Email: kantor@instansi.go.id</span></p><hr data-block="kop-divider" /><p></p>',
  },
  {
    id: 'kop-kiri-kanan',
    name: 'Kop Surat — Logo Kiri & Kanan',
    description: 'Dua logo mengapit judul kop instansi di tengah.',
    html: '<table data-border="none" data-layout="true" style="width: 100%;"><tbody><tr><td style="width: 72px; vertical-align: middle;"><p style="text-align: center;"><strong>[LOGO 1]</strong></p></td><td style="vertical-align: middle;"><p style="text-align: center;"><span style="font-size: 14pt;"><strong>PEMERINTAH KABUPATEN / KOTA</strong></span></p><p style="text-align: center;"><span style="font-size: 16pt;"><strong>DINAS / INSTANSI TERKAIT</strong></span></p><p style="text-align: center;"><span style="font-size: 10pt;">Jl. Alamat Kantor No. 1</span></p></td><td style="width: 72px; vertical-align: middle;"><p style="text-align: center;"><strong>[LOGO 2]</strong></p></td></tr></tbody></table><hr data-block="kop-divider" /><p></p>',
  },
  {
    id: 'garis-kop',
    name: 'Garis Pemisah Kop',
    description: 'Garis pemisah horizontal ganda khas surat resmi.',
    html: '<hr data-block="kop-divider" /><p></p>',
  },
  {
    id: 'judul-nomor',
    name: 'Judul + Nomor Surat',
    description: 'Judul surat bergaris bawah dan baris nomor surat bervariabel.',
    html: '<p style="text-align: center;"><span style="font-size: 14pt;"><strong><u>SURAT TUGAS</u></strong></span></p><p style="text-align: center;">Nomor : <span data-var="nomor_surat" data-empty-label="[nomor_surat]">[nomor_surat]</span></p><p></p>',
  },
  {
    id: 'biodata',
    name: 'Biodata Tanpa Garis',
    description: 'Tabel 3 kolom tanpa garis cetak (Label : Nilai) untuk data penerima/petugas.',
    html: '<table data-border="none" style="width: 100%;"><tbody><tr><td style="width: 150px; vertical-align: top;"><p>Nama</p></td><td style="width: 20px; vertical-align: top;"><p style="text-align: center;">:</p></td><td style="vertical-align: top;"><p><span data-var="nama" data-empty-label="[nama]">[nama]</span></p></td></tr><tr><td style="width: 150px; vertical-align: top;"><p>Jabatan</p></td><td style="width: 20px; vertical-align: top;"><p style="text-align: center;">:</p></td><td style="vertical-align: top;"><p><span data-var="jabatan" data-empty-label="[jabatan]">[jabatan]</span></p></td></tr><tr><td style="width: 150px; vertical-align: top;"><p>Hari / Tanggal</p></td><td style="width: 20px; vertical-align: top;"><p style="text-align: center;">:</p></td><td style="vertical-align: top;"><p><span data-var="tanggal" data-empty-label="[tanggal]">[tanggal]</span></p></td></tr><tr><td style="width: 150px; vertical-align: top;"><p>Tempat</p></td><td style="width: 20px; vertical-align: top;"><p style="text-align: center;">:</p></td><td style="vertical-align: top;"><p><span data-var="tempat" data-empty-label="[tempat]">[tempat]</span></p></td></tr></tbody></table><p></p>',
  },
  {
    id: 'tanda-tangan',
    name: 'Blok Tanda Tangan',
    description: 'Blok tanda tangan pejabat di sisi kanan bawah surat.',
    html: '<table data-border="none" data-layout="true" style="width: 100%;"><tbody><tr><td style="width: 55%; vertical-align: top;"><p></p></td><td style="width: 45%; vertical-align: top;"><p><span data-var="kota_tanggal" data-empty-label="[kota_tanggal]">[kota_tanggal]</span></p><p><span data-var="jabatan_pamong" data-empty-label="[jabatan_pamong]">[jabatan_pamong]</span></p><p><br /></p><p><strong><u><span data-var="nama_pamong" data-empty-label="[nama_pamong]">[nama_pamong]</span></u></strong></p></td></tr></tbody></table>',
  },
];

export function getBlockSnippetById(id) {
  return BLOCK_SNIPPETS.find((b) => b.id === id) || null;
}
