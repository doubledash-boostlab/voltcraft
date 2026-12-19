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
