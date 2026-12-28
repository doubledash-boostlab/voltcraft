// Bahasa tampilan: Indonesia (asli) atau Inggris. Teks ditulis dalam Indonesia di kode; saat memilih Inggris,
// teks di layar diterjemahkan setelah digambar. Data milik pengguna (isi tabel, nama, catatan) tidak diterjemahkan.
export const lang = globalThis.localStorage?.getItem('vc_lang') === 'en' ? 'en' : 'id';
export const LOCALE = lang === 'en' ? 'en-GB' : 'id-ID';
export function setLang(next) { localStorage.setItem('vc_lang', next); location.reload(); }

const WORDS = `
Analisa=Analysis|Bantuan=Help|Simpan ke sheet=Save to sheet|Semua temuan ke Excel=All findings to Excel|Excel semua data=All data to Excel
Saran penjualan=Sales suggestions|Penjualan 6 bulan=Sales, last 6 months|Customer teratas=Top customers|Barang paling laku (90 hari)=Best sellers (90 days)|Tidak ada temuan.=Nothing found.
Mulai dari mana=Where to start|Cara pakai=How to use|Putar tutorial=Play tutorial|Versi=Version|Tim pengembang=Development team|Sistem ERP perusahaan=Company ERP system
Setujui=Approve|Tolak=Reject|disetujui=approved
Tersambung=Connected|Tidak tersambung=Not connected|Menyambungkan…=Connecting…
Ciutkan menu=Collapse menu|Lebarkan menu=Expand menu
Tutorial=Tutorial|Selamat datang di Wirely=Welcome to Wirely|Urutan kerja awal: isi data master, catat stok, buat denah atau quotation, lalu pantau tugasnya. Tur ini menunjukkan letaknya.=How to start: fill in master data, record stock, create a floor plan or quotation, then follow the tasks. This tour shows where each one is.|Ringkasan isi gudang, omset, profit, dan barang yang menipis.=Warehouse contents, revenue, profit, and low stock at a glance.|Mulai dari sini: vendor, customer, grup, dan brand.=Start here: vendors, customers, groups, and brands.|Barang dan stok tiap gudang, order ke vendor, dan hitung fisik (stok opname).=Items and stock per warehouse, orders to vendors, and physical counts.|Denah 2D dan 3D, quotation, dan papan tugas pemasangan.=2D and 3D floor plans, quotations, and the installation task board.|Tambah anggota dan atur hak aksesnya.=Add members and set their access.|Siapa mengubah apa, dan kapan.=Who changed what, and when.|Data perusahaan, pajak, bahasa, tema, dan sambungan database. Tur ini bisa diulang dari sini.=Company details, tax, language, theme, and database connection. You can replay this tour here.|Tanya stok atau minta quotation dengan mengetik atau bicara.=Ask about stock or request a quotation by typing or speaking.|Lewati=Skip|Kembali=Back|Inventory=Inventory
Bicara=Speak|Mikrofon tidak diizinkan. Izinkan di setelan browser.=Microphone is blocked. Allow it in the browser settings.|Suara tidak bisa dikenali di browser ini.=Speech cannot be recognised in this browser.
Mau tanya apa?=What do you want to ask?|Cek stok downlight=Check downlight stock|Ringkasan hari ini=Today's summary|Barang apa yang menipis?=Which items are low?
Pengaturan Awal=Initial setup|Sambungan database=Database connection|Buat akun Supabase=Create a Supabase account|Gratis. Data Wirely disimpan di sana.=Free. Your Wirely data is stored there.|Buka Supabase=Open Supabase|Tempel token=Paste a token|Token dipakai untuk menyiapkan database, lalu dilupakan. Sesudah selesai boleh dihapus di Supabase.=The token prepares the database and is then forgotten. You can delete it in Supabase afterwards.|Buat token=Create a token|Lanjut=Continue|Pilih database=Choose a database|Belum punya? Buat baru:=No database yet? Create one:|Buat baru=Create new|Akun untuk masuk=Your sign-in account|Database lama? Isi email dan password yang sudah ada.=Existing database? Enter the email and password you already use.|Pasang=Install|Buka Dashboard=Open Dashboard|Memeriksa token…=Checking the token…|Membuat database, biasanya 1 sampai 3 menit…=Creating the database, usually 1 to 3 minutes…|Database jadi. Isi akun di bawah.=Database ready. Fill in the account below.|Menyiapkan database dan menyambungkan…=Preparing the database and connecting…
Kolom=Field|Nilai=Value|Jenis=Type|Dari gudang=From warehouse|Ke gudang=To warehouse|Referensi=Reference|Sebelum=Before|Sesudah=After|Data mentah (JSON)=Raw data (JSON)
Muat ulang=Refresh|Salin=Copy|Salin perintah Terminal=Copy Terminal command|Tersalin=Copied|Hapus percakapan=Clear conversation|Kirim=Send|Pertanyaan=Question|Claude tersambung.=Claude is connected.|Menunggu Claude…=Waiting for Claude…|Claude sedang menjawab…=Claude is answering…|Tanya stok, quotation, order…=Ask about stock, quotations, orders…|Claude belum menunggu. Buka sesi Claude Code, lalu ketik=Claude is not waiting yet. Open a Claude Code session and type|Huruf awal=Initials|Pemilik=Owner|Manajer=Manager|Kasir=Cashier|Keuangan=Finance|Pembelian=Purchasing|Stok=Stock|Pengiriman=Delivery|Proyek=Project|Teknisi=Technician|Listrik=Electrical|Instalasi=Installation|Desain=Design|Arsitek=Architect|Muat data lebih lama=Load older data|Umum=General|Mode terang / gelap=Light / dark mode|Ubah profil=Edit profile|Tentang=About|Aplikasi untuk mengelola stok, proyek smart home, dan quotation. Bisa dipakai lewat web ini atau lewat chat di Claude dan Codex.=An app for managing stock, smart home projects, and quotations. Use it on this web page or by chat in Claude and Codex.|Stok dan gudang=Stock and warehouses|Barang masuk, keluar, mutasi, stok opname, dan purchase order.=Goods in, goods out, transfers, stock counts, and purchase orders.|Denah 2D dan 3D, quotation, dan papan tugas.=2D and 3D floor plans, quotations, and a task board.|Catatan lengkap=Full history|Setiap perubahan tercatat di log aktivitas.=Every change is recorded in the activity log.|Tampilan=Appearance|Tema=Theme|Gelap=Dark|Terang=Light|Perusahaan=Company|Belum diisi=Not set|Ubah pengaturan=Edit settings|Ambil data terbaru=Get the latest data
+ Quotation langsung=+ Direct quotation|+ Quotation dari denah=+ Quotation from floor plan|Keluarkan barang langsung=Release goods now
habis=out of stock|menipis=low
Isi dari denah=Fill from floor plan|Tanpa denah=No floor plan|Lantai=Floor|Stok gudang=Warehouse stock|Ambil barang dari gudang=Take goods from warehouse|Jumlah quo=Quotes|Nilai=Value|Stok per grup=Stock by group|Qty stok=Stock qty|Nilai (harga jual)=Value (selling price)|Perlu order=Needs order|Aman=OK|Total tanpa cancel=Total without cancelled|Hold=Hold|Deal=Deal|Pekerjaan:=Work:|Belum mulai=Not started|SKU=SKU|Qty=Qty|Penjualan=Sales|HPP=COGS|Fee=Fee
Memuat…=Loading…|Gagal=Failed|Konfirmasi=Confirm|Pemberitahuan=Notice|Simpan=Save|Batal=Cancel|Tutup=Close|Ubah=Edit|Ubah ›=Edit ›|Hapus=Delete|Cari=Search|Semua=All|Tambah=Add
Menyimpan…=Saving…|wajib diisi=required|Tidak bisa diubah=Cannot be changed|Buang perubahan?=Discard changes?|Isian yang belum disimpan akan hilang.=Unsaved entries will be lost.
Wajib diisi.=Required.|Tidak bisa dikosongkan.=Cannot be empty.|Harus angka, mis. 150000 atau 150.000.=Must be a number, e.g. 150000 or 150.000.|Harus lebih dari 0.=Must be more than 0.|Maksimal 100.=Maximum 100.|Format email tidak benar.=Invalid email address.|Nomor telepon tidak benar.=Invalid phone number.
Proyek=Project|Pengaturan=Settings|Stok=Stock|Stok opname=Stock count|Log aktivitas=Activity log|User=User|Denah=Floor plans|Denah 2D/3D=Floor plans 2D/3D
Export Excel=Export Excel|Kelompokkan=Group|Kelompokkan menurut=Group by|Fee desain (Rp)=Design fee (Rp)|Fee testcom (Rp)=Testing fee (Rp)|PIC testcom=Testing PIC|Profit bersih=Net profit|Tim dan fee (fee tidak dicetak ke customer)=Team and fees (fees are not printed for the customer)|PIC desain (Designer)=Design PIC (Designer)|Gudang (stok dipesan dari sini)=Warehouse (stock is reserved here)|Keluarkan barang=Release goods|Lanjutkan=Resume|Stok untuk proyek ini=Stock for this project|Stok cukup=Enough stock|Stok kurang=Short of stock|Mutasi kekurangan=Transfer shortage|Order kekurangan=Order shortage|Butuh=Needed|Kurang=Short|Di-order=On order|Proyek=Project|Urutkan A → Z=Sort A → Z|Urutkan Z → A=Sort Z → A|Pilih semua=Select all|Hapus filter=Clear filter|Terapkan=Apply|Nama barang=Item name|Ruang=Room|Harga=Price|Total=Total|Stok=Stock|Dari tanggal=From date|Sampai tanggal=To date|Hari ini=Today|7 hari=7 days|30 hari=30 days|Tampilkan=Show|Tampilkan lebih banyak=Show more|Tidak ada kejadian pada rentang ini.=No events in this range.|Dari=From|Sampai=To|Semua tanggal=All dates|Baris per halaman=Rows per page|Halaman sebelumnya=Previous page|Halaman berikutnya=Next page|(kosong)=(empty)|Tampilan=View|☰ Tabel=☰ Table|Urutkan=Sort|Terbaru=Newest|Berkas=Files
Nama=Name|Grup=Group|Sub grup=Sub group|Satuan=Unit|Sisa=On hand|Dipesan=Ordered|Tersedia=Available|Per gudang=Per warehouse|Harga jual=Selling price|Harga modal=Cost price|Harga beli=Buy price|Harga=Price|Butuh aksesoris=Needs accessories|Stok minimum=Minimum stock|Minimum=Minimum
Waktu=Time|Jenis=Type|Ke=To|Jumlah=Quantity|Dokumen=Document|Catatan=Note|Akun=Account|Lewat=Via|Membatalkan=Reverses|Data=Data|Aksi=Action|Kunci=Key|Perubahan=Changes|Tanggal=Date|Nomor=Number|Gudang=Warehouse|Barang=Item|Status=Status|Diubah oleh=Changed by|Dibayar=Paid|Negara=Country|Kontak=Contact|Alamat=Address|Telepon=Phone|Kode=Code|Vendor=Vendor|Dihitung=Counted|Selisih=Difference|Sistem=System|Fisik=Physical
Barang baru=New item|Ubah barang=Edit item|Identitas=Identity|Harga dan stok=Price and stock|Mis. pcs, set, meter=E.g. pcs, set, metre|Vendor baru otomatis ditambahkan=A new vendor is added automatically|Rupiah, mis. 150.000=Rupiah, e.g. 150.000|Rupiah=Rupiah|Di bawah angka ini berstatus menipis=Below this it shows as low|Singkat, mis. UTAMA=Short, e.g. UTAMA
Stok keluar=Stock out|Mutasi=Transfer|Mutasi antar gudang=Transfer between warehouses|Dari gudang=From warehouse|Ke gudang=To warehouse|Mis. nomor surat jalan=E.g. delivery note number|Gudang asal dan tujuan tidak boleh sama.=Source and destination must differ.|Catat keluar=Record stock out|Pindahkan=Transfer|+ Gudang=+ Warehouse|Gudang baru=New warehouse|Nama gudang=Warehouse name|Alasan=Reason
Anggota baru=New member|viewer hanya bisa melihat=viewer can only look|Email ini sudah ada di Team.=This email is already in Team.|Tambah anggota=Add member|+ Anggota=+ Member|Cari nama atau email=Search name or email|Cari anggota=Search members|Saring role=Filter by role|(tanpa nama)=(no name)|nonaktif=inactive|Tidak ada anggota yang cocok.=No matching members.|Ubah anggota=Edit member|Ubah vendor=Edit vendor|Ubah customer=Edit customer
+ Denah baru=+ New floor plan|Denah baru=New floor plan|Nama denah=Plan name|Quotation baru=New quotation|Diskon (%)=Discount (%)|Daftar barang=Item list|Satu per baris: SKU, jumlah, ruang, harga. Harga kosong = harga lama atau harga jual.=One per line: SKU, quantity, room, price. Empty price = previous or selling price.|Cetak / PDF=Print / PDF|+ Pembayaran=+ Payment|Pembayaran=Payment|Referensi=Reference|Batalkan=Cancel|Alasan batal=Cancel reason|pembatal=reversal|dibatalkan=cancelled|Kepada:=To:|Syarat:=Terms:|Hormat kami,=Sincerely,|Batalkan pembayaran=Cancel payment
draft=draft|disetujui=approved|terkirim=sent|deal=deal|selesai=completed|Draft=Draft|Diterima=Received|diterima=received|dipesan=ordered|batal=cancelled|Selesai=Done
Muat data contoh (bisa dicoba)=Load sample data (to try it)|Isi gudang=Warehouse contents|Isi tiap gudang=Contents of each warehouse|Total nilai barang (harga jual)=Total stock value (selling price)|Jumlah SKU=SKU count|Habis=Out of stock|Menipis=Low stock|SKU tanpa harga=SKUs without price|Nilai stok (harga jual)=Stock value (selling price)|Nilai stok (modal)=Stock value (cost)|Kesehatan stok per grup=Stock health by group|Belum ada barang.=No items yet.|Lainnya=Other|Tahun=Year
Omset=Revenue|Profit kotor=Gross profit|Lihat angka=See figures|Bulan=Month
Task=Task|+ Tugas=+ Task|Ubah tugas=Edit task|Tugas baru=New task|Judul tugas=Task title|Penanggung jawab=Assignee|Tenggat=Due date|Label=Labels|Pisahkan dengan koma=Separate with commas|Satu per baris, awali [x] bila selesai=One per line, start with [x] when done|Hapus tugas=Delete task|Belum dikerjakan=To do|Dikerjakan=In progress|Diperiksa=In review|Progres=Progress|Lewat tenggat=Overdue|Belum ada tugas=No tasks yet|Klik "+ Tugas", atau tulis di chat: "buat tugas survey untuk proyek Rumah Budi".=Click "+ Task", or ask in chat to create one.|Lepas di sini=Drop here
Pengaturan quotation=Quotation settings|Nama perusahaan=Company name|Pajak (%)=Tax (%)|Syarat=Terms|company=company|address=address|phone=phone|terms=terms|tax_pct=tax %
Purchase order baru=New purchase order|Belum ada di daftar? Tambahkan di Master Data > Vendor=Not listed? Add it under Master Data > Vendor|Gudang tujuan=Destination warehouse|Buat draft=Create draft|‹ Daftar PO=‹ PO list|Simpan draft=Save draft|Pesan=Order|Terima barang=Receive goods|Batalkan PO=Cancel PO|Pilih barang…=Choose an item…|Hapus baris=Remove line|+ Barang=+ Item|Belum ada barang.=No items yet.
+ Stok opname=+ Stock count|Stok opname baru=New stock count|Gudang yang dihitung=Warehouse to count|Mulai hitung=Start counting|‹ Daftar opname=‹ Count list|Selesaikan=Finish|Cari SKU atau nama=Search SKU or name
Silakan login=Please sign in|Masuk=Sign in|Password=Password
Lampu plafon=Ceiling lamp|Lampu=Lamp|Lampu dinding=Wall lamp|Lampu TL=Tube light|Kipas plafon=Ceiling fan|Stop kontak 6A=Socket 6A|Stop kontak & saklar=Sockets & switches|Stop kontak 16A=Socket 16A|Saklar 1 arah=1-gang switch|Saklar 2 arah=2-gang switch|Saklar 3 arah=3-gang switch|Panel DB / MCB=DB / MCB panel|Panel smart home=Smart home panel|Kasur=Bed|Meja makan=Dining table|Meja=Table|Kursi=Chair|Lemari=Wardrobe|Kompor=Stove|Wastafel=Sink|Kloset=Toilet|Mesin cuci=Washing machine|Tangga=Stairs|Kabel lampu=Lighting cable|Kabel daya=Power cable
Pilih / geser=Select / move|Pilih=Select|Lapisan=Layers|Aksesoris=Accessories|Listrik=Electrical|Ruang siap pakai=Ready-made rooms|cari nama atau SKU=search name or SKU|Cari di kategori ini=Search this category|Tutup daftar objek=Close the object list|Semua lantai=All floors|Tambah lantai=Add floor|Hapus lantai kosong teratas=Remove the empty top floor|Lengkap=Everything|Ikon perangkat saja=Device icons only|Smart home saja=Smart home only|Tampilan=View|Pilih satu lantai dulu.=Pick a single floor first.|cari SKU, nama, atau grup=search SKU, name or group|Cari barang stok=Search stock items|Tidak ada barang yang cocok.=No matching items.|Pintu & jendela=Doors & windows|Kabel=Cables|Belum ada isi.=Nothing yet.|Objek=Objects|Struktur=Structure|Perabot=Furniture|Ruang kecil=Small room|Ruang sedang=Medium room|Ruang besar=Large room|Perbesar=Zoom in|Perkecil=Zoom out|Sembunyikan panel=Hide panel|Tampilkan panel=Show panel|Seret ke gambar, atau klik lalu klik di gambar.=Drag onto the drawing, or click and then click the drawing.|Seret untuk memutar dan memiringkan, roda mouse untuk zoom.=Drag to rotate and tilt, use the wheel to zoom.|Browser ini tidak mendukung 3D (WebGL).=This browser does not support 3D (WebGL).|Gambar ruang dulu, baru taruh pintu atau jendela.=Draw a room first, then place doors or windows.|ruang=room|Gambar ruang=Draw room|Pintu=Door|Jendela=Window|Pas layar=Fit to screen|Unduh gambar=Download image|Buat quotation=Create quotation|cari simbol atau barang=search symbol or item|Barang stok=Stock items|LEGENDA=LEGEND|PROYEK=PROJECT|GAMBAR=DRAWING|Denah listrik & smart home=Electrical & smart home plan|REVISI=REVISION|TANGGAL=DATE|Ruang=Room|Properti=Properties|Klik benda di gambar untuk mengubahnya.=Click something in the drawing to edit it.|Nama ruang=Room name|di luar ruang=outside rooms|Barang stok (untuk quotation)=Stock item (for quotation)|— belum dipilih —=— not chosen —|Putar 90°=Rotate 90°|Duplikat=Duplicate|belum disimpan=not saved|Kebutuhan=Requirements|jalur datar saja, belum turun dinding dan cadangan=flat runs only, without wall drops or spare|Seret benda untuk memindahkan (menempel otomatis, tahan Alt untuk bebas), seret area kosong untuk menggeser, roda mouse untuk zoom.=Drag an object to move it (it snaps into place, hold Alt to move freely), drag empty space to pan, use the wheel to zoom.|Tekan dan seret untuk menggambar ruang.=Press and drag to draw a room.|Klik dekat dinding.=Click near a wall.|Klik titik demi titik (menempel ke simbol). Klik ganda atau Enter untuk selesai.=Click point by point (snaps to symbols). Double-click or Enter to finish.|Klik titik demi titik. Klik ganda atau Enter untuk selesai.=Click point by point. Double-click or Enter to finish.|Klik di gambar untuk menaruh. Esc untuk berhenti.=Click the drawing to place. Esc to stop.|Belum ada simbol yang dipasangkan ke barang stok. Klik simbol, pilih barangnya.=No symbol is linked to a stock item yet. Click a symbol and choose its item.
`;
const DICT = new Map(WORDS.split(/[|\n]/).filter(Boolean).map(p => { const i = p.indexOf('=', p.startsWith('=') ? 1 : 0); return [p.slice(0, i), p.slice(i + 1)]; }));

