/**
 * Copy to src/LocalConfig.js (git-ignored) and fill in the IDs from the Drive URLs.
 * clasp pushes it to Apps Script; it never goes to GitHub.
 */
var LOCAL_CONFIG = {
  IN_IMPLEMENTATION_FOLDER_ID: 'folder ID of the "In Implementation" folder',
  QMS_RELEASED_FOLDER_ID: 'folder ID of the released QMS documents folder',
  TRAINING_FORMS_FOLDER_ID: 'folder ID where training Google Forms are saved',
  MASTER_LIST_SPREADSHEET_ID: 'spreadsheet ID of QP-424-02-T Documents Master List',
  ADMIN_EMAILS: []
};
