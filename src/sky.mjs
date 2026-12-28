const skies = {
  sunset: {
    air: ['#39316e', '#844481', '#cf5579', '#ff7567', '#ff9a51', '#ffbe52', '#ffdf77'],
    glow: '#ffd348', disc: ['#fffad0', '#fff69b', '#ffdc69'],
    rim: ['#ff7e77', '#ffad70', '#ffdc78'], lit: ['#d45678', '#ef6370', '#ff9052'],
    body: ['#753c78', '#a54575', '#ed6e5b'], dark: ['#382d65', '#62336c', '#cd5165'],
    streak: '#ffe48c', birds: '#542653',
  },
  midnight: {
    air: ['#0e1137', '#151b4d', '#203470', '#294887', '#32619c', '#5189b4', '#73bcd1'],
    glow: '#87deff', disc: ['#fffcea', '#efffff', '#a6f1ff'],
    rim: ['#756db4', '#899bd9', '#8edde9'], lit: ['#484688', '#536bb3', '#62b3cf'],
    body: ['#22275a', '#2b3d81', '#3b67a0'], dark: ['#161842', '#1a2358', '#234483'],
    streak: '#acfaff', birds: '#161942',
  },
  sakura: {
    air: ['#46a3da', '#6dbee8', '#82d2f2', '#a7def3', '#c7e7f4', '#ffe2e1', '#fff2d9'],
    glow: '#ffe8ca', disc: ['#fffffc', '#fffdf8', '#fff5c7'],
    rim: ['#fffaf9', '#fffdf1', '#fffadc'], lit: ['#ffe8ed', '#fff5ee', '#ffefd9'],
    body: ['#f6adc9', '#ffc6d5', '#ffdfda'], dark: ['#a58ccd', '#cd95c6', '#ffbfd2'],
    streak: '#fff7f2', birds: '#465880',
  },
};

function gradient(id, colors, y1 = 0, y2 = 82) {
  const stops = colors.map((color, i) =>
    `<stop offset="${Math.round(i * 100 / (colors.length - 1))}%" stop-color="${color}"/>`);
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y1}" y2="${y2}">${stops.join('')}</linearGradient>`;
}

// Trace a stepped outline across a row of columns of a given height.
function outline(x, y, heights) {
  let d = `M${x} ${y}`, h = 0, run = 0;
  for (const height of heights) {
    if (height !== h) {
      if (run) d += 'h' + run;
      d += 'v' + (h - height);
      h = height;
      run = 0;
    }
    run++;
  }
  return d + 'h' + run + 'v' + h + 'z';
}

