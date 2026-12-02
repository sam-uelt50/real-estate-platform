create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agency_members (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'agent')),
  created_at timestamptz not null default now(),
  constraint agency_members_agency_user_key unique (agency_id, user_id)
);

create index agency_members_user_agency_idx on public.agency_members (user_id, agency_id);

alter table public.profiles enable row level security;
alter table public.agency_members enable row level security;

create function public.is_agency_member(target_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.agency_members
    where agency_id = target_agency_id
      and user_id = (select auth.uid())
  )
$function$;

revoke all on function public.is_agency_member(uuid) from public;
grant execute on function public.is_agency_member(uuid) to authenticated;

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Agency user'
    )
  )
  on conflict (id) do nothing;
  return new;
end
$function$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

revoke all on function public.create_profile_for_new_user() from public;

revoke all on table public.profiles, public.agency_members from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name) on table public.profiles to authenticated;
grant select on table public.agency_members to authenticated;

create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Users can read their deployment membership"
  on public.agency_members
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    and agency_id = (select public.current_deployment_agency_id())
  );

create policy "Agency members can read their agency properties"
  on public.properties
  for select
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );

create policy "Agency members can read their agency property images"
  on public.property_images
  for select
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );
