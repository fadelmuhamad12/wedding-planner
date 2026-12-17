-- Satu tabel menyimpan semua catatan (vendor, seserahan, dst) sebagai JSON.
create table if not exists public.records (
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);

alter table public.records enable row level security;

-- Hanya akun yang sudah login (akun berdua) yang boleh membaca dan menulis.
create policy "berdua baca"  on public.records for select to authenticated using (true);
create policy "berdua tambah" on public.records for insert to authenticated with check (true);
create policy "berdua ubah"  on public.records for update to authenticated using (true) with check (true);
create policy "berdua hapus" on public.records for delete to authenticated using (true);

-- Agar perubahan dari satu HP langsung tampil di HP lain.
alter table public.records replica identity full;
alter publication supabase_realtime add table public.records;
