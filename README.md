# Magic Wand Kit

Point or draw on a local web project while you speak. When you finish recording, Magic Wand sends your transcript, ordered pointing context, and annotation summaries to the Codex chat that launched it. The local report keeps element details, timestamps, and the full shape of each stroke.

## Install

Paste this into the local Codex chat where you are working on your project.

> Follow https://github.com/Bruce699/magic-wand-kit/blob/main/AGENT_GUIDE.md to update and launch Magic Wand Kit for this project. Open the overlay in this chat and verify the round Record button is visible.

If the skill is already installed, ask **“Use `$magic-wand-kit` on this project.”** The skill wraps the local preview or opens a standalone canvas.

Click the top record button or press **R** with the preview focused, then point and speak. Click again or press **R** to stop and send. The floating pill shows your words, and the laser cursor leaves a short, fading trail. Hold the trackpad click or primary mouse button and drag to draw. After release, ink stays solid for 1.5 seconds, then fades over 0.8 seconds. Press again while ink is visible to restore the whole group to full opacity. The countdown restarts on release. You can send a drawing on its own. Codex processes queued recordings when the chat is idle.

On the running Magic Wand server, open `/laser-playground.html` to tune the laser or `/pill-playground.html` to replay and tune the transcript pill. Both use the kit's renderers and save their controls in your browser. The bundled [DialKit license](scripts/runtime/public/dialkit-LICENSE.txt) covers the playground controls.

The kit requires Node.js 22 or later and a Codex CLI with `queue` support. On supported Macs, the helper uses Apple SpeechAnalyzer for live on-device dictation with word timing. The helper builds with Xcode or Apple Command Line Tools and can download the locale’s Apple speech model on first use. It falls back to Apple’s legacy on-device recognizer when available. Browser speech recognition can handle dictation when the native helper cannot be built.

Copy the share prompt in the [agent guide](AGENT_GUIDE.md) to install or update and launch from a Codex chat. [SKILL.md](SKILL.md) covers the launch workflow, browser preview limits, and local report storage.
