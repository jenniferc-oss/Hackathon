/**
 * Three ways to draft quiz questions:
 *   1. Copy prompt -> paste into a Claude chat -> paste the reply back (default, no API key)
 *   2. Write the questions by hand in the editor
 *   3. Generate through the Claude API – only when the ANTHROPIC_API_KEY script property is set.
 *      Apps Script has no Anthropic SDK, so this calls the Messages API with UrlFetchApp.
 * Only the procedure text and DCR summary are sent – no personal data.
 */

var QUESTION_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          sourceSection: { type: 'string' }
        },
        required: ['question', 'options', 'correctIndex', 'explanation', 'sourceSection'],
        additionalProperties: false
      }
    }
  },
  required: ['questions'],
  additionalProperties: false
};

var QUESTION_SYSTEM_PROMPT = [
  'You write short training quizzes for a medical device company\'s Quality Management System (ISO 13485 / 21 CFR 820).',
  'Each quiz checks that staff have read and understood a new revision of a controlled procedure or work instruction.',
  '',
  'Write multiple-choice questions that:',
  '- focus on what changed between the previous and new revision and what the reader must now do differently;',
  '  for an initial release, cover the most important responsibilities, steps, records and decision points;',
  '- are answerable from the new revision alone, using its terminology, form numbers and roles;',
  '- have exactly 4 options with one clearly correct answer and plausible distractors (often the old practice);',
  '- avoid "all/none of the above", double negatives, trick wording and trivia such as revision numbers or dates;',
  '- give a one-sentence explanation of the correct answer and the section of the new revision it comes from.',
  'Vary which option position is correct.'
].join('\n');

function buildQuestionPrompt(rev, count, diffText, newText, hasOld) {
  var parts = [
    '<document>' + rev['Document ID'] + ' – ' + (rev.Title || '') + '</document>',
    '<revision>Compared against last major revision: ' + (hasOld ? rev['Compared Rev'] || rev['Old Rev'] : 'none') + ' → New: ' + rev['New Rev'] +
      ' (' + rev.DCR + '; DCR lists previous revision as ' + (rev['Old Rev'] || 'none') + ')</revision>',
    '<dcr_summary_of_changes>\n' + (rev['Summary of Changes'] || '(none given)') + '\n</dcr_summary_of_changes>'
  ];
  if (hasOld) {
    parts.push('<changes>\nParagraph-level differences since the last major revision (this includes any minor revisions in between). "- " = removed from the previous revision, "+ " = added in the new revision, unmarked lines are context.\n' + diffText + '\n</changes>');
  }
  parts.push('<new_revision_full_text>\n' + newText + '\n</new_revision_full_text>');
  parts.push(hasOld
    ? 'Write exactly ' + count + ' questions about the changes in this revision.'
    : 'There is no previous revision to compare against. Write exactly ' + count + ' questions covering the key content of this revision.');
  return parts.join('\n\n');
}

function callClaude(system, userText, schema) {
  var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Set the ANTHROPIC_API_KEY script property first.');
  var body = {
    model: CONFIG.CLAUDE_MODEL,
    max_tokens: 16000,
    system: system,
    messages: [{ role: 'user', content: userText }],
    output_config: { effort: CONFIG.CLAUDE_EFFORT, format: { type: 'json_schema', schema: schema } },
    fallbacks: 'default' // server-side fallback if the model declines a request
  };
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01'
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var json = JSON.parse(res.getContentText() || '{}');
  if (code !== 200) {
    var msg = json.error ? json.error.type + ': ' + json.error.message : res.getContentText();
    throw new Error('Claude API error ' + code + ' – ' + msg);
  }
  if (json.stop_reason === 'refusal') throw new Error('The model declined to write questions for this document.');
  if (json.stop_reason === 'max_tokens') throw new Error('The response was cut off; try fewer questions.');
  var text = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  return JSON.parse(text);
}

/** True when the optional Claude API key has been added (enables the "Generate with API" button). */
function apiConnected() {
  return !!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
}

/** Reads the revision files and builds the prompt that both the copy/paste and API paths use. */
function prepareQuestionPrompt(key, count) {
  count = Number(count);
  if (!(count >= 1 && count <= 25)) throw new Error('Choose between 1 and 25 questions.');
  var rev = findRevision(key);
  if (!rev) throw new Error('Unknown revision ' + key);
  if (!rev['New File ID']) throw new Error('The new revision file has not been found yet.');
  var newText = fileText(rev['New File ID']);
  var hasOld = !!rev['Old File ID'];
  var diffText = '';
  if (hasOld) {
    var diff = diffParagraphs(splitParagraphs(fileText(rev['Old File ID'])), splitParagraphs(newText));
    diffText = formatDiffForPrompt(diff, 1);
    if (!diffText.trim()) throw new Error('No text differences were found between the two revisions. Check the Old/New File IDs.');
  }
  return { rev: rev, count: count, userText: buildQuestionPrompt(rev, count, diffText, newText, hasOld) };
}

