-- Daftar quotation, PO, dan opname bisa diambil per halaman: p.limit dan p.offset dipakai langsung di query.
-- Tanpa limit hasilnya sama seperti sebelumnya (limit null = semua). Query disisipi, bukan disalin ulang.
do $mig$
declare
  batas constant text := $q$order by id desc limit (p->>'limit')::int offset coalesce((p->>'offset')::int, 0)$q$;
  fungsi text; lama text; baru text; isi text; cek text[][];
begin
  cek := array[
    ['rc_core', $q$- 'payments' order by id desc), '[]') from quotations$q$,
      $q$- 'payments' order by id desc), '[]') from (select * from quotations where coalesce(p->>'status','') = '' or status = p->>'status' $q$ || batas || $q$) quotations$q$],
    ['rc_inventory', 'from purchase_orders o join', 'from (select * from purchase_orders ' || batas || ') o join'],
    ['rc_inventory', 'from opnames o join', 'from (select * from opnames ' || batas || ') o join']];
  for i in 1 .. array_length(cek, 1) loop
    fungsi := cek[i][1]; lama := cek[i][2]; baru := cek[i][3];
    isi := pg_get_functiondef(to_regprocedure('public.' || fungsi || '(text,jsonb)'));
    if position(lama in isi) = 0 then raise exception 'Migrasi 0013: potongan query tidak ditemukan di %', fungsi; end if;
    execute replace(isi, lama, baru);
  end loop;
end $mig$;
