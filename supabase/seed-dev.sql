-- DEV ONLY: for the Supabase project named real-estate-dev.
-- NEVER run this seed on a real client, staging, or production project.
-- All records below are fictional test fixtures. Properties are unpublished.
-- This creates two agencies in one dev database only; the app's current
-- deployment_settings supports one active agency per deployment at a time.

begin;

insert into public.agencies (name, slug)
values
  ('Test Agency A', 'test-agency-a'),
  ('Test Agency B', 'test-agency-b')
on conflict (slug) do update
set name = excluded.name;

with seed_rows (
  agency_slug,
  slug,
  title,
  location,
  neighborhood,
  property_type,
  transaction_type,
  availability,
  price,
  bedrooms,
  bathrooms,
  area_sq_ft,
  features,
  amenities,
  agent_name,
  agent_role,
  agent_email,
  agent_phone,
  agent_whatsapp_number
) as (
  values
    (
      'test-agency-a', 'harbor-view-apartment', 'Harbor View Apartment',
      'Bayside', 'Harbor District', 'Apartment', 'Sale', 'Available',
      485000, 2, 2, 1150,
      array['Balcony', 'Updated kitchen']::text[],
      array['Lift access', 'Secure entry']::text[],
      'Demo Agent A', 'Test property advisor',
      'agent-a@example.invalid', '+10000000000', '10000000000'
    ),
    (
      'test-agency-a', 'oak-row-house', 'Oak Row House',
      'North Hills', 'Oak Row', 'House', 'Rent', 'Coming soon',
      3200, 3, 2, 1760,
      array['Private garden', 'Separate dining room']::text[],
      array['Driveway', 'Storage shed']::text[],
      'Demo Agent A', 'Test property advisor',
      'agent-a@example.invalid', '+10000000000', '10000000000'
    ),
    (
      'test-agency-a', 'ridgecrest-villa', 'Ridgecrest Villa',
      'Bayside', 'Ridgecrest', 'Villa', 'Sale', 'Under offer',
      1280000, 4, 3, 2940,
      array['Covered terrace', 'Open-plan living']::text[],
      array['Double garage', 'Garden']::text[],
      'Demo Agent A', 'Test property advisor',
      'agent-a@example.invalid', '+10000000000', '10000000000'
    ),
    (
      'test-agency-a', 'foundry-penthouse', 'Foundry Penthouse',
      'Old Town', 'Foundry Quarter', 'Penthouse', 'Rent', 'Rented',
      5400, 2, 2, 1420,
      array['Roof terrace', 'City views']::text[],
      array['Concierge', 'Secure parking']::text[],
      'Demo Agent A', 'Test property advisor',
      'agent-a@example.invalid', '+10000000000', '10000000000'
    ),
    (
      'test-agency-b', 'lantern-district-apartment', 'Lantern District Apartment',
      'Old Town', 'Lantern District', 'Apartment', 'Rent', 'Available',
      2700, 1, 1, 820,
      array['Tall windows', 'Built-in storage']::text[],
      array['Lift access', 'Cycle storage']::text[],
      'Demo Agent B', 'Test property advisor',
      'agent-b@example.invalid', '+10000000001', '10000000001'
    ),
    (
      'test-agency-b', 'meadowline-house', 'Meadowline House',
      'North Hills', 'Meadowline', 'House', 'Sale', 'Coming soon',
      610000, 3, 2.5, 2050,
      array['Family room', 'Garden-facing kitchen']::text[],
      array['Off-street parking', 'Fenced garden']::text[],
      'Demo Agent B', 'Test property advisor',
      'agent-b@example.invalid', '+10000000001', '10000000001'
    ),
    (
      'test-agency-b', 'stonewater-villa', 'Stonewater Villa',
      'Bayside', 'Stonewater Point', 'Villa', 'Sale', 'Under offer',
      1715000, 5, 4, 3620,
      array['Guest suite', 'Covered outdoor dining']::text[],
      array['Pool', 'Double garage']::text[],
      'Demo Agent B', 'Test property advisor',
      'agent-b@example.invalid', '+10000000001', '10000000001'
    ),
    (
      'test-agency-b', 'crosswind-penthouse', 'Crosswind Penthouse',
      'Bayside', 'Crosswind Quay', 'Penthouse', 'Rent', 'Rented',
      4800, 3, 2, 1880,
      array['Corner windows', 'Private balcony']::text[],
      array['Concierge', 'Fitness room']::text[],
      'Demo Agent B', 'Test property advisor',
      'agent-b@example.invalid', '+10000000001', '10000000001'
    )
)
insert into public.properties (
  agency_id,
  slug,
  title,
  location,
  neighborhood,
  property_type,
  transaction_type,
  availability,
  price,
  bedrooms,
  bathrooms,
  area_sq_ft,
  description,
  features,
  amenities,
  agent_name,
  agent_role,
  agent_email,
  agent_phone,
  agent_whatsapp_number,
  is_published
)
select
  agencies.id,
  seed_rows.slug,
  seed_rows.title,
  seed_rows.location,
  seed_rows.neighborhood,
  seed_rows.property_type,
  seed_rows.transaction_type,
  seed_rows.availability,
  seed_rows.price,
  seed_rows.bedrooms,
  seed_rows.bathrooms,
  seed_rows.area_sq_ft,
  'DEV ONLY fictional seed listing for testing.',
  seed_rows.features,
  seed_rows.amenities,
  seed_rows.agent_name,
  seed_rows.agent_role,
  seed_rows.agent_email,
  seed_rows.agent_phone,
  seed_rows.agent_whatsapp_number,
  false
from seed_rows
join public.agencies
  on agencies.slug = seed_rows.agency_slug
on conflict (agency_id, slug) do update
set
  title = excluded.title,
  location = excluded.location,
  neighborhood = excluded.neighborhood,
  property_type = excluded.property_type,
  transaction_type = excluded.transaction_type,
  availability = excluded.availability,
  price = excluded.price,
  bedrooms = excluded.bedrooms,
  bathrooms = excluded.bathrooms,
  area_sq_ft = excluded.area_sq_ft,
  description = excluded.description,
  features = excluded.features,
  amenities = excluded.amenities,
  agent_name = excluded.agent_name,
  agent_role = excluded.agent_role,
  agent_email = excluded.agent_email,
  agent_phone = excluded.agent_phone,
  agent_whatsapp_number = excluded.agent_whatsapp_number,
  is_published = false,
  updated_at = now();

-- DEV ONLY: Set Test Agency A as the active development agency.
insert into public.deployment_settings (singleton, agency_id)
select true, a.id from public.agencies a where a.slug = 'test-agency-a'
on conflict (singleton) do update set agency_id = excluded.agency_id;

commit;
