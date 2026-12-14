const FONT = 'Tahoma,Verdana,DejaVu Sans,sans-serif';
const C = PetArt.COLORS;
// a lighter / darker version of a colour
function mix(hex, to, t) { const full = h => h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h; hex = full(hex); to = full(to); const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16); const ch = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join(''); }

// LCD dots on a transparent canvas (so the SVG can give them a real LCD drop shadow)
function lcdDots(species, stage, cells = 26, rows = 24) {
  const g = PetArt.compose({ species, stage, size: { baby: .7, child: .86, adult: 1 }[stage] });
  const pal = PetArt.lcdPal(species);
  const P = 8, cv = document.createElement('canvas'); cv.width = cells * P; cv.height = rows * P;
  const x = cv.getContext('2d');
  const shade = ['rgba(28,38,26,.06)', 'rgba(28,38,26,.22)', 'rgba(28,38,26,.62)', '#1b2519'];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cells; c++) {
    const gx = c - 1, gy = r; const col = g[gy]?.[gx];
    const lv = col ? PetArt.lcdLevel(col, pal) : 0;
    x.fillStyle = shade[lv]; x.fillRect(c * P + 1, r * P + 1, P - 1.6, P - 1.6);
  }
  // little status icons: a heart top-left, a clock top-right (printed segments on real LCDs)
  return cv.toDataURL();
}

// ── the shared parts ──────────────────────────────────────────────────────
const SHELL = 'M120 44 C176 44 219 98 224 170 C229 244 186 292 120 292 C54 292 11 244 16 170 C21 98 64 44 120 44 Z';
const FACE  = 'M120 68 C166 68 197 104 199 156 C201 210 168 240 120 240 C72 240 39 210 41 156 C43 104 74 68 120 68 Z';

function defsCommon(id, c1, c2) {
  return `
  <filter id="${id}grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .11"/></feComponentTransfer></filter>
  <filter id="${id}soft"><feGaussianBlur stdDeviation="1.2"/></filter>
  <filter id="${id}blur3"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="${id}lcdsh"><feGaussianBlur stdDeviation=".7"/></filter>
  <clipPath id="${id}shell"><path d="${SHELL}"/></clipPath>
  <clipPath id="${id}face"><path d="${FACE}"/></clipPath>
  <radialGradient id="${id}hi" cx=".3" cy=".18" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id}lo" cx=".72" cy=".9" r=".7"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id}rim" cx=".5" cy=".5" r=".52"><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
  <radialGradient id="${id}metal" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#d9dde3"/><stop offset=".8" stop-color="#7d838d"/><stop offset="1" stop-color="#4b5058"/></radialGradient>
  <linearGradient id="${id}lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".28" stop-color="#fff" stop-opacity=".0"/><stop offset=".32" stop-color="#fff" stop-opacity=".22"/><stop offset=".44" stop-color="#fff" stop-opacity=".08"/><stop offset=".47" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset=".58" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${id}lcdbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d6ae"/><stop offset="1" stop-color="#a7b78b"/></linearGradient>
  <linearGradient id="${id}bezel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15191c"/><stop offset="1" stop-color="#2d3439"/></linearGradient>
  <linearGradient id="${id}recess" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".5" stop-color="#000" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient>`;
}

// the ball chain and the molded loop on top
function keychain(id, c1) {
  const balls = [];
  for (let i = 0; i <= 26; i++) { // a loop of balls above the tab
    const a = Math.PI * (0.06 + 1.88 * i / 26) + Math.PI / 2;
    balls.push([120 + Math.cos(a) * 19, 20 + Math.sin(a) * 17]);
  }
  return `
  <g>
    ${balls.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="url(#${id}metal)" stroke="#3d4147" stroke-width=".4"/>`).join('')}
    <rect x="114" y="34" width="12" height="9" rx="2.5" fill="url(#${id}metal)" stroke="#3d4147" stroke-width=".6"/>
    <path d="M115.5 36.5h9" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>
  </g>
  <path d="M105 50 C105 38 135 38 135 50 L135 56 L105 56 Z" fill="${c1}" stroke="rgba(0,0,0,.5)" stroke-width="1.2"/>
  <path d="M105 50 C105 38 135 38 135 50 L135 56 L105 56 Z" fill="url(#${id}hi)"/>
  <ellipse cx="120" cy="47.5" rx="5.5" ry="4" fill="#1a1a1a" opacity=".8"/>
  <path d="M110 43 C114 40 126 40 130 43" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" fill="none"/>`;
}

