<div align="center">
  <img src="public/assets/icon-192.png" alt="Parhai Plan logo" width="128" />
  <h1>Parhai Plan</h1>
  <p><strong>Paper aa raha hai, plan bana lo.</strong></p>
</div>

Parhai Plan is a study planner for Pakistani university students. It helps turn
exam and assessment dates into a manageable routine, with time for study,
blocked commitments, and breaks.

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
- **Demo data:** Load sample study data to explore the app.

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

1. Start from a fresh browser profile if possible. On **Home**, select **Load demo data / Demo data load karo**. If confirmation appears, note that loading demo data replaces this browser's saved study data.
2. Explore the **Home** dashboard to see the sample papers, next exam, and study progress.
3. Open **Calendar**, select a date with an assessment, and browse the month and upcoming assessment list.
4. Open **Plan** and review the generated schedule. Expand availability settings to see the study-hours goal and blocked-time summary.
5. Tick a scheduled study block, then use its timer link to open **Timer** with that block selected.
6. Start the focus timer and pause/resume it to try the controls. For a short presentation, choose a custom focus duration longer than five minutes.
7. Let it run for at least five minutes, then choose **Finish and log** before the countdown ends. A linked study block is marked complete when its session is logged.
8. Open **Report** to see the logged session and updated study summary.
9. If time allows, switch the language or theme from the header, then revisit a page to see the preference applied.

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
  pages/               Home, About, Plan, Calendar, Timer, and Report pages
  styles/              Global and component styles
  utils/               Date, planner, progress, and helper logic
  App.jsx              App routes and top-level behavior
  AppStateContext.jsx  Browser-persisted app state
  main.jsx             React entry point
```

## Setup

Requirements: Node.js and npm.

1. Install dependencies from the project root:

   ```sh
   npm install
   ```
2. Start the local development server:

   ```sh
   npm run dev
   ```
3. Open the local URL printed by Vite.

To create and preview a production build:

```sh
npm run build
npm run preview
```

## Live app

**TODO:** Add the deployed app URL here when it is available.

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

Study data and preferences are saved in the browser's local storage. The app
works without an account or server-side database. Clearing this browser's site
data removes the saved information.

## Contact

- Email: [zakiulhassan105@gmail.com](mailto:zakiulhassan105@gmail.com)
- LinkedIn: [linkedin.com/in/zakiuh](https://linkedin.com/in/zakiuh)
- GitHub: [github.com/zakiuhh](https://github.com/zakiuhh)
