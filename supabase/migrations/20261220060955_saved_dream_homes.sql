-- A pending save travels with the one-time email, not with a device or URL.
alter table public.email_link_requests add column dream jsonb;
create table public.dream_homes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  home_key text not null check (length(home_key) between 1 and 300),
  subject jsonb not null check (jsonb_typeof(subject) = 'object'),
  budget bigint check (budget > 0),
  alerts boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(user_id,home_key)
);
alter table public.dream_homes enable row level security;
revoke all on public.dream_homes from public, anon, authenticated;
grant select,insert,update,delete on public.dream_homes to service_role;
create index dream_alerts_by_type on public.dream_homes ((subject->>'property_type'), user_id) where alerts;

-- Only verified email owners can enable mail. A save never changes city preferences.
create function public.save_dream_home(p_user uuid, p_dream jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  account public.profiles%rowtype;
  saved_id uuid;
  enabled boolean := (p_dream->>'alerts')::boolean;
begin
  select * into strict account from public.profiles where id=p_user for update;
  if enabled and (account.newsletter_verified_at is null or account.newsletter_paused) then
    raise exception 'Email verification required or account paused';
  end if;
  insert into public.dream_homes(user_id,home_key,subject,budget,alerts)
    values(p_user,p_dream->>'key',p_dream->'subject',(p_dream->>'budget')::bigint,enabled)
    on conflict (user_id,home_key) do update set
      subject=excluded.subject,budget=excluded.budget,alerts=excluded.alerts,updated_at=now()
    returning id into saved_id;
  delete from public.email_link_requests where email=lower(account.email) and dream->>'key'=p_dream->>'key';
  return saved_id;
end;
$$;

create function public.finish_dream_link(p_digest text,p_user uuid,p_email text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  account public.profiles%rowtype;
  pending public.email_link_requests%rowtype;
begin
  select * into strict account from public.profiles where id=p_user and lower(email)=p_email for update;
  delete from public.email_link_requests where token_digest=p_digest and email=p_email
    and dream is not null and expires_at>clock_timestamp() returning * into pending;
  if not found then return 'expired'; end if;
  if account.newsletter_paused then
    pending.dream := pending.dream || '{"alerts":false}'::jsonb;
  end if;
  update public.profiles set newsletter_verified_at=now(),
    newsletter_locale=case when newsletter_verified_at is null and cardinality(newsletter_cities)=0
      then pending.locale else newsletter_locale end where id=p_user;
  return public.save_dream_home(p_user,pending.dream)::text;
end;
$$;
revoke all on function public.save_dream_home(uuid,jsonb), public.finish_dream_link(text,uuid,text)
  from public,anon,authenticated;
grant execute on function public.save_dream_home(uuid,jsonb), public.finish_dream_link(text,uuid,text)
  to service_role;

-- The existing global unsubscribe endpoints all clear newsletter_cities.
create function public.stop_dream_alerts() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.dream_homes set alerts=false,updated_at=now() where user_id=new.id and alerts;
  delete from public.email_link_requests where email=lower(old.email) and dream is not null;
  return new;
end;
$$;
revoke all on function public.stop_dream_alerts() from public,anon,authenticated;
create trigger stop_dream_alerts after update of newsletter_cities,newsletter_paused,email on public.profiles
  for each row when (new.newsletter_paused or cardinality(new.newsletter_cities)=0 or old.email is distinct from new.email)
  execute function public.stop_dream_alerts();

-- A single queue row per subscriber/listing, even when several searches match.
create or replace function public.queue_listing_alerts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.pending_listing_alerts(subscriber_id,listing_id)
    select p.id,new.id from public.profiles p
    where not p.newsletter_paused and (
      (p.newsletter_approved and p.newsletter_cities @> array[new.city]) or
      (p.newsletter_verified_at is not null and exists (
        select from public.dream_homes d where d.user_id=p.id and d.alerts
        and (d.budget is null or d.budget>=new.price)
        and d.subject->>'property_type'=case
          when new.property_type ilike 'single family%' then 'Single Family'
          when new.property_type ilike 'town%' then 'Townhouse'
          when new.property_type ilike 'condo%' then 'Condo' end
      ))
    );
  return new;
end;
$$;

create or replace function public.pending_alert_page(after_user uuid default null)
returns table (subscriber jsonb, items jsonb)
language sql stable security invoker set search_path = '' as $$
  with recipients as (
    select distinct subscriber_id from public.pending_listing_alerts
    where after_user is null or subscriber_id > after_user
    order by subscriber_id limit 100
  )
  select jsonb_build_object(
      'dreams', (select jsonb_agg(jsonb_build_object('subject',d.subject,'budget',d.budget,'updated_at',d.updated_at))
        from public.dream_homes d where d.user_id=p.id and d.alerts and p.newsletter_verified_at is not null),
      'id',p.id, 'email',p.email, 'full_name',p.full_name, 'unsubscribe_token',p.unsubscribe_token,
      'newsletter_approved',p.newsletter_approved, 'newsletter_paused',p.newsletter_paused,
      'newsletter_locale',p.newsletter_locale, 'newsletter_cities',p.newsletter_cities,
      'filter_price_ranges',p.filter_price_ranges, 'filter_sqft_ranges',p.filter_sqft_ranges,
      'filter_property_types',p.filter_property_types, 'filter_min_beds',p.filter_min_beds,
      'filter_min_baths',p.filter_min_baths),
    jsonb_agg(jsonb_build_object('queue_id',q.id, 'queued_at',q.queued_at, 'listing',to_jsonb(l)) order by q.id)
  from recipients r join public.profiles p on p.id = r.subscriber_id
  join public.pending_listing_alerts q on q.subscriber_id = p.id
  join public.redfin_listings l on l.id = q.listing_id
  group by p.id order by p.id;
$$;
revoke all on function public.pending_alert_page(uuid) from public, anon, authenticated;
grant execute on function public.pending_alert_page(uuid) to service_role;
