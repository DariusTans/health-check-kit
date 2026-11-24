create table if not exists public.notes (
  id bigserial primary key,
  text text,
  user_id uuid references auth.users on delete cascade
);
create table public.profiles (id uuid primary key references auth.users on delete cascade, name text);
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all to authenticated using (auth.uid() = id);
