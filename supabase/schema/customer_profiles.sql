create table public.customer_profiles (
 id uuid primary key default gen_random_uuid(),
 session_hash text not null unique check(length(session_hash)=64),
 preferences jsonb not null default '{}'::jsonb,
 behavior_consent boolean not null default false,
 consent_version text not null default '2026-12-02',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now()
);
create table public.customer_events (
 id uuid primary key,
 profile_id uuid not null references public.customer_profiles(id) on delete cascade,
 session_id uuid not null,
 event_type text not null check(event_type in ('visit','section_view','product_impression','product_view','product_interest','product_dismiss','look_view','contact_click','view_duration')),
 product_id text,
 look_id text,
 section text,
 duration_seconds integer check(duration_seconds between 0 and 300),
 created_at timestamptz not null default now()
);
create index customer_events_profile_time_idx on public.customer_events(profile_id,created_at desc);
create table public.customer_catalog (
 id text primary key,
 data jsonb not null,
 updated_at timestamptz not null default now()
);
create table public.customer_rate_limits (
 key text primary key,
 count integer not null default 0,
 expires_at timestamptz not null
);
alter table public.customer_profiles enable row level security;
alter table public.customer_events enable row level security;
alter table public.customer_catalog enable row level security;
alter table public.customer_rate_limits enable row level security;
revoke all on public.customer_profiles,public.customer_events,public.customer_catalog,public.customer_rate_limits from anon,authenticated;
grant all on public.customer_profiles,public.customer_events,public.customer_catalog,public.customer_rate_limits to service_role;
create function public.customer_rate_limit(p_key text,p_expires timestamptz) returns integer
language sql security invoker set search_path = '' as $$
 insert into public.customer_rate_limits(key,count,expires_at) values(p_key,1,p_expires)
 on conflict(key) do update set count=public.customer_rate_limits.count+1
 returning count;
$$;
revoke all on function public.customer_rate_limit(text,timestamptz) from public,anon,authenticated;
grant execute on function public.customer_rate_limit(text,timestamptz) to service_role;
comment on table public.customer_events is 'Navegação consentida, sem IP bruto nem conteúdo digitado. Sem rotina de exclusão automática. Recomendações consideram até 180 dias.';
