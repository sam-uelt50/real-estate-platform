# Lead AI service

The service receives Supabase database webhook events for new leads, verifies the configured shared secret, reloads the lead using both its ID and `agency_id`, and saves a qualification result and reply draft. It does not send customer-facing messages. Telegram messages are agent-only and include sanitized lead contact details, the customer-written message, any property and viewing request details, and the existing qualification fields; AI summaries and draft replies are not included.

## Setup

1. Apply the existing Supabase migrations in order, then apply `supabase/migrations/20261130124500_ai_lead_processing.sql`.
2. Copy `.env.example` to `.env` in this directory and provide service-only credentials. Never commit `.env`; only the blank `.env.example` belongs in the repository.
3. Configure a Supabase Database Webhook for `INSERT` on `public.leads`, targeting `/webhooks/supabase/leads`. Add the `X-Webhook-Secret` request header using the same secret as `WEBHOOK_SHARED_SECRET`.
4. Configure the selected LLM provider and agent Telegram destination. Ollama is the default local provider. Cloud providers require their respective server-side API key.
5. Install the project and run it from this directory:

   ```powershell
   python -m pip install -e ".[test]"
   python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   python -m pytest
   ```

Agency name, public URL, locale, currency, reply language/signature, prompts, scoring rubric, and Telegram alert labels can be configured with the `AGENCY_*` variables listed in `.env.example`. Blank prompt and label variables retain the built-in defaults.

The service uses tenant-scoped SQL for its LangGraph checkpoint tables and explicit `agency_id` filters for Supabase reads and writes. The database is one Supabase project per agency, consistent with the recorded tenancy decision.
