const maxContinuousSample = 180;
const maxReferenceWordSpan = 1200;
const referenceWords = new Set(['this', 'these', 'that', 'those', 'here', 'there']);
const referenceFollowers = new Set(['one', 'ones', 'part', 'side']);

export function createPointingTrace() {
  return { samples: [], targets: [], targetIds: new Map(), frames: [], frameKey: '' };
}

export function rememberTarget(trace, target) {
  if (!target) return null;
  let id = trace.targetIds.get(target.key);
  if (id === undefined) {
    id = trace.targets.length;
    trace.targetIds.set(target.key, id);
    const { key, ...description } = target;
    trace.targets.push(description);
  }
  return id;
}

export function recordPoint(trace, { t, point, target, local, state, gap = null }) {
  const previous = trace.samples.at(-1);
  if (previous && previous.gap === gap && gap) return;

  let frame = trace.frames.length - 1;
  if (state) {
    const key = JSON.stringify(state);
    if (key !== trace.frameKey) {
      trace.frameKey = key;
      frame = trace.frames.push({ t, ...state }) - 1;
    }
  }

  trace.samples.push({
    t,
    x: point ? Math.round(point.x * 10) / 10 : null,
    y: point ? Math.round(point.y * 10) / 10 : null,
    targetId: rememberTarget(trace, target),
    u: local?.[0] ?? null,
    v: local?.[1] ?? null,
    frame: frame < 0 ? null : frame,
    gap,
  });
}

function makeVisits(samples, duration) {
  const visits = [];
  function add(start, end, targetId, frame, gap) {
    if (end <= start) return;
    const previous = visits.at(-1);
    if (previous && previous.end === start && previous.targetId === targetId &&
        previous.frame === frame && previous.gap === gap) previous.end = end;
    else visits.push({ start, end, targetId, frame, gap });
  }

  for (const [index, sample] of samples.entries()) {
    const end = Math.min(duration, samples[index + 1]?.t ?? duration);
    // An inactive browser can leave a long gap between timer callbacks.
    const observedEnd = sample.gap ? end : Math.min(end, sample.t + maxContinuousSample);
    add(sample.t, observedEnd, sample.targetId, sample.frame, sample.gap);
    add(observedEnd, end, null, sample.frame, 'unsampled');
  }
  return visits;
}

function firstWhere(rows, eligible) {
  let left = 0;
  let right = rows.length;
  while (left < right) {
    const middle = (left + right) >>> 1;
    if (eligible(rows[middle])) right = middle;
    else left = middle + 1;
  }
  return left;
}

function overlap(a, b, start, end) {
  return Math.max(0, Math.min(b, end) - Math.max(a, start));
}

function rankWindow(visits, targets, start, end, focus = null, componentIds = null) {
  const ranks = new Map();
  const sequence = [];
  for (let index = firstWhere(visits, visit => visit.end > start); index < visits.length; index++) {
    const visit = visits[index];
    if (visit.start >= end) break;
    const id = componentIds?.[visit.targetId] ?? visit.targetId;
    const target = targets[id];
    if (!target || visit.gap || target.kind === 'canvas') continue;
    const dwell = overlap(visit.start, visit.end, start, end);
    if (dwell === 0) continue;
    const focused = focus ? overlap(visit.start, visit.end, focus[0], focus[1]) : 0;
    const rank = ranks.get(id) ?? { id, dwell: 0, score: 0 };
    rank.dwell += dwell;
    rank.score += dwell + focused * 2;
    ranks.set(id, rank);
    if (dwell >= 95) sequence.push([id, Math.max(visit.start, start), Math.min(visit.end, end)]);
  }
  const ordered = [...ranks.values()].sort((a, b) => b.score - a.score || b.dwell - a.dwell);
  const [first, second] = ordered;
  return {
    candidates: ordered.slice(0, 3).map(rank => [rank.id, rank.dwell]),
    ambiguous: !first || first.dwell < 90 || Boolean(second && second.score >= first.score * .62),
    sequence,
  };
}

function componentTargetIds(trace) {
  // At phrase level, moving across text and decoration can still be pointing at one named widget part.
  return trace.targets.map((target, id) => {
    if (target.kind !== 'widget' || !target.widget || !target.path || target.path === target.leafPath) return id;
    return rememberTarget(trace, {
      ...target,
      key: `widget|${target.widget}|${target.path}|${target.path}`,
      leafPath: target.path,
      leafBox: target.box,
      leafLabel: undefined,
    });
  });
}

const token = value => value.toLowerCase().replace(/[^\p{L}]/gu, '');

