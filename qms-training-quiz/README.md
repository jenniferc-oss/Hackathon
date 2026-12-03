# QMS Training Quiz

A Google Apps Script app for the Quality team. When a DCR folder lands in the **In Implementation** folder, it finds each new quality procedure or work instruction revision, asks an admin how many questions to write, uses Claude to write a quiz about **what changed since the last revision**, builds a Google Form, sends it to everyone who reviews, approves or needs training on that document, and tracks completion on a dashboard (overdue after 15 business days).

It supplements the existing read-and-understand training. It does not replace the training record.

## How it works

```
In Implementation folder ──hourly scan──▶ DCR "(Implementation)" doc, Section 1 table
                                            │  keep: QM-###, QP-###, QP-###-##-W, xxx-?WI-###
                                            │  skip: forms/templates/logs, obsoletions
                                            ▼
                    QMS folder: find "<Doc> Rev <new>" and "OBSOLETE-<Doc> Rev <old>"
                                            │  paragraph diff → suggested question count
                                            ▼
          Admin email + web app: choose number of questions ──▶ Claude writes questions
                                            │  admin edits / removes / regenerates
                                            ▼
               Google Form (quiz, verified emails) saved in the Training Forms folder
                                            │
     Master List (Reviewers, Approvers, Teams Required Training) + Employee Register
                                            │  admin reviews recipients and the exact email
                                            ▼
                         Email sent ──▶ responses synced every 2 h ──▶ Dashboard
```

| Step | Who | Where in the code |
|---|---|---|
| Detect new DCR folders, parse the "Document Change Details" table | hourly trigger | `src/Detect.js` |
| Find the new and previous revision files, convert to text, diff | automatic | `src/Sources.js`, `src/Logic.js` |
| Choose the number of questions, generate, edit | **admin** | `src/Generate.js`, web app |
| Create the Google Form quiz | **admin** clicks "Approve & create" | `src/Forms.js` |
| Work out recipients from the master list | automatic, **admin** confirms | `src/Recipients.js`, `src/Logic.js` |
| Send emails, record assignments | **admin** clicks Send after seeing the exact text | `src/Distribute.js` |
| Sync scores, dashboard, reminders | 2-hourly trigger; reminders are **admin**-triggered | `src/Distribute.js` |

Nothing is emailed to staff until an admin has seen the recipient list and the email text and clicked Send. Every admin action goes to the **Audit Log** tab.

### Data sources (read-only)

| Setting | Used for |
|---|---|
| `IN_IMPLEMENTATION_FOLDER_ID` | The "In Implementation" folder: DCR folders to watch |
| `QMS_RELEASED_FOLDER_ID` | The released QMS folder: new revision and previous (`OBSOLETE-…`) revision files |
| `MASTER_LIST_SPREADSHEET_ID` | QP-424-02-T Documents Master List, tabs **1. QMS-Master List** and **Employee Register**: Reviewers, Approvers, Teams Required Training; Emp ID → person |
| `TRAINING_FORMS_FOLDER_ID` | Where the generated Google Forms and the tracker are saved |

The IDs are kept out of this repository. Put them in `src/LocalConfig.js` (git-ignored; copy `config/LocalConfig.example.js`) or set them as Script Properties.

The app never writes to the master list or the QMS folders. It writes only to its own **QMS Training Quiz Tracker** spreadsheet and the Training Forms folder.

### Tracker spreadsheet tabs

- **Revisions**: one row per DCR, document and new revision, with its status, question JSON and form links.
- **Assignments**: one row per person per quiz, with sent date, due date (15 business days), attempts, best score and whether they passed.
- **Directory**: Emp ID → email. The Employee Register has no email column, so this tab fills that gap (see setup step 5).
- **Holidays**: dates excluded from business-day counts.
- **Audit Log**: who generated, edited, created, sent, skipped or reminded, and when.

### Recipients

For the document's row on the master list, the app combines **Reviewers**, **Approvers** and **Teams Required Training**. Each entry is resolved against the Employee Register:

- Emp IDs (`RQC-002`, `CTO`, `ENG-INT-001`)
- team names (`RQC Team`, `ENG`, `SLS and CSM Teams`, `PRD and MFG Teams`, `QA`, `QC`, `Robot Builders`/`RBs`, `Interns`, `Trexo Team`)
- `except …` clauses (`Trexo Team except Finance`, `… except SCM-004, MFG-003`)
- role titles (`Production Manager`) and department names

