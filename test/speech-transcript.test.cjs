const assert = require('node:assert/strict');
const test = require('node:test');
const { SpeechTranscript } = require('../scripts/runtime/speech-transcript.cjs');

test('SpeechAnalyzer snapshots replace revised words and preserve estimated timing', () => {
  const speech = new SpeechTranscript();
  const first = { text: 'make', start: .1, end: .25 };
  const previous = speech.accept({
    snapshot: true, words: [first, { text: 'this bigger', start: .25, end: .75 }],
  });
  assert.deepEqual(previous.map(word => [word.text, word.estimated]), [['make', false], ['this', true], ['bigger', true]]);
  const revised = speech.accept({
    snapshot: true, settled: true, words: [first, { text: 'it', start: .25, end: .5, estimated: true },
      { text: 'smaller', start: .5, end: .75 }],
  });
  assert.deepEqual(revised.map(word => [word.text, word.estimated]), [['make', false], ['it', true], ['smaller', false]]);
  assert.deepEqual(speech.accept({ snapshot: true, words: [] }), []);
});

test('legacy Speech tasks still join consecutive utterances', () => {
  const speech = new SpeechTranscript();
  speech.accept({ task: 1, settled: true, words: [{ text: 'move', start: .1, end: .25 }] });
  const words = speech.accept({ task: 2, settled: true, words: [{ text: 'this', start: .4, end: .6 }] });
  assert.deepEqual(words.map(word => word.text), ['move', 'this']);
});
