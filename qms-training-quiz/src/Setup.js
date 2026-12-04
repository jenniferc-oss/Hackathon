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

  // 3. Triggers: hourly scan for new DCR folders, response sync every 2 hours.
  installTriggers();

  audit('setup', '', { tracker: id });
  Logger.log('Tracker: ' + ss2.getUrl());
  Logger.log('Next: deploy the web app (Deploy → New deployment → Web app). The ANTHROPIC_API_KEY script property is optional.');
}

function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === 'scanInImplementation' || fn === 'syncResponses') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('scanInImplementation').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('syncResponses').timeBased().everyHours(2).create();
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
