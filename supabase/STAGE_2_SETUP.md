# Stage 2: Universities and campuses

The migration adds the read-only student campus directory, private campus
requests, and the `set_my_campus` database function. It intentionally does not
seed university data; add reviewed university and campus rows before launch.

## Apply the database migration

Link the Supabase CLI to the intended project, then apply the migration:

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Manage directory entries in the Supabase dashboard's Table Editor or through a
trusted admin script. Add a university first, then campuses using its `id` as
`university_id`. Keep `is_active` true only for entries students should be able
to select. Students can read active rows but cannot create or edit directory
records.

Campus requests are stored in `public.campus_requests`. Students can read only
their own request details and status. Reviewer notes are not selectable by
students. Approved requests create or update the matching university and campus
records; the reviewer can correct the final names and city before approval.

### Grant reviewer access

After applying the review migration, add your authenticated user's UUID to the
reviewer allowlist using the Supabase SQL Editor (find the UUID under
**Authentication → Users**):

```sql
insert into public.campus_reviewers (user_id)
values ('YOUR_AUTH_USER_UUID')
on conflict (user_id) do nothing;
```

Only allowlisted users can open `/campus/review` or invoke the reviewer RPCs.
From the app, open **My campus → Review campus requests**. Approval inserts or
updates the directory entry; rejection records the decision. Reviewer notes
remain private to reviewers.

## Configure secure notifications

The `campus-request-notification` Edge Function verifies the signed-in user,
stores the request server-side, and sends a notification through SMTP. It uses
Supabase's server-side service-role secret only after verifying the user's JWT;
request rows are not directly insertable from the browser. Supabase Auth's
SMTP configuration is separate: configuring Auth SMTP does not automatically
provide credentials to this Edge Function.

Deploy the function:

```sh
supabase functions deploy campus-request-notification
```

Open the production project's **Edge Functions → Secrets** page in the Supabase
Dashboard and add these secrets there. There is no production secrets file in
the repository:

- `SMTP_HOSTNAME`: your mail provider's SMTP hostname.
- `SMTP_USERNAME`: the SMTP username.
- `SMTP_PASSWORD`: the SMTP password or provider-specific app password.
- `SMTP_FROM`: the verified sender, for example `Parhai Plan <notify@example.com>`.
- `CAMPUS_REQUEST_NOTIFY_EMAIL`: the inbox that should receive review alerts.

The function connects with implicit TLS on port **465**. Supabase Edge Functions
block outbound SMTP ports 25 and 587, so the provider must support port 465.
Do not add these values to Vite, `.env.local`, or a `VITE_*` variable. Never
commit actual secret values. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` are provided to the deployed function by Supabase;
the service-role key stays inside the Edge Function runtime. The public
frontend only uses the existing Supabase publishable key.

For Supabase Auth emails, configure SMTP separately under **Authentication →
SMTP Settings**. You may use the same mail provider, but its credentials must
also be added separately as Edge Function secrets.

If the SMTP secrets are not set or delivery fails, the request remains saved
and the UI reports that notification delivery was unavailable. The function
never returns SMTP credentials or raw provider errors to the browser.

## Local development

For local Edge Function testing, copy `supabase/functions/.env.example` to
`supabase/functions/.env` and fill in test credentials. The root `.gitignore`
ignores `.env` files; keep the actual values local and never commit them. Start
Supabase and serve the function with:

```sh
supabase start
supabase functions serve campus-request-notification --env-file supabase/functions/.env
```

Do not put mail-provider credentials in Vite's frontend environment. The
browser's `supabase.functions` client sends the signed-in user's session
automatically.
