// Tanggal lokal YYYY-MM-DD dan rentang filter log.
export const day = v => new Date(v).toLocaleDateString('sv');
// log dibuka untuk 7 hari terakhir saja, supaya tidak mengunduh seluruh riwayat
export const lastWeek = (now = Date.now()) => ({ from: day(new Date(now).getTime() - 6 * 864e5), to: day(now) });
// server memotong tanggal dalam UTC, jadi minta dilebihkan sehari; tabel menyaring tepatnya menurut tanggal lokal
export const serverRange = ({ from, to }) => ({ ...(from && { since: day(new Date(from).getTime() - 864e5) }), ...(to && { until: day(new Date(to).getTime() + 864e5) }) });