// the screen: recess, bezel, LCD with dot shadows, glass glare
function screen(id, x, y, w, h, img) {
  const r = 9;
  return `
  <rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="${r + 5}" fill="url(#${id}recess)"/>
  <rect x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${h + 8}" rx="${r + 3}" fill="url(#${id}bezel)" stroke="#0a0c0e" stroke-width="1"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r - 3}" fill="url(#${id}lcdbg)"/>
  <!-- dots: a soft shadow on the backing, then the dots -->
  <image href="${img}" x="${x + 4.6}" y="${y + 5.4}" width="${w - 8}" height="${h - 8}" preserveAspectRatio="xMidYMid meet" opacity=".22" filter="url(#${id}lcdsh)"/>
  <image href="${img}" x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" preserveAspectRatio="xMidYMid meet" style="image-rendering:pixelated"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r - 3}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.6"/>
  <path d="M${x + 2} ${y + h * .2} V${y + 3} H${x + w * .6}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="3"/>
  <!-- the clear lens over it -->
  <rect x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${h + 8}" rx="${r + 3}" fill="url(#${id}lens)"/>
  <path d="M${x + 4} ${y - 2.5} H${x + w - 6}" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" stroke-linecap="round"/>`;
}

// tiny care icons printed on the faceplate (like the real one)
const ICONS = {
  food: 'M-3 -4v4M-1.5 -4v4M-2.2 0v5M2 -4c2.2 0 2.2 4 0 4.8v4.2',
  light: 'M0 -4.5a3.2 3.2 0 0 1 2 5.6v1.4h-4v-1.4a3.2 3.2 0 0 1 2-5.6M-1.6 4h3.2',
  play: 'M0 -4.5a4.5 4.5 0 1 0 .1 0M-4.5 0h9M0 -4.5c-2 2 -2 7 0 9M0 -4.5c2 2 2 7 0 9',
  med: 'M-1.2 -4.5h2.4v3.3h3.3v2.4h-3.3v3.3h-2.4v-3.3h-3.3v-2.4h3.3z',
  bath: 'M-4.5 0h9a4.5 3.6 0 0 1 -9 0M-3 0v-4h1.4',
  meter: 'M-4.5 4.5h2.4v-3h-2.4zM-1.2 4.5h2.4v-6h-2.4zM2.1 4.5h2.4v-9h-2.4z',
  scold: 'M-3.5 -3.5l7 7M3.5 -3.5l-7 7',
  call: 'M0 -4.5v6M0 3.6v.9',
};
function iconRow(cx, y, list, ink, chip) {
  return list.map((k, i) => {
    const x = cx + (i - 1.5) * 24;
    return `<g transform="translate(${x} ${y})"><rect x="-8" y="-7.5" width="16" height="15" rx="4" fill="${chip}" opacity=".75"/><path d="${ICONS[k]}" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }).join('');
}

// a domed button sitting in a molded collar
function button(id, x, y, label, face, rimCol, labelCol) {
  return `
  <g>
    <circle cx="${x}" cy="${y + 1.2}" r="12.8" fill="#000" opacity=".28" filter="url(#${id}soft)"/>
    <circle cx="${x}" cy="${y}" r="12.2" fill="url(#${id}recess)"/>
    <circle cx="${x}" cy="${y}" r="10.6" fill="${rimCol}" stroke="rgba(0,0,0,.45)" stroke-width=".8"/>
    <circle cx="${x}" cy="${y - .8}" r="9" fill="url(#${face})" stroke="rgba(0,0,0,.35)" stroke-width=".7"/>
    <ellipse cx="${x - 2.8}" cy="${y - 4.6}" rx="4.2" ry="2.4" fill="#fff" opacity=".8" transform="rotate(-25 ${x - 2.8} ${y - 4.6})"/>
    <circle cx="${x + 3.5}" cy="${y + 3.2}" r="1.1" fill="#fff" opacity=".35"/>
    <text x="${x + 15}" y="${y + 9}" text-anchor="middle" font-family="${FONT}" font-weight="bold" font-size="6" fill="${labelCol}" opacity=".85">${label}</text>
  </g>`;
}

// the logo arched along the top of the faceplate
function logo(id, col, sub) {
  return `
  <path id="${id}arc" d="M60 119 C76 80 164 80 180 119" fill="none"/>
  <text font-family="${FONT}" font-weight="bold" font-size="10.5" letter-spacing="2.2" fill="${col}"><textPath href="#${id}arc" startOffset="50%" text-anchor="middle">POCKET FRIEND</textPath></text>
  <text x="120" y="290" text-anchor="middle" font-family="${FONT}" font-size="5" letter-spacing="1.4" fill="#fff" opacity=".6">K-BIT · 2003</text>`;
}

// the printed faceplate: a pattern of little pixel friends and stars
function facePrint(id, base, ink) {
  const bits = [];
  const star = 'M0 -3L.8 -.8L3 0L.8 .8L0 3L-.8 .8L-3 0L-.8 -.8Z';
  const heart = 'M0 2.4C-3 .2 -3 -2.4 -1.2 -2.4C-.4 -2.4 0 -1.6 0 -1.2C0 -1.6 .4 -2.4 1.2 -2.4C3 -2.4 3 .2 0 2.4Z';
  const blob = 'M-3 1.5C-3 -2 -1.5 -3 0 -3S3 -2 3 1.5Z M-1.4 -.6h.8v.8h-.8z M.6 -.6h.8v.8h-.8z';
  let k = 0;
  for (let y = 78; y < 270; y += 13) for (let x = 40 + ((y / 13) % 2) * 9; x < 205; x += 18) {
    const d = [star, heart, blob][k++ % 3];
    bits.push(`<path transform="translate(${x} ${y}) rotate(${(k * 37) % 40 - 20})" d="${d}" fill="${ink}"/>`);
  }
  return `<g clip-path="url(#${id}face)"><path d="${FACE}" fill="${base}"/><g opacity=".16">${bits.join('')}</g></g>`;
}

// the circuit board, for the see-through versions
function pcb(id) {
  const traces = [];
  const pad = (x, y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#d8b44a" stroke="#8a6d1c" stroke-width=".4"/>`;
  const routes = [
    [[40, 120], [60, 120], [70, 110], [70, 80]], [[200, 120], [182, 120], [172, 110], [172, 84]], [[50, 190], [66, 190], [76, 200], [76, 240]],
    [[190, 190], [174, 190], [164, 200], [164, 236]], [[96, 230], [96, 262]], [[144, 230], [144, 262]], [[120, 214], [120, 250]],
    [[34, 160], [52, 160]], [[188, 160], [206, 160]], [[84, 76], [100, 60], [140, 60], [156, 76]], [[60, 230], [80, 262], [160, 262], [180, 230]],
  ];
  routes.forEach(pts => { traces.push(`<path d="M${pts.map(p => p.join(' ')).join(' L')}" fill="none" stroke="#b8d68a" stroke-opacity=".38" stroke-width="1.6" stroke-linejoin="round"/>`); traces.push(pad(...pts[0]), pad(...pts[pts.length - 1])); });
  const smd = [[56, 140], [184, 140], [60, 214], [180, 214], [104, 246], [136, 246]].map(([x, y], i) => `<rect x="${x - 3.5}" y="${y - 1.8}" width="7" height="3.6" fill="${i % 2 ? '#2b2b2b' : '#a77b3c'}"/><rect x="${x - 3.5}" y="${y - 1.8}" width="1.6" height="3.6" fill="#d9d9d9"/><rect x="${x + 1.9}" y="${y - 1.8}" width="1.6" height="3.6" fill="#d9d9d9"/>`).join('');
  const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="6.5" fill="#d7d2c4" stroke="rgba(0,0,0,.4)"/><circle cx="${x}" cy="${y}" r="3.6" fill="url(#${id}metal)"/><path d="M${x - 2} ${y}h4M${x} ${y - 2}v4" stroke="#444" stroke-width=".9"/>`;
  return `
  <g clip-path="url(#${id}shell)">
    <path d="${SHELL}" fill="#1c3b2c"/>
    <path d="M30 60 H210 V286 H30 Z" fill="#245a3c"/>
    ${traces.join('')}
    ${smd}
    <!-- the chip under its epoxy blob -->
    <ellipse cx="120" cy="276" rx="12" ry="7" fill="#0d0d0d"/><ellipse cx="116" cy="274" rx="4.5" ry="2" fill="#fff" opacity=".18"/>
    <!-- coin cell -->
    <circle cx="198" cy="214" r="15" fill="url(#${id}metal)" stroke="#555" stroke-width=".8"/><circle cx="198" cy="214" r="10.5" fill="none" stroke="#9aa0a8" stroke-width=".8"/>
    <text x="198" y="212" text-anchor="middle" font-family="${FONT}" font-size="4.5" fill="#555">CR2032</text><text x="198" y="218.5" text-anchor="middle" font-family="${FONT}" font-size="4.5" fill="#555">3V +</text>
    <!-- piezo buzzer -->
    <circle cx="42" cy="214" r="13" fill="#c9a54a" stroke="#7d6420"/><circle cx="42" cy="214" r="8" fill="#f0eee6" stroke="#bbb"/><path d="M42 201v-7M46 202l3-6" stroke="#c33" stroke-width="1"/>
    ${screw(52, 110)}${screw(188, 110)}${screw(70, 272)}${screw(170, 272)}
  </g>`;
}

// ── the three samples ─────────────────────────────────────────────────────
function shellLighting(id) {
  return `
  <g clip-path="url(#${id}shell)">
    <path d="${SHELL}" fill="url(#${id}lo)"/>
    <path d="${SHELL}" fill="url(#${id}rim)"/>
    <path d="${SHELL}" fill="url(#${id}hi)"/>
    <rect x="0" y="0" width="240" height="300" filter="url(#${id}grain)" opacity=".9"/>
  </g>
  <!-- clearcoat: the sharp window reflection and a soft rim light -->
  <path d="M52 112 C60 80 88 58 124 54 C112 60 92 70 78 90 C70 102 64 112 60 124 Z" fill="#fff" opacity=".62" filter="url(#${id}soft)"/>
  <path d="M70 72 C80 64 92 60 100 59" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9" fill="none"/>
  <path d="M208 132 C218 164 216 212 196 246" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".28" fill="none" filter="url(#${id}soft)"/>
  <circle cx="198" cy="118" r="2.2" fill="#fff" opacity=".7"/>`;
}
function seam(id) {
  // the line where the front and back halves meet, and a hint of the back half
  return `<path d="${SHELL}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="2.4"/>
  <path d="M19 176 C22 108 66 52 120 50 C174 52 218 108 221 176" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1"/>`;
}
function faceEdge(id, light) {
  // the faceplate is a separate piece: a groove around it, lit from the top-left
  return `
  <path d="${FACE}" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="3" transform="translate(.8 1)" filter="url(#${id}soft)"/>
  <path d="${FACE}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="1.3"/>
  <path d="M45 150 C48 104 78 72 120 71 C162 72 192 104 195 150" fill="none" stroke="${light}" stroke-opacity=".7" stroke-width="1"/>`;
}

function deviceGloss(color, img) { // A, with real detail
  const [c1, c2] = C[color], id = 'g' + color + Math.round(Math.random() * 1e5);
  const deep = mix(c1, '#000000', .35), pale = mix(c2, '#ffffff', .55);
  return `<svg width="250" height="310" viewBox="-5 0 250 305">
  <defs>${defsCommon(id, c1, c2)}
    <radialGradient id="${id}base" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${mix(c2, c1, .35)}"/><stop offset=".55" stop-color="${c1}"/><stop offset="1" stop-color="${deep}"/></radialGradient>
    <radialGradient id="${id}btn" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${pale}"/><stop offset="1" stop-color="${mix(c2, c1, .5)}"/></radialGradient>
    <radialGradient id="${id}fp" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#ebe3d0"/></radialGradient>
  </defs>
  <ellipse cx="120" cy="296" rx="80" ry="7" fill="#000" opacity=".35" filter="url(#${id}blur3)"/>
  ${keychain(id, c1)}
  <path d="${SHELL}" fill="url(#${id}base)"/>
  ${shellLighting(id)}
  ${seam(id)}
  ${facePrint(id, `url(#${id}fp)`, c1)}
  ${faceEdge(id, '#ffffff')}
  ${logo(id, mix(c1, '#000000', .1), '#7a705c')}
  ${iconRow(120, 117, ['food', 'light', 'play', 'med'], '#5c5446', '#fff')}
  ${screen(id, 78, 132, 84, 74, img)}
  ${iconRow(120, 222, ['bath', 'meter', 'scold', 'call'], '#5c5446', '#fff')}
  ${button(id, 88, 256, 'A', id + 'btn', mix(c1, '#000', .2), '#fff')}
  ${button(id, 120, 262, 'B', id + 'btn', mix(c1, '#000', .2), '#fff')}
  ${button(id, 152, 256, 'C', id + 'btn', mix(c1, '#000', .2), '#fff')}
</svg>`;
}

function deviceClear(color, img) { // C, with real detail
  const [c1, c2] = C[color], id = 'c' + color + Math.round(Math.random() * 1e5);
  return `<svg width="250" height="310" viewBox="-5 0 250 305">
  <defs>${defsCommon(id, c1, c2)}
    <radialGradient id="${id}tint" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="${c2}" stop-opacity=".35"/><stop offset=".7" stop-color="${c1}" stop-opacity=".5"/><stop offset="1" stop-color="${mix(c1, '#000', .3)}" stop-opacity=".85"/></radialGradient>
    <radialGradient id="${id}btn" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e8e8ec"/><stop offset="1" stop-color="#a9abb3"/></radialGradient>
  </defs>
  <ellipse cx="120" cy="296" rx="80" ry="7" fill="${mix(c1, '#000', .5)}" opacity=".4" filter="url(#${id}blur3)"/>
  ${keychain(id, c1)}
  ${pcb(id)}
  <path d="${SHELL}" fill="url(#${id}tint)"/>
  <!-- thicker plastic at the edges refracts more colour -->
  <path d="${SHELL}" fill="none" stroke="${c1}" stroke-opacity=".7" stroke-width="9" clip-path="url(#${id}shell)"/>
  ${shellLighting(id)}
  ${seam(id)}
  <!-- the sticker frame around the screen -->
  <rect x="62" y="104" width="116" height="124" rx="16" fill="#f6f3ea" stroke="rgba(0,0,0,.3)"/>
  <rect x="62" y="104" width="116" height="124" rx="16" fill="url(#${id}hi)" opacity=".5"/>
  <text x="120" y="118" text-anchor="middle" font-family="${FONT}" font-weight="bold" font-size="8.5" letter-spacing="1.8" fill="${mix(c1, '#000', .15)}">POCKET FRIEND</text>
  ${screen(id, 76, 128, 88, 78, img)}
  <text x="120" y="221" text-anchor="middle" font-family="${FONT}" font-size="5.5" letter-spacing="1.4" fill="#8a8272">VIRTUAL PET · 2.0</text>
  ${button(id, 88, 252, 'A', id + 'btn', '#cfd0d6', '#fff')}
  ${button(id, 120, 258, 'B', id + 'btn', '#cfd0d6', '#fff')}
  ${button(id, 152, 252, 'C', id + 'btn', '#cfd0d6', '#fff')}
  <text x="120" y="290" text-anchor="middle" font-family="${FONT}" font-size="5" letter-spacing="1.4" fill="#fff" opacity=".6">K-BIT · 2003</text>
</svg>`;
}

function deviceHybrid(color, img) { // A's printed faceplate in C's clear shell
  const [c1, c2] = C[color], id = 'h' + color + Math.round(Math.random() * 1e5);
  return `<svg width="250" height="310" viewBox="-5 0 250 305">
  <defs>${defsCommon(id, c1, c2)}
    <radialGradient id="${id}tint" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="${c2}" stop-opacity=".3"/><stop offset=".7" stop-color="${c1}" stop-opacity=".5"/><stop offset="1" stop-color="${mix(c1, '#000', .3)}" stop-opacity=".85"/></radialGradient>
    <radialGradient id="${id}btn" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${mix(c2, '#fff', .3)}"/><stop offset="1" stop-color="${c1}"/></radialGradient>
    <radialGradient id="${id}fp" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="${mix(c2, '#fff', .88)}"/><stop offset="1" stop-color="${mix(c2, '#fff', .6)}"/></radialGradient>
  </defs>
  <ellipse cx="120" cy="296" rx="80" ry="7" fill="${mix(c1, '#000', .5)}" opacity=".4" filter="url(#${id}blur3)"/>
  ${keychain(id, c1)}
  ${pcb(id)}
  <path d="${SHELL}" fill="url(#${id}tint)"/>
  <path d="${SHELL}" fill="none" stroke="${c1}" stroke-opacity=".7" stroke-width="9" clip-path="url(#${id}shell)"/>
  ${shellLighting(id)}
  ${seam(id)}
  ${facePrint(id, `url(#${id}fp)`, c1)}
  ${faceEdge(id, '#ffffff')}
  ${logo(id, mix(c1, '#000000', .2), mix(c1, '#000', .3))}
  ${iconRow(120, 117, ['food', 'light', 'play', 'med'], mix(c1, '#000', .45), '#fff')}
  ${screen(id, 78, 132, 84, 74, img)}
  ${iconRow(120, 222, ['bath', 'meter', 'scold', 'call'], mix(c1, '#000', .45), '#fff')}
  ${button(id, 88, 256, 'A', id + 'btn', mix(c1, '#000', .15), '#fff')}
  ${button(id, 120, 262, 'B', id + 'btn', mix(c1, '#000', .15), '#fff')}
  ${button(id, 152, 256, 'C', id + 'btn', mix(c1, '#000', .15), '#fff')}
</svg>`;
}

