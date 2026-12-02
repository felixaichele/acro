-- =============================================================
--  Datenbank für Partnerakrobatik Sonthofen
--  Einmal komplett im Supabase "SQL Editor" ausführen.
-- =============================================================

-- Profile (eins pro Konto)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  email text not null default '',
  role text not null default 'member' check (role in ('member','trainer','admin')),
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);

-- Neues Konto -> Profil anlegen
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('trainer','admin') and not blocked);
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not blocked);
$$;

-- Kurstermine (Kurs mit Sophie)
create table if not exists public.course_dates (
  id bigint generated always as identity primary key,
  course text not null default 'sophie',
  starts_on date not null,
  capacity int not null default 12 check (capacity > 0)
);

create table if not exists public.bookings (
  course_date_id bigint references public.course_dates on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_date_id, user_id)
);

-- 10er-Karten und Check-ins
create table if not exists public.punch_cards (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  total int not null default 10,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create table if not exists public.checkins (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  day date not null default current_date,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

-- Hinweise (Ausfälle, Ferien …)
create table if not exists public.notices (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  kind text not null default 'info',
  created_at timestamptz not null default now()
);

-- ---------------- Zugriffsrechte (Row Level Security) ----------------
alter table public.profiles enable row level security;
alter table public.course_dates enable row level security;
alter table public.bookings enable row level security;
alter table public.punch_cards enable row level security;
alter table public.checkins enable row level security;
alter table public.notices enable row level security;

create policy "profil lesen" on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "profil ändern (admin)" on public.profiles for update using (public.is_admin());

create policy "termine lesen" on public.course_dates for select using (auth.role() = 'authenticated');
create policy "termine pflegen" on public.course_dates for all using (public.is_staff()) with check (public.is_staff());

create policy "buchung lesen" on public.bookings for select using (user_id = auth.uid() or public.is_staff());
create policy "buchung anlegen" on public.bookings for insert with check (user_id = auth.uid());
create policy "buchung löschen" on public.bookings for delete using (user_id = auth.uid() or public.is_staff());

create policy "karte lesen" on public.punch_cards for select using (user_id = auth.uid() or public.is_staff());
create policy "karte anlegen" on public.punch_cards for insert with check (public.is_staff());

create policy "checkin lesen" on public.checkins for select using (user_id = auth.uid() or public.is_staff());
create policy "checkin eintragen" on public.checkins for insert with check (public.is_staff());

create policy "hinweise lesen" on public.notices for select using (true);
create policy "hinweise senden" on public.notices for insert with check (public.is_staff());

-- Kurs nicht überbuchen
create or replace function public.check_capacity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from bookings where course_date_id = new.course_date_id)
     >= (select capacity from course_dates where id = new.course_date_id) then
    raise exception 'Dieser Termin ist leider ausgebucht.';
  end if;
  if exists (select 1 from profiles where id = new.user_id and blocked) then
    raise exception 'Konto gesperrt.';
  end if;
  return new;
end $$;
drop trigger if exists bookings_capacity on public.bookings;
create trigger bookings_capacity before insert on public.bookings
  for each row execute function public.check_capacity();

-- ---------------- Funktionen für die App ----------------
create or replace function public.card_left(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0,
    coalesce((select sum(total) from punch_cards where user_id = uid), 0)
    - (select count(*) from checkins where user_id = uid))::int;
$$;

-- Kommende Kurstermine mit Belegung
create or replace function public.course_overview()
returns table (id bigint, starts_on date, capacity int, taken int, booked boolean)
language sql stable security definer set search_path = public as $$
  select d.id, d.starts_on, d.capacity,
         (select count(*) from bookings b where b.course_date_id = d.id)::int,
         exists (select 1 from bookings b where b.course_date_id = d.id and b.user_id = auth.uid())
  from course_dates d
  where d.starts_on >= current_date and auth.uid() is not null
  order by d.starts_on;
$$;

-- Eigene 10er-Karte
create or replace function public.my_card() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'left', public.card_left(auth.uid()),
    'history', coalesce((select json_agg(day order by day desc) from checkins where user_id = auth.uid()), '[]'::json));
$$;

-- Selbst einchecken (max. 1× pro Tag, nur mit freiem Feld)
create or replace function public.self_checkin() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet.'; end if;
  if exists (select 1 from profiles where id = auth.uid() and blocked) then raise exception 'Konto gesperrt.'; end if;
  if public.card_left(auth.uid()) < 1 then raise exception 'Keine Felder mehr frei.'; end if;
  if exists (select 1 from checkins where user_id = auth.uid() and day = current_date) then
    raise exception 'Du bist heute schon eingecheckt.';
  end if;
  insert into checkins (user_id, created_by) values (auth.uid(), auth.uid());
end $$;

-- Mitgliederliste für den Trainer-Bereich
create or replace function public.admin_members()
returns table (id uuid, name text, email text, role text, blocked boolean, "left" int, last date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Kein Zugriff.'; end if;
  return query
    select p.id, p.name, p.email, p.role, p.blocked, public.card_left(p.id),
           (select max(c.day) from checkins c where c.user_id = p.id)
    from profiles p order by p.name;
end $$;

-- ---------------------------------------------------------------
-- Nach der ersten eigenen Registrierung: dich selbst zum Admin machen
-- (E-Mail anpassen und diese Zeile einzeln ausführen):
-- update public.profiles set role = 'admin' where email = 'deine@email.de';
