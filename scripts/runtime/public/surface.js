const previewMode = Boolean(document.querySelector('#project-preview'));
const surface = previewMode ? await import('./project-surface.js') : await import('./canvas.js');

export const canvasState = surface.canvasState;
export const isCanvasNavigating = surface.isCanvasNavigating;
export const connectProjectSurface = surface.connectProjectSurface;
export const setProjectRecording = surface.setProjectRecording;
export const forwardProjectInk = surface.forwardProjectInk;
