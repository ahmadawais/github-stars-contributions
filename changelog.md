# CHANGELOG

All notable changes in this project's [released versions](../../releases) are documented in this file.

[![Follow @_AhmadAwais on X](https://img.shields.io/twitter/follow/_AhmadAwais.svg?style=social&label=Follow%20@_AhmadAwais)](https://twitter.com/_AhmadAwais/)

<br>

I have released a video course to help you build <a href="https://NodeCLI.com/?utm_source=FOSS" target="_blank">Node.js CLIs for Automation</a> →</p>

<a href="https://NodeCLI.com/?utm_source=FOSS" target="_blank"><img src="https://raw.githubusercontent.com/ahmadawais/stuff/master/nodecli/featured.jpg" /><br>NodeCLI.com</a> →

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

**CHANGELOG KEY**: `📦 NEW`, `👌 IMPROVE`, `🐛 FIX`, `📖 DOC`, `🚀 RELEASE`, `🤖 TEST`, and `‼️ BREAKING`.

<small>

> _I use [Emoji-log](https://github.com/ahmadawais/Emoji-Log), you should try it and simplify your git commits._

</small>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [5.0.0](https://github.com/ahmadawais/github-stars-contributions/compare/4.1.0...5.0.0)

![‼️ BREAKING:](https://img.shields.io/badge/-BREAKING-gray.svg?colorB=ff6347)

> ‼️ Full-Screen by Default - In a terminal, `gsc add`, `gsc list` and `gsc batch` open full-screen screens instead of one prompt at a time. Pass `--no-animation` (or set `GSC_NO_ANIMATION=1`) for the v4 prompts. Scripts are not affected: `-x`, `--json`, pipes and `CI` print exactly what 4.1.0 printed <br>
> ‼️ Node.js 20+ - The interactive screens use `Array.prototype.toSorted`, which Node.js 18 does not have <br>

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 Terminal UI on tui - Prompts, spinners and screens now use [vercel-labs/tui](https://github.com/vercel-labs/tui) instead of `@clack/prompts` and `ora` <br>
> 📦 GitHub Stars Intro - An animated wordmark with a shimmer in GitHub colours, a star that twinkles in, and a typed tagline. One second, skippable with any key <br>
> 📦 List Browser - `gsc list` in a terminal opens a full-screen browser: `j`/`k` to move, `/` to filter, `tab` to switch type, `enter` for details, `o` to open the URL. With a per-month sparkline, counts per type, type badges and a private marker <br>
> 📦 Year in Review - Added `gsc stats` (`--year`, `--json`, `-x`) with totals, the busiest month, the latest contribution, and counts by type, year and month, revealed with growing bars <br>
> 📦 Batch Progress - `gsc batch` shows a row per item with a star spinner that turns into ✔ or ✖, a progress bar and an ETA, then a star shower when everything saved <br>
> 📦 Add Form - `gsc add` in a terminal is one full-screen form: every field at once with a live preview card beside it (under it below 100 columns), a multi-line description, errors under each field, a confirm step, and a star burst when it is saved. Flags prefill it, and leaving the URL field fills an empty title and description from the page <br>
> 📦 Logo Art - The GitHub Stars logo (gold star, amber fill, Octocat) is drawn in the terminal in the intro, the add form's done screen, and the stats panel, in truecolor or 256 colours with a plain ★ elsewhere <br>
> 📦 No Animation - Added `--no-animation` and `GSC_NO_ANIMATION=1` to turn animations and the full-screen screens off <br>

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVEMENT-gray.svg?colorB=39AA54)

> 👌 Script-Safe - Animations only run when stdin and stdout are a terminal in an interactive run, never with `--json`, `-x`, pipes, `CI`, `NO_COLOR` or `TERM=dumb`. Output in those modes is byte-for-byte what 4.1.0 printed <br>
> 👌 Terminal Restore - The cursor and terminal state are restored on Ctrl+C, errors and signals <br>
> 👌 Fallbacks - Terminals without Unicode (or `GSC_ASCII=1`) get ASCII stars and badges, and narrow terminals get a compact layout <br>
> 👌 Token Prompt - The token prompt draws on stderr and shows dots, so a first run of `gsc list --json` keeps stdout clean and the token is never echoed <br>
> 👌 Boxes That Fit - Every box wraps its text by display width, so wide characters and emoji never push a border out of line: the list details, the stats panel (bars shrink instead of being cut), batch rows (the target column narrows), and the plain Description preview, which wraps to the terminal while piped output stays byte-identical <br>
> 👌 Smaller Install - Removed `@clack/prompts`, `ora`, and the unused `i` dependency. tui is bundled into `dist`, so it adds no runtime dependencies <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Screenshots - The readme shows `gsc add`, `gsc list`, `gsc batch` and `gsc stats` as they look in a terminal <br>

![🤖 TEST:](https://img.shields.io/badge/-TESTS-gray.svg?colorB=ffa500)

> 🤖 285 tests (was 100), covering animation gating (TTY, flags, env), the plain output of every non-interactive path, the tui prompts and their key handling, the add form (layout at 60, 100 and 140 columns with no overflow and aligned borders, keys, validation, confirm, save and cancel), the list browser, the batch progress view, and the stats panel. All API calls stay mocked <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [4.1.0](https://github.com/ahmadawais/github-stars-contributions/compare/4.0.1...4.1.0)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 Batch Add - Added `gsc batch <file>` to add many contributions from a JSON file, with `--dry-run`, stdin (`-`), validation of every item before anything is sent, PUT for items with a `clientId`, POST in batches of up to 100 for the rest, and a per-item summary ([#4](https://github.com/ahmadawais/github-stars-contributions/pull/4)) <br>
> 📦 Private Contributions - Added `--private` and `--public` to `gsc add` plus an interactive prompt (default public). Updates with `--client-id` keep the current visibility unless a flag is given <br>
> 📦 New Types - Added `VIDEO` and `PODCAST`, matching the 9 types the API accepts now <br>
> 📦 JSON List - Added `gsc list --json` to print every contribution as JSON for scripting <br>
> 📦 Login and Logout - Added `gsc login` to replace the stored token and `gsc logout` to remove it <br>

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVEMENT-gray.svg?colorB=39AA54)

> 👌 List Details - `gsc list` shows each contribution's client ID and private status, marks legacy types with `*`, and prints a summary line <br>
> 👌 Created or Updated - `gsc add --client-id` reports whether the PUT created (201) or updated (200) the contribution <br>
> 👌 Token Errors - A `401` explains how to regenerate the token at stars.github.com/me/token and offers to save a new one <br>
> 👌 Error Messages - API errors (400/401/403/500) print one clear line with exit code 1 instead of a stack trace <br>
> 👌 Case-Insensitive Types - `-t video` works the same as `-t VIDEO` <br>

![🐛 FIX:](https://img.shields.io/badge/-FIX-gray.svg?colorB=ff6347)

> 🐛 Retired Types - `VIDEO_PODCAST` and `FORUM` are no longer offered, since the API rejects them with a 400. `-t VIDEO_PODCAST` asks you to pick VIDEO or PODCAST in interactive mode, and exits with a hint in non-interactive mode and in `gsc batch` <br>
> 🐛 Required URL - The URL is now required and checked as `http(s)://`, since the API rejects a contribution without a `url` string <br>
> 🐛 Bad Dates - Impossible dates like `2024-02-31` are rejected before sending <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 README covers the new types, `--private`/`--public`, `gsc batch` and its file format, `list --json`, `login`/`logout`, the legacy-type note, and that only contributions created with a client ID can be updated through the API <br>

![🤖 TEST:](https://img.shields.io/badge/-TESTS-gray.svg?colorB=ffa500)

> 🤖 100 tests (was 26) with mocked fetch, including the exact request bodies from the API docs. Any unmocked fetch fails the test run, so tests never reach the live API <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [4.0.1](https://github.com/ahmadawais/github-stars-contributions/compare/4.0.0...4.0.1)

![🐛 FIX:](https://img.shields.io/badge/-FIX-gray.svg?colorB=ff6347)

> 🐛 Crash on Start - Fixed `ERR_MODULE_NOT_FOUND` on launch caused by the leftover GraphQL path importing `graphql-request`, which 4.0.0 no longer installs ([#3](https://github.com/ahmadawais/github-stars-contributions/pull/3)) <br>

![‼️ BREAKING:](https://img.shields.io/badge/-BREAKING-gray.svg?colorB=ff6347)

> ‼️ Legacy Flag - Removed `--legacy-graphql` from `gsc add`, since the GraphQL contributions API was retired on September 1, 2026 and the flag could no longer work <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [4.0.0](https://github.com/ahmadawais/github-stars-contributions/compare/3.0.0...4.0.0)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 REST API - Migrated from the deprecated GraphQL contributions API to the new REST contributions API <br>
> 📦 Idempotent PUT - Added `--client-id` flag for stable, idempotent contribution updates <br>
> 📦 List Command - Added `gsc list` to view all your contributions with pagination <br>
> 📦 Bare `gsc` - Running the CLI with no command now starts the interactive add flow <br>
> 📦 Legacy Flag - Added `--legacy-graphql` flag on `gsc add` for migration until September 1, 2026 <br>

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVEMENT-gray.svg?colorB=39AA54)

> 👌 YouTube Metadata - Fetches the full video description and normalizes dates to YYYY-MM-DD <br>
> 👌 Description Preview - Shows the first paragraph of fetched descriptions to keep the prompt tidy <br>
> 👌 Smaller Install - Removed legacy code and unused dependencies (bundle 528 KB → 16 KB) <br>

![‼️ BREAKING:](https://img.shields.io/badge/-BREAKING-gray.svg?colorB=ff6347)

> ‼️ Remove Command - Removed `gsc remove` because the REST API has no delete method (use the GitHub Stars web UI instead) <br>
> ‼️ Node.js 18+ - Build target bumped from Node 14 to Node 18 <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Updated README with REST API usage, the `list` command, and legacy GraphQL migration notes <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [3.0.0](https://github.com/ahmadawais/github-stars-contributions/compare/2.0.0...3.0.0)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 TypeScript Migration - Complete rewrite in TypeScript for type safety and better DX <br>
> 📦 Commander.js - Replaced meow with commander for robust CLI parsing <br>
> 📦 Clack Prompts - Replaced enquirer with @clack/prompts for beautiful interactive UI <br>
> 📦 CLI-Only Mode - Added non-interactive mode with `-x` flag for automation <br>
> 📦 Short Flag Aliases - Added `-t`, `-u`, `-d`, `-T`, `-D`, `-i`, `-x` for faster typing <br>
> 📦 Command Aliases - Added `a` for add and `r` for remove commands <br>
> 📦 ASCII Art Banner - Added 150px ASCII art welcome banner <br>
> 📦 Smart Defaults - Date defaults to today, auto-fetches metadata from URLs <br>
> 📦 tsup Build Tool - Modern build system with ESM output <br>
> 📦 Vitest Testing - Added comprehensive test suite with 24 tests covering all features <br>
> 📦 Commands Folder - Organized command structure in `src/commands/` <br>
> 📦 Helpful Flag Descriptions - All flags now show available options and requirements <br>

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVEMENT-gray.svg?colorB=39AA54)

> 👌 Version from package.json - Dynamically reads version instead of hardcoding <br>
> 👌 Interactive by Default - Better UX with interactive mode as default behavior <br>
> 👌 Pre-filled Metadata - Auto-populates title, description, and date from URLs <br>
> 👌 Modern Dependencies - Updated to latest versions of all packages <br>
> 👌 ESM Modules - Full ES modules support for modern JavaScript <br>
> 👌 Better Error Messages - Clear validation messages for CLI mode <br>
> 👌 Help System - Comprehensive help with examples for all commands <br>

![🤖 TEST:](https://img.shields.io/badge/-TESTS-gray.svg?colorB=ffa500)

> 🤖 24 Tests - Complete test coverage for all commands and utilities <br>
> 🤖 Mocked API - All tests use mocked GraphQL API for reliability <br>
> 🤖 CI Ready - Tests run in CI/CD pipelines with `pnpm test` <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Complete README rewrite with new usage examples <br>
> 📖 Added smart defaults documentation <br>
> 📖 Updated installation instructions for pnpm <br>
> 📖 Comprehensive changelog for v3.0.0 <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [2.0.0](https://github.com/ahmadawais/github-stars-contributions/compare/1.3.1...2.0.0)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 API Endpoint [`ea96e1c`](https://github.com/ahmadawais/github-stars-contributions/commit/ea96e1c3117f329240a15e3d6afb4e0d64005f71) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.3.1](https://github.com/ahmadawais/github-stars-contributions/compare/1.3.0...1.3.1)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 keywords [`1440681`](https://github.com/ahmadawais/github-stars-contributions/commit/1440681f3b6fb53f64f7263f3a1c2d569113a0e7) <br>
> 📦 npm downloads badge [`12e1243`](https://github.com/ahmadawais/github-stars-contributions/commit/12e1243a23109e68264286582b1f487d335d26ed) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Changelog [`8ab3bfc`](https://github.com/ahmadawais/github-stars-contributions/commit/8ab3bfcbf22b7d791ead22d6d4bf2c3f990ad469) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.3.0](https://github.com/ahmadawais/github-stars-contributions/compare/1.2.0...1.3.0)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 Node Active LTS and forward Supported [`27399df`](https://github.com/ahmadawais/github-stars-contributions/commit/27399dfda8d074805b3aac917d091586bb237533) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Changelog [`71be9aa`](https://github.com/ahmadawais/github-stars-contributions/commit/71be9aa1935a9d68927d954b28481ec07b406688) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.2.0](https://github.com/ahmadawais/github-stars-contributions/compare/1.1.0...1.2.0)

![🐛 FIX:](https://img.shields.io/badge/-FIX-gray.svg?colorB=ff6347)

> 🐛 Token deletion [`e88450b`](https://github.com/ahmadawais/github-stars-contributions/commit/e88450bb7f8e18197f90ed371c5cf431f6ab4bbc) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Changelog [`0572675`](https://github.com/ahmadawais/github-stars-contributions/commit/05726759892278617621707df4a79fb639b12cc4) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.1.0](https://github.com/ahmadawais/github-stars-contributions/compare/1.0.2...1.1.0)

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVEMENT-gray.svg?colorB=39AA54)

> 👌 Messaging order [`78df6ae`](https://github.com/ahmadawais/github-stars-contributions/commit/78df6ae4cd799b2c082440dbba15c03b51644b0d) <br>
> 👌 Colors [`03af1ff`](https://github.com/ahmadawais/github-stars-contributions/commit/03af1ffca6b033ba472b60d3d07c184356006a60) <br>
> 👌 Colors [`671d91a`](https://github.com/ahmadawais/github-stars-contributions/commit/671d91a271f7addfd635dddeb8c637ecd4c03662) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Changelog [`b3a37e4`](https://github.com/ahmadawais/github-stars-contributions/commit/b3a37e48f7b75fecac293d8916c7c657a7dbff43) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.0.2](https://github.com/ahmadawais/github-stars-contributions/compare/1.0.1...1.0.2)

![🐛 FIX:](https://img.shields.io/badge/-FIX-gray.svg?colorB=ff6347)

> 🐛 Badge [`1ec9252`](https://github.com/ahmadawais/github-stars-contributions/commit/1ec92523cfa906dcda97a4083e91e725788b2695) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Changelog [`1566c5e`](https://github.com/ahmadawais/github-stars-contributions/commit/1566c5eeb01c81a1f1e451fee05ae00cfa179aeb) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: [1.0.1](https://github.com/ahmadawais/github-stars-contributions/compare/1.0.0...1.0.1)

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 Featured Img [`a9c7fa1`](https://github.com/ahmadawais/github-stars-contributions/commit/a9c7fa1e15f78e248f0d739b22bdf2ab2f34693b) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Changelog [`50c99e7`](https://github.com/ahmadawais/github-stars-contributions/commit/50c99e779fcd8fc489dcb91b4b769060c159978c) <br>

<br>

[![hr](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/hr.png)](/)

<br>

### RELEASE: 1.0.0

![📦 NEW:](https://img.shields.io/badge/-NEW-gray.svg?colorB=3778FF)

> 📦 CLI Init [`439fab7`](https://github.com/ahmadawais/github-stars-contributions/commit/439fab7bc38c70347ec8b035c78da7a262d18a0b) <br>
> 📦 Add & Remove Contribtions with Search [`4f49474`](https://github.com/ahmadawais/github-stars-contributions/commit/4f49474868e0770649fb5a3d8f6aff037ab9d289) <br>
> 📦 Auth + Token flow [`acef06e`](https://github.com/ahmadawais/github-stars-contributions/commit/acef06edea058775cafa78e45650a215ae1e9ce6) <br>

![👌 IMPROVE:](https://img.shields.io/badge/-IMPROVEMENT-gray.svg?colorB=39AA54)

> 👌 Messaging [`4091ada`](https://github.com/ahmadawais/github-stars-contributions/commit/4091ada5e2454f22dea23a54edf97ff844c95e43) <br>

![🐛 FIX:](https://img.shields.io/badge/-FIX-gray.svg?colorB=ff6347)

> 🐛 Format [`086209a`](https://github.com/ahmadawais/github-stars-contributions/commit/086209a2334d7e86b846970b8d725082c4aecfc4) <br>
> 🐛 Version [`c0b9bc8`](https://github.com/ahmadawais/github-stars-contributions/commit/c0b9bc8e2b96a5a5a1d41fb75aee989c6b66be28) <br>

![📖 DOC:](https://img.shields.io/badge/-DOCS-gray.svg?colorB=978CD4)

> 📖 Documentation init [`9f7e40a`](https://github.com/ahmadawais/github-stars-contributions/commit/9f7e40a6127f6ae647dc2d98dc1ce51ee646bff2) <br>
> 📖 Changelog [`fa664ed`](https://github.com/ahmadawais/github-stars-contributions/commit/fa664edb93bad95a7b8e527dca248d83cb1a6caf) <br>
>  📖 Gifs & Images [`6fda78c`](https://github.com/ahmadawais/github-stars-contributions/commit/6fda78c17549d007356e5e33a657920f27006d6d) <br>

<br>

<br>

[![📃](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/license.png)](/)

## License & Conduct

- MIT © [Ahmad Awais](https://twitter.com/_AhmadAwais/)
- [Code of Conduct](code-of-conduct.md)

<br>

[![🙌](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/connect.png)](/)

## Connect

<div align="left">
<p><a href="https://github.com/ahmadawais"><img alt="GitHub @AhmadAwais" align="center" src="https://img.shields.io/badge/GITHUB-gray.svg?colorB=6cc644&style=flat" /></a>&nbsp;<small><strong>(follow)</strong> TO STAY UP TO DATE ON FREE & OPEN SOURCE SOFTWARE</small></p>
<p><a href="https://twitter.com/_AhmadAwais/"><img alt="Twitter @_AhmadAwais" align="center" src="https://img.shields.io/badge/TWITTER-gray.svg?colorB=1da1f2&style=flat" /></a>&nbsp;<small><strong>(follow)</strong> TO GET ONE DEV MINUTE DAILY HOT TIPS & TROLLS</small></p>
<p><a href="https://www.youtube.com/AhmadAwais"><img alt="YouTube AhmadAwais" align="center" src="https://img.shields.io/badge/YOUTUBE-gray.svg?colorB=ff0000&style=flat" /></a>&nbsp;<small><strong>(subscribe)</strong> TO TECH TALKS & ONE DEV MINUTE VIDEOS</small></p>
<p><a href="https://AhmadAwais.com/"><img alt="Blog: AhmadAwais.com" align="center" src="https://img.shields.io/badge/MY%20BLOG-gray.svg?colorB=4D2AFF&style=flat" /></a>&nbsp;<small><strong>(read)</strong> MOSTLY LONG FORM TECHNICAL ARTICLES</small></p>
<p><a href="https://www.linkedin.com/in/_AhmadAwais/"><img alt="LinkedIn @_AhmadAwais" align="center" src="https://img.shields.io/badge/LINKEDIN-gray.svg?colorB=0077b5&style=flat" /></a>&nbsp;<small><strong>(connect)</strong> WITH THE LINKEDIN PROFILE Y'ALL</small></p>
</div>

<br>

[![👌](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/sponsor.png)](/)

## Sponsor

Me ([Ahmad Awais](https://twitter.com/_AhmadAwais/)) and my incredible wife ([Maedah Batool](https://twitter.com/MaedahBatool/)) are two engineers who fell in love with open source and then with each other. You can read more [about me here](https://ahmadawais.com/about). If you or your company use any of my projects or like what I’m doing then consider backing me. I'm in this for the long run. An open-source developer advocate.

- 🌟  **$9.99/month (recommended)** ❯ [Two cups of Caffè latte (coffee) every month →](https://pay.paddle.com/checkout/540217)
- 🚀  **$99.99 (one-time sponsor)** ❯ [Support an hour of open-source code →](https://pay.paddle.com/checkout/515568)
- 🔰  **$49.99 (one-time sponsor)** ❯ [Support an hour of maintenance →](https://pay.paddle.com/checkout/527253)
- ☕️  **$9.99 (one-time sponsor)** ❯ [Lunch/coffee →](https://pay.paddle.com/checkout/527254)

<br>

[![Node CLI](https://img.shields.io/badge/-NodeCLI.com%20%E2%86%92-gray.svg?colorB=3D873A)](https://nodecli.com/?utm_source=FOSS)

Or you can back me by checking out my super fun video course. After building hundreds of developer automation tools used by millions of developers, I am sharing exactly how you can do it yourself with minimum effective effort. Learn to build Node.js & JavaScript based CLI (Command Line Interface) apps. Automate the grunt work, do more in less time, impress your manager, and help the community.
→ I'm sharing it all in this online video course. <a href="https://nodecli.com/?utm_source=FOSS" target="_blank">Node CLI Automation
without wasting a 1,000 hours</a> →</p>

<a href="https://nodecli.com/?utm_source=FOSS" target="_blank"><img src="https://raw.githubusercontent.com/ahmadawais/stuff/master/nodecli/featured.jpg" /><br><strong>Node CLI</strong></a>

<br>

> [**Support my work**][sponsor]: If you or your company use any of my projects or like what I’m doing then consider [backing me][sponsor]. I'm in this for the long run. An open-source developer advocate.

[![Sponsor Awais](https://img.shields.io/badge/-Sponsor%20Awais%20%E2%86%92-gray.svg?colorA=6A788D&colorB=6A788D&style=flat)](https://github.com/AhmadAwais/sponsor/?utm_source=FOSS) [![Node.js CLI Automation](https://img.shields.io/badge/-NodeCLI.com%20%E2%86%92-gray.svg?colorA=6A788D&colorB=6A788D&style=flat)](https://NodeCLI.com/?utm_source=FOSS)
[![VSCode](https://img.shields.io/badge/-VSCode.pro%20%E2%86%92-gray.svg?colorA=6A788D&colorB=6A788D&style=flat)](https://VSCode.pro/?utm_source=GitHubFOSS)
[![Follow @_AhmadAwais on Twitter](https://img.shields.io/twitter/follow/_AhmadAwais.svg?style=social&label=Follow%20@_AhmadAwais)](https://twitter.com/_AhmadAwais/)

[![Sponsor](https://raw.githubusercontent.com/ahmadawais/stuff/master/sponsor/sponsor.jpg)][sponsor]

[sponsor]: https://github.com/AhmadAwais/sponsor
