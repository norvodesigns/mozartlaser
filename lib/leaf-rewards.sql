-- Free pieces for reading (Dec 2026): who started counting in Leaf, and which
-- free pieces were asked for. Lives in its own schema of the Norvo dashboard's
-- database and is reached only through the four functions at the end, called by
-- lib/leaf-rewards.ts. Nothing here says who a reader is: an install is a random
-- number Leaf makes on the iPhone, and an address is kept only as a keyed hash,
-- so one home gets one of each piece. The address itself goes on the order.
--
-- The database holds the limit, not the app: every free piece takes a place in
-- its month, places are handed out one at a time under a lock, and past the
-- month's number the answer is "full". Safe to run twice.
--
-- Afterwards, once, with a long random token kept in Vercel as
-- LEAF_REWARDS_DB_TOKEN:
--   insert into leaf_rewards.secrets (name, sha256) values
--     ('server', encode(sha256(convert_to('<the token>', 'UTF8')), 'hex'))
--   on conflict (name) do update set sha256 = excluded.sha256;

create schema if not exists leaf_rewards;
revoke all on schema leaf_rewards from public;

create table if not exists leaf_rewards.secrets (
  name text primary key,
  sha256 text not null
);

create table if not exists leaf_rewards.readers (
  install uuid primary key,
  started_at timestamptz not null default now()
);
create index if not exists readers_started_at on leaf_rewards.readers (started_at);

create table if not exists leaf_rewards.claims (
  id uuid primary key default gen_random_uuid(),
  install uuid not null references leaf_rewards.readers (install) on delete cascade,
  -- The piece, by its id in LEAF_SETTINGS.rewards.pieces: 'bookmark', 'coin', 'coaster'.
  reward text not null check (length(reward) between 1 and 40),
  address_key text not null check (length(address_key) = 64),
  -- The month whose place it takes; null when it takes none (the reader's bookmark was already made).
  month date,
  -- 'held' while the order is being placed, 'sent' once the dashboard has it.
  status text not null default 'held' check (status in ('held', 'sent')),
  order_id text,
  created_at timestamptz not null default now(),
  unique (install, reward),
  unique (address_key, reward)
);
create index if not exists claims_month on leaf_rewards.claims (month);

alter table leaf_rewards.secrets enable row level security;
alter table leaf_rewards.readers enable row level security;
alter table leaf_rewards.claims enable row level security;
revoke all on all tables in schema leaf_rewards from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on schema leaf_rewards from anon, authenticated;
    revoke all on all tables in schema leaf_rewards from anon, authenticated;
  end if;
end $$;

create or replace function leaf_rewards.check_token(p_token text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from leaf_rewards.secrets s
    where s.name = 'server'
      and s.sha256 = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
  ) then
    raise exception 'leaf_rewards: not allowed' using errcode = '42501';
  end if;
end $$;

-- The month now, where the workshop is.
create or replace function leaf_rewards.this_month() returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'America/Los_Angeles')::date
$$;

create or replace function leaf_rewards.places_taken() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from leaf_rewards.claims c where c.month = leaf_rewards.this_month()
$$;

