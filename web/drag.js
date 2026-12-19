// Seret kartu papan: salinan kartu yang utuh mengikuti kursor, celah bergaris menunjukkan tempat jatuhnya,
// kolom tujuan disorot. Esc atau lepas di luar kolom = batal. Sentuhan dibiarkan untuk menggulir halaman.
export function dragCards(board, { compare, drop }) {
  board.onpointerdown = down => {
    const card = down.target.closest('.task');
    if (!card || down.button !== 0 || down.pointerType === 'touch' || down.target.closest('label, input, button')) return;
    const id = Number(card.dataset.id), from = card.closest('[data-col]');
    const box = card.getBoundingClientRect(), dx = down.clientX - box.left, dy = down.clientY - box.top;
    let ghost, gap, x = down.clientX, y = down.clientY, frame;

    const count = () => {
      for (const col of board.querySelectorAll('[data-col]')) col.querySelector('h2 small').textContent = col.querySelectorAll('.drop-gap, .task:not(.lifted)').length;
    };
    // celah diletakkan sesuai urutan papan, jadi posisinya sama dengan hasil setelah disimpan
    const place = () => {
      ghost.style.transform = `translate(${x - dx}px, ${y - dy}px) rotate(3deg)`;
      const col = document.elementFromPoint(x, y)?.closest('[data-col]');
      for (const c of board.querySelectorAll('[data-col]')) c.classList.toggle('over', c === col);
      const target = col && board.contains(col) ? col : from;
      const next = target === from ? card : [...target.querySelectorAll('.task')].find(t => compare(Number(t.dataset.id), id) > 0);
      if (gap.parentNode !== target || gap.nextElementSibling !== (next || null)) { target.insertBefore(gap, next || null); count(); }
    };
    // gulir otomatis saat kursor dekat tepi
    const scroll = () => {
      const r = board.getBoundingClientRect(), before = scrollY + board.scrollLeft;
      if (y > innerHeight - 60) scrollBy(0, 12); else if (y < 60) scrollBy(0, -12);
      if (x > r.right - 50) board.scrollLeft += 12; else if (x < r.left + 50) board.scrollLeft -= 12;
      if (scrollY + board.scrollLeft !== before) place();
      frame = requestAnimationFrame(scroll);
    };
    const lift = () => {
      ghost = card.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.removeAttribute('data-id');
      ghost.style.width = box.width + 'px';
      document.body.append(ghost);
      gap = document.createElement('div');
      gap.className = 'drop-gap';
      gap.style.height = box.height + 'px';
      gap.textContent = 'Lepas di sini';
      card.before(gap);
      card.classList.add('lifted');
      document.body.classList.add('dragging');
      frame = requestAnimationFrame(scroll);
    };
    const move = e => {
      x = e.clientX; y = e.clientY;
      if (!ghost) {
        if (Math.hypot(x - down.clientX, y - down.clientY) < 5) return;
        lift();
      }
      e.preventDefault();
      place();
    };
    const end = ok => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      removeEventListener('keydown', key, true);
      if (!ghost) return;
      // lepas setelah menyeret tidak boleh dianggap klik (yang membuka form)
      const stop = e => e.stopPropagation();
      addEventListener('click', stop, true);
      setTimeout(() => removeEventListener('click', stop, true));
      cancelAnimationFrame(frame);
      const to = gap.parentNode, moved = ok && to !== from;
      if (moved) gap.replaceWith(card); else gap.remove();
      card.classList.remove('lifted');
      ghost.remove();
      for (const c of board.querySelectorAll('[data-col]')) c.classList.remove('over');
      document.body.classList.remove('dragging');
      count();
      if (moved) { card.classList.add('landed'); drop(id, to.dataset.col); }
    };
    const up = e => end(!!document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-col]'));
    const cancel = () => end(false);
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); end(false); } };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('keydown', key, true);
  };
}
