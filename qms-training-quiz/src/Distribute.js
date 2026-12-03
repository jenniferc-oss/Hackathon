/**
 * Sending quizzes, syncing results, reminders and dashboard data.
 * Nothing is emailed until an admin has seen the recipient list and the
 * exact message text in the web app and clicked Send.
 */

function dueDateFor(sentAt) {
  return addBusinessDays(sentAt, cfg('TRAINING_WINDOW_BUSINESS_DAYS'), holidays());
}

function fmtDate(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'EEE d MMM yyyy');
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
    '2. Complete the quiz (' + rev['Question Count'] + ' questions, pass mark ' + cfg('PASS_PERCENT') + '%): ' + rev['Form URL'],
    '',
    'Please complete it by ' + fmtDate(dueDate) + ' (' + cfg('TRAINING_WINDOW_BUSINESS_DAYS') + ' business days).',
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
 * `confirmText` must equal the subject shown in the preview, so a stale page cannot send.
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
  if (invalid.length) throw new Error('Missing or invalid email for: ' + invalid.join(', ') + '. Fix them in the Directory sheet or untick them.');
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

/** Pulls quiz responses into the Assignments sheet. Runs every 2 hours and on dashboard refresh. */
function syncResponses() {
  var revisions = readObjects(SHEETS.revisions).filter(function (r) { return r['Form ID'] && r.Status === STATUS.SENT; });
  if (!revisions.length) return;
  var assignments = readObjects(SHEETS.assignments);
  var passPct = cfg('PASS_PERCENT');

  revisions.forEach(function (rev) {
    var form;
    try { form = FormApp.openById(rev['Form ID']); } catch (e) { return; }
    var max = formMaxScore(form);
    var byEmail = {};
    form.getResponses().forEach(function (resp) {
      var email = String(resp.getRespondentEmail() || '').toLowerCase();
      if (!email) return;
      var score = 0;
      resp.getGradableItemResponses().forEach(function (g) { score += Number(g.getScore()) || 0; });
      var pct = max ? Math.round((score / max) * 100) : 0;
      var s = byEmail[email] || (byEmail[email] = { attempts: 0, best: 0, passedAt: null });
      s.attempts++;
      s.best = Math.max(s.best, pct);
      if (isPassing(score, max, passPct)) {
        var t = resp.getTimestamp();
        if (!s.passedAt || t < s.passedAt) s.passedAt = t;
      }
    });
    assignments.forEach(function (a) {
      if (a.Key !== rev.Key) return;
      var s = byEmail[String(a.Email).toLowerCase()];
      if (!s) return;
      var changes = { Attempts: s.attempts, 'Best Score %': s.best, Passed: s.passedAt ? 'Y' : 'N' };
      if (s.passedAt) changes['Completed At'] = s.passedAt;
      if (a.Attempts !== s.attempts || a['Best Score %'] !== s.best || a.Passed !== changes.Passed) {
        updateObject(SHEETS.assignments, a._row, changes);
      }
    });
  });
}

/** Dashboard data. Any signed-in domain user may view; only admins see action buttons. */
function getDashboard(refresh) {
  if (!canViewDashboard(Session.getActiveUser().getEmail())) throw new Error('You do not have access to the training dashboard.');
  if (refresh) { try { syncResponses(); } catch (e) { Logger.log(e); } }
  var now = new Date();
  var hol = holidays();
  var windowDays = cfg('TRAINING_WINDOW_BUSINESS_DAYS');
  var rows = readObjects(SHEETS.assignments).map(function (a) {
    var sentAt = a['Sent At'] instanceof Date ? a['Sent At'] : (a['Sent At'] ? new Date(a['Sent At']) : null);
    var due = a['Due Date'] instanceof Date ? a['Due Date'] : (a['Due Date'] ? new Date(a['Due Date']) : null);
    var status = assignmentStatus({ sentAt: sentAt, attempts: Number(a.Attempts) || 0, passed: a.Passed === 'Y' }, now, windowDays, hol);
    var daysOverdue = status === 'Overdue' && due ? businessDaysBetween(due, now, hol) : 0;
    return {
      row: a._row, key: a.Key, dcr: a.DCR, docId: a['Document ID'], rev: String(a['New Rev']),
      empId: a['Emp ID'], name: a.Name, role: a['Role Title'], email: a.Email, basis: a.Basis,
      sentAt: sentAt ? ymd(sentAt) : '', due: due ? ymd(due) : '', attempts: Number(a.Attempts) || 0,
      best: a['Best Score %'] === '' ? null : Number(a['Best Score %']),
      completedAt: a['Completed At'] instanceof Date ? ymd(a['Completed At']) : '',
      lastReminder: a['Last Reminder'] instanceof Date ? ymd(a['Last Reminder']) : '',
      status: status, daysOverdue: daysOverdue
    };
  });
  var revs = readObjects(SHEETS.revisions).filter(function (r) { return r.Status === STATUS.SENT; }).map(function (r) {
    return { key: r.Key, dcr: r.DCR, docId: r['Document ID'], title: r.Title, rev: String(r['New Rev']), formUrl: r['Form URL'], sentAt: r['Sent At'] instanceof Date ? ymd(r['Sent At']) : '' };
  });
  return { rows: rows, revisions: revs, windowDays: windowDays, passPercent: cfg('PASS_PERCENT'), asOf: ymd(now) };
}

/** Admin: reminder text preview for a revision. */
function previewReminder(key) {
  requireAdmin();
  var rev = findRevision(key);
  return quizEmail(rev, dueDateFor(new Date()), true);
}

/** Admin: send reminders to the given assignment rows (overdue / in progress, not completed). */
function sendReminders(rowNumbers) {
  var user = requireAdmin();
  var assignments = readObjects(SHEETS.assignments);
  var byRow = {};
  assignments.forEach(function (a) { byRow[a._row] = a; });
  var sent = 0;
  (rowNumbers || []).forEach(function (n) {
    var a = byRow[n];
    if (!a || a.Passed === 'Y') return;
    var rev = findRevision(a.Key);
    var mail = quizEmail(rev, a['Due Date'] instanceof Date ? a['Due Date'] : new Date(a['Due Date']), true);
    MailApp.sendEmail(a.Email, mail.subject, mail.body, { name: 'QMS Training' });
    updateObject(SHEETS.assignments, a._row, { 'Last Reminder': new Date() });
    sent++;
  });
  audit('reminders', '', { count: sent, by: user, rows: rowNumbers });
  return { sent: sent };
}
