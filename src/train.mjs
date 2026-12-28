// 210 × 31 sprite. Each 68 px car shares a chassis, with three pixels of
// coupling between cars. The roof pickups reach y=85, the rails start at 116.
const paints = {
  sunset: {
    ink: '#2a2040', trim: '#54415e', steel: '#967482', roof: '#e4a588',
    wall: '#ffdda1', sun: '#fff3ce', shade: '#cf835e', band: '#e44738',
    base: '#9b3342', glass: '#34606a', light: '#ffb64c', lamp: '#fff7a7',
  },
  midnight: {
    ink: '#101631', trim: '#28345d', steel: '#465480', roof: '#8494b6',
    wall: '#bbc6da', sun: '#f7e9c9', shade: '#76799d', band: '#cb3853',
    base: '#822b50', glass: '#29426e', light: '#ff9544', lamp: '#ffef9b',
  },
  sakura: {
    ink: '#242746', trim: '#3b475e', steel: '#657287', roof: '#a7b1af',
    wall: '#ffebce', sun: '#fffbe6', shade: '#c6a29a', band: '#ec5756',
    base: '#b63550', glass: '#22506b', light: '#69b7b6', lamp: '#c0edf0',
  },
};

export function train(theme = 'sunset', motion = true) {
  const c = Object.hasOwn(paints, theme) ? paints[theme] : paints.sunset;
  const id = 'cc-' + c.band.slice(1);
  const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
  const part = (name, ...layers) => `<g id="${id}-${name}">${layers.join('')}</g>`;
  const use = (name, x = 0, flip = false) =>
    `<use href="#${id}-${name}" xlink:href="#${id}-${name}" transform="translate(${x})${flip ? ' scale(-1 1)' : ''}"/>`;

  const window = part('window',
    path(c.ink, 'M0 5h7v7H0z'),
    path(c.light, 'M1 6h5v5H1z'),
    path(c.lamp, 'M1 6h5v2H1zM1 8h2v2H1z'),
    path(c.trim, 'M0 11h7v1H0z'),
  );
  const door = part('door',
    path(c.trim, 'M0 5h7v13H0z'),
    path(c.wall, 'M1 6h2v10H1zM4 6h2v10H4z'),
    path(c.glass, 'M1 6h2v5H1zM4 6h2v5H4z'),
    path(c.light, 'M1 7h1v3H1zM4 7h1v3H4z'),
    path(c.band, 'M1 13h2v3H1zM4 13h2v3H4z'),
    path(c.steel, 'M0 17h7v1H0z'),
  );
  const bogie = part('bogie',
    path(c.ink, 'M0 19h13v3h-1v1H9v-1H4v1H1v-1H0z'),
    path(c.steel, 'M1 20h3v1H1zM9 20h3v1H9z'),
    path(c.trim, 'M2 21h1v1H2zM10 21h1v1h-1zM5 20h3v1H5z'),
  );
  const pickup = part('pickup',
    path(c.ink, 'M0 0h10v1H0zM4 1h2v1H4zM6 2h2v1H6zM8 3h2v1H8zM10 4h2v1h-2zM12 5h2v1h-2zM10 6h2v1h-2zM8 7h2v1H8zM6 8h2v1H6zM2 9h12v1H2z'),
  );
  const car = part('car',
    path(c.ink, 'M2 1h64v1h1v2h1v15h-2v1h-9v1H39v1H23v-1H10v-1H2v-1H0V3h1V2h1zM13 0h12v1H13zM43 0h12v1H43z'),
    path(c.steel, 'M2 2h64v2H2zM14 1h10v1H14zM44 1h10v1H44zM22 19h7v1h-7zM31 19h6v1h-6zM40 19h4v1h-4z'),
    path(c.roof, 'M3 2h61v1H3z'),
    path(c.wall, 'M1 4h66v13H1z'),
    path(c.sun, 'M1 4h66v1H1z'),
    path(c.shade, 'M1 5h1v8H1zM1 12h65v1H1z'),
    path(c.band, 'M1 13h66v4H1z'),
    path(c.base, 'M1 16h66v1H1zM1 13h1v3H1z'),
    path(c.glass, 'M1 17h66v1H1z'),
    use('door', 3), use('door', 48),
    ...[12, 21, 30, 39].map(x => use('window', x)),
    use('bogie', 5), use('bogie', 50),
  );
  const cab = part('cab',
    path(c.ink, 'M56 5h5v7h-5zM62 4h5v8h-5zM62 12h1v5h-1z'),
    path(c.glass, 'M57 6h3v5h-3zM63 6h4v5h-4z'),
    path(c.light, 'M57 6h3v2h-3zM63 4h3v1h-3z'),
    path(c.steel, 'M64 6h2v2h-2zM63 8h1v2h-1z'),
    path(c.base, 'M63 13h4v4h-4z'),
    path(c.trim, 'M64 18h4v2h-4z'),
    path(c.sun, 'M57 14h3v1h-3z'),
  );
  const body = part('body',
    path(c.ink, 'M66 5h7v13h-7zM137 5h7v13h-7z'),
    path(c.steel, 'M69 6h1v10h-1zM140 6h1v10h-1z'),
    use('car', 68, true), use('cab', 68, true),
    use('car', 71), use('window', 128),
    use('car', 142), use('cab', 142),
    '<g transform="translate(0 -8)">', use('pickup', 30),
    use('pickup', 180, true), '</g>',
    // A few riders and a shaded window break up the rows of reflections.
    path(c.trim, 'M25 8h2v2h1v1h-4v-1h1zM51 9h2v2h-3v-1h1zM94 8h2v2h1v1h-4v-1h1zM113 9h2v2h-3v-1h1zM157 8h2v2h1v1h-4v-1h1zM184 8h2v2h1v1h-4v-1h1z'),
    path(c.glass, 'M32 6h5v5h-5zM129 6h5v5h-5z'),
    path(c.band, 'M1 12h3v2H1z'),
    path(c.sun, 'M206 12h3v2h-3z'),
  );

  // Separate layout and animated transforms so the static fallback is centered.
  const style = motion ? '<style>@keyframes cc-ride{to{transform:translateX(512px)}}@media(prefers-reduced-motion:no-preference){.cc-train{animation:cc-ride 18s linear infinite}}</style>' : '';
  return `<defs>${window}${door}${bogie}${pickup}${car}${cab}${body}</defs>${style}`
    + `<g transform="translate(151 93)"><g${motion ? ' class="cc-train"' : ''}>`
    + use('body') + (motion ? use('body', -512) : '') + '</g></g>';
}
