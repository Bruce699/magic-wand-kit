const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { StringDecoder } = require('node:string_decoder');
const { SpeechTranscript } = require('./speech-transcript.cjs');

const sessionId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const speechLocale = /^[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/;

class VoiceSession {
  constructor(emit, sessionDirectory, appBundlePath) {
    this.emit = emit;
    this.directory = path.join(sessionDirectory, 'voice-sessions');
    this.appBundlePath = appBundlePath;
    this.child = null;
    this.session = null;
  }

  start({ id, locale }) {
    if (this.child) throw new Error('Finish the current dictation first.');
    if (typeof id !== 'string' || !sessionId.test(id)) throw new Error('Invalid dictation session.');
    if (locale !== undefined && (typeof locale !== 'string' || !speechLocale.test(locale))) {
      throw new Error('Invalid dictation language.');
    }
    if (!this.appBundlePath || !fs.existsSync(this.appBundlePath)) {
      throw new Error('The native dictation helper is unavailable.');
    }

    fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    const directory = path.join(this.directory, id);
    fs.mkdirSync(directory, { mode: 0o700 });
    const events = path.join(directory, 'events.jsonl');
    const control = path.join(directory, 'control');
    fs.writeFileSync(events, '', { mode: 0o600 });
    fs.writeFileSync(control, '', { mode: 0o600 });

    const child = spawn('/usr/bin/open', [
      '-n', '-W', '-a', this.appBundlePath, '--args', locale || 'en-US',
      '--events', events, '--control', control, '--parent', String(process.pid),
    ], { stdio: 'ignore' });
    this.session = id;
    this.child = child;
    this.control = control;

    const transcript = new SpeechTranscript();
    const decoder = new StringDecoder('utf8');
    const buffer = Buffer.alloc(64 * 1024);
    let offset = 0;
    let pending = '';
    let done = false;
    let reportedError = false;
    const deliver = event => {
      if (event.type === 'recognition') {
        this.emit({ id, type: 'words', words: transcript.accept(event) });
        return;
      }
      if (event.type === 'error') reportedError = true;
      if (event.type === 'done') {
        done = true;
        this.emit({ ...event, id, words: transcript.words });
        return;
      }
      this.emit({ ...event, id });
    };

    const poll = () => {
      let fd;
      try {
        if (done || fs.statSync(events).size <= offset) return;
        fd = fs.openSync(events, 'r');
        let read;
        while ((read = fs.readSync(fd, buffer, 0, buffer.length, offset)) > 0) {
          offset += read;
          pending += decoder.write(buffer.subarray(0, read));
          const lines = pending.split('\n');
          pending = lines.pop();
          for (const line of lines) {
            try { deliver(JSON.parse(line)); } catch {}
          }
        }
      } catch {
        // The helper can exit while the event file is being read.
      } finally {
        if (fd !== undefined) fs.closeSync(fd);
      }
    };

    const timer = setInterval(poll, 80);
    timer.unref();
    this.timer = timer;
    child.once('error', () => {
      deliver({ type: 'error', message: 'Could not start Magic Wand Dictation.' });
    });
    child.once('close', (code) => {
      clearInterval(timer);
      poll();
      if (this.child === child) {
        this.child = null;
        this.session = null;
        this.control = null;
      }
      if (!done) {
        if (code && !reportedError) {
          deliver({ type: 'error', message: 'Dictation could not start. Check Microphone and Speech Recognition access in macOS Privacy & Security.' });
        }
        deliver({ type: 'done' });
      }
    });
    return { id };
  }

  stop(id, cancel = false) {
    if (id === this.session && this.child) {
      fs.writeFileSync(this.control, cancel ? 'cancel' : 'stop', { mode: 0o600 });
    }
  }

  close() {
    if (!this.child) return;
    try { this.stop(this.session, true); } catch {}
    clearInterval(this.timer);
  }
}

module.exports = { VoiceSession };
