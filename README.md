# Commit Coast

**Turn your GitHub year into an animated pixel railway. Mark the days you shipped work and link to the pull requests.**

[![A train crosses the bay at sunset above a year of daily contribution lights. Open the generator.](examples/sunset.svg)](https://zichen0116.github.io/commit-coast/)

**[Make yours](https://zichen0116.github.io/commit-coast/)** · [Try @octocat at midnight](https://zichen0116.github.io/commit-coast/?user=octocat&theme=midnight) · [简体中文](README.zh-CN.md)

## Add it to your profile

1. [Open Commit Coast](https://zichen0116.github.io/commit-coast/), enter your GitHub username and click **Generate**. Pick a sky.
2. Choose **Add to my profile → Download coast.svg**, then **Edit my README**. Sign in on GitHub if prompted.
3. [Drag the downloaded SVG onto a blank line](https://github.blog/changelog/2022-01-21-allow-to-upload-svg-files-to-markdown/) in the GitHub editor. Wait for the image link to appear, check **Preview** and choose **Commit changes**.

The train moves. The calendar shows the dates you exported. Commit Coast only opens the editor. You decide what to publish.

<details>
<summary>No public profile README yet?</summary>

Choose **Create a profile repository**. Check that the owner is your account and the repository name matches your username exactly. Select **Public**, turn on **Add README** and create the repository. Return to Commit Coast and click **Created it? Check again**.

If the repository already exists, choose **Create README.md** to add the file at its root. If the editor link is unavailable, [open your GitHub profile and click the pencil beside your README](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/quickstart-for-writing-on-github#creating-or-editing-your-profile-readme).

</details>

<details>
<summary>Can't drag the file? Upload it beside README.md.</summary>

In your profile repository, choose **Add file → Upload files**. Commit `coast.svg` to the same folder as `README.md`. Paste the following line into `README.md`, preview it and commit the edit.

```md
[![My GitHub contribution railway](./coast.svg)](https://github.com/zichen0116/commit-coast)
```

</details>

## Show the work behind a date

Before downloading, choose **Pick highlights**. Select up to three public pull requests you authored and click **Show on calendar**. A ring marks each merge date in UTC. Two merges on one day share a ring.

Use **Copy work links** to paste a dated list beneath the image in your README. The links are separate Markdown, so readers can open the actual changes. **Copy link** shares the live preview with your picks. The calendar rolls forward, so older or unavailable work can disappear from that preview.

## Themes and exports

All three examples show the same fictional year. Each column below the rails is a week, oldest on the left. Read Sunday to Saturday from top to bottom. Brighter lights mean busier days. Weekly totals shape the distant shore and the height of the waterfront houses.

| Midnight | Sakura |
| :---: | :---: |
| [![Blue moonlight and a passing train](examples/midnight.svg)](https://zichen0116.github.io/commit-coast/?theme=midnight) | [![A train under pink clouds](examples/sakura.svg)](https://zichen0116.github.io/commit-coast/?theme=sakura) |

[See the three animations together and get GIFs, video and screenshots →](https://zichen0116.github.io/commit-coast/gallery/)

Point to a square in the generator to see that day's count. All three themes work without sign-in.

| Export | Best for | Motion |
| --- | --- | --- |
| SVG | Profile README | Self-contained animation. Respects reduced motion and the preview toggle. |
| GIF | Sharing in chats or posts | 18-second train loop at 1024 × 416. Always animated, with a still background. |
| PNG | A snapshot for a slide or a post | Still image at 2048 × 832. |

<details>
<summary>Advanced · Refresh the calendar daily with GitHub Actions</summary>

1. Generate your own profile, then choose **Add to my profile → Update the calendar daily → Open GitHub**. You can also [copy the default YAML](examples/coast.yml).
2. In your [public profile repository](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme) (`YOURNAME/YOURNAME`), save the workflow as `.github/workflows/coast.yml` on the default branch.
3. Once **Actions → Commit Coast** creates `coast.svg`, add the line below to `README.md`. If you dragged in a snapshot earlier, replace that attachment line.

```md
[![My GitHub contribution railway](./coast.svg)](https://github.com/zichen0116/commit-coast)
```

The Action refreshes the calendar only. It leaves out the hand-picked rings, and your Markdown links stay as you pasted them. The workflow runs when you push that YAML file, daily at 03:23 UTC and on manual dispatch. It needs `contents: write` to commit changes to `coast.svg`. If branch protection blocks the push, use the one-time export.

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
- Profile setup checks for a public repository and README through GitHub's API. **Pick highlights** shows up to 50 merges from the 100 most recently updated matches. Neither request uses a GitHub token. Rate limits can temporarily hide results.
- A shared preview URL contains the username, display settings and selected repository names and pull request numbers. Opening it checks those public pull requests again on GitHub. Downloaded images keep the date markers without embedding titles or URLs.
- The Action uses GitHub GraphQL with the built-in `github.token`. The CLI uses GraphQL when `GH_TOKEN` or `GITHUB_TOKEN` is set. Visibility settings, token access and caching can change the totals.
- Publishing the image reveals the activity pattern, date range, label and total. Check the result before sharing private work.

## How does the train loop?

[Scrub through the animation](https://zichen0116.github.io/commit-coast/railway/) and switch between one train and two. The interactive guide includes a small SVG you can download and edit.

## Credits

Inspired by [snk](https://github.com/Platane/snk) and [GitHub Profile 3D Contrib](https://github.com/yoshi389111/github-profile-3d-contrib). Built with Codex. The generator uses [Fraunces](site/fonts/fraunces-OFL.txt) and [DM Sans](site/fonts/dm-sans-OFL.txt) under the SIL Open Font License.

[Contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/zichen0116/commit-coast/issues) · [MIT license](LICENSE)
