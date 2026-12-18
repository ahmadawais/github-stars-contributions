<h4 align="center">
    <a href="https://nodecli.com/?utm_source=FOSS&utm_medium=FOSS&utm_campaign=github-stars-contributions">
        <img src="https://user-images.githubusercontent.com/960133/135865840-9ed76789-fe17-41d3-af1b-f901519a0ea4.png" alt="github-stars-contributions" />
</a>
<br>
<br>

Log your GitHub Stars Contributions from the command line.

<br>

[![DOWNLOADS](https://img.shields.io/npm/dt/github-stars-contributions?style=for-the-badge&label=Downloads&colorA=191D20&colorB=268637)](https://www.npmjs.com/package/github-stars-contributions) [![Learn Node.js CLI Automation](https://img.shields.io/badge/-NodeCLI.com%20%E2%86%92-gray.svg?style=for-the-badge&label=Downloads&colorA=191D20&colorB=268637)](https://nodecli.com/?utm_source=GitHubFOSS) [![Follow @_ahmadawais on X](https://img.shields.io/badge/FOLLOW%20@_ahmadawais%20%E2%86%92-gray.svg?style=for-the-badge&label=Downloads&colorA=191D20&colorB=268637)](https://x.com/_ahmadawais/)

</h4>

<br>

# CLI: github-stars-contributions `gsc`

> 👨‍🏫 [Awais][t] taught and created this CLI project in his [NodeCLI.com][n] automation course

- 📦 Add a contribution of any type, public or private
- 🔁 Update a contribution with your own stable client ID
- 📚 Batch add many contributions from a JSON file
- 🗃️ List your contributions (or print them as JSON)
- 🔭 Browse them full screen: filter, switch type, open details and URLs from the keyboard
- 📊 See your year in review with `gsc stats`
- ✨ A GitHub Stars intro, star bursts and star showers (only in an interactive terminal, off with `--no-animation`)
- 🤯 Autocomplete search with type and filter function
- 🤯 Adding YouTube? `gsc` CLI can fetch title, date, and description for you
- 👨‍🏫 [Awais][t] taught and created this CLI project in his [NodeCLI.com][n] automation course

<br>

[![📟](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/install.png)][repo]

## Install

```sh
# Recommended.
npx github-stars-contributions

# OR an alternative global install.
npm install -g github-stars-contributions
gsc # run global alias
```

<br>

[![⚙️](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/usage.png)][repo]

## Usage

The CLI supports both **interactive** (default) and **non-interactive** modes for automation.

> **Note:** This CLI uses the [REST contributions API](https://stars.github.com/me/token/).

### Add Contributions

#### 💬 Interactive Mode (Default)

Run `gsc add` (or just `gsc`). In a terminal it opens a full-screen form with every field at once and a live preview of the contribution beside it:

```sh
gsc add
# OR
gsc a
# OR run with no command — jumps straight into add
gsc
```

```
        ▀▀
     ▄▄▀▀▀▀▄
  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀   GitHub Stars
    ▀▀▀▀▀▀▀▀▀▀     Add contribution
     ▀▀▀▀▀▀▀▀
     ▀▀▀▀▀▀▀▀      client:talk:terminal-uis · updates by client ID · public
     ▀      ▀

   Type         ‹ 🎤 SPEAKING ›                            ╭ ★ Preview ───────────────────────────╮
                                                           │ 🎤 SPEAKING               2026-11-12 │
   URL          https://example.com/talks/terminal-uis-th  │ Terminal UIs that measure text in    │
                at-measure-text-in-columns                 │ columns                              │
                                                           │ public                               │
   Date         2026-11-12                                 │                                      │
                                                           │ How a full-screen form, a live       │
   Title        Terminal UIs that measure text in columns  │ preview and a star burst fit any     │
                                                           │ terminal, from 60 to 140 columns.    │
 › Description  How a full-screen form, a live preview     │ Wide characters like 漢字 and emoji  │
                and a star burst fit any terminal, from    │ take two columns, so every box       │
                60 to 140 columns.                         │ measures them.                       │
                Wide characters like 漢字 and emoji take   │                                      │
                two columns, so every box measures them.   │ https://example.com/talks/terminal-u │
                                                           │ is-that-measure-text-in-columns      │
   Visibility   ‹ Public ›                                 │ client:talk:terminal-uis             │
                                                           ╰──────────────────────────────────────╯
   Client ID    talk:terminal-uis





 enter new line · tab next field · ctrl+s submit · esc cancel                       ready to submit
```

The fields are Type, URL (required by the API), Date, Title, Description, Visibility, and an optional Client ID. Flags fill them in, so `gsc add -t SPEAKING -u https://…` opens with those set. Leaving the URL field reads the page and fills an empty title and description (and the date, if you have not changed it). The description can span several lines.

**Form keys:** `tab`/`shift+tab` or `↑`/`↓` move between fields, `enter` goes to the next field (in Description it starts a new line), `←`/`→` or `space` change Type and Visibility, `ctrl+s` submits, `esc` or `ctrl+c` cancels.

Problems show under each field once you leave it, and `ctrl+s` jumps to the first one. Then you confirm, the contribution is saved, and a star burst plays before the terminal comes back with a one-line summary. The preview sits beside the form from 100 columns and under it on narrower terminals. Under 60 columns the labels get shorter.

Without the full-screen UI (`--no-animation`, `CI`, a pipe, and so on) `gsc add` asks the same questions one at a time, as it always has.

#### 🤖 Non-Interactive Mode (Automation)

Perfect for CI/CD pipelines and scripts:

```sh
gsc add \
  -t BLOGPOST \
  -T "My Blog Post" \
  -D "Description here" \
  -d 2025-11-22 \
  -u https://example.com \
  -x
```

### Batch Add Contributions

Add many contributions from one JSON file. Everything is checked first, and nothing is sent if any item is invalid:

```sh
gsc batch contributions.json --dry-run   # check and preview, sends nothing
gsc batch contributions.json             # send
cat contributions.json | gsc batch -     # read from stdin
```

### List Contributions

#### 💬 Interactive Mode (Default)

Show all your contributions:

```sh
gsc list
# OR
gsc l
```

#### 🤖 Non-Interactive Mode (Automation)

```sh
gsc list -x

# All contributions as JSON, for scripting
gsc list --json
```

### Year in Review

```sh
gsc stats              # this year, animated in a terminal
gsc stats --year 2025  # another year
gsc stats -x           # plain text
gsc stats --json       # JSON, for scripting
```

### ✨ Animations and the Terminal UI

The interactive UI is built with [tui](https://github.com/vercel-labs/tui). In a terminal you get:

- **Intro**: the GitHub Stars wordmark sweeps in with a shimmer in GitHub colours, the GitHub Stars logo (gold star, amber fill, Octocat) draws itself in next to it, and the tagline types itself out. It takes one second, any key skips it, and `gsc list` fetches your contributions while it plays. The logo is drawn in half blocks, in truecolor or 256 colours, with a plain ★ on other terminals.
- **`gsc add`**: a full-screen form with a live preview card, inline validation, a confirm step, and the logo with a star burst when it is saved (see [Interactive Mode](#-interactive-mode-default)).
- **`gsc list`**: a full-screen browser with a per-month sparkline, counts per type, type badges, and a 🔒 for private contributions.
- **`gsc batch`**: a live progress view with a row per item (a spinning star that turns into ✔ or ✖), a progress bar and an ETA, then a star shower when everything saved.
- **`gsc stats`**: a year-in-review panel whose bars grow and numbers count up, with the logo in its corner on wide terminals.

```
  ▄▖▘▗ ▖▖  ▌   ▄▖▗            ✦
  ▌ ▌▜▘▙▌▌▌▛▌  ▚ ▜▘▀▌▛▘▛▘   ★
  ▙▌▌▐▖▌▌▙▌▙▌  ▄▌▐▖█▌▌ ▄▌ ·

  Contributions CLI · by Ahmad Awais

✔ Saved 7 of 7 in 1.8s  ████████████████████████ 100% 7/7
  ✔ #1   PUT /talk:some-conf    Node.js CLIs at Some Conf (cmx…)
  ✔ #2   POST                   My Blog Post (cmx…)

  ✦ ★ ✦ ★ ✦ ★ ✦ ★ ✦ ★ ✦ ★ ✦ ★ ✦ ★ ✦
  ✔ All 7 saved to your GitHub Stars profile!
```

**List browser keys:** `↑`/`↓` or `j`/`k` move, `/` filters (by title, type, date, URL, or client ID), `tab`/`shift+tab` or `←`/`→` switch type, `enter` opens details, `o` opens the URL in your browser, `q` or `esc` quits.

**When it is off.** Animations and the full-screen screens only run when both stdin and stdout are a terminal and the run is interactive. They never run with:

- `--json`, `-x`/`--no-interactive`, or output piped to a file or another program
- `--no-animation`, or `GSC_NO_ANIMATION=1`
- `CI` set, `NO_COLOR` set, or `TERM=dumb`

In those cases the output is exactly what earlier versions printed, so scripts keep working. Animations never delay the real work, and the cursor and terminal are restored on Ctrl+C or an error. Set `GSC_ASCII=1` to draw without Unicode (terminals without it get this automatically), and narrow terminals (under 60 columns) get a compact layout. Every box wraps its text to the terminal by display width, so wide characters such as 漢字 and emoji never push a border out of line.

<br>

[![⚙️](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/usage.png)][repo]

## Command Reference

![help gif](https://user-images.githubusercontent.com/960133/135862743-69404ff3-afe9-47cc-9922-b1c15a60d2a3.gif)

### Basic Syntax

```sh
github-stars-contributions <command> [options]
# OR
gsc <command> [options]
```

### Global Options

| Option | Description |
|--------|-------------|
| `-v, --version` | Output the version number |
| `-h, --help` | Display help for command |

### Commands

| Command | Alias | Description |
|---------|-------|-------------|
| `add [options]` | `a` | Add a new contribution, or update one by its client ID (interactive by default) |
| `batch [options] <file>` | `b` | Add many contributions from a JSON file |
| `list [options]` | `l` | List your contributions (interactive by default) |
| `stats [options]` | `s` | Your year in review: contributions by type, year, and month |
| `login` | - | Save a new API token (replaces the stored one) |
| `logout` | - | Remove the stored API token from this machine |
| `help [command]` | - | Display help for command |

---

### `add` Command

Add a new contribution to your GitHub Stars profile.

**Usage:**
```sh
gsc add [options]
gsc a [options]
```

**Options:**

| Option | Description | Required |
|--------|-------------|----------|
| `-t, --type <type>` | Contribution type (see types below) | Yes (non-interactive) |
| `-T, --title <title>` | Contribution title | Yes (non-interactive) |
| `-D, --description <description>` | Contribution description | Yes (non-interactive) |
| `-d, --date <date>` | Date in YYYY-MM-DD format (default: today) | Yes (non-interactive) |
| `-u, --url <url>` | Contribution URL (`http://` or `https://`) | Yes (non-interactive) |
| `-c, --client-id <client-id>` | Your own stable ID. Creates the contribution, or updates the one with this ID (1-255 letters, numbers, periods, underscores, hyphens, or colons) | No |
| `-p, --private` | Make the contribution private (hidden on your public profile) | No |
| `-P, --public` | Make the contribution public (to un-hide one when updating with `-c`) | No |
| `-x, --no-interactive` | Disable interactive mode | No |
| `--no-animation` | Disable animations and the rich terminal UI (or set `GSC_NO_ANIMATION=1`) | No |
| `-h, --help` | Display help | No |

**Contribution Types:**
- `SPEAKING`
- `BLOGPOST`
- `ARTICLE_PUBLICATION`
- `HACKATHON`
- `OPEN_SOURCE_PROJECT`
- `VIDEO`
- `PODCAST`
- `EVENT_ORGANIZATION`
- `OTHER`

Types are case-insensitive (`-t video` works).

> **Legacy types:** `VIDEO_PODCAST` was split into `VIDEO` and `PODCAST`, and `FORUM` was retired. The API rejects both for new contributions. `gsc add -t VIDEO_PODCAST` asks you to pick `VIDEO` or `PODCAST` in interactive mode, and exits with a hint in non-interactive mode and in `gsc batch`. Old records that still have these types show up in `gsc list` marked with `*`.

**URL is required.** The API only accepts a contribution with a `url` string, so the CLI asks for a full `http(s)://` link (the talk, post, video, repo, or event page).

**Client IDs and updates.** The API can only update contributions that were created with a client ID (`PUT /api/contributions/{client-id}`). Add with `-c my-id` once, then run the same command again with `-c my-id` to update it. Contributions added without a client ID (including everything added on the website or with older versions of this CLI) cannot be updated from the CLI: a `-c` with a new ID creates a new contribution. `gsc list` shows each contribution's client ID as `client:<id>`. Edit or delete other contributions on the [GitHub Stars website](https://stars.github.com/).

**Private contributions.** New contributions are public unless you pass `--private` (or answer yes to the prompt). When you update with `-c`, the current visibility is kept unless you pass `--private` or `--public`.

**Examples:**

```sh
# Interactive mode (default)
gsc add

# Non-interactive mode with all options
gsc add \
  -t BLOGPOST \
  -T "My Blog Post" \
  -D "Description here" \
  -d 2025-11-22 \
  -u https://example.com \
  -x

# Non-interactive without URL
gsc add -t SPEAKING -T "Conference Talk" -D "Talked about Node.js" -d 2025-11-20 -x

# Private contribution
gsc add -t PODCAST -T "Guest on a podcast" -D "Talked about CLIs" -u https://example.com/ep-1 -p -x

# Idempotent add/update with a stable client ID
gsc add -t BLOGPOST -T "My Blog Post" -D "Description here" -d 2025-11-22 -u https://example.com -c my-blog-post -x

# Later: fix the title, keep its visibility
gsc add -t BLOGPOST -T "My Better Title" -D "Description here" -d 2025-11-22 -u https://example.com -c my-blog-post -x
```

#### 🕰️ Coming from an older version

- The GraphQL contributions API was retired on September 1, 2026, and the `--legacy-graphql` flag has been removed.
- `gsc remove` was removed in v4 because the REST API has no delete method. Delete contributions from the [GitHub Stars website](https://stars.github.com/) instead.
- v4.1 requires `--url` in non-interactive mode, since the API rejects contributions without one.
- v4.1 replaces `VIDEO_PODCAST` with `VIDEO` and `PODCAST`, and drops `FORUM` (use `OTHER`).

---

### `batch` Command

Add many contributions from a JSON file.

**Usage:**
```sh
gsc batch <file> [options]
gsc b <file> [options]
```

**Options:**

| Option | Description | Required |
|--------|-------------|----------|
| `-n, --dry-run` | Validate and show what would be sent, without sending anything | No |
| `-x, --no-interactive` | Disable the banner | No |
| `--no-animation` | Disable animations and the progress view (or set `GSC_NO_ANIMATION=1`) | No |
| `-h, --help` | Display help | No |

**File format:** a JSON array (or `{ "data": [...] }`) of contributions:

```json
[
  {
    "type": "SPEAKING",
    "title": "Node.js CLIs at Some Conf",
    "description": "Talk about building CLIs",
    "date": "2026-05-10",
    "url": "https://example.com/talk",
    "clientId": "talk:some-conf-2026"
  },
  {
    "type": "BLOGPOST",
    "title": "My Blog Post",
    "description": "Description here",
    "date": "2026-06-01",
    "url": "https://example.com/post",
    "private": true
  }
]
```

| Field | Notes |
|-------|-------|
| `type` | One of the contribution types above |
| `title`, `description` | Required |
| `date` | `YYYY-MM-DD` (or a full ISO timestamp) |
| `url` | Required, `http(s)://` |
| `private` | Optional `true`/`false`. Omit for public on create and to keep the current visibility on update |
| `clientId` | Optional. `externalId` (from `gsc list --json`) also works |

**How it sends:**
- Every item is validated first. If any item is invalid, all problems are listed and nothing is sent.
- Items with a `clientId` go one by one through `PUT /api/contributions/{clientId}`, so running the same file again updates them instead of duplicating them.
- Items without a `clientId` are created through `POST /api/contributions` in batches of up to 100. Running the file again creates them again, so give items a `clientId` if you plan to re-run it.
- A per-item summary shows `created`, `updated`, or `failed` with the server ID. The command exits with code 1 if any item failed.

---

### `login` and `logout` Commands

The first command you run asks for your token from [stars.github.com/me/token](https://stars.github.com/me/token/) and stores it on your machine.

```sh
gsc login    # enter a new token (replaces the stored one)
gsc logout   # remove the stored token
```

If the API answers `401`, your token was regenerated or is invalid. The CLI tells you to get a new one at [stars.github.com/me/token](https://stars.github.com/me/token/) and, in a terminal, offers to save it right away. Otherwise run `gsc login`.

---

### `list` Command

List your contributions from your GitHub Stars profile.

**Usage:**
```sh
gsc list [options]
gsc l [options]
```

**Options:**

| Option | Description | Required |
|--------|-------------|----------|
| `-j, --json` | Print all contributions as JSON (every page), for scripting | No |
| `-x, --no-interactive` | Disable interactive mode | No |
| `--no-animation` | Disable animations and the full-screen browser (or set `GSC_NO_ANIMATION=1`) | No |
| `-h, --help` | Display help | No |

In a terminal, `gsc list` opens the full-screen browser (see [Animations and the Terminal UI](#-animations-and-the-terminal-ui)). Otherwise, each line shows the date, type, title, server ID, `[private]` for private contributions, and `client:<id>` for contributions you can update with `gsc add -c <id>`. Legacy types are marked with `*`.

**Examples:**

```sh
# Interactive mode (default)
gsc list

# Non-interactive mode
gsc list -x

# JSON, e.g. count private contributions
gsc list --json | jq '[.[] | select(.private)] | length'
```

---

### `stats` Command

Your year in review: totals, the busiest month, the latest contribution, and counts by type, by year, and per month. It only reads (GET).

**Usage:**
```sh
gsc stats [options]
gsc s [options]
```

**Options:**

| Option | Description | Required |
|--------|-------------|----------|
| `-y, --year <year>` | Year to review (default: this year) | No |
| `-j, --json` | Print the stats as JSON, for scripting | No |
| `-x, --no-interactive` | Disable interactive mode | No |
| `--no-animation` | Disable the animated reveal (or set `GSC_NO_ANIMATION=1`) | No |
| `-h, --help` | Display help | No |

```
╭ ★ GitHub Stars · 2026 in review ──────────────────────────────╮
│                                                               │
│  68 contributions in 2026 · 197 all time · 1 private          │
│                                                               │
│  Busiest month   Mar (12)                                     │
│                                                               │
│  By type in 2026                                              │
│    📦 OPEN_SOURCE_PROJECT   37  ████████████████████          │
│    📺 VIDEO                 10  █████                         │
│    🎤 SPEAKING              8   ████                          │
│                                                               │
│  Per month in 2026  ▄▆█▅▅▃▂▃▂▅▅▅  Jan–Dec                     │
│                                                               │
╰───────────────────────────────────────────────────────────────╯
```

<br>

[![📝](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/log.png)](changelog.md)


## Changelog

[❯ Read the changelog here →](changelog.md)

<small>**KEY**: `📦 NEW`, `👌 IMPROVE`, `🐛 FIX`, `📖 DOC`, `🚀 RELEASE`, and `🤖 TEST`

> _I use [Emoji-log](https://github.com/ahmadawais/Emoji-Log), you should try it and simplify your git commits._

</small>

<br>

[![📃](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/license.png)][repo]


## License & Conduct

- Thanks to the GitHub team for the awesome contributions API.
- MIT © [Ahmad Awais](https://twitter.com/_AhmadAwais/).
- [Code of Conduct](code-of-conduct.md).

<br>

[![🙌](https://raw.githubusercontent.com/ahmadawais/stuff/master/images/git/connect.png)][repo]


## Connect

<div align="left">
    <p><a href="https://github.com/ahmadawais"><img alt="GitHub @AhmadAwais" align="center" src="https://img.shields.io/badge/GITHUB-gray.svg?colorB=191D20&style=for-the-badge" /></a>&nbsp;<small><strong>(follow)</strong> To stay up to date on free & open-source software</small></p>
    <p><a href="https://twitter.com/_AhmadAwais/"><img alt="Twitter @_AhmadAwais" align="center" src="https://img.shields.io/badge/X/TWITTER-gray.svg?colorB=191D20&style=for-the-badge" /></a>&nbsp;<small><strong>(follow)</strong> To get #OneDevMinute daily hot tips & trolls</small></p>
    <p><a href="https://www.youtube.com/AhmadAwais"><img alt="YouTube AhmadAwais" align="center" src="https://img.shields.io/badge/YOUTUBE-gray.svg?colorB=191D20&style=for-the-badge" /></a>&nbsp;<small><strong>(subscribe)</strong> To tech talks & #OneDevMinute videos</small></p>
    <p><a href="https://AhmadAwais.com/"><img alt="Blog: AhmadAwais.com" align="center" src="https://img.shields.io/badge/MY%20BLOG-gray.svg?colorB=191D20&style=for-the-badge" /></a>&nbsp;<small><strong>(read)</strong> In-depth & long form technical articles</small></p>
    <p><a href="https://www.linkedin.com/in/_AhmadAwais/"><img alt="LinkedIn @_AhmadAwais" align="center" src="https://img.shields.io/badge/LINKEDIN-gray.svg?colorB=191D20&style=for-the-badge" /></a>&nbsp;<small><strong>(connect)</strong> On the LinkedIn profile y'all</small></p>
</div>

[repo]: https://github.com/AhmadAwais/github-stars-contributions
[t]: https://twitter.com/_AhmadAwais/
[n]: https://nodecli.com/?utm_source=FOSS&utm_medium=FOSS&utm_campaign=github-stars-contributions
