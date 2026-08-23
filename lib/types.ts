export type StatusAlat = "Tersedia" | "Digunakan" | "Perbaikan";

export interface Alat {
  id: string;
  kode: string;
  nama: string;
  kategori: string;
  status: StatusAlat;
  lokasiSaatIni: string;
  tanggalDitambahkan: string;
}

export interface Ruangan {
  id: string;
  kode: string;
  nama: string;
  gedung: string;
}

export interface Petugas {
  id: string;
  kode: string;
  nama: string;
  jabatan: string;
}

export type StatusMutasi = "Sukses" | "Peringatan" | "Informasi";

export interface Mutasi {
  id: string;
  alatId: string;
  alatNama: string;
  alatKode: string;
  petugasId: string;
  petugasNama: string;
  lokasiAsal: string;
  lokasiTujuan: string;
  waktu: string;
  status: StatusMutasi;
  keterangan: string;
}
