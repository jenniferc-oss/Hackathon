/**
 * Sending quizzes, logging attempts, admin status overrides, reminders and
 * dashboard data. Nothing is emailed until an admin has seen the recipient
 * list and the exact message text in the web app and clicked Send.
 */

function dueDateFor(sentAt) {
  return addDays(sentAt, Number(cfg('TRAINING_WINDOW_DAYS')));
}

function fmtDate(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'EEE d MMM yyyy');
}

function asDate(v) {
  if (v instanceof Date) return v;
  if (!v) return null;
  var d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function quizEmail(rev, dueDate, isReminder) {
  var doc = rev['Document ID'] + ' Rev ' + rev['New Rev'];
  var subject = (isReminder ? 'Reminder: ' : '') + 'QMS training quiz – ' + doc + ' (' + rev.DCR + ')';
  var lines = [
    'Hello,',
    '',
    (isReminder
      ? 'This is a reminder that your training quiz for ' + doc + ' ' + (rev.Title || '') + ' is not yet complete.'
      : doc + ' ' + (rev.Title || '') + ' has been released under ' + rev.DCR + '. You are listed as a reviewer, approver or trainee for this document.'),
    '',
    'What changed: ' + (rev['Summary of Changes'] || 'see the document revision history.'),
    '',
    '1. Read the new revision: ' + fileUrl(rev['New File ID']),
    '2. Complete the quiz (' + rev['Question Count'] + ' questions): ' + rev['Form URL'],
    '',
    'You need ' + cfg('PASS_PERCENT') + '% to pass. You can retake the quiz as many times as you need; every attempt is recorded.',
    'Please pass it by ' + fmtDate(dueDate) + ' (' + cfg('TRAINING_WINDOW_DAYS') + ' days).',
    'This quiz supplements your read-and-understand training record.',
    '',
    'Thank you,',
    'Quality Team'
  ];
  return { subject: subject, body: lines.join('\n') };
}

/** Admin: exact email text that will be sent, for review before sending. */
function previewEmail(key) {
  requireAdmin();
  var rev = findRevision(key);
  return quizEmail(rev, dueDateFor(new Date()), false);
}

/**
 * Admin: send the quiz. `recipients` = [{id, name, roleTitle, email, bases}] confirmed in the UI.
 * `confirmSubject` must equal the subject shown in the preview, so a stale page cannot send.
 */
function sendTraining(key, recipients, confirmSubject) {
  var user = requireAdmin();
  var rev = findRevision(key);
  if (!rev['Form URL']) throw new Error('Create the Google Form first.');
  var sentAt = new Date();
  var due = dueDateFor(sentAt);
  var mail = quizEmail(rev, due, false);
  if (confirmSubject !== mail.subject) throw new Error('The email changed since you previewed it. Please preview again.');

  var valid = [], invalid = [];
  var seen = {};
  (recipients || []).forEach(function (r) {
    var email = String(r.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { invalid.push(r.name || r.id || '(blank)'); return; }
    if (seen[email]) return;
    seen[email] = true;
    valid.push({ id: r.id || '', name: r.name || '', roleTitle: r.roleTitle || '', email: email, bases: (r.bases || ['Added manually']).join(', ') });
  });
  if (invalid.length) throw new Error('No valid email could be made for: ' + invalid.join(', ') + '. Untick them or add them manually.');
  if (!valid.length) throw new Error('No recipients selected.');

  valid.forEach(function (r) {
    MailApp.sendEmail(r.email, mail.subject, mail.body, { name: 'QMS Training' });
    appendObject(SHEETS.assignments, {
      Key: key, DCR: rev.DCR, 'Document ID': rev['Document ID'], 'New Rev': rev['New Rev'],
      'Emp ID': r.id, Name: r.name, 'Role Title': r.roleTitle, Email: r.email, Basis: r.bases,
      'Sent At': sentAt, 'Due Date': due, Attempts: 0, 'Best Score %': '', Passed: 'N'
    });
  });
  updateRevision(key, { Status: STATUS.SENT, 'Sent At': rev['Sent At'] || sentAt });
  audit('sent', key, { count: valid.length, by: user, recipients: valid.map(function (r) { return r.email; }) });
  return { sent: valid.length, due: fmtDate(due) };
}

/**
 * Pulls quiz responses in. Every response is written once to the Attempts
 * log (keyed by the form's response ID), then each assignment's attempt
 * count, best score and first pass are recalculated from that log.
 * Runs every 2 hours and when the dashboard is refreshed.
 */
function syncResponses() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var revisions = readObjects(SHEETS.revisions).filter(function (r) { return r['Form ID'] && r.Status === STATUS.SENT; });
    if (!revisions.length) return;
    var assignments = readObjects(SHEETS.assignments);
    var logged = {};
    var attempts = readObjects(SHEETS.attempts);
    attempts.forEach(function (a) { logged[a['Response ID']] = true; });
    var passPct = Number(cfg('PASS_PERCENT'));

    revisions.forEach(function (rev) {
      var form;
      try { form = FormApp.openById(rev['Form ID']); } catch (e) { return; }
      var max = formMaxScore(form);
      var who = {};
      assignments.forEach(function (a) { if (a.Key === rev.Key) who[String(a.Email).toLowerCase()] = a; });
      var counts = {};
      attempts.forEach(function (a) { if (a.Key === rev.Key) counts[String(a.Email).toLowerCase()] = (counts[String(a.Email).toLowerCase()] || 0) + 1; });

      var responses = form.getResponses();
      responses.sort(function (x, y) { return x.getTimestamp() - y.getTimestamp(); });
      responses.forEach(function (resp) {
        var id = resp.getId();
        if (logged[id]) return;
        var email = String(resp.getRespondentEmail() || '').toLowerCase();
        var score = 0;
        resp.getGradableItemResponses().forEach(function (g) { score += Number(g.getScore()) || 0; });
        var a = who[email] || {};
        counts[email] = (counts[email] || 0) + 1;
        var row = {
          'Response ID': id, Key: rev.Key, DCR: rev.DCR, 'Document ID': rev['Document ID'], 'New Rev': rev['New Rev'],
          Email: email, 'Emp ID': a['Emp ID'] || '', Name: a.Name || '(not assigned)',
          'Attempt #': counts[email], 'Submitted At': resp.getTimestamp(), Score: score, 'Max Score': max,
          'Score %': max ? Math.round((score / max) * 100) : 0, Passed: isPassing(score, max, passPct) ? 'Y' : 'N'
        };
        appendObject(SHEETS.attempts, row);
        attempts.push(row);
        logged[id] = true;
      });
    });

    // Roll the attempt log up onto each assignment.
    var byAssignment = {};
    attempts.forEach(function (t) {
      var k = t.Key + '|' + String(t.Email).toLowerCase();
      var s = byAssignment[k] || (byAssignment[k] = { attempts: 0, best: 0, passedAt: null });
      s.attempts++;
      s.best = Math.max(s.best, Number(t['Score %']) || 0);
      var at = asDate(t['Submitted At']);
      if (t.Passed === 'Y' && at && (!s.passedAt || at < s.passedAt)) s.passedAt = at;
    });
    assignments.forEach(function (a) {
      var s = byAssignment[a.Key + '|' + String(a.Email).toLowerCase()];
      if (!s) return;
      var passed = s.passedAt ? 'Y' : 'N';
      if (Number(a.Attempts) === s.attempts && Number(a['Best Score %']) === s.best && a.Passed === passed) return;
      var changes = { Attempts: s.attempts, 'Best Score %': s.best, Passed: passed };
      if (s.passedAt) changes['Completed At'] = s.passedAt;
      updateObject(SHEETS.assignments, a._row, changes);
    });
  } finally {
    lock.releaseLock();
  }
}

