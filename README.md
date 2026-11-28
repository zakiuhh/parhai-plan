<div align="center">
  <img src="public/assets/icon-192.png" alt="Parhai Plan logo" width="128" />
  <h1>Parhai Plan</h1>
  <p><strong>Paper aa raha hai, plan bana lo.</strong></p>
</div>

Parhai Plan is a study planner for Pakistani university students. Organize exam
and assessment dates, build a realistic study routine, focus in short sessions,
and keep track of the work you have done.

## Features

- **Home dashboard:** See upcoming papers, study progress, and your next exam.
- **Study plan:** Set daily study hours and blocked times, then build a day-by-day
  plan around your availability.
- **Calendar:** Add and review exams, quizzes, assignments, vivas, and other
  assessments by date.
- **Focus timer:** Run focus and break sessions, choose an activity, and record
  completed study time.
- **Study reports:** Review study time, streaks, activity breakdowns, trends,
  and logged sessions.
- **Personalization:** Switch between English and Roman Urdu, and choose a light
  or dark theme.
- **Demo data:** Explore the planner with sample study data.

## Data and privacy

Study data and preferences are saved in your browser's local storage. The app
works without an account or a server-side database. Clearing this browser's
site data will remove the saved information.

## Tech stack

- React 19
- Vite 8
- React Router 7
- Framer Motion
- CSS

## Getting started

You will need Node.js and npm installed.

```sh
npm install
npm run dev
```

Vite prints the local development URL in the terminal after the server starts.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Create a production build in `dist/`. |
| `npm run preview` | Serve the production build locally. Run `npm run build` first. |

## Production build

```sh
npm run build
npm run preview
```

## Deployment

The project includes a Vercel rewrite in `vercel.json` and an SPA fallback in
`public/_redirects` for static hosts that support that file. Configure your
hosting provider to serve the generated `dist/` directory.

## Problem validation

- TODO: Add real, permissioned student interview findings.
- TODO: Add real validation data and explain how it was collected.
