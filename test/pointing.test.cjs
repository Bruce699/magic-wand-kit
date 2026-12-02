const assert = require('node:assert/strict');
const test = require('node:test');
const { selectEvidence } = require('../scripts/runtime/inspect-report.cjs');

const runtime = import('../scripts/runtime/public/pointing.js');
const frame = { camera: { x: 20, y: 10, zoom: 1.5 } };
const mapHeading = { key: 'map-head', kind: 'widget', title: 'Map', part: 'heading', leafPath: 'h2 > canvas' };
const calendarTitle = { key: 'calendar-head', kind: 'widget', title: 'Calendar', part: 'heading', leafPath: 'h2' };
const word = (text, start, end, estimated = false) => ({ text, start, end, estimated });

function recordTarget(recordPoint, trace, target, start, until, local) {
  for (let time = start; time < until; time += 50) {
    recordPoint(trace, { t: time, point: { x: 10, y: 20 }, target, local, state: frame });
  }
}

function reportOf(buildPointingReport, pointing, words, duration) {
  return buildPointingReport({ pointing, duration, localSpeech: true }, [{
    text: words.map(item => item.text).join(' '), start: words[0].start, end: words.at(-1).end, words, final: true,
  }]);
}

test('two references in one phrase follow different targets despite unequal dwell', async () => {
  const { createPointingTrace, recordPoint, buildPointingReport } = await runtime;
  const trace = createPointingTrace();
  recordTarget(recordPoint, trace, mapHeading, 0, 1200, [.2, .5]);
  recordTarget(recordPoint, trace, calendarTitle, 1200, 1900, [.83, .5]);
  const report = reportOf(buildPointingReport, trace, [
    word('Make', 100, 250), word('this', 350, 490), word('smaller', 500, 1000),
    word('then', 1050, 1190), word('move', 1220, 1320), word('this', 1450, 1600),
  ], 1900);
  assert.equal(report.segments[0].candidates[0][0], 0);
  assert.deepEqual(report.segments[0].references.map(ref => ref.candidates[0][0]), [0, 1]);
  assert.deepEqual(report.segments[0].references.map(ref => ref.point), [[.2, .5], [.83, .5]]);
  assert.equal(report.speech.timing, 'native-word');
  const evidence = selectEvidence(report, 1250, 1600, true);
  assert.equal(evidence.pointer.rows[0][0], 1250);
  assert.ok(evidence.words.rows.some(row => row[2] === 'this'));
});

test('close alternatives stay ambiguous and estimated words do not invent a precise anchor', async () => {
  const { createPointingTrace, recordPoint, buildPointingReport } = await runtime;
  const trace = createPointingTrace();
  recordTarget(recordPoint, trace, mapHeading, 0, 500, [.2, .5]);
  recordTarget(recordPoint, trace, calendarTitle, 500, 1000, [.83, .5]);
  const report = reportOf(buildPointingReport, trace, [word('this', 450, 550)], 1000);
  assert.equal(report.segments[0].references[0].ambiguous, true);
  const estimated = reportOf(buildPointingReport, trace, [word('this', 450, 550, true)], 1000);
  assert.equal(estimated.speech.timing, 'native-estimated');
  assert.deepEqual(estimated.segments[0].references, []);
});

test('navigation and stalled samples preserve gaps, and pointing resumes on a new frame', async () => {
  const { createPointingTrace, recordPoint, buildPointingReport } = await runtime;
  const trace = createPointingTrace();
  recordTarget(recordPoint, trace, mapHeading, 0, 150, [.15, .2]);
  recordPoint(trace, { t: 150, gap: 'navigation' });
  recordPoint(trace, { t: 800, point: { x: 10, y: 20 }, target: calendarTitle,
    local: [.9, .8], state: { camera: { x: -120, y: -100, zoom: 2 } } });
  const report = reportOf(buildPointingReport, trace, [word('this', 400, 525)], 1500);
  assert.deepEqual(report.visits.rows, [
    [0, 150, 0, 0, null],
    [150, 800, null, 0, 'navigation'],
    [800, 980, 1, 1, null],
    [980, 1500, null, 1, 'unsampled'],
  ]);
  assert.equal(report.frames.length, 2);
  assert.deepEqual(report.segments[0].references[0].candidates, []);
  assert.equal(report.segments[0].references[0].ambiguous, true);
});

test('two positions inside one exact element stay distinct', async () => {
  const { createPointingTrace, recordPoint, buildPointingReport } = await runtime;
  const trace = createPointingTrace();
  recordTarget(recordPoint, trace, mapHeading, 0, 650, [.1, .45]);
  recordTarget(recordPoint, trace, mapHeading, 650, 1400, [.92, .47]);
  const report = reportOf(buildPointingReport, trace, [
    word('this', 130, 240), word('side', 250, 380), word('then', 625, 770),
    word('this', 940, 1040), word('side', 1050, 1170),
  ], 1400);
  assert.equal(report.targets.length, 1);
  const references = report.segments[0].references;
  assert.deepEqual(references.map(ref => ref.candidates[0][0]), [0, 0]);
  assert.deepEqual(references.map(ref => ref.point), [[.1, .45], [.92, .47]]);
});

test('a multi-second word cannot name a precise target across a pause', async () => {
  const { createPointingTrace, recordPoint, buildPointingReport } = await runtime;
  const trace = createPointingTrace();
  recordPoint(trace, { t: 0, gap: 'no-target' });
  recordTarget(recordPoint, trace, mapHeading, 4850, 5350, [.2, .5]);
  const report = reportOf(buildPointingReport, trace, [word('Put', 100, 400), word('this…', 400, 5350)], 5500);
  const [segment] = report.segments;
  assert.deepEqual(segment.candidates.map(([id]) => id), [0]);
  assert.deepEqual(segment.references, [{ text: 'this…', start: 400, end: 5350, candidates: [], ambiguous: true }]);
  assert.equal(segment.ambiguous, true);
});

test('phrase pointing groups the children of a named part and keeps the sampled leaves', async () => {
  const { createPointingTrace, recordPoint, buildPointingReport } = await runtime;
  const trace = createPointingTrace();
  const badge = { kind: 'widget', widget: 'map', title: 'Map', part: 'location', path: '.map-tag' };
  const title = { ...badge, key: 'widget|map|.map-tag|strong', leafPath: 'strong', leafLabel: 'strong' };
  const subtitle = { ...badge, key: 'widget|map|.map-tag|small', leafPath: 'small', leafLabel: 'small' };
  recordTarget(recordPoint, trace, title, 0, 350, [.3, .4]);
  recordTarget(recordPoint, trace, subtitle, 350, 700, [.6, .4]);
  recordTarget(recordPoint, trace, calendarTitle, 700, 1150, [.5, .5]);

  const report = reportOf(buildPointingReport, trace, [
    word('Keep', 30, 120), word('it', 120, 200), word('left', 200, 550), word('aligned.', 550, 1000),
  ], 1150);
  const [id, dwell] = report.segments[0].candidates[0];
  assert.equal(report.targets[id].leafPath, '.map-tag');
  assert.equal(dwell, 700);
  assert.deepEqual([...new Set(report.pointer.rows.map(row => row[3]))], [0, 1, 2]);
});
