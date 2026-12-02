# Supabase property catalog setup

Each agency deployment uses its own Supabase project. Do not point deployments for different agencies at the same project.

## Apply the migration

In the agency project's Supabase Dashboard, open **SQL Editor**, paste the contents of `supabase/migrations/20261130090000_property_catalog.sql`, and run it.

For agency authentication and the portal, then run `supabase/migrations/20261130091500_agency_auth.sql`.

For public lead capture and agency lead management, run `supabase/migrations/20261130100000_leads_and_viewings.sql` after the first two migrations.

For tenant-scoped AI results and LangGraph checkpoint storage, run `supabase/migrations/20261130124500_ai_lead_processing.sql` after the lead-management migration.

## Configure the deployment agency

Create the agency row and copy the UUID returned by `returning id`:

```sql
insert into public.agencies (name, slug)
values ('Agency name', 'agency-slug')
returning id;
```

Use that UUID to initialize the deployment's singleton tenant setting:

```sql
insert into public.deployment_settings (agency_id)
values ('PASTE-AGENCY-UUID-HERE');
```

Add property records to `public.properties` with that `agency_id`. Set `is_published` to `true` only when the listing is ready to appear publicly. Add images to `public.property_images` using the same `agency_id` and the property's UUID. The `sort_order` column controls gallery order.

Create staff accounts from **Authentication → Users** in the Supabase Dashboard (public sign-up is not enabled), then add each user's UUID to `public.agency_members` with the deployment's agency ID and either the `admin` or `agent` role. New auth users receive a profile row automatically.

The public viewing form records a lead and viewing request in one database transaction. To protect anonymous lead data, the browser roles can insert a validated lead but cannot read, update, or delete leads. Agency members can read leads and viewings, update lead status, and add private notes.

The Python AI service is triggered by an `INSERT` database webhook on `public.leads`. Configure it to call `/webhooks/supabase/leads` with an `X-Webhook-Secret` header. The service reloads the lead by both `id` and `agency_id`; it never trusts lead fields from the webhook body. See `ai-service/README.md` for service setup.

## Configure the frontend

Copy `.env.example` to `.env.local` and set:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Only the project's public URL and anon key belong in frontend environment variables. Restart Vite after changing them.

With both values absent, the site uses its clearly labeled demo catalog. If either value is present, both are required; a partial configuration or a database query error is surfaced instead of falling back to demo data.

## Access boundaries

Row Level Security scopes public reads to published properties and their images for the UUID in `deployment_settings`. Agency and deployment-setting tables have no browser read grants. Public browser roles have no property write grants or lead read/update/delete access. Authenticated members can read their own profile, membership, properties, leads, and viewing requests; property writes are not enabled. Lead status updates and private notes are restricted to authenticated agency members.
