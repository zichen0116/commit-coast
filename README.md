# Commit Coast

**Turn your GitHub year into an animated pixel railway. Mark the days you shipped work and link to the pull requests.**

[![A train crosses the bay at sunset above a year of daily contribution lights. Open the generator.](examples/sunset.svg)](https://zichen0116.github.io/commit-coast/)

**[Make yours](https://zichen0116.github.io/commit-coast/)** · [Try @octocat at midnight](https://zichen0116.github.io/commit-coast/?user=octocat&theme=midnight) · [Copy the workflow](examples/coast.yml) · [简体中文](README.zh-CN.md)

All three examples show the same fictional year. Each column below the rails is a week, oldest on the left. Read Sunday to Saturday from top to bottom. Brighter lights mean busier days. Weekly totals shape the distant shore and the height of the waterfront houses.

| Midnight | Sakura |
| :---: | :---: |
| [![Blue moonlight and a passing train](examples/midnight.svg)](https://zichen0116.github.io/commit-coast/?theme=midnight) | [![A train under pink clouds](examples/sakura.svg)](https://zichen0116.github.io/commit-coast/?theme=sakura) |

[See the three animations together and get GIFs, video and screenshots →](https://zichen0116.github.io/commit-coast/gallery/)

## Add it to your profile

[Open the generator](https://zichen0116.github.io/commit-coast/), enter a GitHub username and choose **Sunset**, **Midnight** or **Sakura**. No sign-in required. Point to a square to see that day's count.

| Export | Best for | Motion |
| --- | --- | --- |
| SVG | Profile README | Self-contained animation. Respects reduced motion and the preview toggle. |
| GIF | Sharing in chats or posts | 18-second train loop at 1024 × 416. Always animated, with a still background. |
| PNG | A snapshot for a slide or a post | Still image at 2048 × 832. |

For a one-time export, save the SVG next to your `README.md` as `coast.svg` and use the Markdown below. For daily updates, let GitHub Actions create the file instead.

1. Generate your own profile, then choose **Add to README → Open GitHub** to open the workflow editor. You can also [copy the default YAML](examples/coast.yml).
2. In your [public profile repository](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme) (`YOURNAME/YOURNAME`), save the workflow as `.github/workflows/coast.yml` on the default branch.
3. Once **Actions → Commit Coast** has created `coast.svg`, paste this into `README.md`.

```md
[![My GitHub contribution railway](./coast.svg)](https://github.com/zichen0116/commit-coast)
```

The workflow runs when you push that YAML file, daily at 03:23 UTC and on manual dispatch. It needs `contents: write` to commit changes to `coast.svg`. If branch protection blocks the push, use the one-time export.

<details>
<summary>Customize the Action step</summary>

The Action reads the repository owner's calendar by default. It writes the SVG to the runner's workspace. The [full workflow](examples/coast.yml) handles checkout and publishing.

```yaml
- uses: zichen0116/commit-coast@v1
  with:
    username: octocat
    theme: midnight
    motion: 'false'
    output: coast.svg
```

Omit `username` in your profile repository to use your own calendar. The defaults are `sunset`, `'true'` and `coast.svg`. If you change the path, update the publish step and Markdown too.

</details>

## Show the work behind a date

**Pick highlights** marks up to three of your merged public pull requests. Each ring represents a merge date in UTC.

**Copy work links** copies a dated Markdown list to paste below the image in your README. The daily Action refreshes the calendar without the selected rings. Your links stay in place. **Copy link** shares the live preview. Older or unavailable PRs can drop out as the calendar rolls forward.

## Draw a local repository

Run this inside a Git repository, then select **Use a local Git log → Choose file** and open `days.txt`.

```sh
git log --format=%ad --date=short > days.txt
```

The file contains one author date per commit. The view covers 365 days ending on the latest date in the file. It counts all authors in the current branch's history. Add `--author="you@example.com"` before `>` to filter it. These counts can differ from [GitHub's contribution rules](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference).

You can also open a JSON file of daily counts. Use unique dates and nonnegative integers. Omit `level` to calculate brightness automatically, or set it from 0 to 4.

```json
[
  {"date": "2025-04-01", "count": 2},
  {"date": "2025-04-02", "count": 8}
]
```

The browser reads files locally, up to 5 MiB. Download the result to keep it. The daily workflow always fetches a GitHub calendar.

## Run the CLI

Use Node.js 22 or newer. No package installation is needed.

```sh
git clone https://github.com/zichen0116/commit-coast.git
cd commit-coast
node cli.mjs --demo
node cli.mjs --user octocat --theme midnight --output assets/coast.svg
node cli.mjs --input days.json --theme sakura --still --output local.svg
```

`--demo` and `--input` work offline. Save the JSON above as `days.json` for the last command. Git date files work in the browser only. Pick a fresh path to preserve an earlier Commit Coast export.

## Data and privacy

- Browser lookups and tokenless CLI lookups send the username to the third-party [GitHub Contributions API](https://github.com/grubersjoe/github-contributions-api) at `github-contributions-api.jogruber.de`.
- **Pick highlights** queries GitHub's public API without a token and shows up to 50 merges from the 100 most recently updated matches. Rate limits can temporarily hide results.
- A shared preview URL contains the username, display settings and selected repository names and pull request numbers. Opening it checks those public pull requests again on GitHub. Downloaded images keep the date markers without embedding titles or URLs.
- The Action uses GitHub GraphQL with the built-in `github.token`. The CLI uses GraphQL when `GH_TOKEN` or `GITHUB_TOKEN` is set. Visibility settings, token access and caching can change the totals.
- Publishing the image reveals the activity pattern, date range, label and total. Check the result before sharing private work.

## How does the train loop?

[Scrub through the animation](https://zichen0116.github.io/commit-coast/railway/) and switch between one train and two. The interactive guide includes a small SVG you can download and edit.

## Credits

Thanks to the [LINUX DO](https://linux.do/) community for giving developers a place to share open-source projects and learn from each other.

Inspired by [snk](https://github.com/Platane/snk) and [GitHub Profile 3D Contrib](https://github.com/yoshi389111/github-profile-3d-contrib). Built with Codex. The generator uses [Fraunces](site/fonts/fraunces-OFL.txt) and [DM Sans](site/fonts/dm-sans-OFL.txt) under the SIL Open Font License.

[Contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/zichen0116/commit-coast/issues) · [MIT license](LICENSE)