function bars(list) {
  return list.map(([x, y, w, h = 1]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('');
}

// Each billow is [center x, half-width, height]. The illuminated side
// always faces the disc. Lower layers leave a broken rim of warm light.
function cloud(id, base, billows) {
  const left = Math.max(0, Math.min(...billows.map(([x, w]) => x - w)));
  const right = Math.min(512, Math.max(...billows.map(([x, w]) => x + w)));
  const side = left < 320 ? -1 : 1;
  return ['rim', 'lit', 'body', 'dark'].map((shade, level) => {
    const heights = Array(right - left).fill(0);
    billows.forEach(([x, w, h], i) => {
      const shift = [0, 1, 3, 7][level] * (0.7 + (i % 3) * 0.3);
      const cx = x + side * shift;
      const r = Math.max(0, w - shift * 0.5);
      const rise = h - shift * (i % 2 ? 1.1 : 1.6);
      for (let j = Math.floor(cx - r); j < cx + r; j++) {
        if (j < left || j >= right) continue;
        const t = (j + 0.5 - cx) / r;
        if (Math.abs(t) > 1) continue;
        const profile = rise * (0.24 + 0.76 * Math.sqrt(1 - t * t));
        heights[j - left] = Math.max(heights[j - left], Math.round(profile));
      }
    });
    if (!heights.some(Boolean)) return '';
    return `<path fill="url(#${id}-${shade})" d="${outline(left, base, heights)}"/>`;
  }).join('');
}

function stars(isNight, motion) {
  let field = '';
  let n = 73;
  for (let i = 0; i < (isNight ? 120 : 24); ++i) {
    n = n * 16807 % 2147483647;
    const x = n % 512, y = (n >> 11) % (isNight ? 55 : 18);
    field += `M${x} ${y}h1v1h-1z`;
  }
  const points = `<path fill="#fff" opacity="${isNight ? 0.65 : 0.4}" d="${field}"/>`;
  if (!isNight) return points;
  const meteor = motion ? `<style>@keyframes cc-meteor{0%,81%,90%,100%{opacity:0}81%{transform:translate(0)}85%{opacity:1}90%{transform:translate(-80px,30px)}}@media(prefers-reduced-motion:no-preference){.cc-meteor{animation:cc-meteor 9s linear infinite}}</style><path class="cc-meteor" opacity="0" fill="#fff" d="M260 9h3v2h-3zM263 8h3v1h-3zM266 7h3v1h-3zM269 6h2v1h-2zM273 5h1v1h-1z"/>` : '';
  return points + meteor + '<path fill="#fff" d="M124 19h1v5h-1zM122 21h5v1h-5zM228 15h1v3h-1zM227 16h3v1h-3zM378 20h1v5h-1zM376 22h5v1h-5z"/>';
}

export function sky(theme = 'sunset', motion = true) {
  const c = Object.hasOwn(skies, theme) ? skies[theme] : skies.sunset;
  const id = 'cc-sky-' + c.glow.slice(1);
  const fills = ['air', 'rim', 'lit', 'body', 'dark'].map(key => gradient(id + '-' + key, c[key])).join('');
  const dome = Array.from({ length: 48 }, (_, i) => Math.round(Math.sqrt(24 ** 2 - (i - 23.5) ** 2)));
  const disc = outline(296, 55, dome) + outline(296, 55, dome.map(h => -h));
  const light = `<radialGradient id="${id}-glow" gradientUnits="userSpaceOnUse" cx="320" cy="55" r="86"><stop stop-color="${c.glow}"/><stop offset="0.5" stop-color="${c.glow}" stop-opacity=".31"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>`;
  const clear = `<rect width="512" height="82" fill="url(#${id}-air)"/><rect width="512" height="82" fill="url(#${id}-glow)"/>`;
  const sun = `<path d="${disc}" fill="url(#${id}-disc)"/>`;
  const haze = (color, opacity, lines) => `<path fill="${color}" opacity="${opacity}" d="${bars(lines)}"/>`;
  return `<defs>${fills}${light}${gradient(id + '-disc', c.disc, 31, 79)}</defs>` + clear
    + (c === skies.sakura ? '' : stars(c === skies.midnight, motion)) + sun
    + haze(c.rim[1], .4, [[227,35,29],[243,34,36],[264,33,9],[285,34,4],
      [382,11,33],[394,10,12],[387,13,11],[413,12,16],[355,22,22],[377,21,22],
      [365,23,6],[370,36,66],[385,35,41],[397,34,12],[421,32,7],[418,38,33]])
    + cloud(id, 61, [[22,44,38],[58,15,27],[72,20,23],[87,5,16],[97,19,15],
      [115,8,10],[125,12,13],[136,7,16],[144,6,12],[153,9,7],[175,15,4],[198,13,2]])
    + cloud(id, 38, [[-3,25,31],[17,9,27],[24,13,18],[36,10,17],[44,7,22],
      [51,7,15],[58,8,11],[67,10,5],[82,9,6],[89,7,4],[108,13,2]])
    + cloud(id, 23, [[94,17,3],[107,8,4],[117,9,8],[123,8,7],[132,5,5],[142,8,3],[156,19,2]])
    + cloud(id, 68, [[520,39,53],[487,25,43],[467,12,37],[448,19,29],[430,7,20],
      [423,11,15],[411,8,11],[398,12,9],[389,7,6],[372,17,4],[354,11,2]])
    + cloud(id, 46, [[507,19,37],[490,9,35],[482,10,23],[471,8,17],
      [464,8,12],[457,8,18],[447,9,10],[435,11,6],[412,21,3]])
    + cloud(id, 54, [[200,19,4],[218,15,8],[232,13,5],[250,18,2]])
    + '<g opacity=".45">'
    + cloud(id, 34, [[4,14,20],[15,9,9],[28,8,4],[30,5,6],[41,7,3]])
    + cloud(id, 54, [[-6,20,18],[14,11,13],[29,6,7],[41,8,10],[51,8,4],[59,5,3]])
    + cloud(id, 43, [[471,8,2],[483,8,7],[496,9,13],[506,7,9],[513,6,8]])
    + cloud(id, 60, [[431,15,3],[442,12,6],[456,10,12],[467,9,9],[481,12,3]])
    + '</g>'
    + haze(c.body[1], .55, [[0,61,56,3],[33,61,70,2],[84,61,49],[67,63,46],
      [437,68,75,3],[401,68,48],[463,70,49,3],[490,73,22],[382,70,28]])
    + haze(c.rim[1], .52, [[0,34,21,2],[14,33,14],[25,36,23],[18,38,31],[41,37,12],
      [3,62,65],[54,58,38],[60,57,24],[72,56,9],[66,54,6],[107,50,6],[118,49,3],
      [402,58,18],[428,58,34],[461,56,51],[459,55,35],[483,53,27],[493,52,12],
      [490,42,22,2],[476,43,20],[455,45,44],[466,46,14],[485,39,7]])
    + haze(c.streak, .75, [[75,38,61],[102,40,17],[110,23,83],[155,26,17],[178,24,11],
      [30,46,40],[91,61,130],[180,62,24],[155,58,41],[205,59,6],[176,54,101],[238,55,39],
      [267,52,18],[251,67,56],[278,65,48],[300,69,20],[283,72,53],[333,57,38],[365,54,45],
      [374,51,19],[416,47,51],[358,68,74],[372,69,30],[395,46,48],[469,34,38]])
    + haze(c.lit[2], .28, [[156,69,47],[184,68,26],[170,71,30],[192,72,53],[212,73,43],
      [231,70,8],[260,74,27],[246,76,7],[302,73,47],[352,73,19],[361,74,64],[371,72,24]])
    + `<path fill="${c.birds}" d="M188 31h3v1h2v1h1v-1h2v-1h3v1h-2v1h-2v1h-3v-1h-2v-1h-2zM205 26h2v1h2v1h1v-1h2v-1h2v1h-1v1h-2v1h-3v-1h-2v-1h-1zM216 36h2v1h2v-1h3v1h-2v1h-3v-1h-2z"/>`;
}
