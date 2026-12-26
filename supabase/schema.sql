-- Madahexa Stars: jalankan seluruh isi file ini satu kali di Supabase > SQL Editor.
-- Semua jam disimpan sebagai waktu WIB.

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('pemilik', 'penjaga'))
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  day_price int not null default 40000 check (day_price >= 0),
  night_price int not null default 80000 check (night_price >= 0),
  day_start int not null default 6 check (day_start between 0 and 23),
  night_start int not null default 18 check (night_start between 1 and 24),
  is_closed boolean not null default false,
  closed_note text not null default '',
  closed_from date,
  closed_until date, -- tanggal buka lagi; kosong berarti belum ditentukan
  whatsapp text not null default '',
  payment_info text not null default '',
  address text not null default '',
  qris_image text not null default '' check (qris_image = '' or (qris_image like 'data:image/%' and length(qris_image) < 700000)),
  check (day_start < night_start),
  check (not is_closed or closed_from is not null),
  check (closed_until > closed_from)
);
insert into public.settings (id) values (1);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  starts_at timestamp not null,
  hours int not null check (hours between 1 and 24),
  ends_at timestamp not null generated always as (starts_at + make_interval(hours => hours)) stored,
  customer_name text not null check (char_length(customer_name) between 2 and 60),
  origin text not null default '' check (char_length(origin) <= 60),
  phone text not null,
  total int not null check (total >= 0),
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak', 'batal')),
  created_at timestamptz not null default now(),
  -- Inilah pencegah jadwal bentrok: database menolak dua booking yang disetujui di jam yang sama.
  constraint jadwal_tidak_bentrok
    exclude using gist (tsrange(starts_at, ends_at) with &&) where (status = 'disetujui')
);
create index bookings_starts_at on public.bookings (starts_at);

create table public.kas (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('masuk', 'keluar')),
  category text not null check (char_length(category) between 1 and 40),
  amount int not null check (amount > 0),
  trx_date date not null default ((now() at time zone 'Asia/Jakarta')::date),
  method text not null default 'tunai' check (method in ('tunai', 'transfer', 'qris')),
  note text not null default '',
  booking_id uuid references public.bookings (id) on delete restrict,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index kas_trx_date on public.kas (trx_date);
create index kas_booking on public.kas (booking_id);

-- ---------- Fungsi bantu ----------
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.admins where user_id = auth.uid();
$$;

create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and role = 'pemilik');
$$;

create function public.booking_paid(p_id uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case when kind = 'masuk' then amount else -amount end), 0)::int
  from public.kas where booking_id = p_id;
$$;

-- Dipakai sebagai kolom "paid" saat admin membaca daftar booking.
create function public.paid(b public.bookings) returns int
language sql stable security definer set search_path = '' as $$
  select case when public.is_admin() then public.booking_paid(b.id) end;
$$;

create function public.hitung_harga(p_start timestamp, p_hours int) returns int
language sql stable security definer set search_path = '' as $$
  select sum(case when extract(hour from h) >= s.day_start and extract(hour from h) < s.night_start
             then s.day_price else s.night_price end)::int
  from public.settings s,
       generate_series(p_start, p_start + make_interval(hours => p_hours - 1), interval '1 hour') h;
$$;

-- ---------- Untuk pelanggan (tanpa login) ----------
create function public.get_busy(p_from timestamp, p_to timestamp)
returns table (starts_at timestamp, ends_at timestamp, locked boolean)
language sql stable security definer set search_path = '' as $$
  select b.starts_at, b.ends_at, b.status = 'disetujui' from public.bookings b
  where b.status in ('menunggu', 'disetujui')
    and b.starts_at < p_to and b.ends_at > p_from
    and p_to - p_from <= interval '3 days'
  order by 1;
$$;

create function public.tolak_yang_bentrok(p_code text) returns void
language sql security definer set search_path = '' as $$
  update public.bookings b set status = 'ditolak'
  from public.bookings ok
  where ok.code = p_code and b.status = 'menunggu'
    and b.starts_at < ok.ends_at and b.ends_at > ok.starts_at;
$$;

