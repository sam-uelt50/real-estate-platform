-- DEV ONLY: run only against the real-estate-dev Supabase project.
-- Run supabase/seed-dev.sql first. This updates Test Agency A's four existing
-- fixtures in place, preserving property IDs and any linked image rows.

begin;

with listing_updates (
  old_slug,
  slug,
  title,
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
  amenities
) as (
  values
    (
      'harbor-view-apartment', 'bole-skyline-apartment', 'Bole Skyline Apartment',
      'Bole', 'Apartment', 'Sale', 'Available', 12500000, 2, 2, 1500,
      'Sample listing in Bole with an open-plan layout and balcony. Generator backup, parking, water storage, security arrangements, and access to main roads are illustrative details to confirm.',
      array['Open-plan living', 'Balcony', 'Main-road access (sample)']::text[],
      array['Generator backup (sample)', 'Parking (confirm)', 'Water tank (confirm)', 'Security arrangements (confirm)']::text[]
    ),
    (
      'oak-row-house', 'old-airport-garden-townhouse', 'Old Airport Garden Townhouse',
      'Old Airport', 'House', 'Rent', 'Available', 65000, 3, 2, 2400,
      'Sample townhouse concept in Old Airport, with a garden and compound setting. Parking, water storage, generator backup, security arrangements, and nearby road access should be confirmed for any real listing.',
      array['Garden', 'Separate dining area', 'Compound setting (sample)']::text[],
      array['Parking (confirm)', 'Water tank (confirm)', 'Generator backup (confirm)', 'Security arrangements (confirm)']::text[]
    ),
    (
      'foundry-penthouse', 'kazanchis-penthouse', 'Kazanchis Penthouse',
      'Kazanchis', 'Penthouse', 'Rent', 'Available', 45000, 2, 2, 1750,
      'Sample penthouse in Kazanchis with a flexible layout and city-facing windows. Generator backup, water tank, parking, building security, and main-road access are details to verify directly.',
      array['City-facing windows', 'Flexible living space', 'Sample roof terrace']::text[],
      array['Generator backup (confirm)', 'Water tank (confirm)', 'Parking (confirm)', 'Security arrangements (confirm)']::text[]
    ),
    (
      'ridgecrest-villa', 'entoto-ridge-villa', 'Entoto Ridge Villa',
      'Yeka hills', 'Villa', 'Sale', 'Available', 18500000, 4, 3, 3200,
      'Sample hillside villa in Yeka hills with a garden and covered terrace. Compound details, parking, water storage, backup power, security arrangements, and routes to main roads should be confirmed.',
      array['Garden outlook', 'Covered terrace', 'Guest suite']::text[],
      array['Compound setting (sample)', 'Parking (confirm)', 'Water tank (confirm)', 'Generator backup (confirm)', 'Security arrangements (confirm)']::text[]
    )
)
update public.properties as property
set
  slug = listing_updates.slug,
  title = listing_updates.title,
  location = 'Addis Ababa',
  neighborhood = listing_updates.neighborhood,
  property_type = listing_updates.property_type,
  transaction_type = listing_updates.transaction_type,
  availability = listing_updates.availability,
  price = listing_updates.price,
  bedrooms = listing_updates.bedrooms,
  bathrooms = listing_updates.bathrooms,
  area_sq_ft = listing_updates.area_sq_ft,
  description = listing_updates.description,
  features = listing_updates.features,
  amenities = listing_updates.amenities,
  agent_name = 'Addis Property Team',
  agent_role = 'Property advisor · Sample',
  agent_email = 'addis@example.invalid',
  agent_phone = '+251 911 000 000',
  agent_whatsapp_number = '251911000000',
  is_published = true,
  updated_at = now()
from listing_updates
where property.agency_id = (
  select agency.id from public.agencies as agency where agency.slug = 'test-agency-a'
)
and property.slug in (listing_updates.old_slug, listing_updates.slug);

commit;