// teks yang berisi angka atau nama; $1 dst. dipertahankan, t() menerjemahkan potongan yang juga kata
const PATTERNS = [
  [/^(\d+) baris(?: · (\d+) kelompok)?$/, (_, n, g) => `${n} rows${g ? ` · ${g} groups` : ''}`],
  [/^Halaman (\d+) \/ (\d+)$/, 'Page $1 / $2'],
  [/^(\d+) item(?!s)(.*)$/, (_, n, rest) => `${n} items${rest.replace('1 item dipilih', '1 selected')}`],
  [/^(\d+) dari (\d+) tugas selesai$/, '$1 of $2 tasks done'],
  [/^(\d+) dari (\d+) aman$/, '$1 of $2 OK'],
  [/^Menampilkan (\d+) data terbaru\..*$/, 'Showing the $1 newest records. Search, filters, and Export cover only what is loaded.'],
  [/^(\d+) dari (\d+) dihitung · (\d+) selisih$/, '$1 of $2 counted · $3 differences'],
  [/^(\d+) SKU tanpa harga belum terhitung$/, '$1 SKUs without a price are not included'],
  [/^(\d+) quotation tanpa harga modal lengkap tidak ikut dihitung di profit\.$/, '$1 quotations without full cost prices are left out of profit.'],
  [/^Belum ada quotation deal atau selesai di tahun (\d+)\.$/, 'No deal or completed quotations in $1.'],
  [/^Grafik (.*) per bulan, (.*) sampai (.*)\. Panah kiri dan kanan.*$/, 'Monthly chart, $2 to $3. Use left and right arrows to read each month.'],
  [/^Piutang (\d+)$/, 'Receivables $1'],
  [/^Quotation per status (\d+)$/, 'Quotations by status $1'],
  [/^Omset vs profit (\d+)$/, 'Revenue vs profit $1'],
  [/^(Tenggat|Lewat tenggat) (.+)$/, (_, a, b) => `${a === 'Tenggat' ? 'Due' : 'Overdue'} ${b}`],
  [/^Status:$/, 'Status:'],
  [/^· Dibayar (.*)$/, '· Paid $1'],
  [/^· Gudang (.*) · Tanggal (\S+)(.*)$/, '· Warehouse $1 · Date $2$3'],
  [/^· Tanggal (\S+)(.*)$/, '· Date $1$2'],
  [/^Gudang (\S+)$/, 'Warehouse $1'],
  [/^(.*) · Gudang (.*)$/, '$1 · Warehouse $2'],
  [/^Omset (\d+) \(deal \+ selesai\)$/, 'Revenue $1 (deal + completed)'],
  [/^Profit bersih (\d+)$/, 'Net profit $1'],
  [/^(\d+) barang kurang di gudang (\S+?)(: mutasi atau order dulu)?$/, (_, n, w, x) => `${n} items short in warehouse ${w}${x ? ': transfer or order first' : ''}`],
  [/^✗ (\d+) barang kurang di gudang (\S+?): mutasi atau order dulu$/, '✗ $1 items short in warehouse $2: transfer or order first'],
  [/^✓ Stok aman di gudang (\S+)$/, '✓ Enough stock in warehouse $1'],
  [/^aman \(ada (.+)\)$/, 'OK ($1 available)'],
  [/^kurang (\S+) \(ada (.+)\)$/, 'short $1 ($2 available)'],
  [/^Ada di (\S+)$/, 'In $1'],
  [/^Lihat detail \((\d+)\)$/, 'Show details ($1)'],
  [/^Filter (.+)$/, (_, a) => `Filter ${t(a)}`],
  [/^(.+) baru$/, (_, a) => `New ${t(a).toLowerCase()}`],
  [/^Jumlah fisik (.+)$/, 'Physical count $1'],
  [/^Revisi (.+)$/, 'Revise $1'],
  [/^Tandai (disetujui|terkirim|deal|selesai)$/, (_, s) => `Mark ${t(s)}`],
  [/^Batalkan transaksi (\d+)\?$/, 'Reverse transaction $1?'],
  [/^Ubah (\S+) menjadi (\S+)\?$/, (_, a, b) => `Change ${a} to ${t(b)}?`],
  [/^Hapus tugas "(.*)"\?$/, 'Delete task "$1"?'],
  [/^Tandai (\S+) sudah dipesan\?.*$/, 'Mark $1 as ordered? Its item lines can no longer be changed.'],
  [/^Terima semua barang (\S+)\? Stok gudang (\S+) bertambah\.$/, 'Receive all goods of $1? Stock in $2 goes up.'],
  [/^Batalkan (\S+)\? Stok tidak diubah\.$/, 'Cancel $1? Stock is not changed.'],
  [/^Batalkan (\S+)\?$/, 'Cancel $1?'],
  [/^Selesaikan (\S+)\? (\d+) barang selisih.*$/, 'Finish $1? $2 items with a difference will be corrected in stock. Uncounted items stay as they are.'],
  [/^(.+): (.+) Perubahan tidak disimpan\.$/, (_, c, why) => `${t(c)}: ${t(why)} Change not saved.`],
  [/^Denah: (.+)$/, 'Floor plan: $1'],
  [/^Lantai (\d+)$/, 'Floor $1'],
  [/^(Lebar|Panjang) \((.*)\)$/, (_, a, u) => `${a === 'Lebar' ? 'Width' : 'Length'} (${u})`],
  [/^Posisi ([xy]) \(m\)$/, 'Position $1 (m)'],
  [/^Database belum punya tabel Inventory\..*$/, 'The database has no Inventory tables yet. Run supabase/setup.sql in the Supabase SQL Editor, then reload.'],
  // pesan dari database
  [/^Stok tidak cukup: ada (.*), diminta (.*)\.$/, 'Not enough stock: $1 available, $2 requested.'],
  [/^SKU "?(.*?)"? tidak ditemukan\.$/, 'SKU "$1" not found.'],
  [/^Akses ditolak: role (\S+) tidak boleh melakukan ini\.$/, 'Access denied: role $1 cannot do this.'],
  [/^SKU (.*) tertulis dua kali\.$/, 'SKU $1 is listed twice.'],
  [/^PO masih kosong\.$/, 'The PO is still empty.'],
  [/^Belum ada barang yang dihitung\.$/, 'No item has been counted yet.'],
  [/^Sudah ada\. Ubah langsung di barisnya\.(.*)$/, 'Already exists. Edit it in its row.$1'],
];

