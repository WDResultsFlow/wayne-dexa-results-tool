# Wayne DEXA results tool

The technician's results flow as its own web app. It is separate from the public website
(`wayne-dexa`): its own folder, its own repository, its own Vercel project and address.
Nothing links to it and search engines are told to stay out.

## What it does

- **Sign-in for each technician.** Name and passcode. Five wrong tries lock that sign-in for 15 minutes.
  Sessions last 12 hours.
- **Access log.** Every sign-in, refusal, sign-out, record lookup, visit start and finish, and admin change
  is written with the time and the technician.
- **The flow.** The same 11 screens, wording, rules, look and printing as the tested demo.
  A visit starts by typing the patient's record number twice.
- **Saves each visit.** One row per visit: record number, technician, times, the typed scan results,
  every answer, the outcome and plan actions, and the version of the rules that produced them.
  The row is saved as soon as the rules have an outcome and again on Print and Finish.
- **Earlier visits.** When a record number is typed, the start card says how many earlier visits are on file.
- **Physicians' page** at `/admin`: add a technician, set a new passcode, switch a sign-in off.

No patient name, birth date, email or phone is asked for or stored. Bone density is not in this flow.

## Where the data lives

`lib/table.ts` is the only file that knows where rows are kept.

- With `GOOGLE_SERVICE_ACCOUNT_JSON` and `GOOGLE_SHEET_ID` set, rows go to a Google Sheet with three tabs
  that the app creates itself: `Visits`, `Access log`, `Techs`.
- Without them (local work only), rows go to `.data/store.json`.
- To move to the back-end data core later, write one more `Table` there. Nothing else changes.

Passcodes are stored scrambled (scrypt). They cannot be read back from the Sheet.

## Rules for changing this app

- The rules and wording live in `flow-src/wd-engine.js` and `flow-src/screens.dc.html`. Clinical content
  needs sign-off from both physicians. No approved rule or threshold changes without a recorded decision.
- After any change there: `npm run build:flow`, `npm test` (123 checks must pass), then the browser test.
- Work on a branch. Review the diff. Do not push straight to `main`.

## Run it locally

```
npm install
cp .env.example .env.local     # fill in SESSION_SECRET and ADMIN_PASSCODE
npm run build && npm start -- -p 3111
```

Open `http://localhost:3111/admin`, add a test technician, then sign in at `/login`.

Tests:

```
npm test                                   # the 123 rule checks
ADMIN_PASSCODE=... npm run test:e2e        # full browser run against the local copy (needs Python Playwright)
```

## Put it online (one time)

1. Create a private GitHub repository and push this folder.
2. In Vercel, create a **new project** from that repository (not inside the website's project).
3. Create a Google Sheet in the Workspace account that will hold the data. Share it, as Editor, with the
   service account's email. Copy the Sheet id from its address.
4. Set the four environment variables from `.env.example` in the Vercel project.
5. Give it an address (for example a `tool.` address on the domain) and deploy.
6. Open `/admin`, add each technician, and hand each one their passcode.

## Not done yet

- The Google Sheets connection is written but has not been run against a real Sheet.
- Email is off. The Email button is hidden in a live visit.
- Program pages for each action and the protein table are not in the printout.
- Earlier visits are counted on the start card but not yet shown inside the results screens.
- A new visit opens with the same pre-selected booking answers as the demo's "Blank visit". See the open question in the project notes.
