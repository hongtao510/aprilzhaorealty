-- Commit mailbox confirmation and preferences together. The profile lock serializes
-- confirmation with admin pauses, other links for the same account and unsubscribes.
create function public.finish_email_link(p_digest text, p_user uuid, p_email text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  account public.profiles%rowtype;
  pending public.email_link_requests%rowtype;
  prefs jsonb;
begin
  select * into strict account from public.profiles
    where id = p_user and lower(email) = p_email for update;
  delete from public.email_link_requests
    where token_digest = p_digest and email = p_email and expires_at > clock_timestamp()
    returning * into pending;
  if not found then return 'expired'; end if;
  prefs := pending.preferences;
  if prefs is null then
    return case when account.role = 'admin' then 'admin' else 'portal' end;
  end if;
  if account.newsletter_paused then return 'paused'; end if;

  update public.profiles set
    newsletter_cities = array(select jsonb_array_elements_text(prefs->'cities')),
    filter_property_types = array(select jsonb_array_elements_text(prefs->'filter_property_types')),
    filter_price_ranges = array(select jsonb_array_elements_text(prefs->'filter_price_ranges')),
    filter_sqft_ranges = array(select jsonb_array_elements_text(prefs->'filter_sqft_ranges')),
    filter_min_beds = (prefs->>'filter_min_beds')::integer,
    filter_min_baths = (prefs->>'filter_min_baths')::numeric,
    full_name = coalesce(nullif(account.full_name, ''), pending.full_name, ''),
    newsletter_approved = true, newsletter_verified_at = now(), newsletter_locale = pending.locale
  where id = p_user;
  return 'subscribed';
end;
$$;
revoke all on function public.finish_email_link(text, uuid, text) from public, anon, authenticated;
grant execute on function public.finish_email_link(text, uuid, text) to service_role;

-- Keep only pending user/listing pairs. Do not store copies of email addresses or HTML.
create table public.pending_listing_alerts (
  id bigint generated always as identity primary key,
  subscriber_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.redfin_listings(id) on delete cascade,
  queued_at timestamptz not null default now(),
  unique (subscriber_id, listing_id)
);
create index pending_alert_listing on public.pending_listing_alerts(listing_id);
create index pending_alert_age on public.pending_listing_alerts(queued_at);
alter table public.pending_listing_alerts enable row level security;
revoke all on public.pending_listing_alerts from public, anon, authenticated;
grant select,insert,delete on public.pending_listing_alerts to service_role;

-- Queue in the same transaction as the first insert, never on later scrape updates.
create function public.queue_listing_alerts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.pending_listing_alerts(subscriber_id, listing_id)
    select p.id, new.id from public.profiles p
    where p.newsletter_approved and not p.newsletter_paused
      and p.newsletter_cities @> array[new.city];
  return new;
end;
$$;
revoke all on function public.queue_listing_alerts() from public, anon, authenticated;
create trigger queue_listing_alerts after insert on public.redfin_listings
  for each row when (new.is_new and new.status = 'active') execute function public.queue_listing_alerts();

create function public.cancel_listing_alerts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.pending_listing_alerts where subscriber_id = new.id;
  return new;
end;
$$;
revoke all on function public.cancel_listing_alerts() from public, anon, authenticated;
create trigger cancel_listing_alerts after update of newsletter_cities, newsletter_paused, newsletter_approved, email
  on public.profiles for each row
  when (new.newsletter_paused or not new.newsletter_approved or cardinality(new.newsletter_cities) = 0
    or old.email is distinct from new.email)
  execute function public.cancel_listing_alerts();

-- Keyset pagination keeps a user's listings together while acknowledged rows disappear.
create function public.pending_alert_page(after_user uuid default null)
returns table (subscriber jsonb, items jsonb)
language sql stable security invoker set search_path = '' as $$
  with recipients as (
    select distinct subscriber_id from public.pending_listing_alerts
    where after_user is null or subscriber_id > after_user
    order by subscriber_id limit 100
  )
  select jsonb_build_object(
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
