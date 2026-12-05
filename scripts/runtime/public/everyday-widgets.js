import { homeWidgets } from './everyday-home-data.js';
import { personalWidgets } from './everyday-personal-data.js';

const entities = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };
const escape = value => String(value).replace(/[&"<>]/g, character => entities[character]);

function metricMarkup([name, value, caption]) {
  return `<div class="metric everyday-metric" data-part="reading">
    <strong data-component="${escape(name)}">${escape(value)}</strong>
    <small data-component="${escape(name)} caption">${escape(caption)}</small>
  </div>`;
}

function noteMarkup([title, text]) {
  return `<div class="everyday-note" data-part="note">
    <strong data-component="Note title">${escape(title)}</strong>
    <p data-component="Note text">${escape(text)}</p>
  </div>`;
}

function rowsMarkup(rows) {
  return `<ul class="widget-list everyday-rows" data-part="details">${rows.map(([label, value]) => `
    <li data-part="detail row" data-component="${escape(label)} row">
      <span data-component="${escape(label)} label">${escape(label)}</span>
      <span data-component="${escape(label)} value">${escape(value)}</span>
    </li>`).join('')}</ul>`;
}

function chartMarkup([values, label]) {
  return `<div class="everyday-chart" data-part="chart" role="img" aria-label="${escape(label)}" data-component="Bar chart">
    ${values.map((value, index) => `<i data-component="Bar ${index + 1}" style="--value:${value}%"></i>`).join('')}
  </div>`;
}

function progressMarkup([value, label]) {
  return `<div class="everyday-progress" data-part="progress">
    <div class="widget-bottom">
      <span data-component="Progress label">${escape(label)}</span>
      <span data-component="Progress percentage">${value}%</span>
    </div>
    <div class="everyday-track" role="progressbar" aria-label="${escape(label)}" aria-valuenow="${value}">
      <i data-component="Progress fill" style="--value:${value}%"></i>
    </div>
  </div>`;
}

function footerMarkup([left, right]) {
  return `<div class="widget-bottom everyday-footer" data-part="footer">
    <span data-component="Footer label">${escape(left)}</span>
    <span data-component="Footer detail">${escape(right)}</span>
  </div>`;
}

function contents({ metric, note, rows, chart, progress, footer }) {
  return [metric && metricMarkup(metric), note && noteMarkup(note), rows && rowsMarkup(rows),
    chart && chartMarkup(chart), progress && progressMarkup(progress), footer && footerMarkup(footer)]
    .filter(Boolean).join('');
}

export function everydayCards() {
  return [...homeWidgets, ...personalWidgets].flatMap(({ theme, widgets }) => widgets.map(widget => ({
    id: widget.id,
    title: escape(widget.title),
    contents: contents(widget),
    icon: theme,
    className: 'everyday-card',
  })));
}
