const assert = require('node:assert/strict');
const test = require('node:test');
const { isFeedbackReport, formatPrompt } = require('../scripts/runtime/chat.cjs');
const { selectEvidence } = require('../scripts/runtime/inspect-report.cjs');

const timePart = { kind: 'widget', title: 'World Clock', part: 'time' };
const targets = [
  timePart,
  { ...timePart, detail: 'Time value', leafText: '10:42', leafLabel: 'strong' },
  { ...timePart, detail: 'City label', leafText: 'New York', leafLabel: 'small' },
];

function reportWith(hits) {
  const text = 'Adjust the padding here.';
  return {
    version: 2,
    transcript: text,
    targets,
    segments: [{ start: 200, end: 1600, text, candidates: [[0, 1000]], ...hits }],
  };
}

test('chat shows page roles and visible values for the components around a pointed gap', () => {
  const spacing = { targets: [1, 2], axis: 'vertical', gapPx: 4 };
  const report = reportWith({ spacing, references: [{ start: 1200, end: 1500, text: 'here.', candidates: [[2, 320]] }] });
  assert.equal(isFeedbackReport(report), true);
  const prompt = formatPrompt(report);
  assert.match(prompt, /Gap between World Clock · time · Time value \(“10:42”\) \[T1\] and World Clock · time · City label \(“New York”\) \[T2\] \(~4 px vertically\)/);
  assert.match(prompt, /“here\.” → World Clock · time · City label \(“New York”\) \[T2\]/);
  assert.doesNotMatch(prompt, /\b(?:strong|small)\b/);
});

test('chat lists inner components without repeating candidates and formats older reports', () => {
  const report = reportWith({ candidates: [[0, 1000], [2, 220]], details: [[2, 220], [1, 110]] });
  assert.equal(isFeedbackReport(report), true);
  assert.match(formatPrompt(report), /Inside: World Clock · time · Time value \(“10:42”\) \[T1\] \(110 ms\)\n?$/);

  const legacy = reportWith({ candidates: [[2, 220]] });
  legacy.targets = [...targets.slice(0, 2), { ...timePart, leafLabel: 'small' }];
  assert.equal(isFeedbackReport(legacy), true);
  assert.match(formatPrompt(legacy), /World Clock · time · small \[T2\]/);
});

test('project component labels follow their containing section and control', () => {
  const report = reportWith({ candidates: [[0, 1000]] });
  report.targets = [{ kind: 'element', containerLabel: 'Billing', title: 'Change plan', detail: 'Plan name', leafText: 'Premium' }];
  assert.match(formatPrompt(report), /Billing · Change plan · Plan name \(“Premium”\) \[T0\]/);
});

test('report inspector resolves component IDs from details and gaps, and invalid IDs are rejected', () => {
  const report = reportWith({ spacing: { targets: [1, 2], axis: 'vertical', gapPx: 4 } });
  assert.deepEqual(selectEvidence(report, 200, 1600, false).targets.map(target => target.id), [0, 1, 2]);

  const detail = reportWith({ references: [{ start: 1200, end: 1500, text: 'here.', candidates: [], details: [[2, 75]] }] });
  assert.equal(isFeedbackReport(detail), true);
  assert.deepEqual(selectEvidence(detail, 200, 1600, false).targets.map(target => target.id), [0, 2]);

  report.segments[0].spacing.targets[1] = 3;
  assert.equal(isFeedbackReport(report), false);
  detail.segments[0].references[0].details[0][0] = 3;
  assert.equal(isFeedbackReport(detail), false);
});
