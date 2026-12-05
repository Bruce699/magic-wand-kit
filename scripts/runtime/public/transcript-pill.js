const caption = document.querySelector('#caption');
const captionText = document.querySelector('#caption-text');

let timer;
let words = [];

export function setTranscriptRecording(active) {
  caption.toggleAttribute('data-recording', active);
}

function updateWords(line, animate) {
  const next = line.match(/\s*\S+|\s+/g) ?? [];
  let common = 0;
  while (common < words.length && common < next.length && words[common] === next[common]) common++;
  while (captionText.childElementCount > common) captionText.lastElementChild.remove();

  const fragment = document.createDocumentFragment();
  for (const word of next.slice(common)) {
    const span = document.createElement('span');
    span.textContent = word;
    if (animate) span.className = 'caption-word-enter';
    fragment.append(span);
  }
  captionText.append(fragment);
  words = next;
  captionText.title = line;
  captionText.scrollLeft = captionText.scrollWidth;
}

export function showTranscript(label, detail = '', duration = 0) {
  clearTimeout(timer);
  caption.removeAttribute('data-loading');
  caption.removeAttribute('data-no-speech');
  caption.hidden = false;
  const line = detail || label;
  if (captionText.title !== line) updateWords(line, Boolean(detail && caption.hasAttribute('data-recording')));
  if (duration) timer = setTimeout(hideTranscript, duration);
}

export function showLoadingTranscript(label) {
  if (!caption.hidden && caption.hasAttribute('data-loading') && captionText.title === label) return;
  showTranscript(label);
  caption.setAttribute('data-loading', '');
}

export function showNoSpeech() {
  showTranscript('No speech detected', '', 5000);
  caption.setAttribute('data-no-speech', '');
}

export function hideTranscript() {
  clearTimeout(timer);
  caption.hidden = true;
  caption.removeAttribute('data-loading');
  caption.removeAttribute('data-no-speech');
  setTranscriptRecording(false);
}
