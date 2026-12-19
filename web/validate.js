// Validasi isian tabel. Aturan ditulis per kolom, dipisah spasi: req, keep, money, pos, email, phone.

// Angka gaya Indonesia ("Rp 100.000", "1,5") jadi teks angka biasa; null kalau bukan angka.
export function toNumber(v) {
  const s = String(v).replace(/^\s*rp/i, '').replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return s.replace(/\./g, '').replace(',', '.');
  return /^\d+([.,]\d+)?$/.test(s) ? s.replace(',', '.') : null;
}

export function validate(rule = '', input, old) {
  const rules = rule.split(' ');
  let value = String(input ?? '').trim(), error = '';
  if (!value) {
    if (rules.includes('req')) error = 'Wajib diisi.';
    else if (rules.includes('keep') && old != null && old !== '') error = 'Tidak bisa dikosongkan.';
  } else if (rules.includes('money') || rules.includes('pos')) {
    const n = toNumber(value);
    if (n === null) error = 'Harus angka, mis. 150000 atau 150.000.';
    else if (rules.includes('pos') && !(Number(n) > 0)) error = 'Harus lebih dari 0.';
    else if (rules.includes('pct') && Number(n) > 100) error = 'Maksimal 100.';
    else value = n;
  } else if (rules.includes('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) error = 'Format email tidak benar.';
  else if (rules.includes('phone') && !/^\+?[\d\s().-]{5,}$/.test(value)) error = 'Nomor telepon tidak benar.';
  return { value, error };
}

// pesan kesalahan menempel di sel; string kosong menghapusnya
export function cellError(input, message) {
  input.parentNode.querySelector('.cellerr')?.remove();
  input.setAttribute('aria-invalid', String(!!message));
  if (!message) return;
  const s = document.createElement('span');
  s.className = 'cellerr';
  s.setAttribute('role', 'alert');
  s.textContent = message;
  input.parentNode.append(s);
}
