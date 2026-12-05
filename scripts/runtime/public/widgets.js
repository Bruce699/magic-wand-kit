import { drawWidgetIcons } from './widget-icons.js';
import { everydayCards } from './everyday-widgets.js';
import { demoIssues } from './widget-issues.js';

const tones = ['graphite', 'slate', 'sage', 'sand', 'plum', 'ash', 'mist', 'clay'];

const bars = (values, component) => values.map((value, index) =>
  `<i data-component="${component} ${index + 1}" style="--value:${value}%"></i>`).join('');
const line = (id, component, label) =>
  `<canvas class="sparkline" data-part="chart" data-component="${component}" data-chart="${id}" role="img" aria-label="${label}"></canvas>`;
const checklist = (items, done, component) => items.map((item, index) =>
  `<li data-part="task" data-component="${component}" class="${index < done ? 'checked' : ''}"><i data-component="Completion marker" aria-hidden="true">${index < done ? '✓' : ''}</i>${item}</li>`).join('');

export const widgets = [
  ['weather', 'Weather', `
    <div class="weather-main" data-part="conditions"><div class="sun" data-component="Conditions icon" aria-hidden="true"></div><strong data-component="Temperature">64°</strong><div data-component="Conditions label">Mostly sunny</div></div>
    <div class="widget-bottom" data-part="forecast"><span data-component="Forecast location">Brooklyn, NY</span><span data-component="High and low temperatures">H 68° <b data-component="Forecast separator"> / </b> L 54°</span></div>`],
  ['map', 'Map', `
    <canvas id="street-map" data-part="street map" role="img" aria-label="Illustrated street map of lower Manhattan and Brooklyn"></canvas>
    <div class="map-tag" data-part="location"><i data-component="Location dot"></i><div><strong data-component="City name">Brooklyn</strong><small data-component="Location subtitle">New York, NY</small></div></div>`],
  ['calendar', 'Calendar', `
    <div class="calendar-date" data-part="date"><strong data-component="Day of month">12</strong><span data-component="Weekday and month">Tuesday<br><small data-component="Month and year">May 2026</small></span></div>
    <div class="calendar-events widget-list" data-part="events"><div data-component="Event row"><time data-component="Event time">10:00</time> Design sync</div><div data-component="Event row"><time data-component="Event time">14:30</time> Coffee with Sam</div></div>`],
  ['music', 'Music', `
    <div class="track" data-part="track"><div class="album" data-component="Album art" aria-hidden="true"></div><div><strong data-component="Track title">Still Life</strong><small data-component="Album title">Late Night Tapes</small></div><div class="equalizer" data-component="Equalizer" aria-hidden="true">${bars([42,92,60,100,51], 'Equalizer bar')}</div></div>
    <div class="progress" data-part="progress"><i data-component="Playback progress fill"></i></div><div class="widget-bottom" data-part="playback times"><span data-component="Elapsed time">1:28</span><span data-component="Track duration">3:46</span></div>`],
  ['focus', 'Focus', `
    <div class="focus-face" data-part="timer"><strong data-component="Timer value">25:00</strong><small data-component="Session label">Focus session</small></div>`],
  ['activity', 'Activity', `
    <div class="metric" data-part="steps"><strong data-component="Step count">6,482</strong><small data-component="Step count caption">steps today</small></div>
    <div class="bar-chart" data-part="weekly chart" aria-label="Seven days of steps" role="img">${bars([30,58,44,77,54,100,80], 'Step chart bar')}</div>`],
  ['notes', 'Notes', `
    <div class="note" data-part="note"><strong data-component="Note title">Little things</strong><ul class="widget-list" data-component="Note list"><li data-component="Note item">Pick up film.</li><li data-component="Note item">Find a good peach.</li><li data-component="Note item">Call Mom on the walk home.</li></ul></div>`],
  ['clock', 'World Clock', `
    <div class="metric" data-part="time"><strong data-component="Time value">10:42</strong><small data-component="City label">New York</small></div>
    <div class="widget-list clock-list" data-part="other cities">
      <div class="widget-bottom" data-part="city row"><span data-component="City label">London</span><span data-component="Time value">15:42</span></div>
      <div class="widget-bottom" data-part="city row"><span data-component="City label">Tokyo</span><span data-component="Time value">23:42</span></div>
    </div>`],
  ['photos', 'Photos', `
    <div class="photo-caption" data-part="photo caption"><strong data-component="Photo title">After the rain</strong><small data-component="Photo location">Dolomites, Italy</small></div>`],
  ['transit', 'Transit', `
    <div class="widget-list transit-list">
      <div class="transit-line" data-part="arrival"><b data-component="Route badge">G</b><div><strong data-component="Station name">Church Av</strong><small data-component="Station subtitle">Metropolitan Av</small></div><span data-component="Arrival countdown">4 min</span></div>
      <div class="transit-line" data-part="arrival"><b data-component="Route badge">L</b><div><strong data-component="Station name">8 Av</strong><small data-component="Station subtitle">Lorimer St</small></div><span data-component="Arrival countdown">7 min</span></div>
    </div>`],
  ['tasks', 'To-do', `
    <ul class="checklist widget-list" data-part="checklist">${checklist(['Book dentist', 'Water the plants', 'Return library book'], 1, 'Task')}</ul>`],
  ['sleep', 'Sleep', `
    <div class="metric" data-part="duration"><strong data-component="Duration value">7h 42m</strong><small data-component="Duration caption">last night</small></div>
    ${line('sleep', 'Sleep stages', 'Sleep stages across the night')}`],
  ['water', 'Hydration', `
    <div class="metric" data-part="intake"><strong data-component="Intake value">1.4</strong><small data-component="Intake goal">of 2 L</small></div>
    <div class="water-cups" data-part="progress">${Array.from({ length: 7 }, (_, index) => `<i data-component="Cup ${index + 1}"></i>`).join('')}</div>`],
  ['reading', 'Reading', `
    <div class="track" data-part="book"><div class="book" data-component="Book cover" aria-hidden="true">✿</div><div><strong data-component="Book title">The Creative Act</strong><small data-component="Author name">Rick Rubin</small></div></div>
    <div class="progress" data-part="progress"><i data-component="Reading progress fill"></i></div><div class="widget-bottom" data-part="page count"><span data-component="Current page and total">Page 126 of 432</span></div>`],
  ['grocery', 'Groceries', `
    <ul class="checklist widget-list" data-part="checklist">${checklist(['Oat milk', 'Blood oranges', 'Sourdough'], 0, 'Grocery item')}</ul>`],
  ['air', 'Air Quality', `
    <div class="metric" data-part="air quality index"><strong data-component="AQI value">28</strong><small data-component="AQI category">US AQI · Good</small></div>
    <div class="air-scale" data-part="scale"><i data-component="AQI scale marker"></i></div>`],
  ['sunset', 'Sun & Moon', `
    <div class="solar-orbit" data-part="sun path" aria-hidden="true"><i data-component="Sun position marker"></i></div>
    <div class="widget-bottom" data-part="sun times"><span data-component="Sunrise time">↑ 5:41 AM</span><span data-component="Sunset time">↓ 8:04 PM</span></div>`],
  ['spending', 'Spending', `
    <div class="metric" data-part="weekly total"><strong data-component="Spending amount">$86.40</strong><small data-component="Spending period">this week</small></div>
    ${line('spending', 'Spending trend', 'Weekly spending trend')}`],
  ['plants', 'Plants', `
    <div class="widget-list transit-list">
      <div class="transit-line" data-part="plant"><b data-component="Plant icon">✿</b><div><strong data-component="Plant name">Pilea</strong><small data-component="Plant location">Kitchen</small></div><span data-component="Watering schedule">Today</span></div>
      <div class="transit-line" data-part="plant"><b data-component="Plant icon">❋</b><div><strong data-component="Plant name">Snake plant</strong><small data-component="Plant location">Living room</small></div><span data-component="Watering schedule">Fri</span></div>
    </div>`],
  ['cook', 'Dinner', `
    <div class="note" data-part="recipe"><strong data-component="Recipe name">Lemony orzo</strong><p data-component="Ingredient summary">Asparagus, feta & fresh dill.</p></div>
    <div class="widget-bottom" data-part="prep time"><span data-component="Prep duration">25 min</span><span data-component="Serving count">Serves 2</span></div>`],
];

