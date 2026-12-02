create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.deployment_settings (
  singleton boolean primary key default true check (singleton),
  agency_id uuid not null references public.agencies (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null,
  location text not null,
  neighborhood text not null,
  property_type text not null check (property_type in ('Apartment', 'House', 'Villa', 'Penthouse')),
  transaction_type text not null check (transaction_type in ('Sale', 'Rent')),
  availability text not null check (availability in ('Available', 'Coming soon', 'Under offer', 'Rented')),
  price numeric(14, 2) not null check (price >= 0),
  bedrooms integer not null check (bedrooms >= 0),
  bathrooms numeric(4, 1) not null check (bathrooms >= 0),
  area_sq_ft integer not null check (area_sq_ft > 0),
  description text not null,
  features text[] not null default '{}',
  amenities text[] not null default '{}',
  agent_name text not null,
  agent_role text not null,
  agent_email text not null,
  agent_phone text not null,
  agent_whatsapp_number text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint properties_agency_slug_key unique (agency_id, slug),
  constraint properties_id_agency_id_key unique (id, agency_id)
);

create table public.property_images (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  property_id uuid not null,
  image_url text not null check (image_url ~ '^https?://'),
  alt_text text not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  constraint property_images_property_agency_fkey
    foreign key (property_id, agency_id)
    references public.properties (id, agency_id)
    on delete cascade,
  constraint property_images_property_sort_key unique (property_id, sort_order)
);

create index properties_public_catalog_idx
  on public.properties (agency_id, is_published, transaction_type, availability);

create index properties_agency_type_idx
  on public.properties (agency_id, property_type, bedrooms, price);

alter table public.agencies enable row level security;
alter table public.deployment_settings enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;

create function public.current_deployment_agency_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select agency_id
  from public.deployment_settings
  where singleton = true
$function$;

revoke all on function public.current_deployment_agency_id() from public;
grant execute on function public.current_deployment_agency_id() to anon, authenticated;

revoke all on table public.agencies, public.deployment_settings, public.properties, public.property_images
  from anon, authenticated;
grant select on table public.properties, public.property_images to anon, authenticated;

create policy "Public can read published properties for this deployment"
  on public.properties
  for select
  to anon, authenticated
  using (
    is_published
    and agency_id = (select public.current_deployment_agency_id())
  );

create policy "Public can read images of published properties for this deployment"
  on public.property_images
  for select
  to anon, authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and exists (
      select 1
      from public.properties
      where properties.id = property_images.property_id
        and properties.agency_id = property_images.agency_id
        and properties.is_published
    )
  );
