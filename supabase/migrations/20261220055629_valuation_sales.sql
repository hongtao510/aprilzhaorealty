create schema valuation;
revoke all on schema valuation from public, anon, authenticated;
grant usage on schema valuation to service_role;

create table valuation.imports (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('portfolio','mls','redfin')),
  exported_on date not null check (exported_on <= (now() at time zone 'America/Los_Angeles')::date),
  imported_at timestamptz not null default now(),
  row_count integer not null check (row_count between 1 and 5000),
  inserted integer not null default 0,
  corrected integer not null default 0,
  skipped integer not null default 0
);

-- Store the home's characteristics at each closing, not today's property facts.
create table valuation.sales (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references valuation.imports,
  mls_number text unique,
  address text not null check (length(trim(address)) between 3 and 200),
  address_key text generated always as (regexp_replace(upper(trim(address)), '[^A-Z0-9]', '', 'g')) stored,
  city text not null check (length(trim(city)) > 0),
  state text not null check (state = 'CA'),
  zip_code text not null check (zip_code ~ '^[0-9]{5}$'),
  property_type text not null check (property_type in ('Single Family','Townhouse','Condo')),
  sold_date date not null,
  listed_date date check (listed_date <= sold_date),
  sold_price numeric(14,2) not null check (sold_price > 0),
  sqft integer not null check (sqft > 0),
  beds smallint not null check (beds >= 0),
  baths numeric(5,2) not null check (baths >= 0),
  lot_sqft integer check (lot_sqft > 0),
  year_built smallint check (year_built between 1700 and extract(year from sold_date) + 1),
  latitude double precision check (latitude between 32 and 43),
  longitude double precision check (longitude between -125 and -114),
  check ((latitude is null) = (longitude is null)),
  unique(zip_code,address_key,sold_date)
);
create index sales_lookup on valuation.sales(zip_code,property_type,sold_date desc);
create index sales_import on valuation.sales(import_id);

create table valuation.corrections (
  sale_id uuid not null references valuation.sales,
  import_id uuid not null references valuation.imports,
  previous_row jsonb not null,
  primary key (sale_id,import_id)
);
create index corrections_import on valuation.corrections(import_id);
alter table valuation.sales enable row level security;
alter table valuation.imports enable row level security;
alter table valuation.corrections enable row level security;
revoke all on all tables in schema valuation from public, anon, authenticated;
grant select, insert, update on valuation.sales, valuation.imports to service_role;
grant select, insert on valuation.corrections to service_role;

