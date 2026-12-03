/**
 * Builds the Google Form quiz from the admin-approved questions.
 */
function createForm(key) {
  var user = requireAdmin();
  var rev = findRevision(key);
  if (!rev) throw new Error('Unknown revision ' + key);
  if (rev['Form ID']) throw new Error('A form already exists for this revision: ' + rev['Form URL']);
  if (!rev['Questions JSON']) throw new Error('Generate and review questions first.');
  var questions = validateQuestions({ questions: JSON.parse(rev['Questions JSON']) });
  if (!questions.length) throw new Error('Add at least one question first.');

  var title = rev['Document ID'] + ' Rev ' + rev['New Rev'] + ' – Training Quiz (' + rev.DCR + ')';
  var form = FormApp.create(title);
  form.setIsQuiz(true)
    .setDescription(
      'Training check for ' + rev['Document ID'] + ' ' + (rev.Title || '') + ', Rev ' + rev['New Rev'] + ' (' + rev.DCR + ').\n\n' +
      'Read the new revision first: ' + fileUrl(rev['New File ID']) + '\n\n' +
      'Pass mark: ' + cfg('PASS_PERCENT') + '%. Retake the quiz as many times as you need to pass – every attempt is recorded. ' +
      'This supplements, and does not replace, the read-and-understand training record.')
    .setAllowResponseEdits(false)      // each submission is a separate, logged attempt
    .setLimitOneResponsePerUser(false) // unlimited retakes
    .setShowLinkToRespondAgain(true)
    .setPublishingSummary(false)
    .setConfirmationMessage('Thank you. Your result is recorded for QMS training.');

  // Identify respondents by their verified company account.
  try {
    if (form.setEmailCollectionType) form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED);
    else form.setCollectEmail(true);
  } catch (e) { form.setCollectEmail(true); }
  try { form.setRequireLogin(true); } catch (e) { /* only available on Workspace domains */ }

  form.addCheckboxItem()
    .setTitle('Acknowledgement')
    .setChoiceValues(['I have read the new revision of ' + rev['Document ID'] + ' (Rev ' + rev['New Rev'] + ').'])
    .setRequired(true);

  questions.forEach(function (q, i) {
    var item = form.addMultipleChoiceItem();
    item.setTitle((i + 1) + '. ' + q.question)
      .setChoices(q.options.map(function (o, idx) { return item.createChoice(o, idx === q.correctIndex); }))
      .setPoints(1)
      .setRequired(true);
    if (q.explanation) {
      var fb = FormApp.createFeedback().setText(q.explanation + (q.sourceSection ? ' (See ' + q.sourceSection + '.)' : '')).build();
      item.setFeedbackForCorrect(fb).setFeedbackForIncorrect(fb);
    }
  });

  if (form.setPublished) form.setPublished(true);
  DriveApp.getFileById(form.getId()).moveTo(DriveApp.getFolderById(cfg('TRAINING_FORMS_FOLDER_ID')));

  updateRevision(key, {
    'Form ID': form.getId(), 'Form URL': form.getPublishedUrl(), 'Form Edit URL': form.getEditUrl(),
    Status: STATUS.FORM_CREATED
  });
  audit('form created', key, { formId: form.getId(), by: user });
  return { formUrl: form.getPublishedUrl(), editUrl: form.getEditUrl() };
}

/** Max score of a quiz form (sum of points on gradable items). */
function formMaxScore(form) {
  var total = 0;
  form.getItems(FormApp.ItemType.MULTIPLE_CHOICE).forEach(function (it) { total += it.asMultipleChoiceItem().getPoints(); });
  return total;
}
