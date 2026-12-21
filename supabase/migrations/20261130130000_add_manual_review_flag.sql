alter table public.lead_ai_results
    add column if not exists needs_manual_review boolean not null default false;