export function t(text) {
  if (lang !== 'en') return text;
  const s = text.trim();
  if (!s) return text;
  let out = DICT.get(s);
  if (out === undefined) for (const [re, to] of PATTERNS) if (re.test(s)) { out = s.replace(re, to); break; }
  return out === undefined || out === s ? text : text.replace(s, () => out);
}

// isi milik pengguna: jangan diterjemahkan
const DATA = 'td:not(.empty), textarea, datalist, .person .name, .person .mail, .task h3, .task p, .task label, .task .tags, .tile > span, .proj b, .wname';
const ATTRS = ['placeholder', 'title', 'aria-label'];
function translate(node) {
  if (node.nodeType === 3) {
    const el = node.parentElement;
    if (!el || (el.closest(DATA) && !el.closest('tr.group small'))) return;
    const next = t(node.nodeValue);
    if (next === node.nodeValue) return;
    // option tanpa value memakai teksnya sebagai nilai: kunci nilai aslinya dulu
    if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.value = el.textContent;
    node.nodeValue = next;
    return;
  }
  if (node.nodeType !== 1) return;
  for (const a of ATTRS) if (node.hasAttribute(a)) { const v = node.getAttribute(a), next = t(v); if (next !== v) node.setAttribute(a, next); }
  for (const child of node.childNodes) translate(child);
}
if (lang === 'en' && globalThis.MutationObserver) {
  document.documentElement.lang = 'en';
  translate(document.body);
  new MutationObserver(list => {
    for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(translate); else translate(m.target);
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
