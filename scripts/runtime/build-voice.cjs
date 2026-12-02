const { createHash } = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const appName = 'Magic Wand Dictation.app';
const executable = 'magic-wand-dictation';

function buildVoice(runtimeRoot) {
  if (process.platform !== 'darwin') return null;

  const source = path.join(__dirname, 'native', 'voice-helper.swift');
  const plist = path.join(__dirname, 'native', 'voice-info.plist');
  const version = createHash('sha256')
    .update(`magic-wand-voice-v1|${process.arch}|`)
    .update(fs.readFileSync(source))
    .update(fs.readFileSync(plist))
    .digest('hex').slice(0, 24);
  const cacheRoot = path.resolve(runtimeRoot, 'native');
  const versionRoot = path.join(cacheRoot, version);
  const bundle = path.join(versionRoot, appName);
  const cached = () => fs.existsSync(path.join(bundle, 'Contents', 'MacOS', executable));
  if (cached()) return bundle;

  const env = { ...process.env };
  const tools = '/Library/Developer/CommandLineTools';
  const selection = spawnSync('/usr/bin/xcode-select', ['-p'], { env, stdio: 'pipe' });
  if (selection.status !== 0 && !env.DEVELOPER_DIR && fs.existsSync(path.join(tools, 'usr/bin/swiftc'))) {
    env.DEVELOPER_DIR = tools;
  }
  try {
    // A missing developer directory must not trigger the installation UI.
    if (selection.status !== 0 && !env.DEVELOPER_DIR) throw new Error('No developer directory selected.');
    execFileSync('/usr/bin/xcrun', ['--find', 'swiftc'], { env, stdio: 'pipe', timeout: 5000 });
  } catch (error) {
    throw new Error('Native dictation requires Xcode or the macOS Command Line Tools.', { cause: error });
  }

  fs.mkdirSync(versionRoot, { recursive: true, mode: 0o700 });
  const stage = fs.mkdtempSync(path.join(cacheRoot, '.build-'));
  try {
    const stagedBundle = path.join(stage, appName);
    const contents = path.join(stagedBundle, 'Contents');
    const binary = path.join(contents, 'MacOS', executable);
    fs.mkdirSync(path.dirname(binary), { recursive: true });
    fs.copyFileSync(plist, path.join(contents, 'Info.plist'));
    execFileSync('/usr/bin/xcrun', [
      'swiftc', '-swift-version', '5', source, '-o', binary,
      '-framework', 'Speech', '-framework', 'AVFoundation',
      '-Xlinker', '-sectcreate', '-Xlinker', '__TEXT',
      '-Xlinker', '__info_plist', '-Xlinker', plist,
    ], { env, stdio: 'pipe', timeout: 60000 });
    execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', stagedBundle], { stdio: 'pipe' });
    try {
      // Publish the complete package in one rename. A concurrent launcher may publish first.
      fs.renameSync(stagedBundle, bundle);
    } catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code) || !cached()) throw error;
    }
    return bundle;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

module.exports = { buildVoice };