function widgetCard({ id, title, contents, icon = id, className = id }, tone) {
  const issues = demoIssues[id];
  const outline = issues?.split(' ').includes('icon-outline');
  return `<article class="widget ${className}" data-widget="${id}" data-title="${title}" data-tone="${tone}"${issues ? ` data-demo-issue="${issues}"` : ''} aria-labelledby="title-${id}">
    <h2 id="title-${id}" data-part="heading">
      <canvas class="widget-icon" data-widget-icon="${icon}"${outline ? ' data-icon-style="outline"' : ''} width="96" height="96" aria-hidden="true"></canvas>
      <span data-component="Title text">${title}</span>
    </h2>
    ${contents}
  </article>`;
}

// Keep positions and colors stable while fixing individual widgets between refreshes.
function shuffle(values, seed) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const swap = Math.floor(seed / 4294967296 * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function renderWidgets(board) {
  const starter = widgets.map(([id, title, contents]) => ({ id, title, contents }));
  const cards = shuffle([...starter, ...everydayCards()], 5821);
  const cardTones = shuffle(cards.map((_, index) => tones[index % tones.length]), 8137);
  board.innerHTML = cards.map((card, index) => widgetCard(card, cardTones[index])).join('');
  drawWidgetIcons(board);
  return cards.length;
}

export function drawCharts() {
  for (const canvas of document.querySelectorAll('[data-chart]')) {
    const values = canvas.dataset.chart === 'sleep' ? [18,18,38,38,26,26,50,50,23,23,39,39,55,55,31,31,52,52] : [8,14,13,25,22,36,36,51,58,55,68,82];
    const ctx = canvas.getContext('2d');
    const width = canvas.width = canvas.clientWidth * 2;
    const height = canvas.height = canvas.clientHeight * 2;
    const points = values.map((value, index) => [index * width / (values.length - 1), height - 6 - value * (height - 12) / Math.max(...values)]);
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    const color = canvas.dataset.chart === 'sleep' ? '161,148,230' : '116,218,171';
    gradient.addColorStop(0, `rgba(${color},0.32)`);
    gradient.addColorStop(1, `rgba(${color},0)`);
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = `rgb(${color})`;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
}
