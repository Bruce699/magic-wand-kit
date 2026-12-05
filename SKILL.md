---
name: magic-wand-kit
description: Add Magic Wand pointing, drawing, and voice feedback to a local web project or the standalone canvas. Use when someone asks to bring up Magic Wand, point or draw while dictating, send a recording automatically to the current Codex chat, or interpret recorded Magic Wand feedback.
---

# Magic Wand Kit

Launch the Wand from the **current local Codex chat**. Each launch binds to that chat’s `CODEX_THREAD_ID` and uses its own local URL. Finishing a recording queues captured speech, pointing, and drawing context as a follow-up in that chat.

1. For a web project, reuse its running loopback preview or start its documented local dev command. Use its actual URL, including the relevant path. For work without a local browser preview, open the standalone canvas.
2. Run `node "<skill-directory>/scripts/runtime/server.cjs" --url "<loopback-preview-url>"` in the invoking chat’s shell. Omit `--url` for the canvas. Use Node.js 22 or later and a Codex CLI with `queue` support. The runner uses the Desktop-bundled CLI when available and prints the exact chat ID and browser URL. Keep the process running. If this execution lacks the chat ID or queue support, explain that connection is unavailable in this environment.
3. Open the printed Magic Wand URL in the chat’s browser pane. Verify the preview loads, the round **Record** button is visible at the top center, and the launcher reports the current chat as linked. Leave that tab available. Reuse an existing Wand only if it serves the current kit for this chat and project. If the button is absent, see [AGENT_GUIDE.md](AGENT_GUIDE.md) for recovery.

Click the top record button or press **R** with the preview focused, then point and speak. Click again or press **R** to stop and send. While recording, a floating single-line pill shows the latest words and the laser cursor leaves a short, fading trail. Magic Wand records element identity, pointer positions, and timestamps as you speak. Codex processes queued recordings when the chat is idle.

While recording, hold the trackpad click or primary mouse button and drag to draw. After release, ink stays solid for 1.5 seconds, then fades over 0.8 seconds. Press again while ink is visible to restore the whole group to full opacity. The countdown restarts on release. Strokes are saved with the recording. Use two-finger pan and zoom as usual. You can send a drawing by itself by pressing **R** to stop.

Project mode wraps a loopback HTTP(S) preview without editing project files. A project's embedding or script policies can limit the shortcut and pointing. If that happens, explain the limitation and offer the standalone canvas. Native apps and externally hosted pages need a local browser preview for project pointing.

On macOS the runner builds the on-device dictation helper with Xcode or the Command Line Tools. It prefers Apple SpeechAnalyzer on supported systems and can download the Apple speech model for the selected language on first use. It falls back to Apple’s legacy on-device recognizer where available. The helper may ask for microphone permission or legacy Speech Recognition permission. If the helper cannot be built, speech relies on browser support. The runner stores reports and delivery receipts per chat and prints the report directory.

## Use recorded feedback

Read the transcript alongside its ordered focus, dwell times, drawn annotations, and ambiguity flags. Use the named inner component, its visible value, and any indicated gap to scope the edit. When a phrase is ambiguous, crosses targets, or requires precise placement, use `scripts/runtime/inspect-report.cjs` to inspect only the relevant time window in the linked local report. See [AGENT_GUIDE.md](AGENT_GUIDE.md) for the command and its coordinate option.
