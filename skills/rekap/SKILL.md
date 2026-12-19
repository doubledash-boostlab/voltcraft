---
name: rekap
description: Cek yang belum beres atau belum dicatat - quotation menunggu, deal belum keluar barang, belum lunas, PO belum diterima, opname draft, tugas lewat tenggat, stok menipis. Pakai untuk "apa yang harus dikerjakan", "ada yang kelewat?", "rekap hari ini", "tutup hari".
---
# Rekap: jangan ada yang terlewat

Hanya membaca. Ambil semuanya dulu, baru jawab:
| Cek | Tool | Yang dilaporkan |
|---|---|---|
| Quotation menunggu | `lihat_quotation` | draft, disetujui, terkirim, hold; yang `valid_until` sudah dekat atau lewat |
| Deal belum keluar | `lihat_quotation` status `deal`, lalu `cek_proyek` | stok cukup atau kurang |
| Belum lunas | `lihat_quotation` | deal/selesai dengan `paid` kurang dari total |
| PO belum beres | `lihat_order` | `draft` (belum dikirim), `dipesan` (belum datang) |
| Opname | `lihat_opname` status `draft` | belum diselesaikan |
| Tugas | `lihat_tugas` | lewat tenggat, tanpa penanggung jawab |
| Stok | `cek_stok` low | habis atau menipis, sudah ada PO atau belum |

Jawab per bagian, yang mendesak dulu, maksimal nomor/nama dan satu keterangan per baris. Bagian kosong cukup ditulis "beres". Tutup dengan satu usulan tindakan; jangan mengubah data tanpa diminta.

Kalau pengguna bercerita kejadian ("barang A keluar, sudah dibayar, besok pasang"), pecah jadi daftar catatan (stok, quotation, pembayaran, tugas), tampilkan daftarnya, lalu catat satu per satu setelah disetujui.
