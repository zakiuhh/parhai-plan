# Stage 3: Campus classes, account profiles, and website admins

The Stage 3 feature set adds campus classes, join requests, limited-use invite
codes, class representative (CR) roles, campus administrator assignments,
classroom content and notifications, and profile onboarding with a separate
website administrator role. Membership, publishing, storage, and role
permissions are enforced by database functions and RLS. User listing, campus
administrator assignment, and account deletion use the `manage-users` Edge
Function.

## Apply the migration

Ensure the campus directory and review prerequisites are already installed
(`migrations/20261130000000_universities_and_campus_requests.sql` and
`migrations/20261130010000_campus_request_review.sql`). Then review these Stage 3
migrations and apply them to a dedicated development Supabase project in
timestamp order:

- `migrations/20261130030000_stage_3_campus_classes.sql`
- `migrations/20261130040000_stage_3_classroom_content.sql`
- `migrations/20261130050000_stage_3_class_manager_notifications.sql`
- `migrations/20261130060000_profile_onboarding_website_admins.sql`
- `migrations/20261130070000_role_hierarchy_permissions.sql`

The repository is linked to production, so do not run `db push --remote` here
until you explicitly intend to deploy the migrations to production.

## Assign campus administrators

After seeding the first website administrator, use **Manage website members**
to grant or remove Campus Admin access for a selected campus. For bootstrap or
recovery, a trusted project owner can also run this in the Supabase SQL Editor,
replacing both UUID placeholders with the campus ID and the user's
`auth.users.id`:

```sql
insert into public.campus_admins (campus_id, user_id, assigned_by)
values ('<campus-uuid>', '<auth-user-uuid>', '<website-admin-uuid>')
on conflict (campus_id, user_id) do nothing;
```

## Role hierarchy

- **Website Admin:** Global access to classroom and campus-review features;
  can grant or remove Campus Admin access and delete Campus Admin, CR, or
  Student accounts.
- **Campus Admin:** Scoped to assigned campuses; can invite CRs or remove CR
  roles, but cannot create classes, invite students, review student
  join requests, or manage classroom content.
- **CR:** Manages classroom content, students, join requests, and student invites
  for classes where they are active CRs.
- **Student:** Reads classroom content and participates in open class threads.

CR invite codes grant CR membership when redeemed. Invite codes expire after
seven days and allow at most 25 uses in the current UI.

## Configure website account management

After applying migration `20261130060000_profile_onboarding_website_admins.sql`,
a trusted project owner must seed the first website administrator using the
UUID of their existing `auth.users` row in the Supabase SQL Editor:

```sql
insert into public.website_admins (user_id)
values ('<auth-user-uuid>')
on conflict (user_id) do nothing;
```

Do not add public signup or client-side role assignment for this table. To
bootstrap another admin, repeat the trusted SQL insert for that user's UUID.
The management Edge Function prevents deleting the last website admin.

Deploy `manage-users` to the same dedicated development project after setting
up its Supabase project link:

```sh
npx supabase functions deploy manage-users --project-ref <development-project-ref>
```

The function requires Supabase's `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` runtime secrets. Supabase provides these in the
Edge Function environment; never expose the service-role key in frontend
configuration. Test profile editing, admin-only user listing, user deletion,
self-deletion, and last-admin protection with separate test accounts before
production deployment.

## Development checks

- Use two test accounts assigned to the same active campus.
- As a website admin, create a class and assign or remove Campus Admin access.
- As a Campus Admin, verify CR invite creation and CR role removal are allowed;
  direct CR promotion, class creation, student invites, join-request review, and
  classroom management must be denied by the database.
- As a CR, verify classroom publishing, student invites, and join-request review
  work only for classes where that CR has an active membership.
- Verify a CR invite grants CR membership and a student invite grants student
  membership; expired, exhausted, malformed, or other-campus invites must not
  grant membership.
- Verify CRs cannot assign CR roles, and users cannot read or write another
  class's private requests or invite records.
- Verify website admins retain global campus-review and classroom access.
- Verify ordinary students can reply to open threads but cannot publish class
  announcements, upload documents, create events, or manage roles.

The migrations and Edge Function are not applied automatically by the
frontend build. For a Docker-free workflow, link this repository to a dedicated
development Supabase project, lint with `npx supabase db lint --remote`, and
only then apply the migrations to that development project and deploy the
function there.
