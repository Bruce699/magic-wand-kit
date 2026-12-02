# Magic Wand Kit

Point at a local web project while you speak. When you finish recording, Magic Wand sends your transcript and pointing context to the Codex chat that launched it.

## Install

Place this repository in `~/.codex/skills/magic-wand-kit`, or in the `skills` directory under your configured `CODEX_HOME`. From a local Codex project chat, ask **“Use `$magic-wand-kit` on this project.”** The skill opens a local browser overlay, or the standalone canvas if the project has no web preview.

Click **Start recording**, point and speak, then click **Stop and send**. Press **R** to toggle recording while the Wand surface has focus. The top pill shows the latest words. Codex processes queued recordings when the chat is idle.

The kit requires Node.js 22 or later and a Codex CLI with `queue` support. On macOS it can build an on-device dictation helper with Apple Command Line Tools. Browser speech recognition is available as a fallback where supported.

For install-and-launch instructions you can hand to Codex, see the [agent guide](AGENT_GUIDE.md). [SKILL.md](SKILL.md) covers the launch workflow, browser preview limits, and local report storage.
