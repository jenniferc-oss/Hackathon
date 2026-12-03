/**
 * Web app entry point. Deploy as: Execute as "Me", Who has access "Anyone within <your domain>".
 * Admin-only actions check the viewer's email against ADMIN_EMAILS.
 */
function doGet() {
  var t = HtmlService.createTemplateFromFile('Index');
  return t.evaluate()
    .setTitle('QMS Training Quizzes')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/** Everything the admin queue needs. */
function getAppState() {
  var email = Session.getActiveUser().getEmail();
  var admin = isAdmin(email);
  var revisions = [];
  if (admin) {
    revisions = readObjects(SHEETS.revisions)
      .filter(function (r) { return r.Status !== STATUS.SENT && r.Status !== STATUS.SKIPPED; })
      .map(function (r) {
        return {
          key: r.Key, dcr: r.DCR, docId: r['Document ID'], title: r.Title, oldRev: String(r['Old Rev']), comparedRev: String(r['Compared Rev'] || ''), newRev: String(r['New Rev']),
          changeType: r['Type of Change'], summary: r['Summary of Changes'], dcrTraining: r['DCR Training Required'],
          trainingType: r['Type of Training'], status: r.Status, suggested: Number(r['Suggested Questions']) || 5,
          count: Number(r['Question Count']) || null, diffStats: r['Diff Stats'] ? JSON.parse(r['Diff Stats']) : null,
          newFileUrl: fileUrl(r['New File ID']), oldFileUrl: fileUrl(r['Old File ID']),
          dcrDocUrl: r['Implementation Doc ID'] ? 'https://docs.google.com/document/d/' + r['Implementation Doc ID'] + '/edit' : '',
          questions: r['Questions JSON'] ? JSON.parse(r['Questions JSON']) : null,
          formUrl: r['Form URL'], formEditUrl: r['Form Edit URL'], notes: r.Notes,
          detectedAt: r['Detected At'] instanceof Date ? ymd(r['Detected At']) : ''
        };
      });
  }
  return {
    user: email, isAdmin: admin, revisions: revisions,
    countOptions: cfg('QUESTION_COUNT_OPTIONS').map(Number),
    passPercent: cfg('PASS_PERCENT'), windowDays: cfg('TRAINING_WINDOW_DAYS'),
    trackerUrl: admin ? trackerSpreadsheet().getUrl() : '',
    apiConnected: admin ? apiConnected() : false
  };
}

/** Admin: run the folder scan now instead of waiting for the hourly trigger. */
function scanNow() {
  requireAdmin();
  scanInImplementation();
  return getAppState();
}
