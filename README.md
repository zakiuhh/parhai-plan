<div align="center">
  <img src="public/assets/icon-192.png" alt="Parhai Plan logo" width="128" />
  <h1>Parhai Plan</h1>
  <p><strong>Paper aa raha hai, plan bana lo.</strong></p>
</div>

Parhai Plan is a study planner and campus community space for Pakistani
university students. It turns exam and assessment dates into a manageable
routine, with time for study, blocked commitments, and breaks, while connecting
students with their campus classes and classroom updates.

## Contents

- [Problem and solution](#problem-and-solution)
- [Student feedback](#student-feedback)
- [Features](#features)
- [Why not just Notion or Google Calendar?](#why-not-just-notion-or-google-calendar)
- [Planner assumptions](#planner-assumptions)
- [Judge demo workflow](#judge-demo-workflow)
- [Advanced role workflows](#advanced-role-workflows)
- [Tech stack](#tech-stack)
- [Folder structure](#folder-structure)
- [Setup](#setup)
- [Live app](#live-app)
- [Production readiness](#production-readiness)
- [Design credits](#design-credits)
- [Future improvements](#future-improvements)
- [Data and privacy](#data-and-privacy)
- [Contact](#contact)

## Problem and solution

During exam season, university students struggle to manage exam dates, revision,
classes, assignments, and everyday commitments all at once. Important deadlines
and study sessions can easily become overwhelming without a clear routine.

Parhai Plan is a study planner designed with Pakistani university students in
mind. It brings assessment tracking, personalized day-by-day study scheduling, a
focus timer, and study progress reports into one place. Students can enter their
exam dates, subjects, difficulty levels, available study hours, and blocked time
to generate a manageable study routine. It also supports English and Roman Urdu,
making the experience more accessible to local students.

The goal is to help students move from last-minute preparation to a more
organized and consistent study routine.

This is the project's problem-and-solution framing, not a claim of validated
user research. See [Student feedback](#student-feedback) for what evidence still
needs to be collected before making research claims.

## Student feedback

These comments were shared by students and are presented in Roman Urdu on the
landing page. They reflect individual experiences and are not a representative
user study.

> "Main zyada tar apni exam dates WhatsApp ya Notes waghera mein rakhta hoon,
> and Now, Parhai plan has solved this Problem."
>
> — Ahmed Ali (University of Sialkot - BBA)

> "Lovedthe Study plan generator ideaaaa. Aur It's so cool too.
> And yeh meray paas available time kay according chalta hae."
>
> — Ms Hifza (Preparing for LAT)

> "Focus timer is damn simple and Useful. Ismain aur bhi Extra Customization kay
> option hon to, it would be more better."
>
> — Taqi Haider (CUI - Abbotabad Campus)

### Feedback collection

We are collecting feedback from university students to understand
their study habits, identify usability issues, and improve **Parhai Plan**.

## Features

- **Home dashboard:** Review upcoming papers, study progress, and the next exam.
- **Personalized study plan:** Add subjects and assessments with dates,
  difficulty, and estimated preparation needs. Set available study hours, a
  study window, free days, and blocked commitments, then generate an adjustable
  day-by-day plan in 30-minute blocks.
- **Calendar:** Add and review exams, quizzes, assignments, vivas, and other
assessments by date.
- **Focus timer:** Start a focus session from a scheduled block or use a custom
activity. Break sessions include activities such as Chai, stretching, and
walking.
- **Study reports:** Review logged study time, streaks, activity breakdowns,
trends, and sessions.
- **Personalization:** Use English or Roman Urdu, and switch between light and
  dark themes.
- **Accounts and onboarding:** Sign up or sign in with Supabase Auth, complete
  profile onboarding, and keep planner data associated with the signed-in
  account. Planner changes sync through Supabase and are cached in the browser
  for resilience.
- **Profile settings:** Maintain display name and contact details, choose a
  university campus, and manage account preferences.
- **Campus directory:** Choose a university campus, request a missing campus,
  and track submitted campus requests.
- **Campus classes and membership:** Find classes for a selected campus, ask to
  join, or use an invite code. Class Representatives (CRs) manage the classes
  where they have an active CR membership. Campus Admin permissions are scoped
  to assigned campuses; Website Admins have site-wide administration tools.
- **Classrooms:** CRs can publish announcements, share resources, and create
  class events. Members can read classroom content and participate in discussion
  threads; classroom activity can generate notifications.
- **Personal notifications:** Review exam, calendar, and focus reminders
  separately from classroom updates.
- **Demo data:** Load sample study data to explore the planner.

## Why not just Notion or Google Calendar?

This project is not a claim that another tool cannot support study planning.
Parhai Plan's chosen focus is a single exam-season flow: enter assessment dates
and availability, get a suggested schedule, work through blocks with a timer,
and review logged study time. A general-purpose setup may suit you better if it
already fits the way you study.

## Planner assumptions

- Study blocks are generated in 30-minute increments.
- The schedule uses the dates, difficulty, estimated study need, daily hours,
  study window, free weekdays, and blocked times entered by the user.
- Upcoming assessments and higher difficulty affect how remaining study blocks
  are distributed. The result is a suggestion, not a guarantee of readiness.
- Prayer times are not fetched automatically. Add prayer, meal, class, or other
  commitments as blocked times yourself.
- Review and adjust the generated plan when your workload or availability
  changes.

## Judge demo workflow

Use a dedicated sandbox account, not a personal account. The demo-data action
replaces planner data for the signed-in account; use it only when that is safe.
If a judge account has not been provided, use a fresh account only if live
signup and email verification are available.

### Core student journey

1. Open the [live app](https://parhaiplan.vercel.app) and sign in to a sandbox
   account. For a new account, complete profile onboarding first.
2. On **Home**, load demo data if the account is disposable, and review upcoming
   assessments, the next exam, and study progress.
3. Open **Plan**. Review subjects and study blocks, then adjust study hours,
   study window, free days, or blocked time to show how the routine responds to a
   student's availability.
4. Open **Calendar** to browse the assessment schedule and upcoming deadlines.
5. Open a scheduled block's timer, or select a custom focus activity. Start,
   pause, and resume a focus session. To demonstrate logging, let a session run
   for at least five minutes, then choose **Finish and log** before the timer
   ends. A linked block is marked complete when its session is logged.
6. Open **Report** to show the newly logged session and updated study summary.
7. Switch between English and Roman Urdu, and try the light/dark theme setting.

### What to explain while presenting

- The planner is a suggestion based on student-entered assessment dates,
  difficulty, preparation needs, availability, and blocked commitments; it is
  not a guarantee of exam readiness.
- The focus timer is connected to the study plan so a completed, logged session
  can update the linked block and appear in reports.
- Planner data belongs to the signed-in account and is also cached locally for
  resilience. Do not use real student records in a public demo.

## Advanced role workflows

These flows need separate sandbox accounts with the matching roles; do not grant
roles to a judge's personal account just for a demo.

### Student and campus reviewer

1. In **Profile**, select a campus from the directory. The production directory
   currently has a small starter set, so use a matching test campus.
2. If the campus is missing, submit a campus request. A reviewer can open
   `/campus/review` and approve or reject requests only when that account has
   reviewer access. Notification delivery depends on production SMTP
   configuration; verify it separately if email delivery is part of the demo.

### Class Representative and classroom

1. Use a test student account to select the same campus and request to join a
   test class, or redeem a valid class invite.
2. Sign in as the CR for that class to review requests and demonstrate classroom
   announcements, resources, events, and threads.
3. Return to the student account to show the classroom experience and
   notifications available to class members.

### Campus Admin and Website Admin

- Campus Admin access is limited to assigned campuses and is intended for CR
  access management—not global site administration.
- Website Admins manage site-wide user and campus roles. The first Website Admin
  must be bootstrapped by a trusted project owner; role assignment is not public
  self-service.
- For the final role hierarchy, use an isolated Supabase test project and
  separate test accounts. The production hierarchy migration is currently
  pending; see [Production readiness](#production-readiness) before planning a
  live role-management demo.

## Tech stack

- React 19, Vite 8, and React Router 7
- Supabase Auth and PostgreSQL with row-level security (RLS)
- Supabase Edge Functions for secure user management and campus-request
  notifications
- Framer Motion, `@doodle-icons/react`, and CSS
- Vercel for the frontend deployment

## Folder structure

```text
public/
  _redirects          SPA fallback for compatible static hosts
  assets/             App icons, logo, manifest, and social preview image
src/
  components/         Shared UI components
  data/               Demo data
  hooks/               Reusable React hooks
  i18n/                English and Roman Urdu translations
  pages/               Home, Profile, Campus, Classroom, About, and planner pages
  styles/              Global and component styles
  utils/               Date, planner, progress, and helper logic
  App.jsx              App routes and top-level behavior
  AppStateContext.jsx  Synced planner state and local cache
  main.jsx             React entry point
```

## Setup

Requirements: Node.js, npm, and a configured Supabase project for account,
profile, campus, and classroom features.

1. Configure `.env.local` with `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`). The publishable key is
   intended for browser use; never put a service-role key in frontend variables.
2. Use a dedicated development Supabase project. Apply the migrations in
   timestamp order and deploy `campus-request-notification` and `manage-users`.
   Configure `SMTP_HOSTNAME`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, and
   `CAMPUS_REQUEST_NOTIFY_EMAIL` as Supabase Edge Function secrets only. Never
   put SMTP credentials or the service-role key in frontend variables. Do not
   push migrations to production unless you intend to deploy them there.
3. Install dependencies from the project root:

   ```sh
   npm install
   ```
4. Start the local development server:

   ```sh
   npm run dev
   ```
5. Open the local URL printed by Vite.

To create and preview a production build:

```sh
npm run build
npm run preview
```

## Live app

[Visit Parhai Plan](https://parhaiplan.vercel.app)

## Production readiness

The frontend is deployed on Vercel. Supabase database migrations and Edge
Functions are deployed separately; a successful Vercel build does not apply
Supabase changes.

At the latest production check (2026-11-30):

- Production migrations are applied through
  `20261130060000_profile_onboarding_website_admins.sql`.
- `20261130070000_role_hierarchy_permissions.sql` is still pending. It changes
  the role hierarchy and makes Website Admins the campus-review authority.
- `campus-request-notification` and `manage-users` are active Edge Functions.
  The required SMTP secret names are configured in Supabase; secret values are
  never stored in this repository.
- A first Website Admin has not yet been bootstrapped. The existing campus
  reviewer is not automatically promoted by the pending migration. A trusted
  project owner must decide which account should be the first Website Admin and
  seed its authenticated user UUID before applying the migration.

Until a Website Admin is seeded and the pending migration is applied and
verified, do not describe production role management as fully deployed. Before
rolling it out, a trusted project owner must seed the first Website Admin and
decide whether the existing campus reviewer should also receive that role. Apply
the role migration only after that access change is intentional, then verify
reviewer and admin workflows with separate accounts. SMTP credentials belong in
Supabase Edge Function secrets, never in this repository or frontend settings.

## Design credits

- Doodle icons and illustrations use [`@doodle-icons/react`](https://www.npmjs.com/package/@doodle-icons/react).
- The interface loads Bricolage Grotesque, DM Sans, Fraunces, and Space Mono from
  Google Fonts.
- App icons, logo, and social preview assets are in `public/assets/`. Add any
  external creator or license attribution here if those assets require it.

## Future improvements

- Optional WhatsApp reminders.
- Import a university timetable.
- Shared study groups.

## Data and privacy

Study data syncs to the signed-in user's Supabase account and is also cached in
this browser for resilience. Profile, campus, class membership, and classroom
content are managed by Supabase under database access policies. Clearing this
browser's site data removes the local cache but does not delete the cloud account
or synced planner data. Account deletion is a separate, permanent action.

## Contact

- Email: [zakiulhassan105@gmail.com](mailto:zakiulhassan105@gmail.com)
- LinkedIn: [linkedin.com/in/zakiuh](https://linkedin.com/in/zakiuh)
- GitHub: [github.com/zakiuhh](https://github.com/zakiuhh)
