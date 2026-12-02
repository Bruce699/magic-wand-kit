const assert = require('node:assert/strict');
const test = require('node:test');

const geometry = import('../scripts/runtime/public/ink-geometry.js');
const target = (targetId, bounds) => ({ targetId, bounds });

function ellipse(x, y, rx, ry, degrees) {
  return Array.from({ length: 33 }, (_, index) => {
    const angle = degrees / 32 * index * Math.PI / 180;
    return [index * 12, x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
  });
}

test('a small gap still targets the enclosed icon, without changing the saved path', async () => {
  const { interpretInk } = await geometry;
  const points = ellipse(100, 100, 38, 29, 333);
  const saved = structuredClone(points);
  const [mark] = interpretInk([{ points, candidates: [
    target(0, [46, 78, 22, 20]),
    target(1, [88, 90, 24, 20]),
    target(2, [20, 25, 180, 150]),
  ] }]);
  assert.deepEqual(mark, { kind: 'closed', candidates: [1], ambiguous: false });
  assert.deepEqual(points, saved);
  assert.notDeepEqual(points[0].slice(1), points.at(-1).slice(1));
});

test('a loop around two equally plausible icons preserves both as ambiguous', async () => {
  const { interpretInk } = await geometry;
  const [mark] = interpretInk([{ points: ellipse(100, 100, 48, 37, 360), candidates: [
    target(0, [71, 90, 18, 20]),
    target(1, [111, 90, 18, 20]),
  ] }]);
  assert.equal(mark.kind, 'closed');
  assert.deepEqual([...mark.candidates].sort(), [0, 1]);
  assert.equal(mark.ambiguous, true);
});

test('an open arc stays open and an underline can suggest a nearby label', async () => {
  const { interpretInk } = await geometry;
  const [arc, underline] = interpretInk([
    { points: ellipse(100, 100, 40, 28, 255), candidates: [target(1, [90, 90, 20, 20])] },
    { points: [[0, 65, 72], [30, 85, 74], [60, 115, 71]], candidates: [
      target(1, [63, 53, 56, 16]),
      target(2, [68, 104, 56, 16]),
    ] },
  ]);
  assert.deepEqual(arc, { kind: 'open', candidates: [], ambiguous: true });
  assert.deepEqual(underline, { kind: 'open', candidates: [1], ambiguous: false });
});

test('click-sized motion cannot become an enclosure', async () => {
  const { interpretInk } = await geometry;
  const [mark] = interpretInk([{ points: ellipse(100, 100, 2, 2, 360), candidates: [target(0, [98, 98, 3, 3])] }]);
  assert.deepEqual(mark, { kind: 'open', candidates: [], ambiguous: true });
});
