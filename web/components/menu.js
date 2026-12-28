// Daftar halaman dan susunan menu. Menambah halaman: daftarkan di sini dan di app.js.
export const TITLES = { po: 'Purchase order', opname: 'Stok opname', dashboard: 'Dashboard', analisa: 'Analisa', bantuan: 'Bantuan', proyek: 'Task', stok: 'Stok', log: 'Stok',
  denah: 'Denah 2D/3D', quotation: 'Quotation', vendor: 'Vendor', customer: 'Customer', grup: 'Grup', brand: 'Brand', team: 'Team', aktivitas: 'User', pengaturan: 'Pengaturan' };
// halaman yang digabung: satu menu, dua tabel yang dipilih lewat sakelar di atas
export const PAIRS = [['log', 'aktivitas']];
export const MENU = { log: 'Log aktivitas' };
// menu samping; ['Judul', ikon, [halaman]] = kelompok yang bisa dibuka-tutup
export const NAV = ['dashboard', 'analisa', ['Data', 'master', ['vendor', 'customer', 'grup', 'brand']], ['Inventory', 'inventory', ['stok', 'po', 'opname']], ['Proyek', 'folder', ['proyek', 'denah', 'quotation']], 'team', 'log', 'pengaturan', 'bantuan'];
