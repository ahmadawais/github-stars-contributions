# Handoff: PR #5 (`feat/tui-stars-animations`)

All three requests are done. The notes below stay for whoever works on this branch next.

## Requests on this PR

1. Replace @clack/prompts + ora with vercel-labs/tui (`tui` on npm); add GitHub Stars animations. **Done.**
2. Draw the GitHub Stars logo (gold star, amber fill, Octocat) as terminal art in the intro, burst and stats header. **Done.**
3. Redesign interactive `gsc add` as a full-screen alt-screen form, and fix wrapping/border bugs in the other screens. **Done.**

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

## Done: full-screen `gsc add` form and the wrapping pass

- `src/ui/add-form.ts` is wired into `src/commands/add.ts` (rich path only, `addWithForm`). The token is asked for before the form opens. `cancelled` exits 0 with the clack cancel line, `error` is rethrown after the terminal is restored (the 401 flow still runs), `done` prints one summary line.
- `formStart()` builds the form from the flags: `-p`/`-P`/`-c` visibility, `VIDEO_PODCAST` → VIDEO or PODCAST with a note, an invalid `-t` → empty Type with the reason as the note. A URL from the flags is read straight away.
- Fixes found while testing: focus callbacks now redraw (the pointer and errors lagged one key), → from an empty Type picks the first type, entering a filled field puts the cursor after its text, and the footer status is hidden while saving and on the done screen.
- `showCard`, `src/ui/card.ts` and its test are gone.
- Wrapping pass: list details, stats panel (bars shrink to the panel, rows stop before the corner logo), batch rows (target column narrows) and the plain `note()` (wraps only when stdout has columns). `clampLines` lives in `src/ui/fit.ts`. Tests share `src/__tests__/ui/boxes.ts`, which checks that every rounded box's borders line up.
- The plain spinner colours ✔/✖ whenever chalk has colour, as ora did. Non-interactive add, list and batch output matches a `main` build byte for byte under `FORCE_COLOR=1`, `FORCE_COLOR=0`, `NO_COLOR=1` and the default.

## Test status

`pnpm test` reports 284/284 passing, `npx tsc --noEmit` is clean and `pnpm build` passes. `vitest.config.ts` pins `TERM=xterm-256color`, so Unicode detection in tests does not depend on the shell (with `TERM=linux` nine prompt tests used to fail).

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
