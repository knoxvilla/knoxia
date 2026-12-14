# XP finish + render: bold outlines, saturation, drop shadow → PNG 96/48/32/16
import re, os, sys, asyncio
from playwright.async_api import async_playwright
from PIL import Image, ImageFilter
SHADOW = '<filter id="xpds" x="-20%" y="-20%" width="150%" height="150%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.6"/><feOffset dx="3.5" dy="4.5"/><feComponentTransfer><feFuncA type="linear" slope=".55"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="sat"><feColorMatrix type="saturate" values="1.3"/></filter>'
DARK = [('#5f5947','#3a3426'),('#8a5a00','#5e3a00'),('#6c7891','#2f3d5c'),('#3f5571','#1f3150'),('#123a8a','#0b2466'),('#7a5200','#4f3500'),('#5c6a86','#34415e'),('#44546e','#27354f'),('#9aa3b5','#6f7a90')]
def xp(s):
    s = s.replace('<defs>', '<defs>' + SHADOW, 1)
    s = re.sub(r'<ellipse cx="[0-9]+" cy="11[0-9]" rx="[0-9]+" ry="[0-9]+" fill="url\(#ground\)"/>', '', s)
    s = re.sub(r'stroke-width="([0-9.]+)"', lambda m: f'stroke-width="{min(3.6, float(m.group(1)) * (1.7 if float(m.group(1)) <= 2 else 1.25)):.1f}"', s)
    for a, b in DARK: s = s.replace(a, b)
    head, body = s.split('</defs>', 1); body = body.replace('</svg>', '')
    s = head + '</defs><g filter="url(#xpds)"><g filter="url(#sat)">' + body + '</g></g></svg>'
    return s.replace('viewBox="0 0 128 128"', 'viewBox="4 4 124 124"')
names = sorted(f[:-4] for f in os.listdir('src') if f.endswith('.svg'))
os.makedirs('out', exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 384, "height": 384})
        for n in names:
            s = xp(open(f'src/{n}.svg').read()).replace('<svg ', '<svg width="384" height="384" ', 1)
            await pg.set_content(f"<html><body style='margin:0;background:transparent'>{s}</body></html>")
            await pg.screenshot(path=f'out/{n}_big.png', omit_background=True)
        await b.close()
asyncio.run(main())
for n in names:
    big = Image.open(f'out/{n}_big.png').convert('RGBA')
    for s in (96, 48, 32, 16):
        im = big.resize((s, s), Image.LANCZOS)
        if s <= 32: im = im.filter(ImageFilter.UnsharpMask(radius=0.6, percent=70 if s == 32 else 110, threshold=0))
        im.save(f'out/{n}_{s}.png')
print(len(names), 'rendered')