function storeDraft(key, questions, count, how) {
  updateRevision(key, { 'Question Count': questions.length, 'Questions JSON': JSON.stringify(questions), Status: STATUS.DRAFTED });
  audit('questions drafted', key, { count: questions.length, requested: count, method: how });
  return questions;
}

/**
 * Option 1 (default, no API key): the full prompt for the admin to paste into
 * a Claude chat. The reply is pasted back with importPastedQuestions().
 */
function getCopyPrompt(key, count) {
  requireAdmin();
  var p = prepareQuestionPrompt(key, count);
  var example = JSON.stringify({ questions: [{
    question: 'What must the QA reviewer now record on QP-758-02-F?',
    options: ['…', '…', '…', '…'], correctIndex: 2,
    explanation: 'One sentence on why this is correct.', sourceSection: 'Section 5.7.3'
  }] }, null, 2);
  var text = [
    QUESTION_SYSTEM_PROMPT,
    '',
    p.userText,
    '',
    'Reply with ONLY a JSON object in exactly this format (no other text). correctIndex is 0-based.',
    example
  ].join('\n');
  updateRevision(key, { 'Question Count': p.count });
  audit('prompt copied', key, { count: p.count });
  return { prompt: text, count: p.count, characters: text.length };
}

/** Option 1, second half: validate and store the reply pasted back from Claude. */
function importPastedQuestions(key, pastedText, count) {
  requireAdmin();
  var payload = parsePastedQuestions(pastedText);
  var questions = validateQuestions(payload);
  if (!questions.length) throw new Error('The reply contained no questions.');
  return storeDraft(key, questions, Number(count) || questions.length, 'pasted from Claude chat');
}

/** Option 2: write the quiz by hand – starts an empty draft in the question editor. */
function startManualQuestions(key) {
  requireAdmin();
  var rev = findRevision(key);
  if (!rev) throw new Error('Unknown revision ' + key);
  var existing = rev['Questions JSON'] ? JSON.parse(rev['Questions JSON']) : [];
  updateRevision(key, { 'Questions JSON': JSON.stringify(existing), Status: STATUS.DRAFTED });
  audit('manual questions started', key, {});
  return existing;
}

/** Option 3 (only when ANTHROPIC_API_KEY is set): generate directly through the Claude API. */
function generateQuestions(key, count) {
  requireAdmin();
  if (!apiConnected()) throw new Error('The Claude API is not connected. Add the ANTHROPIC_API_KEY script property to use this option.');
  var p = prepareQuestionPrompt(key, count);
  var payload = callClaude(QUESTION_SYSTEM_PROMPT, p.userText, QUESTION_SCHEMA);
  if (payload && payload.questions && payload.questions.length > p.count) payload.questions = payload.questions.slice(0, p.count);
  return storeDraft(key, validateQuestions(payload, p.count), p.count, 'Claude API');
}

/** Admin action: save hand edits to the drafted questions. */
function saveQuestions(key, questions) {
  requireAdmin();
  var clean = validateQuestions({ questions: questions });
  var rev = findRevision(key);
  if (rev.Status === STATUS.SENT) throw new Error('This quiz has already been sent; edit the Google Form directly.');
  updateRevision(key, { 'Questions JSON': JSON.stringify(clean), 'Question Count': clean.length, Status: STATUS.DRAFTED });
  audit('edited questions', key, { count: clean.length });
  return clean;
}

/** Admin action: skip a revision (e.g. administrative change, no quiz needed). */
function skipRevision(key, reason) {
  requireAdmin();
  updateRevision(key, { Status: STATUS.SKIPPED, Notes: 'Skipped: ' + (reason || 'no reason given') });
  audit('skipped', key, reason || '');
}

/** Admin action: point a revision at a specific old/new file when auto-detection picked wrong. */
function setRevisionFiles(key, newFileId, oldFileId) {
  requireAdmin();
  var rev = findRevision(key);
  var c = { docId: rev['Document ID'], oldRev: String(rev['Old Rev']), newRev: String(rev['New Rev']) };
  var comparedRev = '';
  if (oldFileId) {
    var oldName = Drive.Files.get(oldFileId, { supportsAllDrives: true, fields: 'name' }).name;
    comparedRev = revFromTitle(oldName);
    if (comparedRev && !isMajorRevision(comparedRev)) {
      throw new Error('"' + oldName + '" is minor revision ' + comparedRev + '. Link the last major revision instead.');
    }
  }
  var newParas = splitParagraphs(fileText(newFileId));
  var stats = oldFileId
    ? diffStats(diffParagraphs(splitParagraphs(fileText(oldFileId)), newParas))
    : { added: newParas.length, removed: 0, unchanged: 0 };
  updateRevision(key, {
    'New File ID': newFileId, 'Old File ID': oldFileId || '', 'Compared Rev': comparedRev, 'Diff Stats': JSON.stringify(stats),
    'Suggested Questions': suggestQuestionCount(stats, !oldFileId),
    Status: rev.Status === STATUS.NEEDS_ATTENTION ? STATUS.AWAITING_COUNT : rev.Status,
    Notes: 'Files set manually.'
  });
  audit('set files', key, { newFileId: newFileId, oldFileId: oldFileId, docId: c.docId });
}
