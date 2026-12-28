import { writeFile } from 'node:fs/promises'
import { demo } from '../src/calendar.mjs'
import { render, themes } from '../src/render.mjs'

for (const theme of themes) {
  await writeFile(new URL(`../examples/${theme}.svg`, import.meta.url), render(demo(), { theme }))
}
