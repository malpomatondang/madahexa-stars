-- Ganti kedua email dengan akun yang sudah dibuat di Authentication > Users.
-- pemilik: semua akses. penjaga: tidak melihat laba dan tidak mengubah tarif.
insert into public.admins (user_id, role)
select u.id, d.role
from (values
  ('email-pemilik@contoh.com', 'pemilik'),
  ('email-penjaga@contoh.com', 'penjaga')
) as d (email, role)
join auth.users u on u.email = d.email
on conflict (user_id) do update set role = excluded.role;

-- Harus menampilkan akun yang terdaftar. Kalau ada yang hilang, emailnya belum cocok.
select u.email, a.role from public.admins a join auth.users u on u.id = a.user_id;
