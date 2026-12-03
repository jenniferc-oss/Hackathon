/**
 * Pure helper logic for the QMS Training Quiz platform.
 *
 * Nothing in this file touches Google services, so it runs unchanged in
 * Apps Script and in Node (see tests/logic.test.js).
 */

/* ------------------------------------------------------------------ */
/* Document identifiers and revisions                                  */
/* ------------------------------------------------------------------ */

/** Default rule for "quality procedure or work instruction". */
var DEFAULT_TRAINABLE_DOC_PATTERNS = [
  /^QM-\d{3}$/,                 // Quality manual / policy
  /^QP-\d{3}$/,                 // Quality procedure (SOP)
  /^QP-\d{3}-\d{2}-W$/,         // QP work instruction
  /^[A-Z]{2,4}-[A-Z]*WI-\d{3}$/ // Product work instructions, e.g. TPX-PWI-251, TPX-SWI-012
];

/**
 * Pulls the document identifier out of a "Document Number and Title" cell,
 * e.g. "QP-758-11-W - Device History Record Review ..." -> "QP-758-11-W".
 */
function extractDocId(cellText) {
  if (!cellText) return '';
  var m = String(cellText).trim().match(/^([A-Z]{2,4}(?:-[A-Z0-9]+)+)/);
  return m ? m[1] : '';
}

function isTrainableDocId(docId, patterns) {
  var list = patterns || DEFAULT_TRAINABLE_DOC_PATTERNS;
  for (var i = 0; i < list.length; i++) {
    if (list[i].test(docId)) return true;
  }
  return false;
}

/** "01" -> "1", "2.0" -> "2", "1.10" -> "1.1", "N/A (QMS-PRD-099 Rev 4)" -> "". */
function normalizeRev(rev) {
  if (rev === null || rev === undefined) return '';
  var s = String(rev).trim();
  var m = s.match(/^(?:rev\.?\s*)?(\d+(?:\.\d+)?)\b/i);
  if (!m) return '';
  var parts = m[1].split('.');
  var major = String(parseInt(parts[0], 10));
  if (parts.length === 1) return major;
  var minor = parts[1].replace(/0+$/, '');
  return minor ? major + '.' + minor : major;
}

/** Parses "Rev 3", "Rev. 2.1", "R1" out of a file title. Returns normalised rev or ''. */
function revFromTitle(title) {
  var m = String(title || '').match(/\bRev\.?\s*(\d+(?:\.\d+)?)\b/i);
  return m ? normalizeRev(m[1]) : '';
}

/**
 * True when a Drive file title belongs to exactly this document id
 * (QP-758 must not match QP-758-09-W).
 */
function titleMatchesDocId(title, docId) {
  var t = String(title || '').trim().replace(/^OBSOLETE[\s_-]*/i, '');
  if (t.toUpperCase().indexOf(docId.toUpperCase()) !== 0) return false;
  var next = t.charAt(docId.length);
  return next === '' || !/[-A-Za-z0-9]/.test(next) || /^-\s/.test(t.substr(docId.length, 2));
}

function isObsoleteTitle(title) {
  return /^OBSOLETE/i.test(String(title || '').trim());
}

/** Files we never want to treat as the controlled document itself. */
function isExcludedTitle(title) {
  return /\b(draft|tracked changes|training record|redline)\b/i.test(String(title || ''));
}

/* ------------------------------------------------------------------ */
/* DCR "Document Change Details" table                                 */
/* ------------------------------------------------------------------ */

var DCR_COLUMNS = {
  doc: /document number and title/i,
  oldRev: /old rev/i,
  newRev: /new rev/i,
  changeType: /type of change/i,
  summary: /summary of changes/i,
  location: /location for released file/i,
  trainingRequired: /training required/i,
  trainingType: /type of training/i
};

