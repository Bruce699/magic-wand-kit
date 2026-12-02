---
name: magic-wand-kit
description: Add Magic Wand pointing and voice feedback to a local web project or the standalone canvas. Use when someone asks to bring up Magic Wand, point at a project while dictating, or send a recording automatically to the current Codex chat.
---

# Magic Wand Kit

Launch the Wand from the **current local Codex chat**. Each launch binds to that chat’s `CODEX_THREAD_ID` and uses its own local URL. Finishing a recording queues the transcript and pointing context as a follow-up in that chat.

1. For a web project, reuse its running loopback preview or start its documented local dev command. Use its actual URL, including the relevant path. For work without a local browser preview, open the standalone canvas.
2. Run `node "<skill-directory>/scripts/runtime/server.cjs" --url "<loopback-preview-url>"` in the invoking chat’s shell. Omit `--url` for the canvas. Use Node.js 22 or later and a Codex CLI with `queue` support. The runner uses the Desktop-bundled CLI when available and prints the exact chat ID and browser URL. Keep the process running. If this execution lacks the chat ID or queue support, explain that connection is unavailable in this environment.
3. Open the printed URL in the chat’s browser pane and verify the header shows **Chat linked**. Leave that tab available. If this chat already has a live Wand for the same project, reuse its URL.

Click **Start recording**, point, speak, then click **Stop and send**. **R** also toggles recording while the Wand surface has focus. A project's preview keeps its own keyboard and scrolling behavior. The top pill shows the latest words. **Queued in this chat** means Codex accepted the transcript. A busy chat processes it when idle.

Project mode wraps a loopback HTTP(S) preview without editing project files. If the project blocks embedding or the pointing script, open its original URL and explain that pointing in the wrapper is limited. The standalone canvas remains available. Native apps and externally hosted pages need a local browser preview for project pointing.

On macOS the runner builds the bundled on-device dictation helper if Apple Command Line Tools are available. The helper may ask for microphone and Speech Recognition permission on first use. When it is unavailable, speech relies on browser support. The runner stores reports and delivery receipts per chat and prints the report directory.
