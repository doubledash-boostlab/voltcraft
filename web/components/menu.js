// Daftar halaman dan susunan menu. Menambah halaman: daftarkan di sini dan di app.js.
export const TITLES = { po: 'Purchase order', opname: 'Stok opname', dashboard: 'Dashboard', proyek: 'Task', stok: 'Stok', log: 'Stok',
  denah: 'Denah 2D/3D', quotation: 'Quotation', vendor: 'Vendor', customer: 'Customer', team: 'Team', aktivitas: 'User', pengaturan: 'Pengaturan' };
// halaman yang digabung: satu menu, dua tabel yang dipilih lewat sakelar di atas
export const PAIRS = [['log', 'aktivitas'], ['vendor', 'customer']];
export const MENU = { log: 'Log aktivitas', vendor: 'Vendor & Customer' };
// menu samping; ['Judul', ikon, [halaman]] = kelompok yang bisa dibuka-tutup
export const NAV = ['dashboard', ['Proyek', 'folder', ['proyek', 'denah', 'quotation']], ['Inventory', 'inventory', ['stok', 'po', 'opname']], 'vendor', 'team', 'log', 'pengaturan'];
