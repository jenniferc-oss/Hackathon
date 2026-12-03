// Run with: node --test qms-training-quiz/tests
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/Logic.js');

test('extractDocId pulls the identifier from the DCR cell', () => {
  assert.equal(L.extractDocId('QP-758-11-W - Device History Record Review'), 'QP-758-11-W');
  assert.equal(L.extractDocId('QMS-PRD-099 Device Release Inspection Work Instructions'), 'QMS-PRD-099');
  assert.equal(L.extractDocId('TPX-PWI-251 Palletization work instruction'), 'TPX-PWI-251');
  assert.equal(L.extractDocId('QP-758 Control of Product Inspection'), 'QP-758');
  assert.equal(L.extractDocId(''), '');
});

test('isTrainableDocId keeps procedures and work instructions only', () => {
  assert.ok(L.isTrainableDocId('QP-758'));
  assert.ok(L.isTrainableDocId('QP-758-11-W'));
  assert.ok(L.isTrainableDocId('TPX-PWI-251'));
  assert.ok(!L.isTrainableDocId('QP-758-02-F'));
  assert.ok(!L.isTrainableDocId('QP-424-02-T'));
  assert.ok(!L.isTrainableDocId('QMS-PRD-099'));
});

test('normalizeRev and revFromTitle', () => {
  assert.equal(L.normalizeRev('01'), '1');
  assert.equal(L.normalizeRev('2.0'), '2');
  assert.equal(L.normalizeRev('1.1'), '1.1');
  assert.equal(L.normalizeRev('N/A (QMS-PRD-099 Rev 4)'), '');
  assert.equal(L.revFromTitle('OBSOLETE-QP-758-09-W Rev 2 Device History Record Review'), '2');
  assert.equal(L.revFromTitle('QP-758 Rev 2 - Control of Product'), '2');
  assert.equal(L.revFromTitle('QP-758-10-T - Rev 1  Receiving'), '1');
});

test('titleMatchesDocId does not confuse parent and child documents', () => {
  assert.ok(L.titleMatchesDocId('QP-758 Rev 2 - Control of Product', 'QP-758'));
  assert.ok(!L.titleMatchesDocId('QP-758-09-W Rev 3 Device History', 'QP-758'));
  assert.ok(L.titleMatchesDocId('OBSOLETE-QP-758-09-W Rev 2 Device', 'QP-758-09-W'));
  assert.ok(L.titleMatchesDocId('QP-758-11-W Rev 1 - Device History', 'QP-758-11-W'));
  assert.ok(!L.titleMatchesDocId('DCR-26-166 - QP-758-11-W', 'QP-758-11-W'));
  assert.ok(L.isExcludedTitle('DRAFT QP-758-08-T Rev 2'));
  assert.ok(L.isExcludedTitle('QP-758 Rev 2 (Tracked Changes).pdf'));
});

test('parseDcrChangeTable reads the Section 1 table', () => {
  const rows = [
    ['**Document Number and Title**', '**Old Rev**', '**New Rev**', '**Type of Change**', '**Summary of Changes**', '**Location for Released File**', '**Training Required** **(Depts or Roles)**', '**Type of Training**'],
    ['QP-758-11-W - Device History Record Review', 'N/A (QMS-PRD-099 Rev 4)', '1', 'Initial Release', 'Rev 1 summary', '758 folder', 'Quality (QA reviewers), Production Manager', 'OTJ'],
    ['QMS-PRD-099 Device Release Inspection Work Instructions', '', 'N/A', 'Obsoletion', 'Replaced', 'n/a', 'n/a', 'N/A'],
    ['QP-758-09-W - Device History Record Review & Product Release Authorization', '2', '3', 'Initial Release', 'Clarified DMF', '758 folder', 'Quality (QA and QC), Production Manager', 'R&U']
  ];
  const parsed = L.parseDcrChangeTable(rows);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[2].docId, 'QP-758-09-W');
  assert.equal(parsed[2].oldRev, '2');
  assert.equal(parsed[2].newRev, '3');
  const trainable = L.selectTrainableChanges(parsed);
  assert.deepEqual(trainable.map((c) => c.docId), ['QP-758-11-W', 'QP-758-09-W']);
  assert.equal(L.parseDcrChangeTable([['Name', 'Title']]), null);
  assert.equal(L.dcrNumberFromName('DCR-26-166 QA Release updates'), 'DCR-26-166');
});