create function public.create_booking(
  p_start timestamp, p_hours int, p_name text, p_origin text, p_phone text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.settings;
  v_admin boolean := public.is_admin();
  v_now timestamp := now() at time zone 'Asia/Jakarta';
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name text := btrim(coalesce(p_name, ''));
  v_origin text := btrim(coalesce(p_origin, ''));
  v_code text := 'MS' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
begin
  select * into s from public.settings where id = 1;
  if v_phone like '0%' then v_phone := '62' || substr(v_phone, 2); end if;

  if p_start is null or p_start <> date_trunc('hour', p_start) then raise exception 'JAM_TIDAK_VALID'; end if;
  if p_hours is null or p_hours < 1 or p_hours > (case when v_admin then 24 else 6 end) then raise exception 'DURASI_TIDAK_VALID'; end if;
  if char_length(v_name) not between 2 and 60 then raise exception 'NAMA_TIDAK_VALID'; end if;

  if char_length(v_origin) > 60 or (not v_admin and char_length(v_origin) < 2) then raise exception 'ASAL_TIDAK_VALID'; end if;

  if not v_admin then
    if s.is_closed and p_start + make_interval(hours => p_hours) > s.closed_from
       and (s.closed_until is null or p_start < s.closed_until) then raise exception 'SEDANG_TUTUP'; end if;
    if v_phone !~ '^628\d{7,12}$' then raise exception 'NOMOR_TIDAK_VALID'; end if;
    if p_start <= v_now then raise exception 'JAM_SUDAH_LEWAT'; end if;
    if p_start >= v_now::date + 31 then raise exception 'TERLALU_JAUH'; end if;
    perform pg_advisory_xact_lock(hashtext(v_phone));
    if (select count(*) from public.bookings b
        where b.phone = v_phone and b.status = 'menunggu' and b.ends_at > v_now) >= 2 then
      raise exception 'TERLALU_BANYAK';
    end if;
    if exists (select 1 from public.bookings b where b.status = 'disetujui'
               and b.starts_at < p_start + make_interval(hours => p_hours) and b.ends_at > p_start) then
      raise exception 'JAM_TERISI';
    end if;
  end if;

  insert into public.bookings (code, starts_at, hours, customer_name, origin, phone, total, status)
  values (v_code, p_start, p_hours, v_name, v_origin, v_phone,
          public.hitung_harga(p_start, p_hours),
          case when v_admin then 'disetujui' else 'menunggu' end);
  if v_admin then perform public.tolak_yang_bentrok(v_code); end if;
  return v_code;
exception when exclusion_violation then
  raise exception 'JAM_TERISI';
end $$;

create function public.get_booking(p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'code', b.code, 'customer_name', b.customer_name, 'origin', b.origin, 'starts_at', b.starts_at, 'hours', b.hours,
    'total', b.total, 'paid', public.booking_paid(b.id), 'status', b.status)
  from public.bookings b where b.code = upper(btrim(p_code));
$$;

-- ---------- Untuk admin ----------
create function public.admin_approve(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.is_admin() then raise exception 'BUKAN_ADMIN'; end if;
  update public.bookings set status = 'disetujui' where id = p_id and status = 'menunggu' returning code into v_code;
  if not found then raise exception 'SUDAH_DIPROSES'; end if;
  perform public.tolak_yang_bentrok(v_code);
exception when exclusion_violation then
  raise exception 'JAM_TERISI';
end $$;

create function public.admin_reject(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'BUKAN_ADMIN'; end if;
  update public.bookings set status = 'ditolak' where id = p_id and status = 'menunggu';
  if not found then raise exception 'SUDAH_DIPROSES'; end if;
end $$;

create function public.set_closed(p_closed boolean, p_note text, p_from date, p_until date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'BUKAN_ADMIN'; end if;
  if not p_closed then
    update public.settings set is_closed = false, closed_note = '', closed_from = null, closed_until = null where id = 1;
    return;
  end if;
  if char_length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'ALASAN_KOSONG'; end if;
  if p_from is null or p_until <= p_from or p_until <= (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  update public.settings set is_closed = true, closed_note = left(btrim(p_note), 200), closed_from = p_from, closed_until = p_until where id = 1;
end $$;

create function public.admin_pay(p_id uuid, p_amount int, p_method text, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  if not public.is_admin() then raise exception 'BUKAN_ADMIN'; end if;
  select * into b from public.bookings where id = p_id for update;
  if not found or b.status <> 'disetujui' then raise exception 'BELUM_DISETUJUI'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > b.total - public.booking_paid(p_id) then
    raise exception 'NOMINAL_TIDAK_VALID';
  end if;
  insert into public.kas (kind, category, amount, trx_date, method, note, booking_id)
  values ('masuk', 'Sewa lapangan', p_amount, p_date, p_method, b.code || ' ' || b.customer_name, p_id);
end $$;

-- Pindah jam: DP ikut. Harga dihitung ulang, dan kelebihan bayar dicatat sebagai pengembalian.
create function public.admin_move(p_id uuid, p_start timestamp, p_hours int) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_total int; v_over int;
begin
  if not public.is_admin() then raise exception 'BUKAN_ADMIN'; end if;
  if p_start is null or p_start <> date_trunc('hour', p_start) then raise exception 'JAM_TIDAK_VALID'; end if;
  if p_hours is null or p_hours not between 1 and 24 then raise exception 'DURASI_TIDAK_VALID'; end if;
  select * into b from public.bookings where id = p_id for update;
  if not found or b.status <> 'disetujui' then raise exception 'SUDAH_DIPROSES'; end if;
  v_total := public.hitung_harga(p_start, p_hours);
  v_over := public.booking_paid(p_id) - v_total;
  update public.bookings set starts_at = p_start, hours = p_hours, total = v_total where id = p_id;
  if v_over > 0 then
    insert into public.kas (kind, category, amount, note, booking_id)
    values ('keluar', 'Pengembalian uang', v_over, b.code || ' ' || b.customer_name || ' pindah jam', p_id);
  end if;
  perform public.tolak_yang_bentrok(b.code);
exception when exclusion_violation then
  raise exception 'JAM_TERISI';
end $$;

create function public.admin_cancel(p_id uuid, p_refund boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_paid int;
begin
  if not public.is_admin() then raise exception 'BUKAN_ADMIN'; end if;
  select * into b from public.bookings where id = p_id for update;
  if not found or b.status <> 'disetujui' then raise exception 'SUDAH_DIPROSES'; end if;
  v_paid := public.booking_paid(p_id);
  if p_refund and v_paid > 0 then
    insert into public.kas (kind, category, amount, note, booking_id)
    values ('keluar', 'Pengembalian uang', v_paid, b.code || ' ' || b.customer_name, p_id);
  end if;
  update public.bookings set status = 'batal' where id = p_id;
end $$;

-- ---------- Hak akses ----------
alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.bookings enable row level security;
alter table public.kas enable row level security;

create policy "admin melihat dirinya" on public.admins for select to authenticated using (user_id = (select auth.uid()));
create policy "semua membaca pengaturan" on public.settings for select to anon, authenticated using (true);
create policy "pemilik mengubah pengaturan" on public.settings for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "admin melihat booking" on public.bookings for select to authenticated using ((select public.is_admin()));
-- Penjaga hanya melihat catatan yang ia buat sendiri, jadi laba tidak bisa dihitung dari akunnya.
create policy "melihat kas" on public.kas for select to authenticated
  using ((select public.is_owner()) or ((select public.is_admin()) and created_by = (select auth.uid())));
create policy "admin mencatat kas" on public.kas for insert to authenticated
  with check ((select public.is_admin()) and booking_id is null and created_by = (select auth.uid()));
create policy "pemilik menghapus kas" on public.kas for delete to authenticated using ((select public.is_owner()));

revoke all on public.admins, public.settings, public.bookings, public.kas from anon, authenticated;
grant select on public.settings to anon, authenticated;
grant update on public.settings to authenticated;
grant select on public.admins, public.bookings to authenticated;
grant select, insert, delete on public.kas to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.get_busy(timestamp, timestamp), public.get_booking(text),
  public.create_booking(timestamp, int, text, text, text) to anon, authenticated;
grant execute on function public.is_admin(), public.is_owner(), public.my_role(), public.paid(public.bookings),
  public.admin_approve(uuid), public.admin_reject(uuid), public.admin_move(uuid, timestamp, int), public.set_closed(boolean, text, date, date), public.admin_cancel(uuid, boolean),
  public.admin_pay(uuid, int, text, date) to authenticated;