Inactive people and vacant positions (name `-`) are skipped and listed. Anything the app can't match, such as `Importer` or `Distributor`, is shown to the admin to handle by hand. If a document isn't on the master list yet (a new initial release, for example), the app uses its parent procedure's row (`QP-758-11-W` → `QP-758`) and says so. People named only in the DCR's own "Training Required" column are listed but not pre-selected.

Team name mappings are in `DEFAULT_TEAM_ALIASES` in `src/Logic.js`. Edit them if a team means something different from what is assumed there.

### Status rules (dashboard)

- **Completed**: best score ≥ pass mark (default 80%)
- **In progress**: sent, not yet passed, 15 or fewer business days since it was sent
- **In progress (below pass mark)**: attempted but not passed, still within the window
- **Overdue**: not passed and more than 15 business days since it was sent. Weekends and dates on the Holidays tab don't count.

## Setup

You need a Google Workspace account with edit access to the Training Forms folder and view access to the QMS folders and the master list. You also need an Anthropic API key.

1. **Create the script project.** Go to [script.google.com](https://script.google.com) and create a new project, or use [clasp](https://github.com/google/clasp):

```bash
npm install -g @google/clasp
```

```bash
clasp login
```

```bash
cd qms-training-quiz && clasp create --type standalone --title "QMS Training Quiz" --rootDir src
```

```bash
clasp push
```

   If you're not using clasp, copy each file from `src/` into the editor and replace `appsscript.json` (Project Settings → "Show appsscript.json").
   Before `clasp push`, copy `config/LocalConfig.example.js` to `src/LocalConfig.js` and fill in the four folder and spreadsheet IDs from their Drive URLs. Or skip the file and add the IDs as Script Properties after step 1.
2. **Enable the Drive API advanced service (v3).** The manifest does this. In the editor, check that Services lists **Drive**.
3. **Run `setup()`** from the editor and approve the permissions prompt. It creates the tracker in the Training Forms folder, makes you the admin, fills the Directory tab and installs the hourly and 2-hourly triggers.
4. **Add the API key.** Go to Project Settings → Script properties → add `ANTHROPIC_API_KEY`.
5. **Check the Directory tab.** Emails are matched by display name from the QMS folder's sharing list. Fill in any blanks, correct any wrong addresses, and set **Verified** to `Y`. Unverified addresses are flagged on the send screen.
6. **Add holidays** to the Holidays tab, for example statutory holidays and the office shutdown.
7. **Deploy the web app.** Go to Deploy → New deployment → Web app, set Execute as **Me** and Who has access **Anyone within your domain**. Share the URL with the Quality team.
8. *(Optional)* Set more script properties:
   - `ADMIN_EMAILS`: comma-separated list of admins
   - `DASHBOARD_VIEWERS`: limits who can see the dashboard
   - `PASS_PERCENT`
   - `TRAINING_WINDOW_BUSINESS_DAYS`
   - `EMAIL_PATTERN`: for example `{first}{lastInitial}@yourdomain.com`. Suggested addresses are always marked unverified.

Emails go out from the account that deployed the web app, through MailApp. Workspace accounts can send 1,500 a day.

## Development

```bash
cd qms-training-quiz && npm test
```

```bash
cd qms-training-quiz && npm run check
```

`src/Logic.js` holds everything that doesn't need Google services: DCR table parsing, document ID rules, paragraph diff, business days, role-register resolution and question validation. It's unit-tested in Node. `npm run check` parses every Apps Script file and checks for duplicate global function names.

## Data handling

- Only the **procedure text**, the DCR summary of changes and the paragraph diff go to the Claude API (`claude-opus-5-5`, Messages API, structured JSON output). Staff names, emails and scores are never sent.
- Controlled procedures and work instructions must not contain patient-identifiable information. Don't point this tool at documents that contain patient data or device gait/walking data.
- `.docx` and PDF revisions are converted in a temporary copy in the deployer's My Drive. The copy is deleted right after the text is read. Nothing is created in the QMS folders.

## Known limits / assumptions

- The Implementation doc must contain the standard Section 1 table (header cell "Document Number and Title"). If the table is missing, that DCR is ignored.
- The new revision must already be released under the QMS folder with `Rev <n>` in its title. Until it is, the revision shows **Needs attention** and is retried every hour. Admins can also paste file IDs.
- PDF-only revisions are read through Drive's PDF→Doc conversion. Scanned PDFs give poor text, so check the questions.
- The time zone is set to `America/Toronto` in `appsscript.json`. Change it if needed, because it affects due dates.
- Respondents are matched to assignments by the verified email on their form response. People who answer from a different account won't be matched.
