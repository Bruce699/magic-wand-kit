# Magic Wand Kit

Point or draw on a local web project while you speak. When you finish recording, Magic Wand sends your transcript, ordered pointing context, and annotation summaries to the Codex chat that launched it. The local report keeps element details, timestamps, and the full shape of each stroke.

## Install

Place this repository in `~/.codex/skills/magic-wand-kit`, or in the `skills` directory under your configured `CODEX_HOME`. From a local Codex project chat, ask **“Use `$magic-wand-kit` on this project.”** The skill opens a local browser overlay, or the standalone canvas if the project has no web preview.

With the preview or standalone canvas focused, press **R**, point and speak, then press **R** again to stop and send. The floating pill shows your words, and a bright laser cursor leaves a fading trail while recording. Hold the trackpad click or primary mouse button and drag to draw. After release, ink stays solid for two seconds, then fades over one second. Starting another stroke while ink is visible restores the group to full opacity and restarts the countdown. You can send a drawing on its own. Codex processes queued recordings when the chat is idle.

The kit requires Node.js 22 or later and a Codex CLI with `queue` support. On macOS it can build an on-device dictation helper with Apple Command Line Tools. Browser speech recognition is available as a fallback where supported.

Copy the share prompt in the [agent guide](AGENT_GUIDE.md) to install or update and launch from a Codex chat. [SKILL.md](SKILL.md) covers the launch workflow, browser preview limits, and local report storage.
