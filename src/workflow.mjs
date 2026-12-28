/** Save in your profile repository as .github/workflows/coast.yml. */
export function workflow({ theme = 'sunset', motion = true } = {}) {
  if (!['sunset', 'midnight', 'sakura'].includes(theme)) throw new Error('Unknown theme')
  if (typeof motion !== 'boolean') throw new TypeError('Motion must be a boolean')

  return `name: Commit Coast

on:
  push:
    paths: ['.github/workflows/coast.yml']
  schedule:
    - cron: '23 3 * * *'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  coast:
    if: github.ref_type == 'branch' && github.ref_name == github.event.repository.default_branch
    runs-on: ubuntu-latest
    timeout-minutes: 5
    concurrency: commit-coast
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: zichen0116/commit-coast@v1
        with:
          theme: ${theme}
          motion: '${motion}'
          output: coast.svg
      - name: Publish changed artwork
        run: |
          git add -- coast.svg
          if git diff --cached --quiet -- coast.svg; then exit 0; fi
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git commit -m "Update Commit Coast" -- coast.svg
          git push origin "HEAD:$GITHUB_REF"
`
}