function referenceAnchors(words, visits, trace, duration) {
  const result = [];
  for (let index = 0; index < words.length; index++) {
    const word = words[index];
    const name = token(word.text);
    const next = words[index + 1];
    const follower = next && token(next.text);
    const previous = words[index - 1];
    if (!referenceWords.has(name) || (name === 'that' && !referenceFollowers.has(follower)) ||
        (name === 'there' && ['is', 'are', 'was', 'were'].includes(follower))) continue;
    const paired = referenceFollowers.has(follower);
    const last = paired ? next : word;
    if (paired) index++;
    // Receipt timing and interpolated words do not identify a reliable cursor moment.
    if (word.estimated || last.estimated || last.end <= word.start) continue;
    const text = [previous && token(previous.text) === 'over' ? previous.text : null, word.text, paired ? last.text : null]
      .filter(Boolean).join(' ');
    const start = Math.min(duration, word.start);
    const end = Math.min(duration, last.end);
    if (end <= start) continue;
    // A long alignment can include a pause. Keep the window for inspection without naming a target.
    if (word.end - word.start > maxReferenceWordSpan || last.end - last.start > maxReferenceWordSpan) {
      result.push({ text, start, end, candidates: [], ambiguous: true });
      continue;
    }
    const rank = rankWindow(visits, trace.targets, Math.max(0, start - 200),
      Math.min(duration, end + 220), [start, end]);
    const anchor = { text, start, end, candidates: rank.candidates, ambiguous: rank.ambiguous };
    const selected = rank.candidates[0]?.[0];
    const midpoint = (start + end) / 2;
    let distance = 140;
    const firstSample = firstWhere(trace.samples, point => point.t >= start - 140);
    for (let sampleIndex = firstSample; sampleIndex < trace.samples.length; sampleIndex++) {
      const point = trace.samples[sampleIndex];
      if (point.t > end + 140) break;
      const delta = Math.abs(point.t - midpoint);
      if (point.targetId === selected && point.u !== null && point.v !== null && delta < distance) {
        anchor.point = [point.u, point.v];
        distance = delta;
      }
    }
    result.push(anchor);
  }
  return result;
}

function speechTiming(native, words) {
  if (!native) return 'browser-estimated';
  return words.some(word => !word[3]) ? 'native-word' : 'native-estimated';
}

export function buildPointingReport(entry, spoken) {
  const trace = entry.pointing;
  const visits = makeVisits(trace.samples, entry.duration);
  const componentIds = componentTargetIds(trace);
  const words = [];
  const segments = spoken.map(({ words: segmentWords = [], ...segment }) => {
    const wordStart = words.length;
    for (const word of segmentWords) words.push([word.start, word.end, word.text, Boolean(word.estimated)]);
    const nativeTiming = entry.localSpeech && segmentWords.some(word => !word.estimated);
    const rank = rankWindow(visits, trace.targets,
      Math.max(0, segment.start - (nativeTiming ? 220 : 1500)),
      Math.min(entry.duration, segment.end + (nativeTiming ? 170 : 0)), null, componentIds);
    const references = nativeTiming ? referenceAnchors(segmentWords, visits, trace, entry.duration) : [];
    return {
      ...segment,
      ...(segmentWords.length && { wordRange: [wordStart, words.length] }),
      candidates: rank.candidates,
      references,
      ambiguous: references.length ? references.some(reference => reference.ambiguous) : rank.ambiguous,
      sequence: rank.sequence.slice(0, 12),
    };
  });

  const transcript = segments.map(segment => segment.text).join(' ');
  let previousTime = 0;
  return {
    version: 2,
    id: entry.id,
    createdAt: entry.createdAt,
    durationMs: entry.duration,
    transcript,
    speech: {
      ...(entry.speechEngine && { engine: entry.speechEngine }),
      error: entry.speechError || (transcript ? null : 'no-speech'),
      detail: entry.speechDetail || null,
      timing: !transcript ? 'unavailable' : speechTiming(entry.localSpeech, words),
    },
    segments,
    words: { columns: ['startMs', 'endMs', 'text', 'estimated'], rows: words },
    targets: trace.targets,
    pointer: {
      columns: ['dtMs', 'x', 'y', 'targetId', 'localX', 'localY', 'frameId', 'gap'],
      rows: trace.samples.map(sample => {
        const delta = sample.t - previousTime;
        previousTime = sample.t;
        return [delta, sample.x, sample.y, sample.targetId, sample.u, sample.v, sample.frame, sample.gap];
      }),
    },
    visits: {
      columns: ['startMs', 'endMs', 'targetId', 'frameId', 'gap'],
      rows: visits.map(visit => [visit.start, visit.end, visit.targetId, visit.frame, visit.gap]),
    },
    frames: trace.frames,
    page: { start: entry.startPage, end: entry.endPage },
  };
}
