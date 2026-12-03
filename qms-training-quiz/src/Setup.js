/**
 * One-time setup. Run setup() from the Apps Script editor as the QMS training
 * administrator. It is safe to run again.
 */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var me = Session.getActiveUser().getEmail();

  // 1. Tracker spreadsheet, saved next to the training forms.
  var id = props.getProperty('TRACKER_SPREADSHEET_ID');
  if (!id) {
    var ss = SpreadsheetApp.create(CONFIG.TRACKER_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(cfg('TRAINING_FORMS_FOLDER_ID')));
    props.setProperty('TRACKER_SPREADSHEET_ID', ss.getId());
    id = ss.getId();
  }
  Object.keys(SHEETS).forEach(function (k) { sheet(SHEETS[k]); });
  var ss2 = trackerSpreadsheet();
  var blank = ss2.getSheetByName('Sheet1');
  if (blank && ss2.getSheets().length > 1) ss2.deleteSheet(blank);

  // 2. Admin list defaults to whoever ran setup.
  if (!props.getProperty('ADMIN_EMAILS') && !cfg('ADMIN_EMAILS').length && me) {
    props.setProperty('ADMIN_EMAILS', me);
  }

  // 3. Staff directory (emails are not in the Employee Register).
  refreshDirectory();

  // 4. Triggers: hourly scan for new DCR folders, response sync every 2 hours.
  installTriggers();

  audit('setup', '', { tracker: id });
  Logger.log('Tracker: ' + ss2.getUrl());
  Logger.log('Next: set the ANTHROPIC_API_KEY script property, check the Directory sheet, then deploy the web app.');
}

function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === 'scanInImplementation' || fn === 'syncResponses') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('scanInImplementation').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('syncResponses').timeBased().everyHours(2).create();
}

/**
 * Adds any Employee Register people missing from the Directory sheet and
 * suggests an email for them. Existing rows (and any emails you typed) are kept.
 *
 * Email sources, in order:
 *   1. Drive sharing on the released QMS folder (display name -> email) – "Drive sharing"
 *   2. CONFIG.EMAIL_PATTERN – "Pattern (unverified)"
 * Nothing is marked Verified automatically; confirm each row once.
 */
function refreshDirectory() {
  var employees = readEmployees();
  var existing = {};
  readObjects(SHEETS.directory).forEach(function (d) { existing[String(d['Emp ID']).toUpperCase()] = d; });
  var byName = driveSharingDirectory();
  var pattern = cfg('EMAIL_PATTERN');

  employees.forEach(function (e) {
    if (!isAssignable(e)) return;
    var row = existing[String(e.id).toUpperCase()];
    if (row && row.Email) return;
    var email = '', source = '';
    var hit = byName[String(e.name).trim().toLowerCase()];
    if (hit) { email = hit; source = 'Drive sharing'; }
    else if (pattern) { email = emailFromPattern(e.name, pattern); source = email ? 'Pattern (unverified)' : ''; }
    if (row) {
      updateObject(SHEETS.directory, row._row, { 'Full Name': e.name, Email: email, 'Email Source': source });
    } else {
      appendObject(SHEETS.directory, { 'Emp ID': e.id, 'Full Name': e.name, Email: email, 'Email Source': source, 'Verified (Y/N)': 'N' });
    }
  });
}

/** Map of lower-cased display name -> email, from who the QMS folder is shared with. */
function driveSharingDirectory() {
  var out = {};
  try {
    var token;
    do {
      var res = Drive.Permissions.list(cfg('QMS_RELEASED_FOLDER_ID'), {
        supportsAllDrives: true, pageToken: token,
        fields: 'nextPageToken, permissions(type, emailAddress, displayName)'
      });
      (res.permissions || []).forEach(function (p) {
        if (p.type === 'user' && p.emailAddress && p.displayName) out[p.displayName.trim().toLowerCase()] = p.emailAddress;
      });
      token = res.nextPageToken;
    } while (token);
  } catch (err) {
    Logger.log('Could not read folder sharing for email lookup: ' + err);
  }
  return out;
}

/** Employee Register rows as {id, roleTitle, department, name, status}. */
function readEmployees() {
  var sh = SpreadsheetApp.openById(cfg('MASTER_LIST_SPREADSHEET_ID')).getSheetByName(CONFIG.EMPLOYEE_REGISTER_SHEET);
  var values = sh.getDataRange().getDisplayValues();
  var header = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  function col(re) { for (var i = 0; i < header.length; i++) if (re.test(header[i])) return i; return -1; }
  var c = { id: col(/emp id/), role: col(/role/), dept: col(/department/), name: col(/name/), status: col(/status/) };
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var id = String(values[r][c.id] || '').trim();
    if (!id) continue;
    out.push({
      id: id,
      roleTitle: String(values[r][c.role] || '').trim(),
      department: String(values[r][c.dept] || '').trim(),
      name: String(values[r][c.name] || '').trim(),
      status: String(values[r][c.status] || '').trim()
    });
  }
  return out;
}
