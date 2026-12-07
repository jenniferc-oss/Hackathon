# QMS Training Quiz

A Google Apps Script app for the Quality team. When a DCR folder lands in the **In Implementation** folder, it finds each new **major** revision of a quality procedure or work instruction, asks an admin how many questions to write, drafts a quiz about **what changed since the last major revision** (with Claude, for free through a chat, or by hand), builds a Google Form, sends it to everyone who reviews, approves or needs training on that document, and tracks completion on a dashboard. A training is overdue 15 calendar days after it was sent, and admins can override a status with a comment for exceptions.

It supplements the existing read-and-understand training. It does not replace the training record.

## How it works

```
In Implementation folder ──hourly scan──▶ DCR "(Implementation)" doc, Section 1 table
                                            │  keep: QM-###, QP-###, QP-###-##-W, xxx-?WI-###
                                            │  major revisions only (3, 01 — not 2.1)
                                            │  skip: forms/templates/logs, obsoletions
                                            ▼
                    QMS folder: find "<Doc> Rev <new>" and the last major "OBSOLETE-<Doc> Rev <n>"
                                            │  paragraph diff → suggested question count
                                            ▼
          Admin email + web app: choose number of questions ──▶ draft questions (3 ways, below)
                                            │  admin edits / adds / removes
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
| Log every quiz attempt, roll up scores | 2-hourly trigger and dashboard refresh | `src/Distribute.js` |
| Dashboard, status overrides and comments, reminders | **admin** | `src/Distribute.js`, web app |

### Three ways to draft the questions

Each revision card in the web app has three buttons:

| Button | What it does | Needs |
|---|---|---|
| **Copy prompt for Claude chat** (default) | Builds the full prompt (instructions, DCR summary, paragraph diff against the last major revision, and the new revision text). You copy it into a new chat at claude.ai, then paste Claude's reply back and click **Import questions**. The reply is checked before it's saved. | Any Claude account (counts toward your normal chat usage). No API key. |
| **Write questions myself** | Opens an empty question editor. Use **+ Add question** to build the quiz by hand. | Nothing |
| **Generate with Claude API** | Sends the same prompt straight to the Claude API and fills in the editor. The button is greyed out ("not connected") until the `ANTHROPIC_API_KEY` script property is set. | An Anthropic API key (pay per use) |

Whichever button you use, the questions land in the same editor. You can edit, add or remove questions before **Approve & create form**.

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
- **Assignments**: one row per person per quiz, with sent date, due date (sent + 15 days), attempt count, best score, whether they passed, and any admin status override and comment.
- **Attempts**: one row per form submission, with attempt number, timestamp, score and pass/fail. Rows are only ever added, never changed.
- **Audit Log**: who generated, edited, created, sent, skipped, reminded or changed a status (old and new value plus the comment), and when.

### Recipients

For the document's row on the master list, the app combines **Reviewers**, **Approvers** and **Teams Required Training**. Each entry is resolved against the Employee Register:

- Emp IDs (`RQC-002`, `CTO`, `ENG-INT-001`)
- team names (`RQC Team`, `ENG`, `SLS and CSM Teams`, `PRD and MFG Teams`, `QA`, `QC`, `Robot Builders`/`RBs`, `Interns`, `Trexo Team`)
- `except …` clauses (`Trexo Team except Finance`, `… except SCM-004, MFG-003`)
- role titles (`Production Manager`) and department names

Emails are always generated from the Employee Register name as `[first name][first initial of last name]@trexorobotics.com`, in lower case with accents and punctuation removed. For example, "Jane Q Doe" becomes `janed@…`. People added by hand on the send screen keep the email you type.

Inactive people and vacant positions (name `-`) are skipped and listed. Anything the app can't match, such as `Importer` or `Distributor`, is shown to the admin to handle by hand. If a document isn't on the master list yet (a new initial release, for example), the app uses its parent procedure's row (`QP-758-11-W` → `QP-758`) and says so. People named only in the DCR's own "Training Required" column are listed but not pre-selected.

Team name mappings are in `DEFAULT_TEAM_ALIASES` in `src/Logic.js`. Edit them if a team means something different from what is assumed there.

### Status rules (dashboard)

Only major revisions get a quiz. A major revision has no decimal (`3`, `01`). Minor revisions (`2.1`) are ignored, and so is `2.0`, because it is written as [major].[minor]. The quiz compares the new revision with the **last major revision**, so changes made in any minor revisions in between are included. For example, 2 → 2.1 → 3 compares Rev 3 against Rev 2, not 2.1. The app finds the highest major revision below the new one under the QMS folder, including `OBSOLETE-` copies. The admin card shows which revision was used. If that revision can't be found, the card says so. An admin can then paste the right file ID; minor-revision files are rejected there.

The pass mark is **100%**. Retakes are unlimited, and every submission is logged on the Attempts tab and shown under each person on the dashboard.

- **Completed**: passed with 100% on any attempt
- **In progress**: sent, no attempt yet, on or before the due date
- **In progress (not yet passed)**: attempted but not yet at 100%, on or before the due date
- **Overdue**: not passed and today is after the due date (sent date + 15 calendar days, weekends included)

**Admin overrides.** Click **Edit** on any dashboard row to:
- set **Completed (manual)**, **Exempt**, **Extended**, **In progress** or **Overdue**
- change the due date
- add a comment

A comment is required whenever the status or due date is changed by hand. Comments show on the dashboard. Every change is written to the Audit Log with the old and new values. **Extended** uses the new due date and still turns Overdue if that date passes. Pick **Automatic** to go back to status from quiz results.

## Setup

You need a Google Workspace account with edit access to the Training Forms folder and view access to the QMS folders and the master list. An Anthropic API key is optional (see step 4).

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
3. **Run `setup()`** from the editor and approve the permissions prompt. It creates the tracker in the Training Forms folder, makes you the admin and installs the hourly and 2-hourly triggers.
4. *(Optional)* **Connect the Claude API.** Go to Project Settings → Script properties → add `ANTHROPIC_API_KEY`. This turns on the **Generate with Claude API** button. Without it, use **Copy prompt for Claude chat** or **Write questions myself**.
5. **Deploy the web app.** Go to Deploy → New deployment → Web app, set Execute as **Me** and Who has access **Anyone within your domain**. Share the URL with the Quality team.
6. *(Optional)* Set more script properties:
   - `ADMIN_EMAILS`: comma-separated list of admins
   - `DASHBOARD_VIEWERS`: limits who can see the dashboard
   - `PASS_PERCENT` (default 100)
   - `TRAINING_WINDOW_DAYS` (default 15)
   - `EMAIL_DOMAIN` (default `trexorobotics.com`)

Emails go out from the account that deployed the web app, through MailApp. Workspace accounts can send 1,500 a day.

## Version history

See [CHANGELOG.md](CHANGELOG.md) or the **Version history** tab in the web app.

## Development

```bash
cd qms-training-quiz && npm test
```

```bash
cd qms-training-quiz && npm run check
```

`src/Logic.js` holds everything that doesn't need Google services: DCR table parsing, document ID rules, paragraph diff, due dates and status, email generation, role-register resolution and question validation. It's unit-tested in Node. `npm run check` parses every Apps Script file and checks for duplicate global function names.

## Data handling

- Only the **procedure text**, the DCR summary of changes and the paragraph diff go into the prompt, whether you copy it into a Claude chat or the API sends it (`claude-opus-5-5`, Messages API, structured JSON output). Staff names, emails and scores are never included.
- With the copy/paste option, use your Trexo Claude account, and paste only the generated prompt and Claude's reply.
- Controlled procedures and work instructions must not contain patient-identifiable information. Don't point this tool at documents that contain patient data or device gait/walking data.
- `.docx` and PDF revisions are converted in a temporary copy in the deployer's My Drive. The copy is deleted right after the text is read. Nothing is created in the QMS folders.

## Known limits / assumptions

- The Implementation doc must contain the standard Section 1 table (header cell "Document Number and Title"). If the table is missing, that DCR is ignored.
- The new revision must already be released under the QMS folder with `Rev <n>` in its title. Until it is, the revision shows **Needs attention** and is retried every hour. Admins can also paste file IDs.
- PDF-only revisions are read through Drive's PDF→Doc conversion. Scanned PDFs give poor text, so check the questions.
- The time zone is set to `America/Toronto` in `appsscript.json`. Change it if needed, because it affects due dates.
- Respondents are matched to assignments by the verified email on their form response. People who answer from a different account won't be matched.
