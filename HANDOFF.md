# Handoff: PR #5 (`feat/tui-stars-animations`)

Work in progress, handed off mid-task. Read this before you continue.

## Requests on this PR

1. Replace @clack/prompts + ora with vercel-labs/tui (`tui` on npm); add GitHub Stars animations. **Done.**
2. Draw the GitHub Stars logo (gold star, amber fill, Octocat) as terminal art in the intro, burst and stats header. **Done.**
3. Redesign interactive `gsc add` as a full-screen alt-screen form, and fix wrapping/border bugs in the other screens. **In progress.**

## Done

- `src/ui/prompts.ts`: tui-based text/select/confirm/password/spinner. Plain (non-rich) status lines keep the exact `@clack/prompts` byte format.
- `src/ui/motion.ts`: `canAnimate()` gating. Rich UI runs only when stdin and stdout are both a TTY in an interactive run. It never runs with `--json`, `-x`, pipes, `CI`, `NO_COLOR`, `TERM=dumb`, `--no-animation` or `GSC_NO_ANIMATION=1`.
- `src/ui/scenes.ts`, `src/ui/play.ts`: intro, star burst, star shower.
- `src/ui/list-browser.ts`: the `gsc list` full-screen browser.
- `src/ui/batch-progress.ts`: the `gsc batch` live progress view.
- `src/commands/stats.ts`, `src/ui/stats-view.ts`: the new `gsc stats` command.
- Logo art:
  - `scripts/star-art.ts` reads `assets/github-stars-logo.png` and generates `src/ui/star-art.ts` (28×13 and 14×7 cells, half blocks).
  - Regenerate with `node scripts/star-art.ts assets/github-stars-logo.png` (Node 22.18+ runs .ts directly; pngjs is a devDependency).
  - `src/ui/star.ts` draws and animates the art: outline, fill sweep, Octocat fade, shine. It picks truecolor, a 256-colour mapping, or a plain ★ fallback.
- Plain modes were checked byte for byte against a `main` build. Only `--help` differs, because of the new flag.

## In progress: full-screen `gsc add` form

`src/ui/add-form.ts` is **written and typechecks, but it is not wired into `src/commands/add.ts` and has no tests yet.** It contains:

- `addFormApp(options)`, which returns `{ app, state }` for `createTestApp`.
- `runAddForm(options)`, which runs on the alt screen.
- Custom `Choice` primitive (`definePrimitive`) for Type and Visibility (←/→/space).
- Text fields are tui `Textarea`s. Single-line fields use `submitShortcut: 'enter'` and have newlines stripped. Description uses `mod+enter`, so Enter adds a newline and Tab leaves the field.
- Unfocused fields redraw their start, with `…` when cut. A label shows "N lines" when a field overflows.
- Tab, shift+tab and ↑/↓ move between fields. These were probed: tui consumes Tab for focus, and a single-line Textarea passes ↑/↓ on to the app. Enter goes to the next field, ctrl+s submits, esc and ctrl+c cancel.
- Validation: `validateForm()`. Errors show under a field once it has been touched or after a submit attempt.
- Metadata fetch runs when the URL field loses focus. It fills title and description only if empty, and the date only if untouched, with a spinner row.
- Flow: confirm `Dialog`, then a saving overlay, then a done overlay with the star art and a burst. It auto-closes after about 2.4 s or on any key, then `onExit`.
- Layout: a preview card on the right at ≥100 columns, below the form under 100. Under 60 columns: compact labels and no art. The header has a 7-row star art only when the terminal is ≥32 rows and has colour.
- `drawPreviewCard`, `clampLines` and `previewHeight` handle tui-native card drawing, with everything wrapped or truncated by display width.

### Left to do for the form

1. Wire it into `src/commands/add.ts`, rich path only (`rich === true`):
   - Call `await showIntro(true)`.
   - Call `await restClient()` before opening the form, so a missing-token prompt happens inline, not on the alt screen.
   - Build `initial` from the flags. `-p` → private, `-P` → public, `-c` → `clientId` with visibility `keep` by default.
   - `-t VIDEO_PODCAST` → `types: ['VIDEO','PODCAST']`, `typeNote` explaining the split, and `type: ''`. A valid `-t` preselects the type.
   - In `submit`, do the existing PUT/POST logic and return `{ verb, message }`. Use the same `message` string as today, e.g. `✓ Added contribution! ID: …`.
   - After the form exits: `done` → print a single summary line (`console.log(chalk.green(message))`). `cancelled` → `ui.cancel('Operation cancelled.')` and exit 0. `error` → rethrow, so the 401 re-login flow in `utils/errors.ts` still runs after the terminal is restored.
   - Keep the non-rich prompt flow exactly as it is (it is the byte-identical path).
