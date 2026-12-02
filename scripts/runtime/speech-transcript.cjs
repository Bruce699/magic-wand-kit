function splitTimedWords(incoming) {
  let previousEnd = 0;
  return incoming.flatMap(word => {
    const tokens = word.text.split(/\s+/);
    const start = Number.isFinite(word.start) ? Math.max(0, word.start) : previousEnd;
    const end = Number.isFinite(word.end) ? Math.max(start, word.end) : start;
    const duration = (end - start) / tokens.length;
    const estimated = word.estimated === true || tokens.length > 1 || duration <= 0 || !Number.isFinite(word.start);
    previousEnd = end;
    return tokens.map((text, index) => ({
      text,
      start: start + duration * index,
      end: start + duration * (index + 1),
      estimated,
    }));
  });
}

// Legacy Speech can emit a new utterance after a pause without ending the request.
class SpeechTranscript {
  constructor() {
    this.committed = [];
    this.partial = [];
    this.settled = false;
    this.task = null;
    this.lastAt = 0;
  }

  get words() {
    return [...this.committed, ...this.partial];
  }

  accept({ words = [], task = 1, at = 0, settled, hasTiming, snapshot }) {
    const incoming = words
      .filter(word => typeof word?.text === 'string' && word.text.trim())
      .map(word => ({ ...word, text: word.text.trim() }));
    if (snapshot === true) {
      // SpeechAnalyzer emits a complete transcript, including any revised provisional words.
      this.committed = [];
      this.partial = splitTimedWords(incoming);
      this.task = task;
      this.settled = settled;
      this.lastAt = at;
      return this.words;
    }
    if (!incoming.length) return this.words;

    const timed = hasTiming ?? incoming.some(word => Number.isFinite(word.end) && word.end > word.start);
    const changedTask = this.task !== null && task !== this.task;
    const beginsLater = timed && this.partial.length && incoming[0].start >= this.partial.at(-1).end + 0.02;
    if (changedTask || (this.settled && (!timed || beginsLater))) {
      this.committed.push(...this.partial);
      this.partial = [];
      this.settled = false;
    }
    this.task = task;

    if (timed) {
      // Some OS versions return the whole request. Keep words before the overlap.
      const start = incoming[0].start;
      this.committed = this.committed.filter(word => word.end <= start + 0.01);
      this.partial = splitTimedWords(incoming);
      this.settled = settled ?? timed;
    } else {
      const tokens = incoming.flatMap(word => word.text.split(/\s+/));
      const previous = this.partial;
      let common = 0;
      while (common < tokens.length && common < previous.length && tokens[common] === previous[common].text) {
        common++;
      }
      const base = common ? previous[common - 1].end : this.committed.at(-1)?.end || 0;
      const end = Math.max(base, Number.isFinite(at) ? at : this.lastAt);
      const duration = (end - base) / Math.max(1, tokens.length - common);
      this.partial = tokens.map((text, index) => index < common ? previous[index] : {
        text,
        start: base + duration * (index - common),
        end: base + duration * (index - common + 1),
        estimated: true,
      });
      this.settled = settled;
    }
    this.lastAt = at;
    return this.words;
  }
}

module.exports = { SpeechTranscript };
