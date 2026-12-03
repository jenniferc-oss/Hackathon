/**
 * Works out who should get a quiz: reviewers, approvers and training roles
 * for the document on the QMS Master List, resolved through the Employee
 * Register to people, then to emails via the Directory sheet.
 */

var MASTER_COLUMNS = {
  docId: /^document identifier$/i,
  reviewers: /^reviewers?$/i,
  approvers: /^approvers?$/i,
  training: /teams required training/i
};

/** Master list row for docId as {docId, reviewers, approvers, training, matchedId}. */
function masterListEntry(docId) {
  var values = SpreadsheetApp.openById(cfg('MASTER_LIST_SPREADSHEET_ID'))
    .getSheetByName(CONFIG.MASTER_LIST_SHEET).getDataRange().getDisplayValues();
  var headerRow = -1, col = {};
  for (var r = 0; r < Math.min(values.length, 10) && headerRow < 0; r++) {
    var row = values[r].map(function (h) { return String(h).replace(/\s+/g, ' ').trim(); });
    if (row.some(function (h) { return MASTER_COLUMNS.docId.test(h); })) {
      headerRow = r;
      Object.keys(MASTER_COLUMNS).forEach(function (k) {
        col[k] = -1;
        for (var c = 0; c < row.length; c++) if (MASTER_COLUMNS[k].test(row[c])) { col[k] = c; break; }
      });
    }
  }
  if (headerRow < 0) throw new Error('Could not find the header row on ' + CONFIG.MASTER_LIST_SHEET);

  function lookup(id) {
    for (var i = headerRow + 1; i < values.length; i++) {
      if (String(values[i][col.docId]).trim().toUpperCase() === id.toUpperCase()) {
        return {
          matchedId: id,
          reviewers: col.reviewers >= 0 ? values[i][col.reviewers] : '',
          approvers: col.approvers >= 0 ? values[i][col.approvers] : '',
          training: col.training >= 0 ? values[i][col.training] : ''
        };
      }
    }
    return null;
  }
  return lookup(docId) || (parentProcedureId(docId) ? lookup(parentProcedureId(docId)) : null);
}

function directoryByEmpId() {
  var out = {};
  readObjects(SHEETS.directory).forEach(function (d) {
    out[String(d['Emp ID']).toUpperCase()] = {
      email: String(d.Email || '').trim(),
      verified: /^y/i.test(String(d['Verified (Y/N)'] || '')),
      source: d['Email Source']
    };
  });
  return out;
}

/**
 * Proposed recipient list for the admin to confirm.
 * People from the master list are pre-selected; people named only in the
 * DCR "Training Required" column are listed but not pre-selected.
 */
function previewRecipients(key) {
  requireAdmin();
  var rev = findRevision(key);
  var docId = rev['Document ID'];
  var entry = masterListEntry(docId);
  var warnings = [];
  var sources = [];
  if (!entry) {
    warnings.push(docId + ' is not on the QMS Master List yet. Only the DCR training roles are suggested – add anyone else manually.');
  } else {
    if (entry.matchedId !== docId) warnings.push(docId + ' is not on the QMS Master List yet; using roles from its parent procedure ' + entry.matchedId + '.');
    sources.push({ basis: 'Reviewer', cell: entry.reviewers });
    sources.push({ basis: 'Approver', cell: entry.approvers });
    sources.push({ basis: 'Training', cell: entry.training });
  }
  sources.push({ basis: 'DCR training', cell: rev['DCR Training Required'] });

  var employees = readEmployees();
  var res = resolveRecipients(sources, employees);
  var dir = directoryByEmpId();
  var alreadySent = {};
  readObjects(SHEETS.assignments).forEach(function (a) { if (a.Key === key) alreadySent[String(a['Emp ID']).toUpperCase()] = true; });

  var people = res.people.map(function (p) {
    var d = dir[String(p.employee.id).toUpperCase()] || {};
    var fromMaster = p.bases.some(function (b) { return b !== 'DCR training'; });
    return {
      id: p.employee.id, name: p.employee.name, roleTitle: p.employee.roleTitle,
      bases: p.bases, email: d.email || '', emailVerified: !!d.verified, emailSource: d.source || '',
      selected: (fromMaster || !entry) && !alreadySent[String(p.employee.id).toUpperCase()],
      alreadySent: !!alreadySent[String(p.employee.id).toUpperCase()]
    };
  });
  return {
    masterList: entry, dcrTraining: rev['DCR Training Required'], people: people,
    unresolved: res.unresolved, skipped: res.skipped, warnings: warnings
  };
}
