# Contributing to Commit Coast

Try the [generator](https://zichen0116.github.io/commit-coast/) with the fictional calendar. A clear bug report, a translation fix or a better way to draw a detail of the scene is welcome.

## Reproduce a problem

In [an issue](https://github.com/zichen0116/commit-coast/issues), share the steps, expected result and actual result. Include your browser or Node.js version and the theme. For calendar bugs, a tiny invented set of dates and counts is ideal. Keep tokens, private histories and unredacted CI logs out of public reports.

## Run locally

Clone the repository and run these commands from its root with Node.js 22 or newer. No dependency installation or build step is needed.

```sh
node --test
node cli.mjs --demo --theme midnight --output coast.svg
```

To preview the site, serve the root with a local static server that supports ES modules. For example, with Python 3, run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8000/).

## Where to make a change

| Change | Files |
| --- | --- |
| Dates, levels and calendar sources | [calendar.mjs](src/calendar.mjs), [import.mjs](src/import.mjs) |
| SVG layout and calendar grid | [render.mjs](src/render.mjs) |
| Pixel art and motion | [sky.mjs](src/sky.mjs), [coast.mjs](src/coast.mjs), [train.mjs](src/train.mjs) |
| Browser GIF export | [animate.mjs](site/animate.mjs), [palette.mjs](src/palette.mjs), [gif.mjs](src/gif.mjs) |
| Generator and translations | [index.html](index.html), [site/](site/), [strings.mjs](site/strings.mjs) |
| Profile setup and editor links | [profile-ui.mjs](site/profile-ui.mjs), [profile.css](site/profile.css), [profile.mjs](src/profile.mjs) |
| Pull request selection, Markdown and shared links | [highlights.mjs](src/highlights.mjs), [profile-ui.mjs](site/profile-ui.mjs) |
| CLI, Action and downloadable workflow | [cli.mjs](cli.mjs), [action.yml](action.yml), [workflow.mjs](src/workflow.mjs) |

## Before opening a pull request

- Keep the SVG self-contained. Check all three themes, reduced motion and a static export after a visual change. Include a screenshot with fictional data.
- Run `node scripts/examples.mjs` if the rendered SVGs change. Commit the regenerated [examples](examples/) with the source.
- Keep [coast.yml](examples/coast.yml) in sync with the default workflow. For interface changes, check both languages and a narrow screen.
- For profile changes, check the download and editor path first. Cover a missing repository, a missing README and a rate-limited lookup with mocked responses. Keep automatic refresh optional.
- For highlights, test a shared link after a pull request becomes unavailable. Only the merge dates should mark the image. Titles and URLs belong in the separate Markdown list.
- Add a regression test for changed behavior and run `node --test`. Use offline fixtures so contributors can run the suite without a token.

Describe what changed and how you tested it. If the change affects setup, please update the [English](README.md) and [Chinese](README.zh-CN.md) instructions together.