test('diffParagraphs finds added and removed paragraphs', () => {
  const oldP = ['Scope', 'QC releases all devices.', 'Issue a Certificate of Conformance.', 'Records'];
  const newP = ['Scope', 'QC releases all devices except DMF outputs.', 'Records', 'QA releases DMF outputs on QP-758-02-F.'];
  const diff = L.diffParagraphs(oldP, newP);
  const stats = L.diffStats(diff);
  assert.equal(stats.added, 2);
  assert.equal(stats.removed, 2);
  assert.equal(stats.unchanged, 2);
  const text = L.formatDiffForPrompt(diff, 0);
  assert.match(text, /^- Issue a Certificate of Conformance\.$/m);
  assert.match(text, /^\+ QA releases DMF outputs/m);
  assert.equal(L.suggestQuestionCount(stats, false), 3);
  assert.equal(L.suggestQuestionCount(stats, true), 10);
});

test('business days skip weekends and holidays', () => {
  // Thu 2026-12-03 + 15 business days = Thu Dec 24; two holidays push it to Mon Dec 28
  assert.equal(L.ymd(L.addBusinessDays(new Date(2026, 11, 3), 15, [])), '2026-12-24');
  assert.equal(L.ymd(L.addBusinessDays(new Date(2026, 11, 3), 15, ['2026-12-21', '2026-12-25'])), '2026-12-28');
  assert.equal(L.businessDaysBetween(new Date(2026, 11, 4), new Date(2026, 11, 7)), 1); // Fri -> Mon
});

test('assignmentStatus flags overdue after 15 business days', () => {
  const sentAt = new Date(2026, 10, 2); // Mon Nov 2
  assert.equal(L.assignmentStatus({ sentAt, attempts: 0, passed: false }, new Date(2026, 10, 23), 15, []), 'In progress');
  assert.equal(L.assignmentStatus({ sentAt, attempts: 0, passed: false }, new Date(2026, 10, 24), 15, []), 'Overdue');
  assert.equal(L.assignmentStatus({ sentAt, attempts: 1, passed: false }, new Date(2026, 10, 10), 15, []), 'In progress (below pass mark)');
  assert.equal(L.assignmentStatus({ sentAt, attempts: 1, passed: true }, new Date(2027, 0, 1), 15, []), 'Completed');
});

const EMPLOYEES = [
  { id: 'CEO', roleTitle: 'CEO', department: 'Top Management', name: 'A B', status: 'Active' },
  { id: 'RQC-001', roleTitle: 'Director of Regulatory, Quality and Clinical', department: 'Regulatory, Quality, Clinical', name: 'C D', status: 'Active' },
  { id: 'RQC-002', roleTitle: 'Quality Lead', department: 'Regulatory, Quality, Clinical', name: 'E F', status: 'Active' },
  { id: 'RQC-004', roleTitle: 'Quality Assurance Associate', department: 'Regulatory, Quality, Clinical', name: '-', status: 'Active' },
  { id: 'QC-001', roleTitle: 'Quality Control Associate', department: 'Regulatory, Quality, Clinical', name: 'G H', status: 'Active' },
  { id: 'FNC-001', roleTitle: 'Director of Finance', department: 'Finance', name: 'I J', status: 'Active' },
  { id: 'PRD-001', roleTitle: 'Production Manager', department: 'Production', name: 'K L', status: 'Active' },
  { id: 'PRD-002', roleTitle: 'Senior Robot Builder - 1', department: 'Production', name: 'M N', status: 'Active' },
  { id: 'MFG-001', roleTitle: 'Manufacturing and Operations Manager', department: 'Manufacturing and Operations', name: 'O P', status: 'Active' },
  { id: 'MFG-003', roleTitle: 'Manufacturing Engineering Intern', department: 'Manufacturing and Operations', name: 'Q R', status: 'Inactive' },
  { id: 'ENG-INT-001', roleTitle: 'Forward Deployed Engineering Intern', department: 'Engineering', name: 'S T', status: 'Active' }
];

