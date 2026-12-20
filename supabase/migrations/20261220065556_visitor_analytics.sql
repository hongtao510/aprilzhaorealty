-- One row per page view. Heartbeats report cumulative active time, not increments.
create table public.visit_views (
  view_id uuid primary key,
  visit_id uuid not null,
  user_id uuid references public.profiles(id) on delete cascade,
  page_number int not null,
  path text not null,
  source text not null,
  region text,
  device text not null,
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  active_ms int not null check (active_ms between 0 and 86400000)
);
create index visit_views_started on public.visit_views(started_at);
create index visit_views_user on public.visit_views(user_id) where user_id is not null;
alter table public.visit_views enable row level security;
revoke all on public.visit_views from public, anon, authenticated;
grant select,insert,update,delete on public.visit_views to service_role;

create function public.record_visit_view(
  p_view uuid, p_visit uuid, p_user uuid, p_number int, p_path text,
  p_source text, p_region text, p_device text, p_ms int
) returns void language sql security invoker set search_path='' as $$
  insert into public.visit_views as v
    (view_id,visit_id,user_id,page_number,path,source,region,device,active_ms)
  select p_view,p_visit,p_user,p_number,p_path,p_source,p_region,p_device,least(p_ms,30000)
  where p_user is null or exists(select from public.profiles where id=p_user and role='client')
  on conflict(view_id) do update set
    active_ms=greatest(v.active_ms,least(p_ms,30000+floor(extract(epoch from (now()-v.started_at))*1000)::bigint)),
    last_seen=greatest(v.last_seen,now())
  where v.visit_id=p_visit and v.user_id is not distinct from p_user and v.path=p_path and p_ms>v.active_ms;
$$;

-- Aggregate before pagination. Never merge a guest's pages with an account's.
create function public.visitor_report(p_days int, p_page int, p_audience text)
returns jsonb language sql stable security invoker set search_path='' as $$
  with views as (
    select * from public.visit_views
    where started_at >= now() - make_interval(days => least(greatest(p_days,1),90))
      and (p_audience='all' or (p_audience='guests' and user_id is null)
        or (p_audience='members' and user_id is not null))
  ), visits as (
    select visit_id,user_id,min(started_at) started,max(last_seen) latest,
      (array_agg(source order by page_number))[1] source,
      (array_agg(region order by page_number))[1] region,
      (array_agg(device order by page_number))[1] device,
      count(*) pages,sum(active_ms) duration
    from views group by visit_id,user_id
  ), recent as (
    select * from visits order by latest desc,visit_id,user_id
    limit 25 offset 25::bigint * greatest(0,p_page-1)
  ), paths as (
    select v.visit_id,v.user_id,jsonb_agg(jsonb_build_object('path',v.path,'duration',v.active_ms)
      order by v.page_number,v.started_at) journey
    from views v join recent r on v.visit_id=r.visit_id and v.user_id is not distinct from r.user_id
    group by v.visit_id,v.user_id
  ), rows as (
    select r.started,r.latest,r.source,r.region,r.device,r.duration,r.pages,
      p.email,p.full_name,j.journey
    from recent r join paths j on j.visit_id=r.visit_id and j.user_id is not distinct from r.user_id
    left join public.profiles p on p.id=r.user_id
  )
  select jsonb_build_object(
    'visits',count(*),'members',count(user_id),'pages',coalesce(sum(pages),0),'average',coalesce(avg(duration),0),
    'sources',(select jsonb_agg(s) from (select source label,count(*) total from visits group by 1 order by 2 desc,1 limit 6) s),
    'locations',(select jsonb_agg(s) from (select coalesce(region,'Unknown') label,count(*) total from visits group by 1 order by 2 desc,1 limit 6) s),
    'popular',(select jsonb_agg(s) from (select path label,count(*) total from views group by 1 order by 2 desc,1 limit 6) s),
    'rows',(select jsonb_agg(rows order by latest desc) from rows)
  ) from visits;
$$;
revoke all on function public.record_visit_view(uuid,uuid,uuid,int,text,text,text,text,int),
  public.visitor_report(int,int,text) from public,anon,authenticated;
grant execute on function public.record_visit_view(uuid,uuid,uuid,int,text,text,text,text,int),
  public.visitor_report(int,int,text) to service_role;
