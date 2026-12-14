import asyncio, base64, json, sys, os
from playwright.async_api import async_playwright
OUT=sys.argv[2]; os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 600, "height": 400})
        pg.on("console", lambda m: print("console:", m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: print("pageerror:", e) if 'tex done' not in str(e) else None)
        await pg.goto("http://localhost:8767/rt/themes3d_v4.html?tex&only=" + sys.argv[1], wait_until="commit", timeout=0)
        await pg.wait_for_selector("body[data-done='1']", timeout=1800000)
        d = await pg.evaluate("window.__tex")
        mp = os.path.join(OUT, "meta.json"); meta = json.load(open(mp)) if os.path.exists(mp) else {}
        for k, v in d.items():
            for f in ("plate", "board", "shellMap"):
                if f in v: open(f"{OUT}/{k}-{f}.png", "wb").write(base64.b64decode(v[f].split(",")[1]))
            if v.get("interior"): open(f"{OUT}/{k}-interior.glb", "wb").write(base64.b64decode(v["interior"]))
            for i, g in enumerate(v.get("buttonsGlb", [])):
                if g: open(f"{OUT}/{k}-btn{i}.glb", "wb").write(base64.b64decode(g))
            if v.get("charm"): open(f"{OUT}/{k}-charm.glb", "wb").write(base64.b64decode(v["charm"]))
            meta[k] = {"plateRect": v["plateRect"], "sticker": v["sticker"], **v["info"]}
            print("ok", k)
        json.dump(meta, open(mp, "w"), indent=1)
        await b.close()
asyncio.run(main())
