# BookingAgent Pro

Backend scaffold for an AI-powered appointment system built on Supabase, OpenAI-compatible function calling, and Resend.

## What was added

- SQL schema: [supabase/migrations/20260317150000_booking_agent_pro.sql](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/migrations/20260317150000_booking_agent_pro.sql)
- Edge function: [supabase/functions/chat-handler/index.ts](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/functions/chat-handler/index.ts)
- Booking helpers: [supabase/functions/chat-handler/helpers.ts](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/functions/chat-handler/helpers.ts)
- Email delivery: [supabase/functions/chat-handler/email.ts](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/functions/chat-handler/email.ts)

## Database schema

Tables:

- `services`: catalog of bookable services with duration and price
- `bookings`: appointment records with both local date/time fields and UTC timestamps
- `agent_settings`: system prompt, business info, booking mode, opening hours
- `chat_history`: stored user, assistant, and tool messages by session

Security:

- RLS is enabled on all tables
- Public users can only read `services`
- Authenticated admins can fully manage all tables through an `app_metadata.role = "admin"` policy
- The edge function uses `SUPABASE_SERVICE_ROLE_KEY` server-side only

Strict overlap prevention:

- Application-level guard checks `new_start < existing_end AND new_end > existing_start`
- Database-level protection uses a Postgres exclusion constraint on `tstzrange(start_at, end_at, '[)')`
- This means concurrent inserts still cannot create double-bookings

## Function calling flow

The `chat-handler` edge function uses a Chat Completions-compatible API with function tools. It supports OpenAI, DeepSeek, and OpenRouter-compatible endpoints:

- `check_availability(date, service_id)`
- `create_booking(service_id, customer_name, customer_email, booking_date, start_time, confirmed_by_user)`
- `get_business_info()`

Flow:

1. The frontend sends `sessionId`, `message`, and optional `history`.
2. The edge function loads `agent_settings` and builds the system instructions.
3. The AI provider can call tools as needed.
4. Tool outputs are written to `chat_history`.
5. The final assistant reply is returned together with the `sessionId`.

Behavior rules enforced in prompt and backend:

- Reply in the user's language
- Ask for missing booking data
- Check availability before offering or confirming a slot
- Never invent times
- Only create bookings after explicit user confirmation
- Reject booking creation in `information_only` mode

## Booking validation logic

Availability:

- Reads business timezone and opening hours from `agent_settings.opening_hours`
- Looks up the selected service duration
- Generates candidate slots using `slot_interval_minutes` (default `30`)
- Filters out past times
- Filters out any slot that overlaps an active booking

Booking creation:

1. Validate required fields and email format.
2. Convert local business date/time into UTC `start_at`.
3. Compute `end_at` from service duration.
4. Re-check availability.
5. Run an explicit overlap query.
6. Insert booking.
7. If the database exclusion constraint raises `23P01`, return a slot-conflict error.

## Email sending

After a successful booking insert, the function sends two Resend emails:

- to the customer
- to the owner email

Subject format:

`[BOOKING-2026] <TEAM_SLUG>`

Included fields:

- service name
- booking date/time
- customer name
- customer email

If email delivery fails, the booking remains created and the function returns a warning state.

## Required environment variables

Set these in Supabase Edge Functions secrets or your local `.env`:

```env
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini
RESEND_API_KEY=your_resend_key
RESEND_FROM_EMAIL=BookingAgent Pro <onboarding@resend.dev>
TEAM_SLUG=your_team_slug
OWNER_EMAIL=owner@example.com
PUBLIC_SITE_URL=https://your-site.example
```

Notes:

- Do not expose `SUPABASE_SERVICE_ROLE_KEY` in the frontend
- `RESEND_FROM_EMAIL` defaults to `onboarding@resend.dev` for testing
- `OPENAI_BASE_URL` is optional and defaults to `https://api.openai.com/v1`
- `DEEPSEEK_API_KEY` or `OPENROUTER_API_KEY` can still be used instead of `OPENAI_API_KEY`
- `OPENROUTER_APP_NAME` is optional and only used with OpenRouter-compatible requests
- `PUBLIC_SITE_URL` is optional in the current function implementation

## Deploy

Run the migration and deploy the function with the Supabase CLI:

```bash
supabase db push
supabase functions deploy chat-handler
supabase secrets set \
  SUPABASE_URL=... \
  SUPABASE_SERVICE_ROLE_KEY=... \
  OPENAI_API_KEY=... \
  RESEND_API_KEY=... \
  TEAM_SLUG=... \
  OWNER_EMAIL=...
```

Local serve:

```bash
supabase functions serve chat-handler --env-file .env.local
```

## Example request

```json
POST /functions/v1/chat-handler
{
  "sessionId": "demo-session",
  "message": "I want to book a teeth cleaning tomorrow afternoon",
  "history": [
    { "role": "assistant", "content": "Hello! How can I help?" }
  ]
}
```

Example response shape:

```json
{
  "sessionId": "demo-session",
  "message": "Sure, I can help with that...",
  "response": {}
}
```

## File map

- [index.ts](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/functions/chat-handler/index.ts): AI orchestration and tool dispatch
- [helpers.ts](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/functions/chat-handler/helpers.ts): timezone handling, availability generation, overlap checking, logging
- [email.ts](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/functions/chat-handler/email.ts): Resend integration
- [20260317150000_booking_agent_pro.sql](/c:/Users/Graam/Downloads/smilebook-pro-main/supabase/migrations/20260317150000_booking_agent_pro.sql): schema, RLS, and no-overlap constraint