function cleanCell(text) {
  return String(text || '')
    .replace(/\*+/g, '')
    .replace(/\\([\\#&_*])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Takes the rows of a table (array of arrays of strings) and, if it is the
 * DCR Section 1 "Document Change Details" table, returns the parsed rows.
 * Returns null when the table is not that table.
 */
function parseDcrChangeTable(rows) {
  if (!rows || !rows.length) return null;
  var headerIdx = -1;
  for (var r = 0; r < Math.min(rows.length, 3); r++) {
    if (rows[r].some(function (c) { return DCR_COLUMNS.doc.test(cleanCell(c)); })) { headerIdx = r; break; }
  }
  if (headerIdx < 0) return null;
  var header = rows[headerIdx].map(cleanCell);
  var col = {};
  Object.keys(DCR_COLUMNS).forEach(function (key) {
    col[key] = -1;
    for (var c = 0; c < header.length; c++) {
      if (DCR_COLUMNS[key].test(header[c])) { col[key] = c; break; }
    }
  });
  var out = [];
  for (var i = headerIdx + 1; i < rows.length; i++) {
    var row = rows[i].map(cleanCell);
    var get = function (key) { return col[key] >= 0 ? (row[col[key]] || '') : ''; };
    var docCell = get('doc');
    var docId = extractDocId(docCell);
    if (!docId) continue;
    out.push({
      docId: docId,
      docTitle: docCell.replace(docId, '').replace(/^\s*[-–—:]\s*/, '').trim(),
      oldRev: get('oldRev'),
      newRev: get('newRev'),
      changeType: get('changeType'),
      summary: get('summary'),
      location: get('location'),
      trainingRequired: get('trainingRequired'),
      trainingType: get('trainingType')
    });
  }
  return out;
}

/**
 * Major revisions have no decimal ("3", "01"); minor revisions are
 * [major].[minor] ("2.3"). Only major revisions get a training quiz.
 */
function isMajorRevision(rev) {
  var raw = String(rev === null || rev === undefined ? '' : rev).trim();
  var n = normalizeRev(raw);
  return n !== '' && !/^(?:rev\.?\s*)?\d+\.\d+/i.test(raw);
}

/**
 * The revision a quiz compares against: the highest major revision below the
 * new one, so changes made in minor revisions since then are included
 * (2 -> 2.1 -> 3 compares 3 against 2).
 * @param {string[]} availableRevs  revisions found on Drive (normalised or raw)
 * @param {string} newRev
 * @param {string=} dcrOldRev  the DCR's "Old Rev"; used when nothing is found on Drive
 * @return {{rev: string, found: boolean}}
 */
function previousMajorRev(availableRevs, newRev, dcrOldRev) {
  var target = Number(normalizeRev(newRev));
  var best = -1;
  (availableRevs || []).forEach(function (r) {
    var n = normalizeRev(r);
    if (!n || !isMajorRevision(r) || n.indexOf('.') >= 0) return;
    var v = Number(n);
    if (v < target && v > best) best = v;
  });
  if (best >= 0) return { rev: String(best), found: true };
  var old = normalizeRev(dcrOldRev);
  if (!old) return { rev: '', found: false };
  var major = Math.floor(Number(old));
  return { rev: major >= 1 && major < target ? String(major) : '', found: false };
}

/** Rows from the DCR table that should get a training quiz: major revisions of procedures / WIs. */
function selectTrainableChanges(changes, patterns) {
  return (changes || []).filter(function (c) {
    if (/obsolet/i.test(c.changeType)) return false;
    if (!isMajorRevision(c.newRev)) return false;
    return isTrainableDocId(c.docId, patterns);
  });
}

function revisionKey(dcr, docId, newRev) {
  return [dcr, docId, normalizeRev(newRev)].join('|');
}

/** "DCR-26-166 QA Release updates" -> "DCR-26-166". */
function dcrNumberFromName(name) {
  var m = String(name || '').match(/\bDCR-\d{2}-\d{2,4}\b/i);
  return m ? m[0].toUpperCase() : '';
}

/* ------------------------------------------------------------------ */
/* Paragraph diff                                                      */
/* ------------------------------------------------------------------ */

function splitParagraphs(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(function (p) { return p.replace(/\s+/g, ' ').trim(); })
    .filter(function (p) { return p.length > 0; });
}

/** Normalised form used for comparison, so whitespace/case-only edits are ignored. */
function paraKey(p) {
  return p.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

/**
 * Line-level LCS diff of two paragraph lists.
 * Returns [{op: 'equal'|'removed'|'added', text}] in document order.
 */
function diffParagraphs(oldParas, newParas) {
  var a = oldParas.map(paraKey);
  var b = newParas.map(paraKey);
  var n = a.length, m = b.length;
  // LCS table, (n+1) x (m+1), stored as flat Uint16/regular array for Apps Script compatibility.
  var w = m + 1;
  var dp = new Array((n + 1) * w);
  for (var k = 0; k < dp.length; k++) dp[k] = 0;
  for (var i = n - 1; i >= 0; i--) {
    for (var j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i] === b[j]
        ? dp[(i + 1) * w + (j + 1)] + 1
        : Math.max(dp[(i + 1) * w + j], dp[i * w + (j + 1)]);
    }
  }
  var out = [];
  i = 0; j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push({ op: 'equal', text: newParas[j] }); i++; j++; }
    else if (dp[(i + 1) * w + j] >= dp[i * w + (j + 1)]) { out.push({ op: 'removed', text: oldParas[i] }); i++; }
    else { out.push({ op: 'added', text: newParas[j] }); j++; }
  }
  while (i < n) { out.push({ op: 'removed', text: oldParas[i++] }); }
  while (j < m) { out.push({ op: 'added', text: newParas[j++] }); }
  return out;
}

/**
 * Renders a diff as compact text for the question-generation prompt:
 * changed hunks with a little surrounding context, "- " for removed and
 * "+ " for added paragraphs.
 */
function formatDiffForPrompt(diff, contextParas) {
  var ctx = contextParas === undefined ? 1 : contextParas;
  var keep = new Array(diff.length);
  for (var i = 0; i < diff.length; i++) {
    if (diff[i].op !== 'equal') {
      for (var d = -ctx; d <= ctx; d++) {
        if (i + d >= 0 && i + d < diff.length) keep[i + d] = true;
      }
    }
  }
  var lines = [];
  var gap = false;
  for (i = 0; i < diff.length; i++) {
    if (!keep[i]) { gap = true; continue; }
    if (gap && lines.length) lines.push('...');
    gap = false;
    var prefix = diff[i].op === 'added' ? '+ ' : diff[i].op === 'removed' ? '- ' : '  ';
    lines.push(prefix + diff[i].text);
  }
  return lines.join('\n');
}

function diffStats(diff) {
  var s = { added: 0, removed: 0, unchanged: 0 };
  diff.forEach(function (d) {
    if (d.op === 'added') s.added++;
    else if (d.op === 'removed') s.removed++;
    else s.unchanged++;
  });
  return s;
}

/** Sensible default for the "how many questions?" prompt. */
function suggestQuestionCount(stats, isInitialRelease) {
  if (isInitialRelease) return 10;
  var changed = stats.added + stats.removed;
  if (changed <= 4) return 3;
  if (changed <= 12) return 5;
  if (changed <= 30) return 8;
  return 10;
}

/* ------------------------------------------------------------------ */
/* Due dates and status                                                */
/* ------------------------------------------------------------------ */

function ymd(date) {
  var y = date.getFullYear();
  var m = ('0' + (date.getMonth() + 1)).slice(-2);
  var d = ('0' + date.getDate()).slice(-2);
  return y + '-' + m + '-' + d;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** start + n calendar days (weekends and holidays count). */
function addDays(start, n) {
  var d = startOfDay(start);
  d.setDate(d.getDate() + n);
  return d;
}

/** Whole calendar days from a to b (negative if b is before a). */
function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
}

/** Statuses an administrator can set by hand for exceptions. */
var STATUS_OVERRIDES = ['Completed (manual)', 'Exempt', 'Extended', 'In progress', 'Overdue'];

/**
 * Training status for one assignment.
 *   a = {sentAt, dueDate, attempts, passed, override}
 * An admin override wins. "Extended" keeps the automatic rules but against the
 * (admin-edited) due date, and shows as Extended while not yet late.
 * Overdue = not passed and today is after the due date.
 */
function assignmentStatus(a, now) {
  if (a.override && a.override !== 'Extended') return a.override;
  if (a.passed) return 'Completed';
  if (!a.sentAt) return 'Not sent';
  if (a.dueDate && daysBetween(a.dueDate, now) > 0) return 'Overdue';
  if (a.override === 'Extended') return 'Extended';
  return a.attempts > 0 ? 'In progress (not yet passed)' : 'In progress';
}

/** True for statuses that count as done on the dashboard. */
function isClosedStatus(status) {
  return status === 'Completed' || status === 'Completed (manual)' || status === 'Exempt';
}

/* ------------------------------------------------------------------ */
/* Role register / recipient resolution                                */
/* ------------------------------------------------------------------ */

/**
 * Team names used in the master list, mapped to employee selectors.
 * A selector matches an employee when any of: idPrefix, department, roleTitle (regex) matches.
 */
var DEFAULT_TEAM_ALIASES = {
  'trexo':            { all: true },
  'rqc':              { idPrefix: ['RQC', 'REG', 'QC'] },
  'quality':          { idPrefix: ['RQC', 'QC'] },
  'qa':               { idPrefix: ['RQC'], excludeRole: /director|intern/i },
  'qc':               { idPrefix: ['QC'] },
  'ra':               { idPrefix: ['REG'] },
  'reg':              { idPrefix: ['REG'] },
  'regulatory':       { idPrefix: ['REG'] },
  'eng':              { idPrefix: ['ENG', 'ENG-INT'] },
  'engineering':      { idPrefix: ['ENG', 'ENG-INT'] },
  'swe':              { idPrefix: ['SWE'] },
  'software':         { idPrefix: ['SWE'] },
  'prd':              { idPrefix: ['PRD'] },
  'production':       { idPrefix: ['PRD'] },
  'mfg':              { idPrefix: ['MFG'] },
  'manufacturing':    { idPrefix: ['MFG'] },
  'scm':              { idPrefix: ['SCM'] },
  'supply chain':     { idPrefix: ['SCM'] },
  'shipping':         { idPrefix: ['SCM'] },
  'sls':              { idPrefix: ['SLS'] },
  'sales':            { idPrefix: ['SLS'] },
  'csm':              { idPrefix: ['CSM'] },
  'mrk':              { idPrefix: ['MRK'] },
  'marketing':        { idPrefix: ['MRK'] },
  'bsn':              { idPrefix: ['BSN'] },
  'fin':              { idPrefix: ['FNC'] },
  'finance':          { idPrefix: ['FNC'] },
  'hr':               { idPrefix: ['HR'] },
  'rbs':              { roleTitle: /robot builder/i },
  'robot builders':   { roleTitle: /robot builder/i },
  'interns':          { roleTitle: /intern/i },
  'intern':           { roleTitle: /intern/i }
};

var IGNORE_TOKENS = /^(n\/?a|na|none|not applicable|-|tbd|)$/i;

function idPrefixOf(empId) {
  var parts = String(empId).toUpperCase().split('-');
  if (parts.length >= 3 && /^[A-Z]+$/.test(parts[1])) return parts[0] + '-' + parts[1]; // ENG-INT-001
  return parts[0];
}

function employeeMatchesSelector(emp, sel) {
  var ok = false;
  if (sel.all) ok = true;
  if (sel.idPrefix && sel.idPrefix.indexOf(idPrefixOf(emp.id)) >= 0) ok = true;
  if (sel.department && sel.department.test(emp.department)) ok = true;
  if (sel.roleTitle && sel.roleTitle.test(emp.roleTitle)) ok = true;
  if (ok && sel.excludeRole && sel.excludeRole.test(emp.roleTitle)) ok = false;
  return ok;
}

/** True when an Employee Register row is a person who can receive training. */
function isAssignable(emp) {
  var name = String(emp.name || '').trim();
  return /^active$/i.test(String(emp.status || '').trim()) && name !== '' && name !== '-';
}

/**
 * Splits a role-register cell like
 *   "CEO, CTO, SLS and CSM Teams, RQC Team, PRD and MFG Teams, except SCM-004, MFG-003"
 * into include/exclude token lists.
 */
function tokenizeRoleCell(cell) {
  var text = String(cell || '')
    .replace(/\([^)]*\)/g, ' ')   // "Quality (QA reviewers)" -> "Quality"
    .replace(/\s+/g, ' ')
    .trim();
  var include = text, exclude = '';
  var ex = text.search(/\bexcept\b/i);
  if (ex >= 0) { include = text.slice(0, ex); exclude = text.slice(ex).replace(/^except\b/i, ''); }

  function split(part) {
    var tokens = [];
    part.split(/[,;]/).forEach(function (chunk) {
      chunk = chunk.trim().replace(/\s+(?:and|&)$/i, '').replace(/^(?:and|&)\s+/i, '').trim();
      if (!chunk) return;
      // "SLS and CSM Teams" -> ["SLS Team", "CSM Team"]; "RQC-001, RQC-002, and Trexo Team" handled by comma split.
      var teamSuffix = /\bteams?\s*$/i.test(chunk) ? ' Team' : '';
      var pieces = chunk.split(/\s+(?:and|&)\s+|^and\s+/i).filter(Boolean);
      pieces.forEach(function (p, idx) {
        p = p.trim();
        if (!p) return;
        if (pieces.length > 1 && teamSuffix && idx < pieces.length - 1 && !/\bteams?$/i.test(p)) p = p + teamSuffix;
        tokens.push(p);
      });
    });
    return tokens.map(function (t) { return t.replace(/[.:]+$/, '').trim(); })
      .filter(function (t) { return !IGNORE_TOKENS.test(t); });
  }
  return { include: split(include), exclude: split(exclude) };
}

/**
 * Resolves one token against the employee register.
 * Returns {employees: [...], resolved: bool, note}.
 */
function resolveToken(token, employees, aliases) {
  var al = aliases || DEFAULT_TEAM_ALIASES;
  var t = token.trim();
  var upper = t.toUpperCase();

  // Employee ID (RQC-002, CTO, CEO, ENG-INT-001)
  for (var i = 0; i < employees.length; i++) {
    if (String(employees[i].id).toUpperCase() === upper) return { employees: [employees[i]], resolved: true };
  }
  var base = t.toLowerCase().replace(/\bteams?\b/g, '').replace(/\s+/g, ' ').trim();
  if (al[base]) {
    return { employees: employees.filter(function (e) { return employeeMatchesSelector(e, al[base]); }), resolved: true };
  }
  // Exact role title, then department name.
  var byRole = employees.filter(function (e) { return String(e.roleTitle).trim().toLowerCase() === t.toLowerCase(); });
  if (byRole.length) return { employees: byRole, resolved: true };
  var byDept = employees.filter(function (e) { return String(e.department).trim().toLowerCase() === base; });
  if (byDept.length) return { employees: byDept, resolved: true };
  // Unfilled ID that follows the register's pattern (e.g. RB-001) – known format, nobody to send to.
  if (/^[A-Z]{2,4}(-[A-Z]+)?-\d{3}$/.test(upper)) return { employees: [], resolved: false, note: 'ID not found in Employee Register' };
  return { employees: [], resolved: false, note: 'Not recognised as an Emp ID, team, role or department' };
}

/**
 * Resolves a set of role-register cells to people.
 * @param {Array<{basis: string, cell: string}>} sources
 * @param {Array} employees  rows of the Employee Register: {id, roleTitle, department, name, status}
 * @return {{people: Array, unresolved: Array, skipped: Array}}
 */
function resolveRecipients(sources, employees, aliases) {
  var people = {};   // id -> {employee, bases: []}
  var unresolved = [];
  var skipped = [];
  sources.forEach(function (src) {
    var tokens = tokenizeRoleCell(src.cell);
    var excluded = {};
    tokens.exclude.forEach(function (tok) {
      resolveToken(tok, employees, aliases).employees.forEach(function (e) { excluded[e.id] = true; });
    });
    tokens.include.forEach(function (tok) {
      var r = resolveToken(tok, employees, aliases);
      if (!r.resolved) { unresolved.push({ basis: src.basis, token: tok, note: r.note }); return; }
      r.employees.forEach(function (e) {
        if (excluded[e.id]) return;
        if (!isAssignable(e)) {
          if (r.employees.length === 1) skipped.push({ basis: src.basis, id: e.id, roleTitle: e.roleTitle, reason: e.name && e.name !== '-' ? 'Inactive' : 'Position vacant' });
          return;
        }
        if (!people[e.id]) people[e.id] = { employee: e, bases: [] };
        if (people[e.id].bases.indexOf(src.basis) < 0) people[e.id].bases.push(src.basis);
      });
    });
  });
  var list = Object.keys(people).map(function (id) { return people[id]; });
  list.sort(function (x, y) { return String(x.employee.id).localeCompare(String(y.employee.id)); });
  return { people: list, unresolved: unresolved, skipped: skipped };
}

/** For a document not yet on the master list, the parent procedure id (QP-758-11-W -> QP-758). */
function parentProcedureId(docId) {
  var m = String(docId).match(/^(QP-\d{3})-/);
  return m ? m[1] : '';
}

/**
 * Staff email: [first name][first initial of last name]@domain, lower case,
 * accents and punctuation removed. "Jane Q Doe" -> "janed@domain".
 */
function staffEmail(fullName, domain) {
  var plain = String(fullName || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  var parts = plain.split(/\s+/).map(function (p) { return p.replace(/[^a-z]/g, ''); }).filter(Boolean);
  if (parts.length < 2 || !domain) return '';
  return parts[0] + parts[parts.length - 1].charAt(0) + '@' + domain;
}

/* ------------------------------------------------------------------ */
/* Generated questions                                                 */
/* ------------------------------------------------------------------ */

/** Validates and normalises questions returned by the model. Throws on bad shape. */
function validateQuestions(payload, expectedCount) {
  if (!payload || !Array.isArray(payload.questions)) throw new Error('Response has no questions array');
  var qs = payload.questions.map(function (q, i) {
    if (!q || typeof q.question !== 'string' || !q.question.trim()) throw new Error('Question ' + (i + 1) + ' has no text');
    if (!Array.isArray(q.options) || q.options.length < 2) throw new Error('Question ' + (i + 1) + ' needs at least 2 options');
    var opts = q.options.map(function (o) { return String(o).trim(); });
    if (opts.some(function (o) { return !o; })) throw new Error('Question ' + (i + 1) + ' has an empty option – fill it in or remove the question');
    var seen = {};
    opts.forEach(function (o) {
      if (seen[o.toLowerCase()]) throw new Error('Question ' + (i + 1) + ' has duplicate options');
      seen[o.toLowerCase()] = true;
    });
    var ci = Number(q.correctIndex);
    if (!(ci >= 0 && ci < opts.length && Math.floor(ci) === ci)) throw new Error('Question ' + (i + 1) + ': mark the correct answer');
    return {
      question: q.question.trim(),
      options: opts,
      correctIndex: ci,
      explanation: String(q.explanation || '').trim(),
      sourceSection: String(q.sourceSection || '').trim()
    };
  });
  if (expectedCount && qs.length !== expectedCount) {
    throw new Error('Expected ' + expectedCount + ' questions but received ' + qs.length);
  }
  return qs;
}

/**
 * Reads questions pasted back from a Claude chat. Accepts plain JSON, JSON in
 * a ```json fence, text around the JSON, or a bare array of questions.
 */
function parsePastedQuestions(text) {
  var t = String(text || '').trim();
  var fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  var firstObj = t.indexOf('{'), firstArr = t.indexOf('[');
  var start = firstArr >= 0 && (firstObj < 0 || firstArr < firstObj) ? firstArr : firstObj;
  if (start < 0) throw new Error('No JSON found. Paste Claude\'s whole reply.');
  var end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  var parsed;
  try { parsed = JSON.parse(t.slice(start, end + 1)); } catch (e) {
    throw new Error('The pasted reply is not valid JSON (' + e.message + '). Copy the whole reply and try again.');
  }
  return Array.isArray(parsed) ? { questions: parsed } : parsed;
}

/** Score fraction (0–1) → pass/fail against a threshold percentage. */
function isPassing(score, maxScore, passPercent) {
  if (!maxScore) return false;
  return (score / maxScore) * 100 >= passPercent;
}

/* Node export (ignored by Apps Script). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    extractDocId: extractDocId,
    isTrainableDocId: isTrainableDocId,
    normalizeRev: normalizeRev,
    revFromTitle: revFromTitle,
    titleMatchesDocId: titleMatchesDocId,
    isObsoleteTitle: isObsoleteTitle,
    isExcludedTitle: isExcludedTitle,
    parseDcrChangeTable: parseDcrChangeTable,
    selectTrainableChanges: selectTrainableChanges,
    revisionKey: revisionKey,
    dcrNumberFromName: dcrNumberFromName,
    splitParagraphs: splitParagraphs,
    diffParagraphs: diffParagraphs,
    formatDiffForPrompt: formatDiffForPrompt,
    diffStats: diffStats,
    suggestQuestionCount: suggestQuestionCount,
    isMajorRevision: isMajorRevision,
    previousMajorRev: previousMajorRev,
    addDays: addDays,
    daysBetween: daysBetween,
    assignmentStatus: assignmentStatus,
    isClosedStatus: isClosedStatus,
    STATUS_OVERRIDES: STATUS_OVERRIDES,
    tokenizeRoleCell: tokenizeRoleCell,
    resolveToken: resolveToken,
    resolveRecipients: resolveRecipients,
    parentProcedureId: parentProcedureId,
    staffEmail: staffEmail,
    validateQuestions: validateQuestions,
    parsePastedQuestions: parsePastedQuestions,
    isPassing: isPassing,
    ymd: ymd
  };
}
