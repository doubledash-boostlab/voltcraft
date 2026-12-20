-- Nomor quotation dipotong jadi 3 digit (lpad), jadi quotation ke-1000 dalam sebulan bentrok dengan nomor lama.
create function rc_quote_number() returns trigger language plpgsql set search_path = public as $$
declare st text := split_part(new.number, '-', 1) || '-'; last int;
begin
  select max(substr(number, length(st) + 1)::int) into last from quotations where number like st || '%';
  if last >= 999 then new.number := st || (last + 1); end if;
  return new;
end $$;

create trigger rc_quote_number before insert on quotations for each row execute function rc_quote_number();