2. Remove the now-unused `showCard` / `src/ui/card.ts` / `src/__tests__/ui/card.test.ts`, or keep them if still used.
3. Tests (`createTestApp`), as requested:
   - Render the form at 60, 100 and 140 columns with a long title and a long description.
   - Assert no screen line is wider than the terminal, using `widthOf`.
   - Assert the preview box's right border sits at the same column on every row.
   - Cover field navigation: tab, shift+tab, ↑/↓, Enter.
   - Cover Textarea editing in Description: insert, Enter newline, backspace across lines.
   - Cover ctrl+s with invalid values (focuses the first invalid field), then confirm (y), saving, done, and `onExit`. Also esc/ctrl+c cancel, metadata fill-if-empty, and the VIDEO_PODCAST restriction.
   - Writes stay mocked: pass a fake `submit`.
4. Same quality bar for the other screens. Every box must wrap content to its inner width, using display width:
   - The list details `Dialog` in `src/ui/list-browser.ts`. It wraps the description, but check title and field rows at narrow widths.
   - The stats panel in `src/ui/stats-view.ts`. Rows are truncated to the inner width; add a right-border alignment test.
   - Batch rows in `src/ui/batch-progress.ts`.
   - The non-rich `note()` box in `src/ui/prompts.ts` (the "Description preview" in the plain prompt flow). It does not wrap long text, as in clack 0.7. Wrap it to `process.stdout.columns - 6` only when stdout has columns, so piped output stays byte-identical.
5. Update readme.md (add screen ASCII snapshots, keys) and the "Unreleased" changelog entry. Mention the logo art and the add form.
6. Report ASCII snapshots of the add screen at 100 and 140 columns to the user.

## Test status

At the time of handoff: `pnpm test` reports 235/235 passing, `npx tsc --noEmit` is clean and `pnpm build` passes. `add-form.ts` has no tests yet.

## Commands

```sh
pnpm install          # pnpm 12; the untracked pnpm-workspace.yaml only allows esbuild's build script
pnpm test             # vitest --run
npx tsc --noEmit
pnpm build            # tsup; bundles tui into dist/ and copies dist/tui.LICENSE
node dist/index.js list            # live GET smoke test is OK
node dist/index.js stats -x
```

Run the CLI as `node dist/index.js …`. In the owner's shell `gsc` is an alias for `git stash clear`. Never run `gsc`.

## Gotchas

- **Never send PUT/POST to the live Stars API.** It is the owner's real profile and there is no delete. Tests mock everything. `src/__tests__/setup.ts` fails any unmocked fetch. For manual terminal runs of add/batch, preload a fetch stub that fakes non-GET requests to stars.github.com, e.g. `node --import ./guard.mjs dist/index.js add`. Never print the stored token.
- **tui is pinned to 0.5.2 and bundled** (devDependency + tsup `noExternal`). 0.5.3 was younger than the owner's npm `min-release-age=1` (in `~/.npmrc`). npm refuses packages under a day old, so pick versions older than that. As a runtime dependency, tui declares `node >=24`, and from 0.5.3 it pulls the ~435 MB scriptc compiler. Bundled, the CLI runs on Node 22 (verified in a TTY). Node 18 is not supported by the interactive paths (tui uses `toSorted`).
- **stdin listener workaround:** with its default input, tui never removes its stdin `data` listener on stop. That caused `MaxListenersExceededWarning` in long prompt flows. Always pass `input: terminalInput()` from `src/ui/stdin.ts` to `runApp` and the prompts.
- tui text drawn with `text()` must not contain ANSI escapes. Pass colours as styles. Measure with `widthOf`, `truncate` and `wrap`, never `.length`.
- tui consumes Tab for focus movement. Use `frame.focus(id)` and `onFocus`/`onBlur` root props. A focusable part's id is `<rootId>/<slot>`.
- Enter in the same input burst as typed text is ignored by tui inputs (paste safety). When driving a pty, pause between typing and Enter.
- Commits are SSH-signed. The signing agent may wait for approval on the owner's machine.
- Leave the untracked `pnpm-workspace.yaml`, `.claude/` and `skills-lock.json` uncommitted.
- `assets/github-stars-logo.png` is the source for `scripts/star-art.ts` only. package.json `files` is `["dist"]`, so it never ships to npm.
