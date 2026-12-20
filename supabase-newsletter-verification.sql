-- Only service-role routes can issue or consume email requests.
create table public.email_link_requests (
  token_digest text primary key,
  email text not null,
  preferences jsonb,
  full_name text,
  locale text not null check (locale in ('en','zh')),
  expires_at timestamptz not null default (now() + interval '30 minutes')
);
create index email_link_expiry on public.email_link_requests(expires_at);
create index email_link_email on public.email_link_requests(email);
alter table public.email_link_requests enable row level security;
revoke all on public.email_link_requests from public, anon, authenticated;
grant select,insert,delete on public.email_link_requests to service_role;

alter table public.profiles
  add column newsletter_paused boolean not null default false,
  add column newsletter_verified_at timestamptz,
  add column newsletter_locale text not null default 'en' check (newsletter_locale in ('en','zh'));

-- A past manual suspension must not be silently reversed by self-service.
update public.profiles set newsletter_paused = true
where newsletter_approved = false and cardinality(newsletter_cities) > 0 and newsletter_notified_at is not null;

-- All preference saves, including one-click unsubscribes, supersede older subscription links.
create function public.discard_pending_alerts() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.email_link_requests where email = lower(new.email) and preferences is not null;
  return new;
end;
$$;
revoke all on function public.discard_pending_alerts() from public, anon, authenticated;
create trigger discard_pending_alerts after update of newsletter_cities, newsletter_paused
on public.profiles for each row execute function public.discard_pending_alerts();

-- service_role cannot select auth.users directly. Expose only last_sign_in_at via this fixed query.
-- The admin directory must paginate *after* applying pending-first ordering.
create or replace function public.newsletter_user_directory(page_number integer)
returns table (
  id uuid, email text, full_name text, phone text, role text, newsletter_cities text[],
  newsletter_approved boolean, newsletter_paused boolean, is_concierge boolean,
  created_at timestamptz, last_sign_in_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select p.id,p.email,p.full_name,p.phone,p.role,p.newsletter_cities,
    p.newsletter_approved,p.newsletter_paused,
    (exists (select from public.materials m where m.client_id=p.id)
      or exists (select from public.messages m where m.client_id=p.id)),
    p.created_at,u.last_sign_in_at
  from public.profiles p left join auth.users u on u.id=p.id
  order by (cardinality(p.newsletter_cities)>0 and not p.newsletter_approved and not p.newsletter_paused) desc,
    p.created_at desc,p.id
  limit 50 offset (greatest(page_number,1)::bigint-1)*50;
$$;
revoke all on function public.newsletter_user_directory(integer) from public, anon, authenticated;
grant execute on function public.newsletter_user_directory(integer) to service_role;
