create table public.lead_ai_results (
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  extracted_budget numeric(14, 2) check (extracted_budget is null or extracted_budget >= 0),
  extracted_area text check (extracted_area is null or length(extracted_area) <= 120),
  extracted_location text check (extracted_location is null or length(extracted_location) <= 120),
  qualification_score smallint not null check (qualification_score between 0 and 100),
  qualification_summary text not null check (length(qualification_summary) <= 1000),
  draft_reply text not null check (length(draft_reply) between 1 and 1500),
  reply_status text not null default 'draft'
    check (reply_status in ('draft', 'approved', 'sent')),
  llm_provider text not null check (length(llm_provider) between 1 and 40),
  llm_model text not null check (length(llm_model) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (agency_id, lead_id),
  constraint lead_ai_results_lead_agency_fkey
    foreign key (lead_id, agency_id)
    references public.leads (id, agency_id)
    on delete cascade
);

create index lead_ai_results_agency_created_idx
  on public.lead_ai_results (agency_id, created_at desc);

alter table public.lead_ai_results enable row level security;
revoke all on table public.lead_ai_results from public, anon, authenticated;
grant select on table public.lead_ai_results to authenticated;
grant all on table public.lead_ai_results to service_role;

create policy "Agency members can read their lead AI results"
  on public.lead_ai_results
  for select
  to authenticated
  using (
    agency_id = (select public.current_deployment_agency_id())
    and (select public.is_agency_member(agency_id))
  );

create table public.ai_graph_checkpoints (
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  thread_id text not null,
  checkpoint_ns text not null default '',
  checkpoint_id text not null,
  parent_checkpoint_id text,
  checkpoint_type text not null,
  checkpoint_data bytea not null,
  metadata_type text not null,
  metadata_data bytea not null,
  created_at timestamptz not null default now(),
  primary key (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id),
  constraint ai_graph_checkpoints_lead_agency_fkey
    foreign key (lead_id, agency_id)
    references public.leads (id, agency_id)
    on delete cascade
);

create index ai_graph_checkpoints_tenant_thread_idx
  on public.ai_graph_checkpoints (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id desc);

create table public.ai_graph_checkpoint_writes (
  agency_id uuid not null,
  lead_id uuid not null,
  thread_id text not null,
  checkpoint_ns text not null default '',
  checkpoint_id text not null,
  task_id text not null,
  task_path text not null default '',
  write_idx integer not null,
  channel text not null,
  value_type text not null,
  value_data bytea not null,
  created_at timestamptz not null default now(),
  primary key (
    agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id, task_id, write_idx
  ),
  constraint ai_graph_checkpoint_writes_checkpoint_fkey
    foreign key (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id)
    references public.ai_graph_checkpoints
      (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id)
    on delete cascade
);

alter table public.ai_graph_checkpoints enable row level security;
alter table public.ai_graph_checkpoint_writes enable row level security;
revoke all on table public.ai_graph_checkpoints, public.ai_graph_checkpoint_writes
  from public, anon, authenticated;
grant all on table public.ai_graph_checkpoints, public.ai_graph_checkpoint_writes
  to service_role;
