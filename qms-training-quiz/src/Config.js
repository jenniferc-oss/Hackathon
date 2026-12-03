/**
 * Configuration.
 *
 * Drive folder and spreadsheet IDs are deliberately NOT stored in this repo.
 * Put them in src/LocalConfig.js (git-ignored; copy config/LocalConfig.example.js)
 * or in Script Properties with the same names. Lookup order for every key:
 *   Script Properties  >  LOCAL_CONFIG (src/LocalConfig.js)  >  CONFIG below.
 * The Claude API key lives only in Script Properties.
 */
var CONFIG = {
  /** Folder that DCR folders are moved into once they enter implementation. */
  IN_IMPLEMENTATION_FOLDER_ID: '',

  /** Released QMS documents (current + OBSOLETE revisions live under here). */
  QMS_RELEASED_FOLDER_ID: '',

  /** Where generated training Google Forms are saved. */
  TRAINING_FORMS_FOLDER_ID: '',

  /** QP-424-02-T Documents Master List (Employee Register + QMS-Master List tabs). Read-only. */
  MASTER_LIST_SPREADSHEET_ID: '',
  MASTER_LIST_SHEET: '1. QMS-Master List',
  EMPLOYEE_REGISTER_SHEET: 'Employee Register',

  /**
   * Admins: may approve question counts, publish forms and send emails.
   * Everyone else in the domain who opens the web app sees the dashboard only.
   * Set the ADMIN_EMAILS script property (comma-separated) to override.
   */
  ADMIN_EMAILS: [],

  /**
   * Who may open the dashboard. Empty = anyone signed in to the domain who can
   * reach the web app. Set DASHBOARD_VIEWERS (comma-separated emails) to limit it
   * to the Quality team. Admins can always view.
   */
  DASHBOARD_VIEWERS: [],

  /** Business days allowed before a training is shown as overdue. */
  TRAINING_WINDOW_BUSINESS_DAYS: 15,

  /** Minimum quiz score (percent) that counts as completed. */
  PASS_PERCENT: 80,

  /** Choices offered to the admin for "how many questions?". */
  QUESTION_COUNT_OPTIONS: [3, 5, 8, 10, 12, 15],

  /** Claude model used to write questions. */
  CLAUDE_MODEL: 'claude-opus-5-5',
  CLAUDE_EFFORT: 'medium',

  /**
   * Fallback for staff emails when the Directory sheet has none: pattern built
   * from the Employee Register name. Suggestions are marked "Unverified" and
   * must be confirmed in the Directory sheet before they are trusted.
   * Placeholders: {first} {last} {firstInitial} {lastInitial}. Leave '' to disable.
   */
  EMAIL_PATTERN: '',

  /** Name of the tracker spreadsheet created by setup(). */
  TRACKER_NAME: 'QMS Training Quiz Tracker'
};

/** Script-property overrides so config can change without editing code. */
function cfg(key) {
  var props = PropertiesService.getScriptProperties();
  var v = props.getProperty(key);
  if (v === null || v === undefined || v === '') {
    var local = (typeof LOCAL_CONFIG !== 'undefined' && LOCAL_CONFIG) ? LOCAL_CONFIG[key] : undefined;
    var val = (local !== undefined && local !== '') ? local : CONFIG[key];
    if (/_ID$/.test(key) && !val) throw new Error(key + ' is not set. Add it to src/LocalConfig.js or Script Properties.');
    return val;
  }
  if (Array.isArray(CONFIG[key])) return v.split(',').map(function (s) { return s.trim(); }).filter(String);
  if (typeof CONFIG[key] === 'number') return Number(v);
  return v;
}

function adminEmails() {
  return cfg('ADMIN_EMAILS').map(function (e) { return String(e).toLowerCase(); });
}

function isAdmin(email) {
  return !!email && adminEmails().indexOf(String(email).toLowerCase()) >= 0;
}

function canViewDashboard(email) {
  if (isAdmin(email)) return true;
  var viewers = cfg('DASHBOARD_VIEWERS').map(function (e) { return String(e).toLowerCase(); });
  return viewers.length === 0 || (!!email && viewers.indexOf(String(email).toLowerCase()) >= 0);
}

function requireAdmin() {
  var email = Session.getActiveUser().getEmail();
  if (!isAdmin(email)) throw new Error('Only QMS training administrators can do this.');
  return email;
}
