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

- [The problem and who faces it](#the-problem-and-who-faces-it)
- [Student feedback](#student-feedback)
- [Features](#features)
- [Why not just Notion or Google Calendar?](#why-not-just-notion-or-google-calendar)
- [Planner assumptions](#planner-assumptions)
- [Demo steps for judges](#demo-steps-for-judges)
- [Tech stack](#tech-stack)
- [Folder structure](#folder-structure)
- [Setup](#setup)
- [Live app](#live-app)
- [Design credits](#design-credits)
- [Future improvements](#future-improvements)
- [Data and privacy](#data-and-privacy)
- [Contact](#contact)

## The problem and who faces it

During exam season, students have to keep dates, revision, classes, and everyday
commitments in view at once. Parhai Plan explores a focused way to bring exam
dates, a day-by-day study plan, a focus timer, and progress reports into one
workflow. It is built with Pakistani university students in mind. This is the
problem the project is designed to address, not a claim that it has been
validated by student research yet.

## Student feedback

> **TODO:** Replace this placeholder with real student feedback before
> presenting research results. Add permissioned quotes, the honest number of
> students who gave feedback, when and how it was collected, and what changed in
> the product as a result. Do not invent quotes or counts.

## Features

- **Home dashboard:** Review upcoming papers, study progress, and the next exam.
- **Study plan:** Set daily study hours, a study window, free days, and blocked
time, then generate a day-by-day plan.
- **Calendar:** Add and review exams, quizzes, assignments, vivas, and other
assessments by date.
- **Focus timer:** Start a focus session from a scheduled block or use a custom
activity. Break sessions include activities such as Chai, stretching, and
walking.
- **Study reports:** Review logged study time, streaks, activity breakdowns,
trends, and sessions.
- **Personalization:** Use English or Roman Urdu, and switch between light and
  dark themes.
- **Account and profile:** Sign in, maintain personal and institutional contact
  details, and sync planner data across devices.
- **Campus directory:** Choose a university campus, request a missing campus,
  and track submitted campus requests.
- **Classes and roles:** Join classes with invite codes. Class Representatives
  can review join requests and manage classroom content. Campus Admin access is
  scoped to assigned campuses; Website Admins have site-wide administration tools.
- **Classrooms:** Share class announcements, documents, and events, and use
  discussion threads with notifications for classroom activity.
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

## Demo steps for judges

1. Start from a fresh test account if possible. On **Home**, select **Load demo data / Demo data load karo**. If confirmation appears, note that loading demo data replaces the planner data for the signed-in account.
2. Explore the **Home** dashboard to see the sample papers, next exam, and study progress.
3. Open **Calendar**, select a date with an assessment, and browse the month and upcoming assessment list.
4. Open **Plan** and review the generated schedule. Expand availability settings to see the study-hours goal and blocked-time summary.
5. Tick a scheduled study block, then use its timer link to open **Timer** with that block selected.
6. Start the focus timer and pause/resume it to try the controls. For a short presentation, choose a custom focus duration longer than five minutes.
7. Let it run for at least five minutes, then choose **Finish and log** before the countdown ends. A linked study block is marked complete when its session is logged.
8. Open **Report** to see the logged session and updated study summary.
9. If time allows, switch the language or theme from the header, then revisit a page to see the preference applied.
10. With the Supabase campus migrations configured, open **Profile** to choose a campus, join a class with an invite code, and explore its classroom. Administrative actions require the matching test role.

## Tech stack

- React 19 and Vite 8
- React Router 7
- Framer Motion
- `@doodle-icons/react`
- CSS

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
2. Apply the database migrations and deploy the `manage-users` Edge Function to
   a dedicated development Supabase project. See
   [`supabase/STAGE_3_SETUP.md`](supabase/STAGE_3_SETUP.md) for role setup and
   development checks. Do not push migrations to production unless you intend
   to deploy them there.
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
