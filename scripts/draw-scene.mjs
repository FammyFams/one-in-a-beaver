// Draws src/assets/scene.svg: the retro Portland background (Mount Hood, skyline, bridge,
// a leaping sockeye and a beaver on the bank). Run: node scripts/draw-scene.mjs
import { writeFileSync } from 'node:fs';

const out = process.argv[2] ?? 'src/assets/scene.svg';
const C = {
  sky: '#e3e8e2',
  sun: '#e2ab3f',
  stripe1: '#e2ab3f',
  stripe2: '#d98b47',
  stripe3: '#c2653a',
  hood: '#6f8c93',
  hoodShade: '#5b777f',
  snow: '#f4f2ea',
  hills: '#7f9656',
  hillsFar: '#97ab73',
  fir: '#4b6430',
  firDark: '#36491f',
  city: '#2f4f51',
  city2: '#3a5d5f',
  window: '#e2ab3f',
  bridge: '#2b6b58',
  river: '#2e6b6e',
  riverDeep: '#245a5d',
  wave: '#5a9696',
  bank: '#6b4a2e',
  bankDark: '#553a23',
  grass: '#4b6430',
  beaver: '#86492a',
  beaverLight: '#a8683f',
  beaverDark: '#5e3219',
  tail: '#3f2b1d',
  ink: '#1e2a22',
  salmon: '#b8432f',
  salmonDark: '#8c2f20',
  salmonHead: '#4b6430',
  sapwood: '#e8dcc0',
  tier: ['#98a49e', '#2e6b6e', '#5c7838', '#86492a', '#c8952c'],
};

const W = 1600;
const H = 560;
const parts = [];
const add = (s) => parts.push(s);

// Sunset stripes across the horizon, then the sun with cut bands.
add(`<rect x="0" y="292" width="${W}" height="7" fill="${C.stripe1}"/>`);
add(`<rect x="0" y="312" width="${W}" height="10" fill="${C.stripe2}"/>`);
add(`<rect x="0" y="336" width="${W}" height="14" fill="${C.stripe3}"/>`);
add(`<circle cx="1060" cy="318" r="150" fill="${C.sun}" mask="url(#sunbands)"/>`);

// Birds
for (const [x, y, s] of [[1250, 170, 1], [1285, 188, 0.8], [1222, 196, 0.7]]) {
  add(`<path d="M${x - 12 * s},${y} q${6 * s},${-8 * s} ${12 * s},0 q${6 * s},${-8 * s} ${12 * s},0" fill="none" stroke="${C.ink}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`);
}

// Mount Hood
add(`<polygon points="790,440 930,320 990,262 1032,214 1060,186 1080,206 1124,258 1190,322 1340,440" fill="${C.hood}"/>`);
add(`<polygon points="1060,186 1080,206 1124,258 1190,322 1340,440 1120,440 1070,300" fill="${C.hoodShade}"/>`);
add(`<polygon points="990,262 1032,214 1060,186 1080,206 1124,258 1104,254 1092,276 1076,252 1062,282 1046,256 1030,276 1016,258" fill="${C.snow}"/>`);

// Far and near West Hills with firs
add(`<path d="M0,392 C160,362 330,376 470,384 S760,372 900,390 S1220,376 1600,368 L1600,470 L0,470 Z" fill="${C.hillsFar}"/>`);
add(`<path d="M0,420 C180,398 360,410 540,414 S860,404 1010,418 S1330,404 1600,398 L1600,470 L0,470 Z" fill="${C.hills}"/>`);
const fir = (x, base, h, color) => {
  const w = h * 0.42;
  return `<polygon points="${x},${base - h} ${x + w * 0.55},${base - h * 0.55} ${x + w * 0.3},${base - h * 0.55} ${x + w},${base - h * 0.08} ${x - w},${base - h * 0.08} ${x - w * 0.3},${base - h * 0.55} ${x - w * 0.55},${base - h * 0.55}" fill="${color}"/><rect x="${x - 2}" y="${base - h * 0.1}" width="4" height="${h * 0.12}" fill="${C.firDark}"/>`;
};
for (const [x, y, h] of [[40, 404, 40], [80, 400, 52], [120, 402, 36], [180, 398, 46], [930, 412, 34], [975, 414, 44], [1370, 402, 40], [1410, 400, 52], [1455, 402, 38], [1520, 398, 48], [1565, 400, 36]]) {
  add(fir(x, y + 14, h, C.fir));
}

