# Online Test Management System

Full-stack MERN-style app: **React + Vite (JavaScript)** frontend, **Node/Express + MongoDB** backend.

## Features implemented

- **Signup** (name, email, mobile, password ≥8 chars, school, state, district — all required)
- **Signin** with mobile OR email + password
- **JWT auth**, session login/logout timestamps stored on the user record
- **15-minute idle auto-logout** (tracked client-side across mouse/keyboard/scroll/touch activity)
- **Subject → Chapter selection**, chapter dropdown only enabled once a subject is chosen
- **50 random questions per chapter**, uniquely shuffled per student per attempt (Fisher-Yates), options also shuffled
- Answering a question changes its background/nav color; answers can be changed any number of times before finishing
- **Finished chapters marked in a distinct color** (green = passed, orange = reappear/below 30, grey = unattended)
- **Full Subject test** (100 random questions) unlocks only after all chapters in that subject are passed
- Must answer all questions before **Finish** is allowed
- **Result page**: correct answers highlighted blue, wrong answers highlighted orange, marks shown (1 mark/question), downloadable report
- **Reappear rule**: chapter score below 30 ⇒ status `reappear`, chapter shown as "Unattended" until retaken
- **Admin**: bulk question upload from `.xlsx`/`.csv` using a fixed template (downloadable from the Upload page), question bank management
- **Admin reports**: filter by student, subject, chapter, and day/week/month/custom date range, with **CSV and PDF export**
- Logout button on the right side of the navbar

## Project structure

```
test-management-system/
  backend/     Express + MongoDB API
  frontend/    React + Vite client
```

## Backend setup

```bash
cd backend
cp .env.example .env     # edit MONGO_URI / JWT_SECRET as needed
npm install
npm run dev               # or: npm start
node seedAdmin.js         # creates admin@testsystem.com / Admin@1234 (change password after first login)
```

Requires a running MongoDB instance (local `mongod` or MongoDB Atlas — just update `MONGO_URI`).

## Frontend setup

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:5000` (see `vite.config.js`). Visit `http://localhost:5173`.

## Question upload template

Columns (header row required), also downloadable from the Admin → Upload Questions page:

```
subject,chapter,questionText,optionA,optionB,optionC,optionD,correctOption,difficulty
```

`correctOption` must be `A`, `B`, `C`, or `D`. `difficulty` is optional (`Easy`/`Medium`/`Hard`, defaults to `Medium`).

## Data model (MongoDB collections)

- **users** — student/admin accounts, login/logout timestamps, per-subject completed-chapter progress
- **questions** — question bank, indexed by subject + chapter
- **testresults** — every test attempt: full question/answer breakdown, score, correct/wrong/unattempted counts, pass/reappear status, timestamps

## Key business rules

- 1 mark per question, 50 questions per chapter test, 100 for full-subject test
- Score < 30 on a chapter test ⇒ `status: "reappear"`, chapter must be retaken and does not count as completed
- Full Subject test only unlocks once every chapter in that subject has been passed
- Every question set is freshly randomized per attempt via Fisher-Yates shuffle, so no two students (or attempts) see the same order/set

## Notes / next steps if deploying

- Set a strong `JWT_SECRET` and shorten/lengthen `JWT_EXPIRES_IN` to match your idle-timeout policy (align server token expiry with the 15-min client idle timer, or add a refresh-token flow if you want longer-lived sessions with the same idle behavior)
- Put the backend behind HTTPS and set `CLIENT_URL` correctly for CORS in production
- Consider adding email/mobile OTP verification on signup if needed
