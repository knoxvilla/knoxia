# Textures for the landing room: sticky note, burned CD, poster, night view out of the window.
# Needs Pillow and the fonts caveat.ttf / marker.ttf (Google Fonts "Caveat", "Permanent Marker") next to this file,
# and Anton (Google Fonts) for the poster. Writes into tex/.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random, math, os
os.makedirs('tex', exist_ok=True)
cav = lambda s: ImageFont.truetype('caveat.ttf', s); mk = lambda s: ImageFont.truetype('marker.ttf', s)
anton = lambda s: ImageFont.truetype('Anton-Regular.ttf', s)
random.seed(3)
# sticky note (the credits)
W = 512; im = Image.new('RGB', (W, W)); d = ImageDraw.Draw(im)
for y in range(W): t = y / W; d.line([(0, y), (W, y)], fill=(int(252 - 8 * t), int(230 - 14 * t), int(104 - 20 * t)))
for _ in range(9000):
    x, y = random.randrange(W), random.randrange(W); c = random.randint(-10, 6); p = im.getpixel((x, y)); im.putpixel((x, y), tuple(max(0, min(255, v + c)) for v in p))
d.rectangle([0, 0, W, 70], fill=(244, 214, 82)); ink = (28, 44, 140)
d.text((40, 120), 'made by', font=cav(78), fill=ink); d.text((40, 200), 'Ramsey Knox', font=cav(104), fill=ink)
d.line([(46, 318), (440, 306)], fill=ink, width=4)
d.text((44, 350), 'crt: Charlie Chapelton', font=cav(48), fill=(60, 70, 140)); d.text((44, 410), "don't turn it on after 3", font=cav(44), fill=(150, 40, 40))
im.filter(ImageFilter.GaussianBlur(.5)).save('tex/sticky.png')
# burned CD-R (the info)
random.seed(5); W = 1024; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = W // 2
for r in range(c, 0, -1): t = r / c; g = int(222 + 6 * math.sin(t * 90) + 8 * t); d.ellipse([c - r, c - r, c + r, c + r], fill=(g, g, min(255, g + 6), 255))
d.ellipse([c - 170, c - 170, c + 170, c + 170], fill=(236, 236, 240, 255)); d.ellipse([c - 150, c - 150, c + 150, c + 150], fill=(214, 216, 222, 255)); d.ellipse([c - 60, c - 60, c + 60, c + 60], fill=(0, 0, 0, 0))
txt = Image.new('RGBA', (W, W), (0, 0, 0, 0)); dt = ImageDraw.Draw(txt)
dt.text((250, 230), 'KnoxiaOS', font=mk(120), fill=(20, 20, 26, 255)); dt.text((300, 680), 'v0.3.17  — RK', font=mk(54), fill=(20, 20, 26, 255)); dt.text((560, 770), "don't", font=mk(50), fill=(170, 20, 20, 255))
im.alpha_composite(txt.rotate(-8, center=(c, c))); im.save('tex/cdr.png')
# poster
W, H = 600, 840; im = Image.new('RGB', (W, H), (14, 8, 10)); d = ImageDraw.Draw(im)
for y in range(H): t = y / H; d.line([(0, y), (W, y)], fill=(int(70 * (1 - t) + 16), int(10 + 6 * (1 - t)), int(16 + 10 * (1 - t))))
for i, w in enumerate(['RAM', 'SEY', 'KNOX']): d.text((30, 10 + i * 260), w, font=anton(250), fill=(240, 216, 200))
d.text((34, 800), 'KNOXIA  —  STOCKHOLM  2003', font=anton(26), fill=(220, 60, 60))
Image.blend(im, Image.effect_noise((W, H), 40).convert('RGB'), .06).save('tex/poster.png')
# night view: sky, moon, Stockholm rooftops with lit windows
random.seed(11); W, H = 2048, 1024; im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
for y in range(H): t = y / H; d.line([(0, y), (W, y)], fill=(int(8 + 30 * t), int(14 + 40 * t), int(40 + 60 * t)))
glow = Image.new('L', (W, H), 0); ImageDraw.Draw(glow).ellipse([1300, 120, 1500, 320], fill=255); glow = glow.filter(ImageFilter.GaussianBlur(60))
im = Image.composite(Image.new('RGB', (W, H), (150, 170, 220)), im, glow.point(lambda v: int(v * .45))); d = ImageDraw.Draw(im)
d.ellipse([1372, 192, 1428, 248], fill=(235, 238, 250))
for _ in range(350): x, y = random.randrange(W), random.randrange(int(H * .5)); v = random.randint(90, 200); d.point((x, y), fill=(v, v, v + 20))
for base, col, lit in [(560, (20, 26, 44), .06), (650, (12, 15, 26), .12), (760, (6, 8, 14), .18)]:
    x = 0
    while x < W:
        w = random.randint(80, 220); h = random.randint(80, 260); top = base - h
        d.rectangle([x, top, x + w, H], fill=col)
        if random.random() < .4: d.polygon([(x, top), (x + w // 2, top - random.randint(30, 70)), (x + w, top)], fill=col)
        if random.random() < .15: d.rectangle([x + w // 2 - 6, top - 120, x + w // 2 + 6, top], fill=col)
        for wy in range(top + 20, H, 34):
            for wx in range(x + 12, x + w - 16, 26):
                if random.random() < lit: d.rectangle([wx, wy, wx + 12, wy + 16], fill=random.choice([(255, 206, 130), (255, 190, 110), (250, 230, 180), (190, 210, 255)]))
        x += w + random.randint(0, 10)
d.rectangle([0, 900, W, H], fill=(36, 44, 64))
im.filter(ImageFilter.GaussianBlur(1.6)).save('tex/night.png')
print('ok')
