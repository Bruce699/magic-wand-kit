const maxCandidates = 3;

function pathGeometry(samples) {
  const points = [];
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  let length = 0;
  let doubleArea = 0;
  for (const [, x, y] of samples) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const previous = points.at(-1);
    if (previous) {
      const delta = Math.hypot(x - previous[0], y - previous[1]);
      if (delta < .5) continue;
      length += delta;
      doubleArea += previous[0] * y - x * previous[1];
    }
    points.push([x, y]);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (points.length < 2) return null;
  const first = points[0];
  const last = points.at(-1);
  const width = right - left;
  const height = bottom - top;
  const area = Math.abs(doubleArea + last[0] * first[1] - first[0] * last[1]) / 2;
  const span = Math.hypot(width, height);
  const gap = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const closed = points.length >= 4 && Math.min(width, height) >= 9 &&
    gap <= Math.max(5, Math.min(span * .24, length * .16)) && area >= width * height * .24;
  return { points, left, top, right, bottom, width, height, span, closed };
}

function inside(points, x, y) {
  let contained = false;
  for (let index = 0, previous = points.length - 1; index < points.length; previous = index++) {
    const [x1, y1] = points[previous];
    const [x2, y2] = points[index];
    if ((y1 > y) !== (y2 > y) && x < x1 + (x2 - x1) * (y - y1) / (y2 - y1)) contained = !contained;
  }
  return contained;
}

function scoreContained(shape, bounds) {
  const [x, y, width, height] = bounds;
  if (x + width < shape.left || x > shape.right || y + height < shape.top || y > shape.bottom) return 0;

  const loopArea = shape.width * shape.height;
  const boxArea = width * height;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  if (boxArea > loopArea * 1.6 || !inside(shape.points, centerX, centerY)) return 0;

  // Sample the element box through its interior so rectangles partly cut by the loop score lower.
  let included = 0;
  for (const u of [.15, .5, .85]) {
    for (const v of [.15, .5, .85]) {
      if (inside(shape.points, x + width * u, y + height * v)) included++;
    }
  }
  if (included < 5) return 0;

  const center = Math.hypot((centerX - shape.left) / shape.width - .5,
    (centerY - shape.top) / shape.height - .5);
  const fit = Math.min(1, boxArea / (loopArea * .35));
  return included / 9 * .6 + Math.max(0, 1 - center * 1.8) * .24 + fit * .16;
}

function distanceToBox([px, py], [x, y, width, height]) {
  return Math.hypot(Math.max(x - px, 0, px - x - width), Math.max(y - py, 0, py - y - height));
}

function scoreNearPath(shape, bounds) {
  const [x, y, width, height] = bounds;
  const margin = Math.min(24, Math.max(8, shape.span * .12));
  if (x + width < shape.left - margin || x > shape.right + margin ||
      y + height < shape.top - margin || y > shape.bottom + margin) return 0;
  if (Math.hypot(width, height) > Math.max(85, shape.span * 1.8)) return 0;

  const first = distanceToBox(shape.points[0], bounds);
  const last = distanceToBox(shape.points.at(-1), bounds);
  let path = Math.min(first, last);
  for (const point of shape.points) path = Math.min(path, distanceToBox(point, bounds));

  const endScore = Math.max(0, 1 - Math.min(first, last) / margin);
  const pathScore = Math.max(0, 1 - path / margin);
  return endScore * .75 + pathScore * .25;
}

export function interpretInk(strokes) {
  return strokes.map(stroke => {
    const shape = pathGeometry(stroke.points);
    if (!shape || shape.span < 7) return { kind: 'open', candidates: [], ambiguous: true };
    const scores = new Map();
    for (const { targetId, bounds } of stroke.candidates ?? []) {
      if (!Number.isInteger(targetId) || targetId < 0 || !Array.isArray(bounds) || bounds.length !== 4 ||
          !bounds.every(Number.isFinite) || bounds[2] <= 0 || bounds[3] <= 0) continue;
      const score = shape.closed ? scoreContained(shape, bounds) : scoreNearPath(shape, bounds);
      if (score > 0) scores.set(targetId, Math.max(score, scores.get(targetId) ?? 0));
    }

    const ordered = [...scores].sort((a, b) => b[1] - a[1]);
    const minimumScore = shape.closed ? .4 : .22;
    const candidates = ordered.filter(([, score]) => score >= minimumScore).slice(0, maxCandidates);
    const [first, second] = candidates;
    return {
      kind: shape.closed ? 'closed' : 'open',
      candidates: candidates.map(([id]) => id),
      ambiguous: !first || first[1] < (shape.closed ? .56 : .6) || Boolean(second && first[1] - second[1] < .18),
    };
  });
}
