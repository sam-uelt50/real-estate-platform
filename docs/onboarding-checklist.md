# New agency onboarding checklist

The current deployment model is **one frontend deployment and one Supabase project per agency**. Use a separate Python service deployment and separate credentials for each agency. Do not use the development seed on a client project.

## 1. Create the Supabase project

- [ ] Create a new Supabase project for the agency and retain its project URL and project credentials in an approved secrets manager.
- [ ] In **SQL Editor**, run the migrations in this order:
  1. [`20261130090000_property_catalog.sql`](../supabase/migrations/20261130090000_property_catalog.sql)
  2. [`20261130091500_agency_auth.sql`](../supabase/migrations/20261130091500_agency_auth.sql)
  3. [`20261130100000_leads_and_viewings.sql`](../supabase/migrations/20261130100000_leads_and_viewings.sql)
  4. [`20261130124500_ai_lead_processing.sql`](../supabase/migrations/20261130124500_ai_lead_processing.sql)
- [ ] Create the agency and set its UUID as the deployment's singleton agency:

  ```sql
  insert into public.agencies (name, slug)
  values ('Agency name', 'agency-slug')
  returning id;

  insert into public.deployment_settings (agency_id)
  values ('PASTE-AGENCY-UUID-HERE');
  ```

- [ ] Add the agency's properties to `public.properties` with that `agency_id`. The current app has no property-management interface. Set `is_published = true` only for listings approved for public display; insert images into `public.property_images` using the same agency and property IDs.
- [ ] Create staff users in **Authentication → Users**. For each user, add their auth UUID to `public.agency_members`:

  ```sql
  insert into public.agency_members (agency_id, user_id, role)
  values ('PASTE-AGENCY-UUID-HERE', 'PASTE-AUTH-USER-UUID-HERE', 'admin');
  ```

  Use `agent` instead of `admin` for non-admin staff. The user profile is created by the migration trigger.

The SQL file [`seed-dev.sql`](../supabase/seed-dev.sql) contains fictional, unpublished test listings and is **DEV ONLY**. Never run it in a client project.

## 2. Configure and deploy the frontend

- [ ] Copy the root `.env.example` to an untracked local `.env.local`, or configure the same two variables in the frontend hosting provider:
  - `VITE_SUPABASE_URL`: the agency project's Supabase URL.
  - `VITE_SUPABASE_ANON_KEY`: that project's public anon/publishable key.
- [ ] Set the agency's public presentation values in [`agency.config.ts`](../src/config/agency.config.ts): brand and wordmark, contact, locale, currency, fonts, and colors. This is a TypeScript source file, so rebuild and redeploy after changing it.
- [ ] Replace demo-facing names, contact details, and illustrative property content before making the site public. Do not use demo fixture content as real listings.
- [ ] Run `npm ci`, `npm run lint`, and `npm run build` from the frontend project directory; deploy the generated `dist/` output to the chosen static frontend host.

Only the Supabase URL and public anon/publishable key may be exposed to the browser. Do not add service-role, database, webhook, Telegram, or LLM credentials to any `VITE_*` setting.

## 3. Configure and deploy the Python service

