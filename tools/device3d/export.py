import asyncio, base64, io, json
from playwright.async_api import async_playwright
from PIL import Image
OUT="/home/claude/work/images/nibblo"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 800, "height": 600})
        await pg.goto("http://localhost:8767/rt/themes3d_v3.html?export=1")
        await pg.wait_for_selector("body[data-done='1']", timeout=900000)
        data = await pg.evaluate("window.__exports")
        meta = {}
        for key, d in data.items():
            for layer in ("body", "chain"):
                raw = base64.b64decode(d[layer].split(",")[1])
                im = Image.open(io.BytesIO(raw)).convert("RGBA")
                im = im.resize((500, round(500 * im.height / im.width)), Image.LANCZOS)
                im.save(f"{OUT}/{key}-{layer}.webp", "WEBP", quality=90, method=6)
                if layer == "body":
                    t = im.copy(); t.thumbnail((96, 120), Image.LANCZOS); t.save(f"{OUT}/{key}-thumb.webp", "WEBP", quality=90)
            m = d["meta"]; m["name"] = d["name"]; meta[key] = m
        json.dump(meta, open(f"{OUT}/themes.json", "w"), indent=1)
        await b.close()
asyncio.run(main())