/** Dashboard data. Viewers per DASHBOARD_VIEWERS; only admins see action buttons. */
function getDashboard(refresh) {
  if (!canViewDashboard(Session.getActiveUser().getEmail())) throw new Error('You do not have access to the training dashboard.');
  if (refresh) { try { syncResponses(); } catch (e) { Logger.log(e); } }
  var now = new Date();

  var history = {};
  readObjects(SHEETS.attempts).forEach(function (t) {
    var k = t.Key + '|' + String(t.Email).toLowerCase();
    var at = asDate(t['Submitted At']);
    (history[k] = history[k] || []).push({ n: Number(t['Attempt #']), at: at ? Utilities.formatDate(at, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') : '', pct: Number(t['Score %']), passed: t.Passed === 'Y' });
  });

  var rows = readObjects(SHEETS.assignments).map(function (a) {
    var sentAt = asDate(a['Sent At']);
    var due = asDate(a['Due Date']);
    var override = String(a['Status Override'] || '');
    var status = assignmentStatus({ sentAt: sentAt, dueDate: due, attempts: Number(a.Attempts) || 0, passed: a.Passed === 'Y', override: override }, now);
    var updatedAt = asDate(a['Updated At']);
    return {
      row: a._row, key: a.Key, dcr: a.DCR, docId: a['Document ID'], rev: String(a['New Rev']),
      empId: a['Emp ID'], name: a.Name, role: a['Role Title'], email: a.Email, basis: a.Basis,
      sentAt: sentAt ? ymd(sentAt) : '', due: due ? ymd(due) : '', attempts: Number(a.Attempts) || 0,
      best: a['Best Score %'] === '' ? null : Number(a['Best Score %']),
      completedAt: asDate(a['Completed At']) ? ymd(asDate(a['Completed At'])) : '',
      lastReminder: asDate(a['Last Reminder']) ? ymd(asDate(a['Last Reminder'])) : '',
      override: override, comment: String(a['Admin Comment'] || ''),
      updatedBy: String(a['Updated By'] || ''), updatedAt: updatedAt ? ymd(updatedAt) : '',
      status: status, closed: isClosedStatus(status),
      daysOverdue: status === 'Overdue' && due ? Math.max(0, daysBetween(due, now)) : 0,
      history: history[a.Key + '|' + String(a.Email).toLowerCase()] || []
    };
  });
  return {
    rows: rows, windowDays: Number(cfg('TRAINING_WINDOW_DAYS')), passPercent: Number(cfg('PASS_PERCENT')),
    overrides: STATUS_OVERRIDES, asOf: ymd(now)
  };
}

/**
 * Admin: manual exception handling for one assignment.
 * change = {override: '' | one of STATUS_OVERRIDES, dueDate: 'YYYY-MM-DD' | '', comment: string}
 * A comment is required whenever the status or due date is changed by hand.
 */
function updateAssignmentStatus(rowNumber, change) {
  var user = requireAdmin();
  var a = readObjects(SHEETS.assignments).filter(function (x) { return x._row === Number(rowNumber); })[0];
  if (!a) throw new Error('Assignment not found.');
  var override = String(change.override || '');
  if (override && STATUS_OVERRIDES.indexOf(override) < 0) throw new Error('Unknown status ' + override);
  var comment = String(change.comment || '').trim();

  var changes = { 'Status Override': override, 'Admin Comment': comment, 'Updated By': user, 'Updated At': new Date() };
  var oldDue = asDate(a['Due Date']);
  var newDue = null;
  if (change.dueDate) {
    var m = String(change.dueDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) throw new Error('Due date must be YYYY-MM-DD.');
    newDue = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!oldDue || ymd(newDue) !== ymd(oldDue)) changes['Due Date'] = newDue;
  }
  var statusChanged = override !== String(a['Status Override'] || '');
  if ((statusChanged || changes['Due Date']) && !comment) throw new Error('Add a comment explaining the exception.');
  if (override === 'Extended' && !changes['Due Date'] && !oldDue) throw new Error('Set the new due date for an extension.');

  updateObject(SHEETS.assignments, a._row, changes);
  audit('status update', a.Key, {
    person: a.Email, from: a['Status Override'] || '(automatic)', to: override || '(automatic)',
    dueFrom: oldDue ? ymd(oldDue) : '', dueTo: changes['Due Date'] ? ymd(changes['Due Date']) : '', comment: comment
  });
  return true;
}

/** Admin: reminder text preview for a revision. */
function previewReminder(key) {
  requireAdmin();
  var rev = findRevision(key);
  return quizEmail(rev, dueDateFor(new Date()), true);
}

/** Admin: send reminders to the given assignment rows (not yet completed). */
function sendReminders(rowNumbers) {
  var user = requireAdmin();
  var byRow = {};
  readObjects(SHEETS.assignments).forEach(function (a) { byRow[a._row] = a; });
  var sent = 0;
  (rowNumbers || []).forEach(function (n) {
    var a = byRow[n];
    if (!a || a.Passed === 'Y' || /^(Completed|Exempt)/.test(String(a['Status Override'] || ''))) return;
    var rev = findRevision(a.Key);
    var mail = quizEmail(rev, asDate(a['Due Date']) || dueDateFor(new Date()), true);
    MailApp.sendEmail(a.Email, mail.subject, mail.body, { name: 'QMS Training' });
    updateObject(SHEETS.assignments, a._row, { 'Last Reminder': new Date() });
    sent++;
  });
  audit('reminders', '', { count: sent, by: user, rows: rowNumbers });
  return { sent: sent };
}
