// Filled silhouettes and cutouts use the same 24-unit grid.
const paths = {
  weather: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM11 2h2v3h-2zm0 17h2v3h-2zM2 11h3v2H2zm17 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zm12.1-12.1 2.1-2.1 1.4 1.4-2.1 2.1z',
  map: 'M20 9c0 5-8 13-8 13S4 14 4 9a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  calendar: 'M5 4h2V2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 4v2h14V8Zm2 4v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zm-8 4v2h2v-2zm4 0v2h2v-2z',
  music: 'M9 5l12-3v14c0 2-2.1 3.5-4.3 3.5-2 0-3.4-1-3.4-2.5 0-1.8 2.2-3.3 4.6-3.3.4 0 .8.1 1.1.2V8L11 10v8c0 2-2.1 3.5-4.4 3.5-2 0-3.5-1-3.5-2.5 0-1.8 2.2-3.3 4.5-3.3.5 0 1 .1 1.4.2Z',
  focus: 'M10 2h4v2h-1v2a8 8 0 1 1-2 0V4h-1zm1 7v5.4l3.6 2.2 1-1.7-2.6-1.6V9Z',
  activity: 'M2 11h4l3.2-6 4.8 10 2-4h6v2h-4.8l-3.2 6.3L9.2 9.5 7.3 13H2Z',
  notes: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 4v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2Z',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM11 6v6.5l4.5 2.7 1-1.7L13 11.4V6Z',
  photos: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm12 4a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0Zm-12 9h14l-4-5-3.3 3.2L9 12Z',
  transit: 'M7 3h10a3 3 0 0 1 3 3v9c0 1.5-.9 2.5-2 3l2 3h-2.5l-2-3h-7l-2 3H4l2-3c-1.2-.5-2-1.5-2-3V6a3 3 0 0 1 3-3Zm0 3v5h10V6Zm3 8a1.2 1.2 0 1 0-2.4 0 1.2 1.2 0 1 0 2.4 0Zm6.4 0a1.2 1.2 0 1 0-2.4 0 1.2 1.2 0 1 0 2.4 0Z',
  tasks: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 8-1.4 1.4 3.6 3.6 7.2-7.2L16 7.4l-5.8 5.8Z',
  sleep: 'M20 14.3A8.6 8.6 0 1 1 9.7 4 8.6 8.6 0 0 0 20 14.3Z',
  water: 'M12 2c2.5 4.5 7 8.7 7 12.5a7 7 0 0 1-14 0C5 10.7 9.5 6.5 12 2Zm-4.5 12.5a4.5 4.5 0 0 0 4.5 4.5v-1.6a2.9 2.9 0 0 1-2.9-2.9Z',
  reading: 'M2.5 5C5.2 3.6 8.1 3.7 11 5.2v15c-2.9-1.5-5.8-1.6-8.5-.2Zm19 0c-2.7-1.4-5.6-1.3-8.5.2v15c2.9-1.5 5.8-1.6 8.5-.2Z',
  grocery: 'M2 9h4l3.4-5.1 1.7 1.1L8.4 9h7.2l-2.7-4 1.7-1.1L18 9h4l-2.4 11H4.4Zm6 3v5h2v-5zm6 0v5h2v-5z',
  air: 'M2 7h12a1.5 1.5 0 1 0-1.5-1.5h-2A3.5 3.5 0 1 1 14 9H2Zm0 4h16a1.5 1.5 0 1 0-1.5-1.5h-2A3.5 3.5 0 1 1 18 13H2Zm0 4h10a3.5 3.5 0 1 1-3.5 3.5h2A1.5 1.5 0 1 0 12 17H2Z',
  sunset: 'M11 3h2v4h-2zm-7 5 1.4-1.4 2.7 2.7-1.4 1.4zm12 1.3 2.6-2.7L20 8l-2.6 2.7ZM6 16a6 6 0 1 1 12 0Zm-4 1h20v2H2zm3 4h14v1H5z',
  spending: 'M5 4h13a2 2 0 0 1 2 2v2H5Zm-1 6h16v2h-4a2 2 0 0 0 0 4h4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Zm12 3h5v2h-5Z',
  plants: 'M11 14v-3C6 11 3 8 3 4c4.5 0 7.2 1.5 8.5 4C12.8 4.4 15.5 3 21 3c0 5.3-2.9 8-8 8v3h5l-1.5 7h-9L6 14Z',
  cook: 'M3 16a9 9 0 0 1 8-8.9V5h2v2.1A9 9 0 0 1 21 16ZM2 18h20v2H2Z',
};

export function drawWidgetIcons(root) {
  for (const icon of root.querySelectorAll('[data-widget-icon]')) {
    const ctx = icon.getContext('2d');
    ctx.setTransform(4, 0, 0, 4, 0, 0);
    ctx.clearRect(0, 0, 24, 24);
    ctx.fillStyle = getComputedStyle(icon).color;
    ctx.fill(new Path2D(paths[icon.dataset.widgetIcon]), 'evenodd');
  }
}