-- Starts counting for an install, or says when it started. p_new false (the
-- offer is closed) only answers for installs that already started.
create or replace function public.leaf_rewards_start(p_token text, p_install uuid, p_a_month integer, p_new boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_started timestamptz;
begin
  perform leaf_rewards.check_token(p_token);
  select r.started_at into v_started from leaf_rewards.readers r where r.install = p_install;
  if v_started is null then
    if not p_new then
      return jsonb_build_object('status', 'closed');
    end if;
    -- Far more than Leaf's readers in a day: a script making up installs stops here.
    if (select count(*) from leaf_rewards.readers r where r.started_at > now() - interval '1 day') >= 2000 then
      return jsonb_build_object('status', 'busy');
    end if;
    insert into leaf_rewards.readers (install) values (p_install)
      on conflict (install) do update set install = excluded.install
      returning started_at into v_started;
  end if;
  return jsonb_build_object(
    'status', 'ok',
    'startedAt', to_char(v_started at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'claimed', coalesce((select jsonb_agg(c.reward order by c.created_at) from leaf_rewards.claims c
                         where c.install = p_install and c.status = 'sent'), '[]'::jsonb),
    'full', leaf_rewards.places_taken() >= p_a_month,
    'opensOn', to_char(leaf_rewards.this_month() + interval '1 month', 'YYYY-MM-DD')
  );
end $$;

-- Takes a place for one free piece, or says why not. The caller then places the
-- order and calls leaf_rewards_sent, or leaf_rewards_release if that failed.
create or replace function public.leaf_rewards_claim(
  p_token text, p_install uuid, p_reward text, p_days integer, p_a_month integer, p_address_key text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_started timestamptz;
  v_claim leaf_rewards.claims%rowtype;
  v_id uuid;
begin
  perform leaf_rewards.check_token(p_token);
  -- One at a time, so two claims at once can't both take a month's last place.
  perform pg_advisory_xact_lock(hashtext('leaf_rewards.claims'));

  select r.started_at into v_started from leaf_rewards.readers r where r.install = p_install;
  if v_started is null then
    return jsonb_build_object('status', 'not_started');
  end if;

  select * into v_claim from leaf_rewards.claims c where c.install = p_install and c.reward = p_reward;
  if v_claim.status = 'sent' then
    return jsonb_build_object('status', 'claimed', 'order', v_claim.order_id);
  end if;

  -- The days can't have been read yet, whatever the iPhone's clock says. Two days'
  -- grace: the first and last day are part days, and readers cross time zones.
  if now() < v_started + make_interval(days => greatest(p_days - 2, 0)) then
    return jsonb_build_object('status', 'too_soon');
  end if;

  if exists (select 1 from leaf_rewards.claims c
             where c.address_key = p_address_key and c.reward = p_reward and c.install <> p_install) then
    return jsonb_build_object('status', 'address_used');
  end if;

  -- A place already held by this reader (the order didn't go through last time) is still theirs this month.
  if v_claim.id is not null and v_claim.month = leaf_rewards.this_month() then
    update leaf_rewards.claims set address_key = p_address_key where id = v_claim.id;
    return jsonb_build_object('status', 'ok', 'claim', v_claim.id);
  end if;

  if leaf_rewards.places_taken() >= p_a_month then
    return jsonb_build_object('status', 'full',
      'opensOn', to_char(leaf_rewards.this_month() + interval '1 month', 'YYYY-MM-DD'));
  end if;

  if v_claim.id is not null then
    update leaf_rewards.claims set address_key = p_address_key, month = leaf_rewards.this_month()
      where id = v_claim.id returning id into v_id;
  else
    insert into leaf_rewards.claims (install, reward, address_key, month)
      values (p_install, p_reward, p_address_key, leaf_rewards.this_month()) returning id into v_id;
  end if;
  return jsonb_build_object('status', 'ok', 'claim', v_id);
end $$;

-- The order is in the dashboard. p_counts false gives the month its place back:
-- the dashboard had this reader's piece already, from before.
create or replace function public.leaf_rewards_sent(p_token text, p_claim uuid, p_order text, p_counts boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform leaf_rewards.check_token(p_token);
  update leaf_rewards.claims
    set status = 'sent', order_id = left(p_order, 80), month = case when p_counts then month else null end
    where id = p_claim;
end $$;

-- The order was refused: the place goes back.
create or replace function public.leaf_rewards_release(p_token text, p_claim uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform leaf_rewards.check_token(p_token);
  delete from leaf_rewards.claims where id = p_claim and status = 'held';
end $$;

revoke all on function leaf_rewards.check_token(text) from public;
revoke all on function leaf_rewards.this_month() from public;
revoke all on function leaf_rewards.places_taken() from public;

-- The publishable key (role anon) may call these four; without the token they refuse.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant execute on function public.leaf_rewards_start(text, uuid, integer, boolean) to anon;
    grant execute on function public.leaf_rewards_claim(text, uuid, text, integer, integer, text) to anon;
    grant execute on function public.leaf_rewards_sent(text, uuid, text, boolean) to anon;
    grant execute on function public.leaf_rewards_release(text, uuid) to anon;
  end if;
end $$;
