/**
 * Finding the released (new) and previous revisions of a document under the
 * QMS folder, and turning them into plain text.
 */

var GOOGLE_DOC = 'application/vnd.google-apps.document';
var DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
var PDF = 'application/pdf';

var _ancestorCache = {};

function qmsDriveId() {
  var cache = CacheService.getScriptCache();
  var id = cache.get('qmsDriveId');
  if (id) return id;
  var f = Drive.Files.get(cfg('QMS_RELEASED_FOLDER_ID'), { supportsAllDrives: true, fields: 'driveId' });
  id = f.driveId || '';
  cache.put('qmsDriveId', id, 21600);
  return id;
}

/** True when any parent chain of the file reaches rootId. */
function isUnderFolder(parents, rootId) {
  var queue = (parents || []).slice();
  var seen = {};
  while (queue.length) {
    var id = queue.shift();
    if (id === rootId) return true;
    if (seen[id]) continue;
    seen[id] = true;
    if (!_ancestorCache.hasOwnProperty(id)) {
      try {
        var f = Drive.Files.get(id, { supportsAllDrives: true, fields: 'parents' });
        _ancestorCache[id] = f.parents || [];
      } catch (e) {
        _ancestorCache[id] = [];
      }
    }
    queue = queue.concat(_ancestorCache[id]);
  }
  return false;
}

/** All controlled copies of docId under the released QMS folder, with their revision. */
function findDocFiles(docId) {
  var driveId = qmsDriveId();
  var params = {
    q: "name contains '" + docId.replace(/'/g, "\\'") + "' and trashed = false and mimeType != 'application/vnd.google-apps.folder'",
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
    fields: 'nextPageToken, files(id, name, mimeType, parents, modifiedTime, webViewLink)',
    pageSize: 100
  };
  if (driveId) { params.corpora = 'drive'; params.driveId = driveId; } else { params.corpora = 'allDrives'; }
  var files = [];
  var token;
  do {
    params.pageToken = token;
    var res = Drive.Files.list(params);
    (res.files || []).forEach(function (f) {
      if (!titleMatchesDocId(f.name, docId) || isExcludedTitle(f.name)) return;
      if ([GOOGLE_DOC, DOCX, PDF].indexOf(f.mimeType) < 0) return;
      if (!isUnderFolder(f.parents, cfg('QMS_RELEASED_FOLDER_ID'))) return;
      files.push({
        id: f.id, name: f.name, mimeType: f.mimeType, url: f.webViewLink,
        modifiedTime: f.modifiedTime, rev: revFromTitle(f.name), obsolete: isObsoleteTitle(f.name)
      });
    });
    token = res.nextPageToken;
  } while (token);
  return files;
}

/** Best file for a revision: editable Google Doc > .docx > PDF; newest first. */
function pickRevisionFile(files, rev, preferCurrent) {
  var want = normalizeRev(rev);
  if (!want) return null;
  var rank = {};
  rank[GOOGLE_DOC] = 0; rank[DOCX] = 1; rank[PDF] = 2;
  var c = files.filter(function (f) { return f.rev === want; });
  c.sort(function (a, b) {
    if (preferCurrent && a.obsolete !== b.obsolete) return a.obsolete ? 1 : -1;
    if (rank[a.mimeType] !== rank[b.mimeType]) return rank[a.mimeType] - rank[b.mimeType];
    return String(b.modifiedTime).localeCompare(String(a.modifiedTime));
  });
  return c[0] || null;
}

/** Locates new/old file IDs for a DCR change row. */
function locateRevisionFiles(change) {
  var files = findDocFiles(change.docId);
  var newFile = pickRevisionFile(files, change.newRev, true);
  var prev = previousMajorRev(files.map(function (f) { return f.rev; }), change.newRev, change.oldRev);
  var oldFile = prev.found ? pickRevisionFile(files, prev.rev, false) : null;
  return { newFile: newFile, oldFile: oldFile, comparedRev: prev.rev, candidates: files.length };
}

/** Plain text of a Google Doc, .docx or PDF. Non-Google files are converted in a temporary copy. */
function fileText(fileId) {
  var meta = Drive.Files.get(fileId, { supportsAllDrives: true, fields: 'id, mimeType' });
  if (meta.mimeType === GOOGLE_DOC) return DocumentApp.openById(fileId).getBody().getText();
  // Convert a temporary copy in the script owner's My Drive (never in the QMS folder), read it, delete it.
  var tmp = Drive.Files.copy({ name: 'tmp-qms-quiz-' + fileId, mimeType: GOOGLE_DOC, parents: ['root'] }, fileId, { supportsAllDrives: true });
  try {
    return DocumentApp.openById(tmp.id).getBody().getText();
  } finally {
    Drive.Files.remove(tmp.id);
  }
}

function fileUrl(fileId) {
  return fileId ? 'https://drive.google.com/open?id=' + fileId : '';
}