// Skyline
const buildings = [
  [250, 58, 384, C.city2], [312, 46, 344, C.city], [362, 68, 300, C.city2], [434, 54, 352, C.city],
  [492, 80, 266, C.city], [576, 50, 330, C.city2], [630, 66, 298, C.city], [700, 46, 360, C.city2],
  [750, 68, 384, C.city], [822, 40, 404, C.city2],
];
for (const [x, w, top, fill] of buildings) add(`<rect x="${x}" y="${top}" width="${w}" height="${470 - top}" fill="${fill}"/>`);
add(`<polygon points="362,300 396,252 430,300" fill="${C.city2}"/>`); // pointed roof
add(`<rect x="510" y="250" width="44" height="16" fill="${C.city}"/><rect x="524" y="232" width="16" height="18" fill="${C.city}"/>`); // stepped crown
add(`<polygon points="630,298 696,278 696,298" fill="${C.city}"/>`); // sloped roof
add(`<rect x="530" y="214" width="3" height="18" fill="${C.city}"/>`); // antenna
const windows = (x0, y0, cols, rows, dx, dy, skip) => {
  let s = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if ((r * 7 + c * 3 + skip) % 5 === 0) continue;
    s += `<rect x="${x0 + c * dx}" y="${y0 + r * dy}" width="6" height="8" fill="${C.window}"/>`;
  }
  return s;
};
add(`<g opacity=".85">${windows(503, 282, 5, 9, 14, 18, 1)}${windows(374, 314, 4, 7, 14, 18, 2)}${windows(642, 312, 4, 7, 14, 18, 3)}${windows(444, 366, 3, 4, 14, 18, 4)}</g>`);

// River
add(`<rect x="0" y="452" width="${W}" height="${H - 452}" fill="${C.river}"/>`);
add(`<rect x="0" y="512" width="${W}" height="${H - 512}" fill="${C.riverDeep}"/>`);
const wave = (y, x0, x1, amp, step) => {
  let d = `M${x0},${y}`;
  for (let x = x0; x < x1; x += step) d += ` q${step / 4},${-amp} ${step / 2},0 t${step / 2},0`;
  return d;
};
for (const [y, op] of [[468, 0.8], [488, 0.6], [530, 0.5], [548, 0.4]]) {
  add(`<path d="${wave(y, 0, W, 4, 48)}" fill="none" stroke="${C.wave}" stroke-width="3" stroke-dasharray="70 46" opacity="${op}"/>`);
}
// Sun reflection
for (const [y, w] of [[462, 120], [476, 90], [492, 64], [508, 40]]) add(`<rect x="${1060 - w / 2}" y="${y}" width="${w}" height="4" rx="2" fill="${C.sun}" opacity=".75"/>`);

