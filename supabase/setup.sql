-- Satu tabel menyimpan semua catatan (vendor, seserahan, dst) sebagai JSON.
create table if not exists public.records (
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);

alter table public.records enable row level security;

-- Hanya satu akun khusus (email di bawah) yang boleh membaca dan menulis.
create policy "akun kita baca" on public.records for select to authenticated
  using ((auth.jwt() ->> 'email') = 'rencana@wedding-planner.app');
create policy "akun kita tambah" on public.records for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'rencana@wedding-planner.app');
create policy "akun kita ubah" on public.records for update to authenticated
  using ((auth.jwt() ->> 'email') = 'rencana@wedding-planner.app')
  with check ((auth.jwt() ->> 'email') = 'rencana@wedding-planner.app');
create policy "akun kita hapus" on public.records for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'rencana@wedding-planner.app');

-- Agar perubahan dari satu HP langsung tampil di HP lain.
alter table public.records replica identity full;
alter publication supabase_realtime add table public.records;