test('tokenizeRoleCell handles teams, "and" lists and except clauses', () => {
  const t = L.tokenizeRoleCell('CEO, SLS and CSM Teams, RQC Team, PRD and MFG Teams, except SCM-004, MFG-003');
  assert.deepEqual(t.include, ['CEO', 'SLS Team', 'CSM Teams', 'RQC Team', 'PRD Team', 'MFG Teams']);
  assert.deepEqual(t.exclude, ['SCM-004', 'MFG-003']);
  assert.deepEqual(L.tokenizeRoleCell('Quality (QA reviewers), Production Manager').include, ['Quality', 'Production Manager']);
  assert.deepEqual(L.tokenizeRoleCell('N/A').include, []);
  assert.deepEqual(L.tokenizeRoleCell('Production, Engineering, QA, QC and ').include, ['Production', 'Engineering', 'QA', 'QC']);
});

test('resolveRecipients merges bases, applies excepts and skips vacant roles', () => {
  const r = L.resolveRecipients([
    { basis: 'Reviewer', cell: 'PRD-001, RQC-002' },
    { basis: 'Approver', cell: 'RQC-001' },
    { basis: 'Training', cell: 'Trexo Team except Finance' },
    { basis: 'Training', cell: 'RQC-004, Importer, RB-001' }
  ], EMPLOYEES);
  const ids = r.people.map((p) => p.employee.id);
  assert.ok(ids.includes('PRD-001'));
  assert.ok(!ids.includes('FNC-001'), 'Finance excluded');
  assert.ok(!ids.includes('MFG-003'), 'Inactive skipped');
  assert.ok(!ids.includes('RQC-004'), 'Vacant skipped');
  const prd = r.people.find((p) => p.employee.id === 'PRD-001');
  assert.deepEqual(prd.bases, ['Reviewer', 'Training']);
  assert.deepEqual(r.unresolved.map((u) => u.token), ['Importer', 'RB-001']);
  assert.equal(r.skipped[0].reason, 'Position vacant');
});

test('team aliases and role titles resolve', () => {
  const rb = L.resolveToken('Robot Builders', EMPLOYEES);
  assert.deepEqual(rb.employees.map((e) => e.id), ['PRD-002']);
  const pm = L.resolveToken('Production Manager', EMPLOYEES);
  assert.deepEqual(pm.employees.map((e) => e.id), ['PRD-001']);
  const eng = L.resolveToken('ENG Team', EMPLOYEES);
  assert.deepEqual(eng.employees.map((e) => e.id), ['ENG-INT-001']);
  const qc = L.resolveToken('QC', EMPLOYEES);
  assert.deepEqual(qc.employees.map((e) => e.id), ['QC-001']);
});

test('misc helpers', () => {
  assert.equal(L.parentProcedureId('QP-758-11-W'), 'QP-758');
  assert.equal(L.parentProcedureId('TPX-PWI-251'), '');
  assert.equal(L.emailFromPattern('Jane Q Doe', '{first}{lastInitial}@example.com'), 'janed@example.com');
  assert.equal(L.emailFromPattern('-', '{first}@x.com'), '');
  assert.ok(L.isPassing(8, 10, 80));
  assert.ok(!L.isPassing(7, 10, 80));
});

test('validateQuestions enforces shape', () => {
  const ok = L.validateQuestions({ questions: [{ question: 'Q?', options: ['a', 'b', 'c'], correctIndex: 1, explanation: 'e' }] }, 1);
  assert.equal(ok[0].correctIndex, 1);
  assert.throws(() => L.validateQuestions({ questions: [{ question: 'Q?', options: ['a', 'a'], correctIndex: 0 }] }), /duplicate/);
  assert.throws(() => L.validateQuestions({ questions: [{ question: 'Q?', options: ['a', 'b'], correctIndex: 2 }] }), /correctIndex/);
  assert.throws(() => L.validateQuestions({ questions: [] }, 3), /Expected 3/);
});