// Bridge with gothic towers
const deckY = 432;
add(`<rect x="960" y="${deckY}" width="${W - 960}" height="9" fill="${C.bridge}"/>`);
for (const tx of [1150, 1450]) {
  add(`<rect x="${tx - 15}" y="292" width="9" height="${470 - 292}" fill="${C.bridge}"/>`);
  add(`<rect x="${tx + 6}" y="292" width="9" height="${470 - 292}" fill="${C.bridge}"/>`);
  add(`<polygon points="${tx - 17},294 ${tx - 10.5},270 ${tx - 4},294" fill="${C.bridge}"/>`);
  add(`<polygon points="${tx + 4},294 ${tx + 10.5},270 ${tx + 17},294" fill="${C.bridge}"/>`);
  add(`<path d="M${tx - 6},${deckY - 60} L${tx - 6},${deckY - 92} Q${tx},${deckY - 108} ${tx + 6},${deckY - 92} L${tx + 6},${deckY - 60} Z" fill="${C.bridge}"/>`);
  add(`<rect x="${tx - 6}" y="300" width="12" height="7" fill="${C.bridge}"/>`);
  add(`<rect x="${tx - 22}" y="${deckY + 8}" width="44" height="${470 - deckY}" fill="${C.riverDeep}"/>`);
}
const quad = (p0, p1, p2, t) => (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2;
const cable = (x0, y0, cx, cy, x1, y1) => {
  let s = `<path d="M${x0},${y0} Q${cx},${cy} ${x1},${y1}" fill="none" stroke="${C.bridge}" stroke-width="3"/>`;
  for (let i = 1; i < 14; i++) {
    const t = i / 14;
    const x = quad(x0, cx, x1, t);
    const y = quad(y0, cy, y1, t);
    if (y < deckY - 2) s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${deckY}" stroke="${C.bridge}" stroke-width="1.4"/>`;
  }
  return s;
};
add(cable(1150, 296, 1300, 450, 1450, 296));
add(cable(975, deckY, 1080, 400, 1150, 296));
add(cable(1450, 296, 1520, 400, 1610, deckY - 6));

// Leaping sockeye salmon with splash
add(`<g transform="translate(930 404) rotate(-26)">
  <path d="M-58,0 L-88,-22 L-80,0 L-88,22 Z" fill="${C.salmonDark}"/>
  <path d="M-62,0 C-42,-24 28,-28 56,-7 C64,-1 64,4 56,9 C28,28 -42,24 -62,0 Z" fill="${C.salmon}"/>
  <path d="M-12,-21 L4,-34 L16,-22 Z" fill="${C.salmonDark}"/>
  <path d="M-4,20 L6,30 L14,21 Z" fill="${C.salmonDark}"/>
  <path d="M22,-22 C40,-21 56,-12 62,-1 C57,11 40,20 22,21 C28,8 28,-9 22,-22 Z" fill="${C.salmonHead}"/>
  <path d="M60,-1 C66,3 66,8 58,11" fill="none" stroke="${C.salmonHead}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="44" cy="-6" r="4" fill="${C.snow}"/><circle cx="45" cy="-6" r="2" fill="${C.ink}"/>
  <path d="M-40,-4 C-20,-10 10,-10 28,-6" fill="none" stroke="${C.salmonDark}" stroke-width="2" opacity=".6"/>
</g>`);
add(`<ellipse cx="884" cy="456" rx="46" ry="6" fill="none" stroke="${C.snow}" stroke-width="2.5" opacity=".85"/>`);
for (const [x, y, r] of [[860, 438, 4], [872, 426, 3], [890, 432, 3.5], [905, 420, 2.5], [850, 446, 3], [912, 440, 2.5]]) {
  add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${C.snow}" opacity=".9"/>`);
}

// Near bank
add(`<path d="M0,492 C90,478 200,484 300,488 C390,492 470,486 540,494 C580,500 600,520 610,${H} L0,${H} Z" fill="${C.bank}"/>`);
add(`<path d="M0,530 C120,520 260,526 400,532 C480,536 560,540 600,${H} L0,${H} Z" fill="${C.bankDark}"/>`);
for (const x of [20, 70, 455, 505, 560]) {
  add(`<path d="M${x},${x > 500 ? 500 : 490} l4,-16 l3,14 l5,-20 l3,20 l4,-12 l2,14 Z" fill="${C.grass}"/>`);
}
add(fir(18, 498, 120, C.firDark));
add(fir(64, 500, 92, C.fir));

// Gnawed stump
add(`<path d="M118,494 L118,452 L128,430 L134,446 L140,424 L150,452 L150,494 Z" fill="${C.beaverLight}"/>`);
add(`<path d="M118,452 L128,430 L134,446 L140,424 L150,452 C140,448 128,448 118,452 Z" fill="${C.sapwood}"/>`);
add(`<path d="M118,474 L150,474" stroke="${C.bankDark}" stroke-width="2" opacity=".5"/>`);

// Cut log with tree rings (the logo's log slice)
add(`<rect x="160" y="478" width="120" height="30" rx="8" fill="${C.bankDark}"/>`);
add(`<path d="M172,486 L262,486 M180,498 L250,498" stroke="${C.tail}" stroke-width="2" opacity=".6"/>`);
add(`<ellipse cx="282" cy="493" rx="13" ry="16" fill="${C.sapwood}"/>`);
C.tier.forEach((col, i) => {
  const k = 1 - i * 0.17;
  add(`<ellipse cx="282" cy="493" rx="${(11 * k).toFixed(1)}" ry="${(14 * k).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.8"/>`);
});
add(`<circle cx="282" cy="493" r="1.6" fill="${C.tail}"/>`);
for (const [x, y, r] of [[300, 506, 12], [318, 512, -20], [150, 504, 30], [330, 504, 8]]) {
  add(`<rect x="${x}" y="${y}" width="7" height="3.5" rx="1" fill="${C.beaverLight}" transform="rotate(${r} ${x} ${y})"/>`);
}

// Beaver, sitting on the bank holding a stick
add(`<g transform="translate(330 0)">
  <ellipse cx="22" cy="506" rx="46" ry="11" fill="${C.tail}" transform="rotate(-8 22 506)"/>
  <path d="M-12,500 L52,494 M-8,508 L56,502 M8,498 L14,512 M24,496 L30,511 M40,494 L46,509" stroke="${C.beaverDark}" stroke-width="1.6" opacity=".7"/>
  <path d="M52,506 C34,470 44,428 86,418 C126,410 148,440 150,470 C152,496 138,510 98,512 C76,512 62,511 52,506 Z" fill="${C.beaver}"/>
  <path d="M100,436 C122,440 136,462 134,486 C132,502 118,508 104,508 C112,488 112,458 100,436 Z" fill="${C.beaverLight}"/>
  <ellipse cx="96" cy="512" rx="20" ry="6" fill="${C.beaverDark}"/>
  <ellipse cx="130" cy="511" rx="14" ry="5" fill="${C.beaverDark}"/>
  <ellipse cx="138" cy="410" rx="29" ry="25" fill="${C.beaver}"/>
  <circle cx="120" cy="390" r="7" fill="${C.beaverDark}"/>
  <ellipse cx="163" cy="418" rx="15" ry="12" fill="${C.beaverLight}"/>
  <ellipse cx="175" cy="410" rx="6.5" ry="5" fill="${C.ink}"/>
  <rect x="160" y="427" width="9" height="11" rx="2" fill="${C.snow}"/>
  <line x1="164.5" y1="428" x2="164.5" y2="437" stroke="${C.beaverDark}" stroke-width="1"/>
  <circle cx="148" cy="401" r="4" fill="${C.ink}"/><circle cx="149.4" cy="399.6" r="1.3" fill="${C.snow}"/>
  <path d="M168,420 l20,-4 M168,423 l20,2 M166,426 l18,7" stroke="${C.ink}" stroke-width="1" opacity=".55"/>
  <line x1="112" y1="460" x2="196" y2="436" stroke="${C.beaverLight}" stroke-width="7" stroke-linecap="round"/>
  <line x1="190" y1="438" x2="204" y2="426" stroke="${C.grass}" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="142" cy="452" rx="9" ry="7" fill="${C.beaverDark}"/>
  <ellipse cx="156" cy="447" rx="8" ry="6.5" fill="${C.beaverDark}"/>
</g>`);

// Roses on the bank (Rose City)
const rose = (x, y) =>
  `<path d="M${x - 14},${y + 10} q8,-12 14,-2 q6,-10 14,2" fill="none" stroke="${C.fir}" stroke-width="3"/>` +
  `<circle cx="${x}" cy="${y}" r="9" fill="${C.salmon}"/><path d="M${x - 4},${y - 1} a4,4 0 1 1 6,3 a2.5,2.5 0 1 1 -3,-3" fill="none" stroke="${C.salmonDark}" stroke-width="1.6"/>`;
add(rose(560, 474));
add(rose(584, 486));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
<defs>
  <mask id="sunbands" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="560">
    <rect x="0" y="0" width="1600" height="560" fill="#fff"/>
    <rect x="900" y="286" width="320" height="6" fill="#000"/><rect x="900" y="304" width="320" height="8" fill="#000"/><rect x="900" y="325" width="320" height="11" fill="#000"/><rect x="900" y="350" width="320" height="14" fill="#000"/>
  </mask>
  <filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="noise"/>
    <feColorMatrix in="noise" type="saturate" values="0" result="mono"/>
    <feComponentTransfer in="mono" result="soft">
      <feFuncR type="linear" slope=".22" intercept=".8"/>
      <feFuncG type="linear" slope=".22" intercept=".8"/>
      <feFuncB type="linear" slope=".22" intercept=".8"/>
    </feComponentTransfer>
    <feBlend in="SourceGraphic" in2="soft" mode="multiply" result="printed"/>
    <feComposite in="printed" in2="SourceAlpha" operator="in"/>
  </filter>
</defs>
<g filter="url(#grain)">
${parts.join('\n')}
</g>
</svg>
`;
writeFileSync(out, svg);
console.log(`wrote ${out} (${svg.length} bytes)`);
