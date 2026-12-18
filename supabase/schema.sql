create table public.members (email text primary key);
create table public.records (
  id text primary key,
  kind text not null,
  data jsonb not null,
  deleted boolean not null default false,
  updated_at bigint not null,
  server_at timestamptz not null default now()
);
create index on public.records (server_at);

-- Gana el cambio más reciente; la hora de llegada la pone el servidor
create function public.touch_record() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.server_at := now();
  return new;
end $$;
create trigger touch before insert or update on public.records
  for each row execute function public.touch_record();

alter table public.members enable row level security;
alter table public.records enable row level security;
create policy "ver mi correo" on public.members for select to authenticated
  using (email = auth.jwt() ->> 'email');
create policy "solo el equipo" on public.records for all to authenticated
  using (exists (select 1 from public.members m where m.email = auth.jwt() ->> 'email'))
  with check (exists (select 1 from public.members m where m.email = auth.jwt() ->> 'email'));

-- Cambia por los correos de ustedes dos (en minúsculas)
insert into public.members (email) values ('tu-correo@ejemplo.com'), ('pareja@ejemplo.com');