-- One transaction per export. Reject ambiguous matches rather than silently
-- merging different units or adding a second closing for a corrected MLS ID.
create function public.import_valuation_sales(p_source text, p_exported_on date, p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  batch valuation.imports%rowtype;
  incoming valuation.sales%rowtype;
  existing valuation.sales%rowtype;
  prior valuation.imports%rowtype;
  item jsonb;
  changed integer := 0;
  added integer := 0;
  ignored integer := 0;
  priority text[] := array['portfolio','redfin','mls'];
begin
  lock table valuation.sales in share row exclusive mode;
  insert into valuation.imports(source,exported_on,row_count)
    values (p_source,p_exported_on,jsonb_array_length(p_rows)) returning * into batch;

  for item in select value from jsonb_array_elements(p_rows) loop
    select * into incoming from jsonb_populate_record(null::valuation.sales, item);
    if incoming.sold_date > p_exported_on then
      raise exception 'Sale date after export date';
    end if;
    select * into existing from valuation.sales s
      where s.zip_code = incoming.zip_code and s.sold_date = incoming.sold_date
      and s.address_key = regexp_replace(upper(trim(incoming.address)), '[^A-Z0-9]', '', 'g');
    if not found then
      insert into valuation.sales(import_id,mls_number,address,city,state,zip_code,property_type,
        sold_date,listed_date,sold_price,sqft,beds,baths,lot_sqft,year_built,latitude,longitude)
      values (batch.id,incoming.mls_number,incoming.address,incoming.city,incoming.state,incoming.zip_code,
        incoming.property_type,incoming.sold_date,incoming.listed_date,incoming.sold_price,incoming.sqft,
        incoming.beds,incoming.baths,incoming.lot_sqft,incoming.year_built,incoming.latitude,incoming.longitude);
      added := added + 1;
      continue;
    end if;

    if existing.import_id = batch.id or existing.mls_number <> incoming.mls_number then
      raise exception 'Duplicate closing or conflicting MLS IDs; review export';
    end if;
    select * into strict prior from valuation.imports where id = existing.import_id;
    if array_position(priority,p_source) < array_position(priority,prior.source)
        or (prior.source = p_source and p_exported_on < prior.exported_on) then
      ignored := ignored + 1;
      continue;
    end if;

    update valuation.sales set import_id = batch.id,
      mls_number = coalesce(incoming.mls_number, existing.mls_number),
      property_type = incoming.property_type, city = incoming.city,
      sold_price = incoming.sold_price, sqft = incoming.sqft, beds = incoming.beds, baths = incoming.baths,
      listed_date = coalesce(incoming.listed_date,existing.listed_date),
      lot_sqft = coalesce(incoming.lot_sqft,existing.lot_sqft),
      year_built = coalesce(incoming.year_built,existing.year_built),
      latitude = coalesce(incoming.latitude,existing.latitude),
      longitude = coalesce(incoming.longitude,existing.longitude)
    where id = existing.id;
    if prior.source <> p_source or exists (
      select from valuation.sales s where s.id = existing.id
      and (to_jsonb(s) - 'import_id') <> (to_jsonb(existing) - 'import_id')
    ) then
      insert into valuation.corrections values (existing.id,batch.id,to_jsonb(existing));
      changed := changed + 1;
    else
      ignored := ignored + 1;
    end if;
  end loop;
  update valuation.imports set inserted = added, corrected = changed, skipped = ignored
    where id = batch.id returning * into batch;
  return to_jsonb(batch);
end;
$$;

-- Half-open interval: never include the target day or later closings.
create function public.valuation_comps(p_zip text,p_type text,p_from date,p_before date)
returns table(sale_id uuid, sale jsonb)
language sql stable security invoker set search_path = '' as $$
  select s.id, (to_jsonb(s) - 'address_key' - 'import_id') ||
    jsonb_build_object('source',i.source,'exported_on',i.exported_on)
  from valuation.sales s join valuation.imports i on s.import_id = i.id
  where s.zip_code = p_zip and s.property_type = p_type
    and s.sold_date >= p_from and s.sold_date < p_before
  order by s.sold_date desc,s.id
$$;
revoke all on function public.import_valuation_sales(text,date,jsonb), public.valuation_comps(text,text,date,date)
  from public, anon, authenticated;
grant execute on function public.import_valuation_sales(text,date,jsonb), public.valuation_comps(text,text,date,date)
  to service_role;

-- Only April's own public portfolio and the existing portal inventory may
-- supply buyer-facing facts. Keep imported research-only sales private.
create function public.dream_home_addresses(house_number text)
returns table(address text, city text, zip text, property_type text, beds numeric, baths numeric,
  sqft integer, lot_sqft integer, year_built integer, latitude double precision, longitude double precision)
language sql stable security invoker set search_path = '' as $$
  select h.address,h.city,h.zip,h.property_type,h.beds,h.baths,h.sqft::integer,h.lot_sqft::integer,
    h.year_built,h.latitude,h.longitude
  from (
    select l.address,l.city,l.zip,l.property_type,l.beds::numeric,l.baths,l.sqft,l.lot_sqft,
      l.year_built,l.latitude,l.longitude,l.last_seen_at as observed
    from public.redfin_listings l where substring(l.address from '^[0-9]+') = house_number
    union all
    select s.address,s.city,s.zip_code,s.property_type,s.beds::numeric,s.baths,s.sqft,s.lot_sqft,
      s.year_built,s.latitude,s.longitude,s.sold_date::timestamptz
    from valuation.sales s join valuation.imports i on s.import_id=i.id
    where i.source='portfolio' and substring(s.address from '^[0-9]+') = house_number
  ) h
  where house_number ~ '^[0-9]{1,8}$' and h.sqft>0 and h.beds is not null and h.baths is not null
  order by h.observed desc nulls last limit 250;
$$;
revoke all on function public.dream_home_addresses(text) from public, anon, authenticated;
grant execute on function public.dream_home_addresses(text) to service_role;
