/**
 * The tracker spreadsheet is this app's own database. The QMS master list is
 * only ever read, never written.
 */

var SHEETS = {
  revisions: {
    name: 'Revisions',
    headers: ['Key', 'DCR', 'DCR Folder ID', 'Implementation Doc ID', 'Document ID', 'Title', 'Old Rev', 'New Rev',
      'Type of Change', 'Summary of Changes', 'DCR Training Required', 'Type of Training', 'Status',
      'Suggested Questions', 'Question Count', 'New File ID', 'Old File ID', 'Diff Stats', 'Questions JSON',
      'Form ID', 'Form URL', 'Form Edit URL', 'Detected At', 'Sent At', 'Notes']
  },
  assignments: {
    name: 'Assignments',
    headers: ['Key', 'DCR', 'Document ID', 'New Rev', 'Emp ID', 'Name', 'Role Title', 'Email', 'Basis',
      'Sent At', 'Due Date', 'Attempts', 'Best Score %', 'Passed', 'Completed At', 'Last Reminder']
  },
  directory: {
    name: 'Directory',
    headers: ['Emp ID', 'Full Name', 'Email', 'Email Source', 'Verified (Y/N)']
  },
  holidays: {
    name: 'Holidays',
    headers: ['Date (YYYY-MM-DD)', 'Holiday']
  },
  log: {
    name: 'Audit Log',
    headers: ['Timestamp', 'User', 'Action', 'Key', 'Details']
  }
};

/** Revision workflow states. */
var STATUS = {
  AWAITING_COUNT: 'Awaiting question count',
  NEEDS_ATTENTION: 'Needs attention',
  DRAFTED: 'Questions drafted',
  FORM_CREATED: 'Form created',
  SENT: 'Sent',
  SKIPPED: 'Skipped'
};

function trackerSpreadsheet() {
  var id = PropertiesService.getScriptProperties().getProperty('TRACKER_SPREADSHEET_ID');
  if (!id) throw new Error('Run setup() first.');
  return SpreadsheetApp.openById(id);
}

function sheet(def) {
  var ss = trackerSpreadsheet();
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Reads a sheet into objects keyed by header, each with a _row (1-based) property. */
function readObjects(def) {
  var sh = sheet(def);
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    if (values[r].every(function (v) { return v === ''; })) continue;
    var o = { _row: r + 1 };
    headers.forEach(function (h, c) { o[h] = values[r][c]; });
    out.push(o);
  }
  return out;
}

function appendObject(def, obj) {
  var sh = sheet(def);
  sh.appendRow(def.headers.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}

function updateObject(def, rowNumber, changes) {
  var sh = sheet(def);
  Object.keys(changes).forEach(function (h) {
    var c = def.headers.indexOf(h);
    if (c < 0) throw new Error('Unknown column ' + h + ' on ' + def.name);
    sh.getRange(rowNumber, c + 1).setValue(changes[h]);
  });
}

function findRevision(key) {
  var rows = readObjects(SHEETS.revisions);
  for (var i = 0; i < rows.length; i++) if (rows[i].Key === key) return rows[i];
  return null;
}

function updateRevision(key, changes) {
  var rev = findRevision(key);
  if (!rev) throw new Error('Unknown revision ' + key);
  updateObject(SHEETS.revisions, rev._row, changes);
}

function holidays() {
  return readObjects(SHEETS.holidays).map(function (h) {
    var d = h['Date (YYYY-MM-DD)'];
    return d instanceof Date ? ymd(d) : String(d).slice(0, 10);
  }).filter(String);
}

function audit(action, key, details) {
  var user = '';
  try { user = Session.getActiveUser().getEmail(); } catch (e) { user = 'system'; }
  appendObject(SHEETS.log, {
    Timestamp: new Date(), User: user || 'system', Action: action, Key: key || '',
    Details: typeof details === 'string' ? details : JSON.stringify(details || {})
  });
}
