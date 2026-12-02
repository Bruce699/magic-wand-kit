import { drawWidgetIcons } from './widget-icons.js';

const bars = (values) => values.map(value => `<i style="--value:${value}%"></i>`).join('');
const line = (id, label) => `<canvas class="sparkline" data-part="chart" data-chart="${id}" role="img" aria-label="${label}"></canvas>`;
const checklist = (items, done) => items.map((item, index) =>
  `<li data-part="task" class="${index < done ? 'checked' : ''}"><i aria-hidden="true">${index < done ? '✓' : ''}</i>${item}</li>`).join('');

export const widgets = [
  ['weather', 'Weather', 3, `
    <div class="weather-main" data-part="conditions"><div class="sun" aria-hidden="true"></div><strong>64°</strong><div>Mostly sunny</div></div>
    <div class="widget-bottom" data-part="forecast"><span>Brooklyn, NY</span><span>H 68° <b> / </b> L 54°</span></div>`],
  ['map', 'Map', 6, `
    <canvas id="street-map" data-part="street map" role="img" aria-label="Illustrated street map of lower Manhattan and Brooklyn"></canvas>
    <div class="map-tag" data-part="location"><i></i><div><strong>Brooklyn</strong><small>New York, NY</small></div></div>`],
  ['calendar', 'Calendar', 3, `
    <div class="calendar-date" data-part="date"><strong>12</strong><span>Tuesday<br><small>May 2026</small></span></div>
    <div class="calendar-events" data-part="events"><div><time>10:00</time> Design sync</div><div><time>14:30</time> Coffee with Sam</div></div>`],
  ['music', 'Music', 4, `
    <div class="track" data-part="track"><div class="album" aria-hidden="true"></div><div><strong>Still Life</strong><small>Late Night Tapes</small></div><div class="equalizer" aria-hidden="true">${bars([42,92,60,100,51])}</div></div>
    <div class="progress" data-part="progress"><i></i></div><div class="widget-bottom"><span>1:28</span><span>3:46</span></div>`],
  ['focus', 'Focus', 2, `
    <div class="focus-face" data-part="timer"><strong>25:00</strong><small>Focus session</small></div>`],
  ['activity', 'Activity', 3, `
    <div class="metric" data-part="steps"><strong>6,482</strong><small>steps today</small></div>
    <div class="bar-chart" data-part="weekly chart" aria-label="Seven days of steps" role="img">${bars([30,58,44,77,54,100,80])}</div>`],
  ['notes', 'Notes', 3, `
    <div class="note" data-part="note"><strong>Little things</strong><p>Pick up film.<br>Find a good peach.<br>Call Mom on the walk home.</p></div>`],
  ['clock', 'World Clock', 3, `
    <div class="metric" data-part="time"><strong>10:42</strong><small>New York</small></div>
    <div class="widget-bottom"><span>London</span><span>15:42</span></div><div class="widget-bottom"><span>Tokyo</span><span>23:42</span></div>`],
  ['photos', 'Photos', 3, `
    <div class="photo-caption" data-part="photo caption"><strong>After the rain</strong><small>Dolomites, Italy</small></div>`],
  ['transit', 'Transit', 3, `
    <div class="transit-line" data-part="arrival"><b>G</b><div><strong>Church Av</strong><small>Metropolitan Av</small></div><span>4 min</span></div>
    <div class="transit-line" data-part="arrival"><b>L</b><div><strong>8 Av</strong><small>Lorimer St</small></div><span>7 min</span></div>`],
  ['tasks', 'To-do', 3, `
    <ul class="checklist">${checklist(['Book dentist', 'Water the plants', 'Return library book'], 1)}</ul>`],
  ['sleep', 'Sleep', 3, `
    <div class="metric" data-part="duration"><strong>7h 42m</strong><small>last night</small></div>
    ${line('sleep', 'Sleep stages across the night')}`],
  ['water', 'Hydration', 2, `
    <div class="metric" data-part="intake"><strong>1.4</strong><small>of 2 L</small></div>
    <div class="water-cups" data-part="progress">${'<i></i>'.repeat(7)}</div>`],
  ['reading', 'Reading', 3, `
    <div class="track" data-part="book"><div class="book" aria-hidden="true">✿</div><div><strong>The Creative Act</strong><small>Rick Rubin</small></div></div>
    <div class="progress" data-part="progress"><i></i></div><div class="widget-bottom"><span>Page 126 of 432</span></div>`],
  ['grocery', 'Groceries', 2, `
    <ul class="checklist">${checklist(['Oat milk', 'Blood oranges', 'Sourdough'], 0)}</ul>`],
  ['air', 'Air Quality', 2, `
    <div class="metric" data-part="air quality index"><strong>28</strong><small>US AQI · Good</small></div>
    <div class="air-scale" data-part="scale"><i></i></div>`],
  ['sunset', 'Sun & Moon', 3, `
    <div class="solar-orbit" data-part="sun path" aria-hidden="true"><i></i></div>
    <div class="widget-bottom" data-part="sun times"><span>↑ 5:41 AM</span><span>↓ 8:04 PM</span></div>`],
  ['spending', 'Spending', 3, `
    <div class="metric" data-part="weekly total"><strong>$86.40</strong><small>this week</small></div>
    ${line('spending', 'Weekly spending trend')}`],
  ['plants', 'Plants', 3, `
    <div class="transit-line" data-part="plant"><b>✿</b><div><strong>Pilea</strong><small>Kitchen</small></div><span>Today</span></div>
    <div class="transit-line" data-part="plant"><b>❋</b><div><strong>Snake plant</strong><small>Living room</small></div><span>Fri</span></div>`],
  ['cook', 'Dinner', 3, `
    <div class="note" data-part="recipe"><strong>Lemony orzo</strong><p>Asparagus, feta & fresh dill.</p></div>
    <div class="widget-bottom" data-part="prep time"><span>25 min</span><span>Serves 2</span></div>`],
];

export function renderWidgets() {
  const board = document.querySelector('#widgets');
  board.innerHTML = widgets.map(([id, title, span, markup]) => `
    <article class="widget ${id}" data-widget="${id}" data-title="${title}" style="--span:${span}" aria-labelledby="title-${id}">
      <h2 id="title-${id}" data-part="heading"><canvas class="widget-icon" data-widget-icon="${id}" width="96" height="96" aria-hidden="true"></canvas>${title}</h2>
      ${markup}
    </article>`).join('');
  drawWidgetIcons(board);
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
