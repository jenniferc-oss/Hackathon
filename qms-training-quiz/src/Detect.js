/**
 * Watches the "In Implementation" folder. Runs hourly from a trigger.
 *
 * For every DCR folder it reads the Implementation doc's Section 1
 * "Document Change Details" table, keeps rows that are quality procedures or
 * work instructions with a new revision, and queues each one for the admin
 * to choose how many questions to generate.
 */
function scanInImplementation() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var known = {};
    readObjects(SHEETS.revisions).forEach(function (r) { known[r.Key] = r; });
    var added = [];

    var parent = DriveApp.getFolderById(cfg('IN_IMPLEMENTATION_FOLDER_ID'));
    var folders = parent.getFolders();
    while (folders.hasNext()) {
      var folder = folders.next();
      var dcr = dcrNumberFromName(folder.getName());
      if (!dcr) continue;
      var doc = findImplementationDoc(folder);
      if (!doc) continue;
      var changes = readDcrChanges(doc.getId());
      selectTrainableChanges(changes).forEach(function (c) {
        var key = revisionKey(dcr, c.docId, c.newRev);
        if (known[key]) return;
        var row = buildRevisionRow(key, dcr, folder.getId(), doc.getId(), c);
        appendObject(SHEETS.revisions, row);
        known[key] = row;
        added.push(row);
      });
    }

    retryNeedsAttention();

    if (added.length) {
      audit('detected', '', added.map(function (r) { return r.Key; }));
      notifyAdminsOfNewRevisions(added);
    }
  } finally {
    lock.releaseLock();
  }
}

/** The DCR's Implementation Google Doc (falls back to any Google Doc named like the DCR). */
function findImplementationDoc(folder) {
  var docs = folder.getFilesByType(MimeType.GOOGLE_DOCS);
  var fallback = null;
  while (docs.hasNext()) {
    var f = docs.next();
    if (/\(implementation\)/i.test(f.getName())) return f;
    if (!fallback && /^DCR-/i.test(f.getName())) fallback = f;
  }
  return fallback;
}

/** Reads every table in the doc and returns the parsed Document Change Details rows. */
function readDcrChanges(docId) {
  var body = DocumentApp.openById(docId).getBody();
  var tables = body.getTables();
  for (var t = 0; t < tables.length; t++) {
    var table = tables[t];
    var rows = [];
    for (var r = 0; r < table.getNumRows(); r++) {
      var row = table.getRow(r);
      var cells = [];
      for (var c = 0; c < row.getNumCells(); c++) cells.push(row.getCell(c).getText());
      rows.push(cells);
    }
    var parsed = parseDcrChangeTable(rows);
    if (parsed) return parsed;
  }
  return [];
}

function buildRevisionRow(key, dcr, folderId, docId, c) {
  var row = {
    Key: key, DCR: dcr, 'DCR Folder ID': folderId, 'Implementation Doc ID': docId,
    'Document ID': c.docId, Title: c.docTitle, 'Old Rev': c.oldRev, 'New Rev': c.newRev,
    'Type of Change': c.changeType, 'Summary of Changes': c.summary,
    'DCR Training Required': c.trainingRequired, 'Type of Training': c.trainingType,
    'Detected At': new Date()
  };
  Object.assign(row, locateAndMeasure(c));
  return row;
}

/**
 * Finds the new/old files and measures the change so the admin gets a
 * suggested question count. Returns the columns to set.
 */
function locateAndMeasure(c) {
  var out = { Status: STATUS.AWAITING_COUNT, Notes: '' };
  var initial = !normalizeRev(c.oldRev);
  try {
    var loc = locateRevisionFiles(c);
    if (!loc.newFile) {
      out.Status = STATUS.NEEDS_ATTENTION;
      out.Notes = 'Rev ' + c.newRev + ' of ' + c.docId + ' not found under the QMS folder yet (will retry hourly).';
      return out;
    }
    out['New File ID'] = loc.newFile.id;
    if (loc.oldFile) { out['Old File ID'] = loc.oldFile.id; out['Compared Rev'] = loc.comparedRev; }
    var newParas = splitParagraphs(fileText(loc.newFile.id));
    var stats;
    if (loc.oldFile) {
      stats = diffStats(diffParagraphs(splitParagraphs(fileText(loc.oldFile.id)), newParas));
      var dcrOld = normalizeRev(c.oldRev);
      if (dcrOld && Number(loc.comparedRev) < Math.floor(Number(dcrOld))) {
        out.Notes = 'Rev ' + Math.floor(Number(dcrOld)) + ' was not found on Drive, so this compares against older Rev ' + loc.comparedRev +
          ' and may ask about changes already trained. Link the right file if needed.';
      } else if (dcrOld && dcrOld !== loc.comparedRev) {
        out.Notes = 'Compared against Rev ' + loc.comparedRev + ' (last major revision), so changes made in minor revisions since then (DCR old rev ' + c.oldRev + ') are included.';
      }
    } else {
      stats = { added: newParas.length, removed: 0, unchanged: 0 };
      out.Notes = initial
        ? 'Initial release – questions will cover the whole document.'
        : 'Last major revision' + (loc.comparedRev ? ' (Rev ' + loc.comparedRev + ')' : '') + ' not found – questions will cover the whole new revision unless an admin links the old file.';
    }
    out['Diff Stats'] = JSON.stringify(stats);
    out['Suggested Questions'] = suggestQuestionCount(stats, !loc.oldFile);
  } catch (err) {
    out.Status = STATUS.NEEDS_ATTENTION;
    out.Notes = 'Could not read revision files: ' + err.message;
  }
  return out;
}

function retryNeedsAttention() {
  readObjects(SHEETS.revisions).forEach(function (r) {
    if (r.Status !== STATUS.NEEDS_ATTENTION || r['New File ID']) return;
    var changes = locateAndMeasure({ docId: r['Document ID'], oldRev: String(r['Old Rev']), newRev: String(r['New Rev']) });
    if (changes.Status !== STATUS.NEEDS_ATTENTION) updateObject(SHEETS.revisions, r._row, changes);
  });
}

function notifyAdminsOfNewRevisions(rows) {
  var url = ScriptApp.getService().getUrl() || '(deploy the web app to get a link)';
  var lines = rows.map(function (r) {
    return '• ' + r.DCR + ' – ' + r['Document ID'] + ' Rev ' + r['New Rev'] + ' (' + (r.Title || '') + ')' +
      (r.Status === STATUS.NEEDS_ATTENTION ? ' – needs attention: ' + r.Notes : ' – suggested ' + r['Suggested Questions'] + ' questions');
  });
  var body = 'New QMS revisions entered implementation and are waiting for you to choose how many training questions to generate:\n\n' +
    lines.join('\n') + '\n\nOpen the QMS Training Quiz app: ' + url;
  adminEmails().forEach(function (to) {
    MailApp.sendEmail(to, 'QMS training quiz: ' + rows.length + ' new revision(s) to review', body);
  });
}
