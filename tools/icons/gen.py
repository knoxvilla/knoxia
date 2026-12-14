# Generates the rest of the KnoxiaOS XP-style icon set (128px sources).
# Shared parts keep the set consistent; build.py then applies the XP finish
# (bold outlines, saturation, drop shadow) and renders 96/48/32/16 px PNGs.
import os
OUT = 'src'

def svg(defs, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs>{defs}</defs>{body}</svg>'
def lg(i, *stops, x2=0, y2=1):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">{s}</linearGradient>'
def rg(i, *stops, cx=.38, cy=.32, r=.75):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'
SOFT = '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4"/></filter>'
GLOSS_ELLIPSE = lambda cx, cy, rx, ry: f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#fff" opacity=".42"/>'

# ── folder family ──────────────────────────────────────────────────────────
FOLDER_DEFS = (lg('back', (0, '#f3c54a'), (1, '#c98d10')) + lg('front', (0, '#ffe79a'), (.5, '#fbd261'), (1, '#e9ad2c'))
    + lg('frontShade', (0, '#fff'), (1, '#7a4d00'), x2=1, y2=0).replace('stop-color="#fff"', 'stop-color="#fff" stop-opacity=".22"').replace('stop-color="#7a4d00"', 'stop-color="#7a4d00" stop-opacity=".16"')
    + lg('paper', (0, '#ffffff'), (1, '#e4e8ef')) + '<filter id="inner" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2"/></filter>')
def folder(extra_defs='', badge='', papers=True):
    p = ('<path d="M22 40 L98 36 L100 82 L24 86 Z" fill="url(#paper)" stroke="#9aa3b5" stroke-width="1.2"/>'
         '<path d="M28 34 L104 38 L102 84 L26 80 Z" fill="#fff" stroke="#9aa3b5" stroke-width="1.2"/>') if papers else ''
    return svg(FOLDER_DEFS + extra_defs,
        '<path d="M10 30 Q10 24 16 24 L44 24 Q48 24 51 28 L55 33 L110 33 Q116 33 116 39 L116 100 Q116 104 112 104 L14 104 Q10 104 10 100 Z" fill="url(#back)" stroke="#8a5a00" stroke-width="2" stroke-linejoin="round"/>'
        '<path d="M14 27.5 L44 27.5 Q46.5 27.5 48.5 30 L53 36 L111 36" fill="none" stroke="#ffe08a" stroke-width="1.6" opacity=".9"/>'
        + p +
        '<path d="M12 54 L116 54 L116 64 L12 64 Z" fill="#7a4d00" opacity=".28" filter="url(#inner)"/>'
        '<path d="M8 54 Q8 50 12 50 L118 50 Q122 50 121.4 54 L114.5 104 Q114 108 110 108 L16 108 Q12 108 11.5 104 Z" fill="url(#front)" stroke="#8a5a00" stroke-width="2" stroke-linejoin="round"/>'
        '<path d="M8 54 Q8 50 12 50 L118 50 Q122 50 121.4 54 L114.5 104 Q114 108 110 108 L16 108 Q12 108 11.5 104 Z" fill="url(#frontShade)"/>'
        '<path d="M13 53.5 L117 53.5" stroke="#fff6d2" stroke-width="2.2" stroke-linecap="round"/>' + badge)

# ── paper family ───────────────────────────────────────────────────────────
PAGE_DEFS = lg('pg', (0, '#ffffff'), (1, '#e3e9f3'), x2=1, y2=1) + lg('fold', (0, '#f4f6fa'), (1, '#c3ccdb'), x2=1, y2=1)
def page(content='', extra_defs=''):
    return svg(PAGE_DEFS + extra_defs,
        '<path d="M26 8 L78 8 L102 32 L102 118 L26 118 Z" fill="url(#pg)" stroke="#5c6a86" stroke-width="2" stroke-linejoin="round"/>'
        '<path d="M78 8 L78 32 L102 32 Z" fill="url(#fold)" stroke="#5c6a86" stroke-width="2" stroke-linejoin="round"/>'
        '<path d="M30 12 L30 114" stroke="#fff" stroke-width="2" opacity=".9"/>' + content)
LINES = ''.join(f'<path d="M36 {y} H{x}" stroke="#97a6c0" stroke-width="3" stroke-linecap="round"/>' for y, x in [(46, 92), (58, 88), (70, 92), (82, 80), (94, 90), (106, 70)])

# ── window family (XP blue title bar) ──────────────────────────────────────
WIN_DEFS = (lg('bar', (0, '#4a92ff'), (.45, '#2a6fe8'), (1, '#1546b8')) + lg('frame', (0, '#2f6fe0'), (1, '#1a4fbf'))
    + lg('close', (0, '#ff8a6a'), (1, '#d23a16')))
def window(content, extra_defs=''):
    return svg(WIN_DEFS + extra_defs,
        '<rect x="8" y="14" width="112" height="100" rx="8" fill="url(#frame)" stroke="#0c2a78" stroke-width="2"/>'
        '<path d="M8 22 Q8 14 16 14 L112 14 Q120 14 120 22 L120 34 L8 34 Z" fill="url(#bar)"/>'
        '<path d="M14 19 H114" stroke="#a8ccff" stroke-width="2" stroke-linecap="round" opacity=".8"/>'
        '<rect x="100" y="18" width="13" height="12" rx="3" fill="url(#close)" stroke="#fff" stroke-width="1.4"/>'
        '<path d="M103.5 21.5 l6 5 M109.5 21.5 l-6 5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'
        '<rect x="13" y="34" width="102" height="75" fill="#f6f4ec"/>' + content)

# ── round badge family (info / question / error) ───────────────────────────
def orb(stops, ring, glyph, extra=''):
    return svg(rg('orb', *stops, cx=.4, cy=.32, r=.8) + extra,
        f'<circle cx="64" cy="64" r="52" fill="url(#orb)" stroke="{ring}" stroke-width="2.4"/>'
        '<path d="M22 50 A44 40 0 0 1 106 50 Q64 70 22 50 Z" fill="#fff" opacity=".38"/>' + glyph)

ICONS = {}

ICONS['folder_docs'] = folder(badge='<g transform="translate(46 62)"><path d="M0 0 H26 L34 8 V38 H0 Z" fill="#fff" stroke="#5c6a86" stroke-width="2" stroke-linejoin="round"/><path d="M26 0 V8 H34" fill="#dfe5ef" stroke="#5c6a86" stroke-width="2" stroke-linejoin="round"/><path d="M6 16 H28 M6 23 H28 M6 30 H20" stroke="#97a6c0" stroke-width="2.4" stroke-linecap="round"/></g>')
ICONS['folder_music'] = folder(lg('note', (0, '#5fa0ff'), (1, '#1a49b8')), badge='<path d="M56 96 a7 6 0 1 1 -4 -5.6 V68 L80 62 V90 a7 6 0 1 1 -4 -5.6 V72 L56 76.5 Z" fill="url(#note)" stroke="#0b2a78" stroke-width="2" stroke-linejoin="round"/>')
ICONS['folder_pictures'] = folder(lg('ph', (0, '#9fd4ff'), (1, '#4f97e8')) + lg('gr', (0, '#6fd04a'), (1, '#2c8a1a')),
    badge='<g transform="translate(44 62)"><rect width="42" height="34" rx="2" fill="#fff" stroke="#5c6a86" stroke-width="2"/><rect x="4" y="4" width="34" height="24" fill="url(#ph)"/><path d="M4 28 L16 16 L24 23 L30 18 L38 26 V28 Z" fill="url(#gr)"/><circle cx="30" cy="10" r="3.5" fill="#ffe14d"/></g>')

ICONS['text'] = page(LINES)
ICONS['unknown'] = page('<path d="M50 56 a14 14 0 1 1 20 12.5 c-4 2-6 4.5-6 9 v3" fill="none" stroke="#4a5d83" stroke-width="8" stroke-linecap="round"/><circle cx="64" cy="96" r="5.5" fill="#4a5d83"/>')
ICONS['audiofile'] = page('<path d="M54 100 a9 7.5 0 1 1 -5 -7 V60 L84 52 V90 a9 7.5 0 1 1 -5 -7 V64 L54 69.5 Z" fill="url(#note)" stroke="#0b2a78" stroke-width="2.4" stroke-linejoin="round"/>', lg('note', (0, '#5fa0ff'), (1, '#1a49b8')))
ICONS['image'] = page('<rect x="36" y="48" width="56" height="48" fill="#fff" stroke="#5c6a86" stroke-width="2"/><rect x="40" y="52" width="48" height="36" fill="url(#ph)"/><path d="M40 88 L56 70 L68 80 L76 72 L88 84 V88 Z" fill="url(#gr)"/><circle cx="76" cy="62" r="5" fill="#ffe14d"/>',
    lg('ph', (0, '#9fd4ff'), (1, '#4f97e8')) + lg('gr', (0, '#6fd04a'), (1, '#2c8a1a')))

ICONS['info'] = orb([(0, '#a9d4ff'), (.6, '#2f73e0'), (1, '#1647b5')], '#0c2a78',
    '<circle cx="64" cy="38" r="8" fill="#fff"/><path d="M54 52 H70 V88 H76 V96 H52 V88 H58 V60 H54 Z" fill="#fff"/>')
ICONS['question'] = orb([(0, '#a9d4ff'), (.6, '#2f73e0'), (1, '#1647b5')], '#0c2a78',
    '<path d="M48 50 a16 16 0 1 1 23 14.5 c-4.5 2.2-7 5-7 10 v4" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><circle cx="64" cy="94" r="6.5" fill="#fff"/>')
ICONS['error'] = orb([(0, '#ffb3a3'), (.6, '#e8401f'), (1, '#a8160a')], '#5e0a02',
    '<path d="M44 44 L84 84 M84 44 L44 84" stroke="#fff" stroke-width="13" stroke-linecap="round"/>')
ICONS['warning'] = svg(lg('tri', (0, '#fff27a'), (.55, '#ffd21c'), (1, '#e8a400')),
    '<path d="M64 10 Q68 10 70 14 L120 106 Q122 112 116 112 L12 112 Q6 112 8 106 L58 14 Q60 10 64 10 Z" fill="url(#tri)" stroke="#7a5600" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M64 18 L22 96" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>'
    '<path d="M57 38 H71 L68 80 H60 Z" fill="#222"/><circle cx="64" cy="94" r="7" fill="#222"/>')

ICONS['notepad'] = open('src/notepad.svg').read()

ICONS['wmp'] = svg(rg('disc', (0, '#ffd08a'), (.5, '#ff8a1a'), (1, '#c84400'), cx=.38, cy=.32) + lg('ring', (0, '#ffffff'), (1, '#c3cfe0')) + lg('play', (0, '#ffffff'), (1, '#e6ecf5')),
    '<circle cx="64" cy="64" r="54" fill="url(#ring)" stroke="#44546e" stroke-width="2.4"/>'
    '<circle cx="64" cy="64" r="43" fill="url(#disc)" stroke="#8a2f00" stroke-width="2"/>'
    '<path d="M28 52 A38 34 0 0 1 100 52 Q64 66 28 52 Z" fill="#fff" opacity=".35"/>'
    '<path d="M52 40 L90 64 L52 88 Z" fill="url(#play)" stroke="#8a2f00" stroke-width="2.4" stroke-linejoin="round"/>')
ICONS['msn'] = svg(rg('g', (0, '#a6f08c'), (.6, '#3cb32a'), (1, '#1d7a14')) + rg('b', (0, '#a9d4ff'), (.6, '#2f73e0'), (1, '#1647b5')),
    '<circle cx="46" cy="38" r="17" fill="url(#g)" stroke="#0f4f0a" stroke-width="2"/><path d="M14 106 C14 76 28 62 46 62 S78 76 78 106 Z" fill="url(#g)" stroke="#0f4f0a" stroke-width="2"/>'
    '<circle cx="84" cy="46" r="15" fill="url(#b)" stroke="#0c2a78" stroke-width="2"/><path d="M56 112 C56 86 68 72 84 72 S112 86 112 112 Z" fill="url(#b)" stroke="#0c2a78" stroke-width="2"/>'
    + GLOSS_ELLIPSE(42, 32, 9, 5) + GLOSS_ELLIPSE(80, 41, 8, 4.5))
ICONS['internet'] = svg(rg('globe', (0, '#d6f0ff'), (.55, '#3d8ff0'), (1, '#1546b8'), cx=.38, cy=.3) + lg('land', (0, '#7ad35a'), (1, '#2c8a1a')) + lg('orbit', (0, '#ffe680'), (1, '#e09a00')),
    '<circle cx="64" cy="64" r="42" fill="url(#globe)" stroke="#0c2a78" stroke-width="2.4"/>'
    '<path d="M36 46 C44 40 52 48 60 44 S70 32 80 38 C88 42 92 52 86 58 C78 64 70 56 62 62 S46 72 40 64 C34 58 30 50 36 46 Z" fill="url(#land)" stroke="#1d5f10" stroke-width="1.6"/>'
    '<path d="M50 82 C58 78 66 86 74 82 S88 80 86 90 C80 98 62 100 54 94 Z" fill="url(#land)" stroke="#1d5f10" stroke-width="1.6"/>'
    '<path d="M34 46 A36 30 0 0 1 94 46 Q64 60 34 46 Z" fill="#fff" opacity=".35"/>'
    '<ellipse cx="64" cy="66" rx="60" ry="20" transform="rotate(-22 64 66)" fill="none" stroke="url(#orbit)" stroke-width="8"/>'
    '<ellipse cx="64" cy="66" rx="60" ry="20" transform="rotate(-22 64 66)" fill="none" stroke="#7a5200" stroke-width="1.4" stroke-dasharray="0" opacity=".6"/>')
ICONS['outlook'] = svg(lg('env', (0, '#ffffff'), (1, '#dce4f0')) + lg('flap', (0, '#f4f7fb'), (1, '#c9d3e2')) + lg('arr', (0, '#6fb0ff'), (1, '#1546b8')),
    '<rect x="8" y="34" width="92" height="66" rx="5" fill="url(#env)" stroke="#44546e" stroke-width="2.4"/>'
    '<path d="M10 38 L54 74 L98 38" fill="url(#flap)" stroke="#44546e" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M10 96 L42 66 M98 96 L66 66" stroke="#9aa6ba" stroke-width="2"/>'
    '<path d="M70 92 H96 V80 L120 100 L96 120 V108 H70 Z" fill="url(#arr)" stroke="#0c2a78" stroke-width="2.4" stroke-linejoin="round"/>')
ICONS['paint'] = svg(rg('pal', (0, '#fff4d6'), (1, '#d8ad64'), cx=.4, cy=.35) + lg('brush', (0, '#c98a4a'), (1, '#7a4a1e')),
    '<path d="M64 14 C30 14 10 36 10 62 C10 90 30 112 54 112 C62 112 64 106 62 100 C60 92 64 86 74 86 H86 C104 86 118 76 118 58 C118 32 94 14 64 14 Z" fill="url(#pal)" stroke="#6b4316" stroke-width="2.4"/>'
    '<circle cx="34" cy="54" r="9" fill="#e5322a" stroke="#7a120c" stroke-width="1.6"/><circle cx="52" cy="34" r="9" fill="#2e7bea" stroke="#0c2a78" stroke-width="1.6"/>'
    '<circle cx="78" cy="32" r="9" fill="#3fb34f" stroke="#145a1e" stroke-width="1.6"/><circle cx="98" cy="50" r="9" fill="#f2c200" stroke="#7a5600" stroke-width="1.6"/>'
    '<circle cx="36" cy="84" r="10" fill="#fff4d6" stroke="#6b4316" stroke-width="2"/>'
    '<path d="M120 8 L80 62" stroke="url(#brush)" stroke-width="8" stroke-linecap="round"/><path d="M80 62 L72 74 L86 66 Z" fill="#333" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/>'
    '<rect x="78" y="54" width="10" height="7" transform="rotate(-54 83 57)" fill="#c9c9c9" stroke="#555" stroke-width="1.4"/>')
ICONS['minesweeper'] = svg(rg('mine', (0, '#8a8a8a'), (1, '#0a0a0a'), cx=.35, cy=.3) + lg('tile', (0, '#e4e4e4'), (1, '#b4b4b4')),
    '<rect x="10" y="10" width="108" height="108" rx="4" fill="url(#tile)" stroke="#4a4a4a" stroke-width="2.4"/>'
    '<path d="M14 14 H114" stroke="#fff" stroke-width="3"/><path d="M14 14 V114" stroke="#fff" stroke-width="3"/>'
    '<path d="M64 22 V106 M22 64 H106 M34 34 L94 94 M94 34 L34 94" stroke="#111" stroke-width="7" stroke-linecap="round"/>'
    '<circle cx="64" cy="64" r="28" fill="url(#mine)" stroke="#000" stroke-width="2"/><circle cx="54" cy="54" r="7" fill="#fff" opacity=".9"/>')
ICONS['solitaire'] = svg(lg('back', (0, '#5b92f0'), (1, '#1a42a8')) + lg('face', (0, '#ffffff'), (1, '#e8e8e8')),
    '<g transform="rotate(-14 50 66)"><rect x="18" y="18" width="58" height="82" rx="6" fill="url(#back)" stroke="#0b2466" stroke-width="2.4"/>'
    '<rect x="25" y="25" width="44" height="68" rx="3" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>'
    '<path d="M25 40 L69 40 M25 55 L69 55 M25 70 L69 70 M38 25 V93 M56 25 V93" stroke="#fff" stroke-width="1" opacity=".25"/></g>'
    '<g transform="rotate(10 82 64)"><rect x="50" y="18" width="58" height="82" rx="6" fill="url(#face)" stroke="#4a4a4a" stroke-width="2.4"/>'
    '<text x="57" y="40" font-family="Arial" font-weight="bold" font-size="20" fill="#c00">A</text>'
    '<path d="M79 86 C66 76 60 69 60 61 A9 9 0 0 1 79 57 A9 9 0 0 1 98 61 C98 69 92 76 79 86 Z" fill="#d81b1b" stroke="#7a0a0a" stroke-width="1.6"/></g>')
ICONS['control'] = svg(lg('panel', (0, '#7fb6ff'), (1, '#1d54c4')) + lg('t1', (0, '#ffffff'), (1, '#dfe7f3')) + lg('t2', (0, '#ffe8a3'), (1, '#f2b233')) + lg('t3', (0, '#b8f0a8'), (1, '#4cb33a')) + lg('t4', (0, '#ffc2b3'), (1, '#e8553a')),
    '<rect x="8" y="16" width="112" height="96" rx="10" fill="url(#panel)" stroke="#0c2a78" stroke-width="2.4"/>'
    '<path d="M14 22 H114" stroke="#c8e0ff" stroke-width="3" stroke-linecap="round" opacity=".8"/>'
    '<rect x="20" y="30" width="40" height="34" rx="5" fill="url(#t1)" stroke="#0c2a78" stroke-width="1.8"/><rect x="68" y="30" width="40" height="34" rx="5" fill="url(#t2)" stroke="#7a5600" stroke-width="1.8"/>'
    '<rect x="20" y="70" width="40" height="34" rx="5" fill="url(#t3)" stroke="#145a1e" stroke-width="1.8"/><rect x="68" y="70" width="40" height="34" rx="5" fill="url(#t4)" stroke="#7a120c" stroke-width="1.8"/>'
    '<path d="M28 40 h24 M28 47 h18" stroke="#5c6a86" stroke-width="3" stroke-linecap="round"/><circle cx="88" cy="47" r="9" fill="none" stroke="#7a5600" stroke-width="3"/>'
    '<path d="M28 94 L36 84 L44 90 L52 78" fill="none" stroke="#145a1e" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 80 V96 M88 84 V96 M96 88 V96" stroke="#7a120c" stroke-width="4" stroke-linecap="round"/>')
ICONS['run'] = svg(lg('box', (0, '#ffffff'), (1, '#dde6f3')) + rg('go', (0, '#a6f08c'), (.6, '#3cb32a'), (1, '#1d7a14')),
    '<rect x="8" y="26" width="112" height="76" rx="7" fill="url(#box)" stroke="#44546e" stroke-width="2.4"/>'
    '<rect x="18" y="52" width="66" height="22" rx="2" fill="#fff" stroke="#6f8bb5" stroke-width="2"/><path d="M24 63 H58" stroke="#333" stroke-width="3" stroke-linecap="round"/><path d="M62 57 V69" stroke="#333" stroke-width="2"/>'
    '<circle cx="100" cy="63" r="15" fill="url(#go)" stroke="#0f4f0a" stroke-width="2.2"/><path d="M95 55 L107 63 L95 71 Z" fill="#fff"/>')
ICONS['help'] = svg(lg('book', (0, '#5b92f0'), (1, '#1a42a8')) + rg('q', (0, '#fff6b0'), (1, '#e8a400')),
    '<path d="M20 14 H96 Q108 14 108 26 V110 H32 Q20 110 20 98 Z" fill="url(#book)" stroke="#0b2466" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M32 96 H108 V110 H32 Q24 110 24 103 Q24 96 32 96 Z" fill="#fff" stroke="#0b2466" stroke-width="2"/><path d="M30 101 H104 M30 105 H104" stroke="#c6cfdf" stroke-width="1.4"/>'
    '<circle cx="64" cy="54" r="26" fill="url(#q)" stroke="#7a5600" stroke-width="2.2"/><path d="M56 48 a9 9 0 1 1 12.5 8.3 c-2.5 1.2-4.5 3-4.5 6 v2" fill="none" stroke="#5a3d00" stroke-width="5.5" stroke-linecap="round"/><circle cx="64" cy="72" r="3.6" fill="#5a3d00"/>')
ICONS['search'] = svg(rg('lens', (0, '#ffffff'), (.6, '#cfe8ff'), (1, '#7fb0e0'), cx=.35, cy=.3) + lg('handle', (0, '#a4733e'), (1, '#5a3a14')),
    '<path d="M76 76 L112 112" stroke="url(#handle)" stroke-width="16" stroke-linecap="round"/><path d="M76 76 L112 112" stroke="#3a240a" stroke-width="2" stroke-linecap="round" opacity=".5"/>'
    '<circle cx="52" cy="52" r="36" fill="url(#lens)" stroke="#2b3a55" stroke-width="7"/><circle cx="52" cy="52" r="36" fill="none" stroke="#9aaccc" stroke-width="2.4"/>'
    '<path d="M30 42 A26 24 0 0 1 64 26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>')
ICONS['logoff'] = svg(lg('key', (0, '#ffe87a'), (.5, '#f2c12e'), (1, '#c98a00')),
    '<circle cx="40" cy="64" r="26" fill="url(#key)" stroke="#6b4a00" stroke-width="2.4"/><circle cx="34" cy="64" r="8" fill="#fff" stroke="#6b4a00" stroke-width="2"/>'
    '<path d="M64 56 H118 V72 H110 V84 H98 V72 H90 V82 H78 V72 H64 Z" fill="url(#key)" stroke="#6b4a00" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M24 52 A20 18 0 0 1 52 44" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>')
ICONS['shutdown'] = svg(lg('btn', (0, '#ffa07a'), (.5, '#ef5a2a'), (1, '#b02a08')),
    '<rect x="12" y="12" width="104" height="104" rx="18" fill="url(#btn)" stroke="#5e1402" stroke-width="2.6"/>'
    '<path d="M18 30 Q18 18 30 18 H98 Q110 18 110 30 V48 Q64 60 18 48 Z" fill="#fff" opacity=".3"/>'
    '<path d="M44 42 A30 30 0 1 0 84 42" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M64 28 V64" stroke="#fff" stroke-width="10" stroke-linecap="round"/>')
ICONS['cmd'] = window('<rect x="13" y="34" width="102" height="75" fill="#0c0c0c"/><text x="20" y="66" font-family="Lucida Console,Consolas,monospace" font-size="22" font-weight="bold" fill="#e8e8e8">C:\\&gt;</text><rect x="82" y="58" width="14" height="5" fill="#e8e8e8"/>')
ICONS['taskmgr'] = window('<rect x="13" y="34" width="102" height="75" fill="#000"/><path d="M13 92 H115 M13 74 H115 M13 56 H115 M38 34 V109 M64 34 V109 M90 34 V109" stroke="#0a5d0a" stroke-width="1.4"/><path d="M16 96 L32 78 L44 88 L58 60 L72 76 L84 66 L98 80 L112 52" fill="none" stroke="#3cff3c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>')
ICONS['regedit'] = svg(lg('top', (0, '#d6e8ff'), (1, '#7fb0f0')) + lg('left', (0, '#4f8ef0'), (1, '#1a4bb8')) + lg('right', (0, '#2c66d8'), (1, '#0f348e')),
    '<path d="M64 10 L114 34 L64 58 L14 34 Z" fill="url(#top)" stroke="#0c2a78" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M14 34 L64 58 V118 L14 94 Z" fill="url(#left)" stroke="#0c2a78" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M114 34 L64 58 V118 L114 94 Z" fill="url(#right)" stroke="#0c2a78" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M24 50 L54 64 V86 L24 72 Z M74 64 L104 50 V72 L74 86 Z" fill="#fff" opacity=".5"/><path d="M40 30 L64 20 L88 30" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>')
ICONS['receiver'] = svg(lg('wood', (0, '#c08a58'), (.5, '#8d5a2e'), (1, '#5e3a1a')) + lg('dial', (0, '#fff8d6'), (1, '#e6cf80')) + rg('knob', (0, '#9a9a9a'), (1, '#1a1a1a')),
    '<path d="M86 12 L104 46" stroke="#555" stroke-width="4" stroke-linecap="round"/><circle cx="86" cy="12" r="4" fill="#888" stroke="#333" stroke-width="1.4"/>'
    '<rect x="8" y="44" width="112" height="70" rx="12" fill="url(#wood)" stroke="#3b220c" stroke-width="2.4"/>'
    '<path d="M14 52 H114" stroke="#e8c49c" stroke-width="3" stroke-linecap="round" opacity=".6"/>'
    '<rect x="18" y="58" width="56" height="24" rx="4" fill="url(#dial)" stroke="#6b4a10" stroke-width="2"/><path d="M24 70 H68" stroke="#8a6b2a" stroke-width="1.6"/>'
    + ''.join(f'<path d="M{x} 64 V{68 if i % 2 else 66}" stroke="#6b4a10" stroke-width="1.4"/>' for i, x in enumerate(range(26, 68, 6))) +
    '<path d="M50 61 V79" stroke="#d22" stroke-width="2.4"/>'
    '<circle cx="96" cy="80" r="14" fill="url(#knob)" stroke="#111" stroke-width="2"/><circle cx="96" cy="80" r="5" fill="#bbb"/>'
    '<path d="M20 92 H74 M20 99 H74 M20 106 H74" stroke="#3b220c" stroke-width="3" stroke-linecap="round"/>')
ICONS['recovery'] = svg(PAGE_DEFS + rg('ok', (0, '#a6f08c'), (.6, '#3cb32a'), (1, '#1d7a14')),
    '<path d="M22 8 L74 8 L98 32 L98 118 L22 118 Z" fill="url(#pg)" stroke="#5c6a86" stroke-width="2" stroke-linejoin="round"/>'
    '<path d="M74 8 L74 32 L98 32 Z" fill="url(#fold)" stroke="#5c6a86" stroke-width="2" stroke-linejoin="round"/>'
    + ''.join(f'<rect x="32" y="{y}" width="12" height="12" rx="2" fill="#fff" stroke="#5c6a86" stroke-width="2"/><path d="M50 {y + 6} H84" stroke="#97a6c0" stroke-width="3" stroke-linecap="round"/>' for y in (42, 62, 82)) +
    '<path d="M34 47 l4 4 6-8 M34 67 l4 4 6-8" fill="none" stroke="#1d7a14" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    '<circle cx="94" cy="96" r="22" fill="url(#ok)" stroke="#0f4f0a" stroke-width="2.4"/><path d="M84 97 l7 7 13-15" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')
ICONS['phone'] = svg(lg('deck', (0, '#eeeae0'), (1, '#a9a393')) + lg('tape', (0, '#4a4a4a'), (1, '#161616')),
    '<path d="M24 46 C24 18 104 18 104 46" fill="none" stroke="#5a5446" stroke-width="9" stroke-linecap="round"/>'
    '<rect x="8" y="44" width="112" height="66" rx="12" fill="url(#deck)" stroke="#4a4436" stroke-width="2.4"/>'
    '<path d="M14 52 H114" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>'
    '<rect x="20" y="58" width="54" height="32" rx="4" fill="url(#tape)" stroke="#000" stroke-width="1.6"/>'
    '<circle cx="36" cy="74" r="8" fill="none" stroke="#c9c9c9" stroke-width="3"/><circle cx="58" cy="74" r="8" fill="none" stroke="#c9c9c9" stroke-width="3"/>'
    '<rect x="84" y="58" width="24" height="16" rx="2" fill="#2a0505" stroke="#000" stroke-width="1.4"/><text x="96" y="71" text-anchor="middle" font-family="Tahoma" font-weight="bold" font-size="13" fill="#ff3b30">1</text>'
    '<rect x="84" y="82" width="10" height="9" rx="2" fill="#6b6457"/><rect x="98" y="82" width="10" height="9" rx="2" fill="#6b6457"/>')
ICONS['cam'] = svg(lg('body', (0, '#ffffff'), (1, '#b8b8b8')) + lg('side', (0, '#c9c9c9'), (1, '#8a8a8a')) + rg('lens', (0, '#6f86b0'), (1, '#05080f')),
    '<path d="M14 38 L84 24 L92 62 L22 76 Z" fill="url(#body)" stroke="#44484f" stroke-width="2.4" stroke-linejoin="round"/>'
    '<path d="M84 24 L110 34 L114 60 L92 62 Z" fill="url(#side)" stroke="#44484f" stroke-width="2.4" stroke-linejoin="round"/>'
    '<circle cx="103" cy="47" r="9" fill="url(#lens)" stroke="#000" stroke-width="1.6"/><circle cx="100" cy="44" r="2.5" fill="#fff" opacity=".8"/>'
    '<circle cx="34" cy="54" r="4.5" fill="#ff3b30" stroke="#7a0a0a" stroke-width="1.2"/>'
    '<path d="M56 72 V92 M38 92 H74 M56 92 V112 M34 112 H78" stroke="#44484f" stroke-width="7" stroke-linecap="round"/>')
ICONS['printer'] = svg(lg('case', (0, '#f6f2e8'), (1, '#bdb59d')) + lg('paper', (0, '#ffffff'), (1, '#e6e6e6')),
    '<path d="M36 10 H92 V48 H36 Z" fill="url(#paper)" stroke="#6b6b6b" stroke-width="2"/><path d="M44 22 H84 M44 32 H72" stroke="#9aa6ba" stroke-width="3" stroke-linecap="round"/>'
    '<rect x="8" y="44" width="112" height="48" rx="9" fill="url(#case)" stroke="#4f4a3c" stroke-width="2.4"/>'
    '<path d="M14 52 H114" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>'
    '<path d="M28 82 H100 V116 H28 Z" fill="url(#paper)" stroke="#6b6b6b" stroke-width="2"/><path d="M36 94 H88 M36 104 H76" stroke="#9aa6ba" stroke-width="3" stroke-linecap="round"/>'
    '<circle cx="102" cy="64" r="4.5" fill="#46c046" stroke="#145a1e" stroke-width="1.2"/><rect x="20" y="60" width="26" height="5" rx="2" fill="#a59d86"/>')
ICONS['floppy'] = svg(lg('disk', (0, '#5b92f0'), (1, '#173f9e')) + lg('shutter', (0, '#f2f4f7'), (1, '#a9b0bc')) + lg('label', (0, '#ffffff'), (1, '#e6e9ef')),
    '<path d="M12 14 Q12 10 16 10 H100 L116 26 V112 Q116 116 112 116 H16 Q12 116 12 112 Z" fill="url(#disk)" stroke="#0b2466" stroke-width="2.4" stroke-linejoin="round"/>'
    '<rect x="34" y="10" width="54" height="34" fill="url(#shutter)" stroke="#4a5160" stroke-width="2"/><rect x="70" y="16" width="11" height="22" rx="1" fill="#2b2f38"/>'
    '<rect x="26" y="60" width="76" height="52" rx="3" fill="url(#label)" stroke="#5c6a86" stroke-width="2"/><path d="M34 74 H94 M34 86 H94 M34 98 H78" stroke="#97a6c0" stroke-width="3" stroke-linecap="round"/>'
    '<path d="M16 16 V108" stroke="#a8c8ff" stroke-width="2.4" opacity=".6"/>')
ICONS['zip'] = folder(lg('zp', (0, '#e8e8e8'), (1, '#8a8a8a')),
    badge='<path d="M64 54 V106" stroke="#444" stroke-width="9" stroke-dasharray="4 4"/><rect x="56" y="70" width="16" height="20" rx="3" fill="url(#zp)" stroke="#333" stroke-width="2"/><circle cx="64" cy="84" r="2.6" fill="#333"/>', papers=False)
ICONS['key'] = svg(lg('key', (0, '#ffe87a'), (.5, '#f2c12e'), (1, '#c98a00')),
    '<circle cx="40" cy="40" r="26" fill="url(#key)" stroke="#6b4a00" stroke-width="2.4"/><circle cx="34" cy="34" r="8" fill="#fff" stroke="#6b4a00" stroke-width="2"/>'
    '<path d="M56 56 L112 112 L104 118 L96 110 L88 118 L80 110 L88 102 L78 92 L70 100 L62 92 L70 84 L50 64 Z" fill="url(#key)" stroke="#6b4a00" stroke-width="2.4" stroke-linejoin="round"/>')

os.makedirs(OUT, exist_ok=True)
for name, s in ICONS.items():
    open(f'{OUT}/{name}.svg', 'w').write(s)
print(len(ICONS), 'written')
