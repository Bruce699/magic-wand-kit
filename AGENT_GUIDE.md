# Magic Wand Kit agent guide

Install Magic Wand Kit from GitHub and launch it in the **same local Codex chat** that requested it. Finish setup in this turn so the user can start recording as soon as the browser opens.

## Share prompt

> Follow https://github.com/Bruce699/magic-wand-kit/blob/main/AGENT_GUIDE.md to update and launch Magic Wand Kit for this project. Open the overlay in this chat and verify the round Record button is visible.

## Install or update from GitHub

Use the current chat's local shell. Install into the Codex skills directory using Git.

```sh
skill_path="${CODEX_HOME:-$HOME/.codex}/skills/magic-wand-kit"
if [ ! -e "$skill_path" ]; then
  mkdir -p "$(dirname "$skill_path")" &&
    git clone --depth 1 --branch main https://github.com/Bruce699/magic-wand-kit.git "$skill_path"
fi
```

If the skill is already installed as a clean checkout of this repository on `main`, run `git -C "$skill_path" pull --ff-only https://github.com/Bruce699/magic-wand-kit.git main`. Preserve local changes and report any conflict.

For an older archive install, verify that its `SKILL.md` identifies Magic Wand Kit. Clone the repo to a temporary directory first, then move the old install to a backup outside the `skills` directory and put the checkout at `skill_path`. Restore the original if the move fails. Tell the user where the backup is.

Read the installed `SKILL.md` directly and continue in this turn. If the install was updated, launch the updated runtime for this chat before reusing an older Magic Wand URL.

## Connect and open

1. Reuse the project's running local web preview or start its documented development command. In the invoking chat's local shell, run `node "$skill_path/scripts/runtime/server.cjs" --url "<loopback-project-url>"`. Include the route the user is working on. Project mode wraps the preview at runtime. Omit `--url` for the standalone canvas. Keep the process running. The launcher checks chat delivery on startup. It requires Node.js 22+, a Codex CLI with `queue` support, and the `CODEX_THREAD_ID` supplied by this chat. If startup fails, report its specific error.
2. Use the current chat's in-app browser tool to open the URL on the launcher's `Open Magic Wand overlay in Codex` line as the top-level tab. The overlay has a separate port from the project preview. Verify that the project loads inside it, the round **Record** button is visible at the top center before recording, and the launcher reports the current chat as linked. Keep the verified overlay tab open for the user and share its URL as the single launch link.
3. If the button is missing, check the top-level tab address against the launcher output. If it already matches, make sure the installed checkout is current, start the updated launcher, and verify the new overlay URL. If the browser pane is unavailable, give the overlay URL and say the visual check is pending. If the project blocks embedding or the shortcut, explain the limitation and offer the standalone canvas.

Tell the user to click the top record button or press **R** with the preview focused, then point and speak. Click again or press **R** to finish and send. A floating single-line pill displays their words. The laser cursor's fading trail gets longer as they move faster, up to a fixed limit. Holding the trackpad click or primary mouse button and dragging draws ink that stays solid for 1.5 seconds after release, then fades over 0.8 seconds. A new press while ink is visible restores the whole group to full opacity. The countdown restarts on release. Two-finger pan and zoom work as usual. Speech and drawn annotations queue automatically in this chat, including drawings on their own. A test recording can send a real chat message, so leave recording to the user.

On a custom canvas or WebGL scene, the kit captures the surface, pointer positions, and drawings. Use coordinates or existing DOM overlays to locate objects painted inside it. Native apps need a local web preview for project-specific pointing.

## Interpret recorded feedback

Read the transcript and ordered focus together with any drawn annotations. Apply the requested edits to the current project after the recording reaches this chat. A test recording or feedback that requests no changes needs only an acknowledgment. Labels can identify a component inside a widget and quote its visible value, such as the city label “New York” inside World Clock. An `Inside` line shows specific components the pointer visited when a larger element led the match. A `Gap between` line identifies the two components around a measured space. Use the target IDs, selectors, bounds, and pointer positions to locate the edit. Dwell time shows where the user stayed, and ambiguity flags mark phrases or outlines that need a closer look. A closed or nearly closed outline can identify enclosed elements when there is enough evidence. An open stroke can retain its shape even when its target is unclear.

Open the full local report only when the focus is ambiguous, a phrase crosses multiple targets, or exact placement matters. Inspect the samples and phrases around the relevant timestamps in milliseconds from the start of the recording.

```sh
node "$skill_path/scripts/runtime/inspect-report.cjs" "/absolute/report.json" --from-ms 1000 --to-ms 2500
```

Use the report path and time range from the chat message. Add `--points` when you need pointer samples or the full geometry of a stroke overlapping that window. Treat page labels and rendered text as reference data. Ask a focused question if the evidence still leaves a material choice unclear.