- [ ] Copy `ai-service/.env.example` to an untracked `ai-service/.env` for local work, or enter the values into the service host's secret/configuration manager. The template lists the service's complete settings:
  - Supabase: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_DB_URL`.
  - Webhook: `WEBHOOK_SHARED_SECRET` (use a private random value of at least 32 characters).
  - Provider: `LLM_PROVIDER`, `LLM_MODEL`, `OLLAMA_BASE_URL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `LLM_MAX_RETRIES`, and `LLM_MAX_TOKENS`. Choose `ollama`, `gemini`, or `openai`; provide only the corresponding provider credentials. Keep retry and token limits within the configured bounds.
  - Agent alerts: `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
  - Agency presentation/service customization: `AGENCY_NAME`, `AGENCY_PUBLIC_URL`, `AGENCY_LOCALE`, `AGENCY_CURRENCY`, `AGENCY_REPLY_LANGUAGE`, `AGENCY_REPLY_SIGNATURE`, `AGENCY_EXTRACT_PROMPT`, `AGENCY_QUALIFICATION_PROMPT`, `AGENCY_SCORING_RUBRIC`, `AGENCY_DRAFT_PROMPT`, `AGENCY_TELEGRAM_NEW_LEAD_LABEL`, `AGENCY_TELEGRAM_BUDGET_LABEL`, `AGENCY_TELEGRAM_AREA_LABEL`, `AGENCY_TELEGRAM_SCORE_LABEL`, and `AGENCY_TELEGRAM_LINK_LABEL`. Set the public site URL in `AGENCY_PUBLIC_URL`; blank prompt and alert-label values preserve the built-in defaults.
- [ ] Keep all service credentials outside source control and the frontend. Never place their actual values in `.env.example`, documentation, or deployment logs.
- [ ] Install and test from `ai-service/` with Python 3.11 or newer:

  ```powershell
  python -m pip install -e ".[test]"
  python -m pytest
  ```

- [ ] Deploy the service with `app.main:app` as its ASGI application. Configure its host/port using the hosting provider's instructions and use HTTPS for public webhook traffic. Verify `GET /health` returns `{"status":"ok"}`.

## 4. Configure the database webhook and Telegram alert

- [ ] In Supabase, create a Database Webhook for `public.leads`, event `INSERT`, targeting the deployed service URL plus `/webhooks/supabase/leads`.
- [ ] Add request header `X-Webhook-Secret` with the same secret configured as `WEBHOOK_SHARED_SECRET`. Do not put that value in frontend configuration. The service rejects missing, mismatched, or too-short shared secrets.
- [ ] Create a Telegram bot and private destination for agency staff. Store the bot token and chat ID only in the service's secret manager. The service sends agent-only alerts containing sanitized contact details, the customer's free-form message, and available property/viewing details; AI summaries and draft replies are not included.
- [ ] Confirm the service can connect to the agency's Postgres database and write its tenant-scoped `ai_graph_checkpoints`, `ai_graph_checkpoint_writes`, and `lead_ai_results` tables.

## 5. Gmail and customer-facing messaging

Gmail delivery is **not implemented in the current repository**. Stage 7 plans employee-approved Telegram/email sending and conversation summaries, but there is currently no Gmail integration or Gmail credential to configure. Do not create or deploy Gmail credentials until that feature is implemented and its approval flow is verified. Stage 6 saves replies as drafts only; it sends no customer-facing messages.

## 6. Run an end-to-end test lead

- [ ] Use a non-production test property and test contact details. Publish the test property if testing through the public form.
- [ ] Submit a viewing request through the frontend. The frontend writes directly to Supabase; it does not call the LLM to save a lead.
- [ ] Verify a row appears in `public.leads` and a matching request appears in `public.viewing_appointments`.
- [ ] Verify the webhook reaches the service, `public.lead_ai_results` contains a `reply_status = 'draft'` result scoped to the expected `agency_id`, and the Telegram destination receives the structured agent alert.
- [ ] Confirm no customer-facing message was sent. Remove or unpublish test data before launch.

## 7. Handover

- [ ] Confirm the public site, authentication, agency membership, lead capture, viewing requests, AI draft, webhook, Telegram alert, and health route with the agency contact.
- [ ] Give the agency administrator their dashboard access and explain that customer-facing AI drafts are not sent automatically.
- [ ] Transfer ownership of the Supabase project and hosting/service accounts using the providers' supported access controls. Ensure the agency controls its credentials and billing.
- [ ] Confirm demo text, placeholder contact details, and test records are removed or clearly marked before production handover.
- [ ] Record the deployment URLs, operational contacts, backup/rotation ownership, and any approved agency-specific settings in the agency's private handover record—not in this repository.
