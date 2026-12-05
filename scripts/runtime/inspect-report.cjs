const fs = require('node:fs/promises');
const { parseArgs } = require('node:util');

const rows = value => Array.isArray(value) ? value : [];

function inWindow(start, end, from, to) {
  return start <= to && end >= from;
}

function selectEvidence(report, from, to, includePoints) {
  if (report.version === 1) {
    return {
      version: 1,
      windowMs: [from, to],
      segments: rows(report.segments).filter(segment => inWindow(segment.start, segment.end, from, to)),
      ...(includePoints && { trail: rows(report.trail).filter(point => inWindow(point.t, point.t, from, to)) }),
    };
  }
  if (report.version !== 2) throw new Error('Unsupported report version.');

  const ids = new Set();
  const segments = rows(report.segments).filter(segment => inWindow(segment.start, segment.end, from, to)).map(segment => ({
    ...segment,
    references: rows(segment.references).filter(reference => inWindow(reference.start, reference.end, from, to)),
    sequence: rows(segment.sequence).filter(([, start, end]) => inWindow(start, end, from, to)),
  }));
  for (const segment of segments) {
    for (const match of [segment, ...segment.references]) {
      for (const [id] of [...rows(match.candidates), ...rows(match.details)]) ids.add(id);
      for (const id of rows(match.spacing?.targets)) ids.add(id);
    }
    for (const [id] of segment.sequence) ids.add(id);
  }
  const ink = rows(report.ink).filter(stroke => inWindow(stroke.start, stroke.end, from, to))
    .map(({ points, ...stroke }) => {
      stroke.candidates.forEach(id => ids.add(id));
      return includePoints ? { ...stroke, points } : stroke;
    });
  const visits = rows(report.visits?.rows).filter(([start, end]) => inWindow(start, end, from, to));
  for (const [, , targetId] of visits) if (targetId !== null) ids.add(targetId);
  let time = 0;
  const points = includePoints ? rows(report.pointer?.rows).flatMap(([delta, ...row]) => {
    time += delta;
    if (!inWindow(time, time, from, to)) return [];
    const [, , targetId] = row;
    if (targetId !== null) ids.add(targetId);
    return [[time, ...row]];
  }) : null;
  const frames = new Set(visits.map(visit => visit[3]));
  return {
    version: 2,
    windowMs: [from, to],
    timing: report.speech?.timing,
    segments,
    ...(ink.length && { ink }),
    targets: [...ids].sort((a, b) => a - b).map(id => ({ id, ...report.targets[id] })),
    visits: { columns: report.visits?.columns, rows: visits },
    words: {
      columns: report.words?.columns,
      rows: rows(report.words?.rows).filter(([start, end]) => inWindow(start, end, from, to)),
    },
    frames: rows(report.frames).flatMap((frame, id) => frames.has(id) ? [{ id, ...frame }] : []),
    ...(points && { pointer: { columns: ['tMs', ...rows(report.pointer?.columns).slice(1)], rows: points } }),
  };
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      'from-ms': { type: 'string' },
      'to-ms': { type: 'string' },
      points: { type: 'boolean' },
    },
  });
  if (positionals.length !== 1) throw new Error('Usage: node inspect-report.cjs REPORT.json [--from-ms N] [--to-ms N] [--points]');
  const report = JSON.parse(await fs.readFile(positionals[0], 'utf8'));
  const from = Number(values['from-ms'] ?? 0);
  const to = Number(values['to-ms'] ?? report.durationMs);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to < from) {
    throw new Error('Use a nonnegative time window in milliseconds.');
  }
  console.log(JSON.stringify(selectEvidence(report, from, to, values.points)));
}

if (require.main === module) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { selectEvidence };
