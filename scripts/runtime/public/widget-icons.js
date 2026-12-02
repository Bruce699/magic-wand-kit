// All paths share a 24-unit drawing area. Keeping the outlines here gives each
// widget a predictable size and stroke across browsers and at every zoom level.
const paths = {
  weather: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  map: 'M19 9c0 5-7 11-7 11S5 14 5 9a7 7 0 1 1 14 0ZM14.5 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm-2 5h18M8 3v4m8-4v4m-9 7h2m3 0h2m3 0h1m-11 3h2m3 0h2',
  music: 'M9 17V6l11-3v12m-11-5 11-3M9 17c0 1.4-1.5 2.5-3 2.5S3 19 3 18s1.5-2.5 3-2.5S9 16 9 17Zm11-2c0 1.4-1.5 2.5-3 2.5S14 17 14 16s1.5-2.5 3-2.5 3 .5 3 1.5Z',
  focus: 'M19.5 13.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM9.5 3h5M12 6V3m5.2 5.2L19 6.5M12 10v4l2.5 1.5',
  activity: 'M3 12h4l2.5-6 4.5 12 2.5-6H21',
  notes: 'M7 3h10q2 0 2 2v14q0 2-2 2H7q-2 0-2-2V5q0-2 2-2Zm2 5h6M9 12h6m-6 4h4',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  photos: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Zm-2 12 5-4 4 4 4-5 5 5M15 8h.1',
  transit: 'M8 3h8q3 0 3 3v8q0 3-3 3H8q-3 0-3-3V6q0-3 3-3Zm-3 8h14M8 17l-2 4m10-4 2 4M9 14h.1m5.9 0h.1',
  tasks: 'M5 4h14q1 0 1 1v14q0 1-1 1H5q-1 0-1-1V5q0-1 1-1Zm3 8 2.5 2.5L16 9',
  sleep: 'M20 14.3A8.6 8.6 0 1 1 9.7 4 8.6 8.6 0 0 0 20 14.3Z',
  water: 'M12 3c2.7 3.8 6.2 7.5 6.2 11.1a6.2 6.2 0 0 1-12.4 0C5.8 10.5 9.3 6.8 12 3Zm-3 11.7c.3 1.3 1.2 2.3 2.4 2.6',
  reading: 'M12 6C9 3.5 6 3.5 3 5v14c3-1.5 6-1.5 9 1 3-2.5 6-2.5 9-1V5c-3-1.5-6-1.5-9 1Zm0 0v14',
  grocery: 'M3 9h18l-2 10H5L3 9Zm4 0 3-5m7 5-3-5m-5 8v4m6-4v4',
  air: 'M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12h15a2.5 2.5 0 1 0-2.5-2.5M3 16h9a2.5 2.5 0 1 1-2.5 2.5',
  sunset: 'M3 17h18M6 17a6 6 0 0 1 12 0m-6-10V4m-5 6L5 8m12 2 2-2M4 21h16',
  spending: 'M19 8V5H6a3 3 0 0 0 0 6h12m-15-3v9a3 3 0 0 0 3 3h13v-4m0-8h-4a4 4 0 0 0 0 8h4q2 0 2-2v-4q0-2-2-2Zm-4 4h.1',
  plants: 'M7 14h10l-1 6H8l-1-6Zm5 0V9m0 2C6 11 4 8 4 4c5 0 8 2 8 6m0-1c0-4 3-6 8-6 0 4-3 7-8 7',
  cook: 'M3 17a9 9 0 0 1 18 0H3Zm-1 3h20M12 8V6m-2 0h4',
};

export function drawWidgetIcons(root) {
  for (const icon of root.querySelectorAll('[data-widget-icon]')) {
    const ctx = icon.getContext('2d');
    ctx.scale(4, 4);
    ctx.strokeStyle = getComputedStyle(icon).color;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(paths[icon.dataset.widgetIcon]));
  }
}
