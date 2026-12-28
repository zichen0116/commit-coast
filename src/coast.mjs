// The scene is drawn on a 512 × 208 grid. Color runs are batched into paths
// instead of creating an SVG element per pixel.
const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`
const block = (x, y, w, h) => `M${x} ${y}h${w}v${h}H${x}z`
const line = (x, y, w) => block(x, y, w, 1)

export const palettes = {
  sunset: {
    far: '#d57876', ridge: '#945273', cliff: '#553963', rock: '#392955',
    deep: '#211932', edge: '#f68661', water: '#704775', glint: '#ffc06e', light: '#fff3a6',
    grid: ['#382b4c', '#92506a', '#ed6d66', '#ffa45d', '#ffeb87'], text: '#ffd5b1'
  },
  midnight: {
    far: '#5278aa', ridge: '#324c86', cliff: '#253768', rock: '#16234b',
    deep: '#0d142c', edge: '#5896cc', water: '#263a77', glint: '#8ad9ff', light: '#fff0a6',
    grid: ['#1a2749', '#304b87', '#427ed1', '#51c7f0', '#adfff7'], text: '#bddbff'
  },
  sakura: {
    far: '#c9a7cd', ridge: '#9480b4', cliff: '#615682', rock: '#3d4467',
    deep: '#222b49', edge: '#ffadb5', water: '#489ec3', glint: '#ffc7ca', light: '#fffce1',
    grid: ['#38415f', '#826199', '#cd76ad', '#ff9db6', '#ffe0cd'], text: '#ffdbe8'
  }
}

function tower(c) {
  return path(c.rock, 'M69 65v-8h1v-8h1v-6h-3v-3h2v-6h-1v-1h2v-2h2v-1h1v-4h1v4h2v1h2v2h2v1h-1v6h2v3h-3v6h1v8h1v8z')
    + path(c.text, 'M73 43h5v7h-5zM71 56h8v9h-9v-4h1z')
    + path('#ed5857', 'M72 49h7v7h-7zM72 33v-1h2v-1h2v1h2v1z')
    + path(c.deep, 'M74 45h1v2h-1zM74 51h1v2h-1zM73 59h3v6h-3zM68 41h14v1H68z')
    + path(c.light, 'M71 35h8v5h-8zM74 26h1v1h-1zM79 50h1v5h-1zM79 56h1v6h-1z')
    + '<g class="cc-beacon"><circle cx="75" cy="37" r="9" opacity=".19" fill="' + c.light + '"/>'
    + path('#fffdeb', 'M65 37h20v1H65zM73 36h4v3h-4z') + '</g>'
}

function shore(c, totals, random) {
  // Each weekly sum raises its own section of the far shore. Leave a gap
  // around the sun for the path of light across the sea.
  let far = 'M0 82'
  const max = Math.max(1, ...totals)
  const height = totals.map(n => Math.round(17 * Math.sqrt(n / max)))
  for (let i = 0; i < totals.length; i++) {
    const x = Math.floor(i * 512 / totals.length)
    const h = Math.round(height[i] * Math.min(1, Math.abs(x - 316) / 68))
    far += `H${x}V${82 - Math.round(h * .65)}h2V${82 - h}h5v2`
  }
  let svg = path(c.far, far + 'H512V82Z')
  svg += path(c.ridge, 'M0 68h76v2h25v2h60v-2h21v-1h12v2h4v2h16v2h16v3h8v2h19v2H0zM348 82v-1h16v-2h12v-2h17v-2h4v-1h5v-1h5v-2h5v-1h13v-3h8v-2h7v-2h7v-3h8v2h6v-3h9v-4h12v-3h30v30z')
  svg += tower(c)
  let windows = '', houses = '', shine = '', roofs = ''
  for (let i = 0; i < totals.length; i++) {
    const x = Math.round((i + .5) * 512 / totals.length)
    if (x > 198 && x < 384 || x > 65 && x < 85) continue
    const y = 77 - Math.round(height[i] * .64)
    houses += block(x - 4, y, 8, 83 - y)
    roofs += line(x - 5, y, 10) + line(x - 3, y - 1, 6)
    if (i % 3 === 0) roofs += block(x, y - 5, 1, 5)
    for (let k = y + 2; k < 81; k += 3) {
      for (let j = x - 3; j < x + 4; j += 3) {
        if (random() < .46) windows += line(j, k, 2)
      }
    }
    if (totals[i]) shine += line(x - 3, y + 1, 5)
  }
  svg += path(c.cliff, houses) + path(c.rock, roofs) + path(c.edge, shine) + path(c.light, windows)
  svg += path(c.rock, 'M0 48h7v5h10v3h9v5h13v3h17v-2h5v1h25v2h8v2h9v4h12v2h6v3h15v3h18v2h24v2H0zM421 83v-2h10v-2h11v-1h8v-2h8v-4h8v-3h4v-3h9v-3h12v-5h11v-4h10v29z')
  return svg + path(c.cliff, 'M0 62h13v3h8v3h12v2h23v2h8v2h20v3h14v3h14v3H0zM462 83v-3h18v-3h6v-3h10v-5h9v-2h7v16z')
}

function sea(c, random) {
  let ripples = '', glow = '', reflection = ''
  for (let i = 0; i < 95; i++) {
    const y = 83 + Math.floor(random() * 33)
    const x = Math.floor(random() * 512)
    ripples += line(x, y, 2 + Math.floor(random() * 14))
  }
  for (let y = 82; y < 116; y++) {
    const r = Math.round(6 + random() * 25 + (y - 82) * .37)
    glow += line(320 - r, y, 2 * r)
    if (y % 4) reflection += line(320 - Math.round(random() * r), y, r)
  }
  return `<defs><linearGradient id="cc-sea" x2="0%" y2="100%"><stop stop-color="${c.edge}"/><stop offset="1" stop-color="${c.water}"/></linearGradient></defs>`
    + path('url(#cc-sea)', block(0, 82, 512, 35))
    + `<g opacity=".38">${path(c.glint, ripples)}</g>` + path(c.glint, glow)
    + `<g class="cc-water">${path(c.light, reflection)}</g>`
}

function power(c) {
  const mast = path(c.deep, 'M0 0h2v53H0zM-5 5h13v1H-5zM-2 1h6v1h-6zM-4 3h1v2h-1zM6 3h1v2H6zM-3 15h9v1h-9zM2 13h1v1H2zM3 14h2v1H3zM-1 46h4v8h-4z')
    + path(c.cliff, 'M1 7h1v38H1z')
    + path(c.edge, 'M2 7h1v6H2zM2 16h1v26H2zM6 4h1v1H6z')
  let out = `<defs><g id="cc-mast">${mast}</g></defs>`
  let wires = 'M0 85H512M0 73H33'
  for (const x of [33, 145, 257, 369, 481]) {
    out += `<use href="#cc-mast" xlink:href="#cc-mast" x="${x}" y="68"/>`
    wires += `M${x} 73q56 13 112 0m-112 -3q56 9 112 0m-84 8v7m28 -5v5m28 -7v7`
  }
  return out + `<path fill="none" stroke="${c.deep}" stroke-width=".65" opacity=".76" d="${wires}"/>`
}

export function coast(c, weeks) {
  const totals = weeks.map(week => week.reduce((n, d) => n + (d?.count ?? 0), 0))
  let seed = 780
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  return shore(c, totals, random) + sea(c, random) + power(c)
}
