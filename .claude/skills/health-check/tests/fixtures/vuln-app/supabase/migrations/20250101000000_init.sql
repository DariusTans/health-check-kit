-- initial schema
create table public.notes (
  id bigserial primary key,
  text text,
  user_id uuid references auth.users
);
create table public.profiles (id uuid primary key, name text);
alter table public.profiles enable row level security;
create policy "anon can insert" on public.profiles for insert to anon with check (true);
create policy "admins" on public.profiles for select using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');
