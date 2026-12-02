create table public.leads (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  property_id uuid,
  name text not null check (length(btrim(name)) between 2 and 100),
  email text not null check (
    length(btrim(email)) between 3 and 254
    and email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$'
  ),
  phone text not null check (
    phone ~ '^[+()0-9 -]{7,24}$'
    and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7
  ),
  message text not null default '' check (length(message) <= 500),
  status text not null default 'New'
    check (status in ('New', 'Contacted', 'Qualified', 'Viewing Scheduled', 'Negotiation', 'Converted', 'Lost')),
  created_at timestamptz not null default now(),
  constraint leads_property_agency_fkey
    foreign key (property_id, agency_id)
    references public.properties (id, agency_id)
    on delete set null (property_id),
  constraint leads_id_agency_id_key unique (id, agency_id)
);

create table public.viewing_appointments (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  property_id uuid not null,
  requested_for date not null check (requested_for >= current_date),
  preferred_time text not null check (preferred_time in ('Morning', 'Afternoon', 'Evening')),
  status text not null default 'Requested'
    check (status in ('Requested', 'Confirmed', 'Cancelled', 'Completed')),
  created_at timestamptz not null default now(),
  constraint viewing_appointments_lead_agency_fkey
    foreign key (lead_id, agency_id)
    references public.leads (id, agency_id)
    on delete cascade,
  constraint viewing_appointments_property_agency_fkey
    foreign key (property_id, agency_id)
    references public.properties (id, agency_id)
    on delete cascade
);

create table public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  author_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint lead_notes_lead_agency_fkey
    foreign key (lead_id, agency_id)
    references public.leads (id, agency_id)
    on delete cascade
);

create index leads_agency_created_idx on public.leads (agency_id, created_at desc);
create index leads_agency_status_idx on public.leads (agency_id, status);
create index viewing_appointments_agency_date_idx on public.viewing_appointments (agency_id, requested_for, status);
create index lead_notes_agency_lead_created_idx on public.lead_notes (agency_id, lead_id, created_at);

alter table public.leads enable row level security;
alter table public.viewing_appointments enable row level security;
alter table public.lead_notes enable row level security;

revoke all on table public.leads, public.viewing_appointments, public.lead_notes from anon, authenticated;
grant insert (agency_id, property_id, name, email, phone, message) on public.leads to anon, authenticated;
grant select, update (status) on public.leads to authenticated;
grant select on public.viewing_appointments to authenticated;
grant select on public.lead_notes to authenticated;
grant insert (agency_id, lead_id, body) on public.lead_notes to authenticated;

create policy "Public can submit leads for this deployment"
  on public.leads
  for insert
  to anon, authenticated
  with check (
    agency_id = (select public.current_deployment_agency_id())
    and status = 'New'
    and (
      property_id is null
      or exists (
        select 1
        from public.properties as p
        where p.id = leads.property_id
          and p.agency_id = leads.agency_id
          and p.is_published
      )
    )
  );

create policy "Agency members can read their leads"
  on public.leads
  for select
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );

create policy "Agency members can update lead status"
  on public.leads
  for update
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  )
  with check (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );

create policy "Agency members can read their viewing requests"
  on public.viewing_appointments
  for select
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );

create policy "Agency members can read notes on their leads"
  on public.lead_notes
  for select
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );

create policy "Agency members can add notes to their leads"
  on public.lead_notes
  for insert
  to authenticated
  with check (
    agency_id = (select public.current_deployment_agency_id())
    and author_id = (select auth.uid())
    and (select public.is_agency_member(agency_id))
  );

create function public.submit_public_lead(
  p_property_id uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_message text,
  p_viewing_date date,
  p_viewing_time text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  deployment_agency_id uuid;
  new_lead_id uuid;
begin
  deployment_agency_id := public.current_deployment_agency_id();

  if deployment_agency_id is null then
    raise exception using errcode = '22023', message = 'This deployment has no configured agency.';
  end if;

  if length(btrim(coalesce(p_name, ''))) not between 2 and 100
    or length(btrim(coalesce(p_email, ''))) not between 3 and 254
    or coalesce(p_email, '') !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$'
    or coalesce(p_phone, '') !~ '^[+()0-9 -]{7,24}$'
    or length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) < 7
    or length(coalesce(p_message, '')) > 500 then
    raise exception using errcode = '22023', message = 'The inquiry details are invalid.';
  end if;

  if p_viewing_date is null or p_viewing_time is null or p_viewing_date < current_date
    or p_viewing_time not in ('Morning', 'Afternoon', 'Evening') then
    raise exception using errcode = '22023', message = 'The viewing date or time is invalid.';
  end if;

  if p_property_id is null or not exists (
    select 1
    from public.properties as p
    where p.id = p_property_id
      and p.agency_id = deployment_agency_id
      and p.is_published
  ) then
    raise exception using errcode = '22023', message = 'This property is not available for inquiries.';
  end if;

  insert into public.leads (agency_id, property_id, name, email, phone, message)
  values (
    deployment_agency_id,
    p_property_id,
    btrim(p_name),
    btrim(p_email),
    btrim(p_phone),
    btrim(coalesce(p_message, ''))
  )
  returning id into new_lead_id;

  insert into public.viewing_appointments (agency_id, lead_id, property_id, requested_for, preferred_time)
  values (deployment_agency_id, new_lead_id, p_property_id, p_viewing_date, p_viewing_time);

  return new_lead_id;
end
$function$;

revoke all on function public.submit_public_lead(uuid, text, text, text, text, date, text) from public;
grant execute on function public.submit_public_lead(uuid, text, text, text, text, date, text) to anon, authenticated;
