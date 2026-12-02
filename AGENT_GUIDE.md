# Magic Wand Kit agent guide

Install Magic Wand Kit from GitHub and launch it in the **same local Codex chat** that requested it. Finish setup in this turn so the user can start recording as soon as the browser opens.

## Install from GitHub

Use the current chat's local shell. Install into the Codex skills directory using Git.

```sh
skill_path="${CODEX_HOME:-$HOME/.codex}/skills/magic-wand-kit"
if [ ! -e "$skill_path" ]; then
  mkdir -p "$(dirname "$skill_path")" &&
    git clone --depth 1 https://github.com/Bruce699/magic-wand-kit.git "$skill_path"
fi
```

Read the installed `SKILL.md` directly and continue. This starts the tool in the current turn even if skill discovery refreshes on a later turn. Reuse an existing installation of this skill. If the path is occupied by unrelated files or an incomplete install, report the conflict before changing it.

## Connect and open

1. In the invoking chat's shell, run `node "$skill_path/scripts/runtime/server.cjs" --check-chat`. The runner requires Node.js 22+ and a Codex CLI with `queue` support. It uses the Desktop-bundled CLI when available and takes the destination from the shell's `CODEX_THREAD_ID`. If the check fails, report the specific blocker. Leave `CODEX_THREAD_ID` as supplied by Codex.
2. Launch `node "$skill_path/scripts/runtime/server.cjs" --url "<loopback-project-url>"` in that same shell. Reuse the project's running local web preview or start its documented dev command. Omit `--url` for the standalone canvas if there's no local browser preview. Keep the Wand process running and capture its printed URL.
3. Open that URL in the current chat's browser pane. Verify the page loads and shows **Chat linked**, then leave the tab open and give the user the URL. If the pane is unavailable, give the printed URL. If the project blocks embedding, explain the limitation and offer the standalone canvas.

Tell the user to click **Start recording**, point and speak, then click **Stop and send**. **R** toggles recording when the Wand surface has focus. The finished transcript and pointing context queue automatically in this chat. Verify setup from the launcher and browser status. A test recording sends a real chat message, so leave recording to the user.
