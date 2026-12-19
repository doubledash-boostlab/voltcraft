---
name: sketsa-denah
description: Ubah foto gambar tangan, sketsa, atau gambar denah (JPG/PNG/PDF) menjadi denah VoltCraft yang bisa diedit. Pakai saat pengguna mengirim foto denah dan minta "jadikan denah".
---
# Sketsa jadi denah

1. Lihat gambarnya. Daftar ruang dan ukuran yang TERTULIS.
2. Butuh minimal satu ukuran acuan. Kalau tidak ada, tanya ("dinding ruang tamu berapa meter?"). Jangan menebak skala diam-diam.
3. Susun `rooms` sebagai persegi panjang dalam meter, posisi relatif mengikuti gambar. Ruang berbentuk L dipecah jadi dua persegi.
4. Tampilkan tabel ruang (nama, lebar, panjang, mana yang tertulis dan mana yang perkiraan). Minta koreksi.
5. Setelah disetujui, `simpan_denah`: ruang, pintu dan jendela (`openings`), simbol listrik yang terlihat (`items` dengan `symbol`, tanpa `sku`), kabel bila tergambar, dan perabot. Ukuran feet: simpan dalam meter dengan `unit: "ft"`.
6. Beri link `<url>/#/denah/<id>` untuk dirapikan.

Dinding miring atau lengkung belum didukung; sebutkan kalau ada di sketsa.
File dari Google Drive: ambil lewat konektor Drive bila tersambung, kalau tidak minta dikirim ke chat.
