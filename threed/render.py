import asyncio,sys
from playwright.async_api import async_playwright
N=48
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':1280,'height':360})
        pg.on('console',lambda m:print('console:',m.text))
        pg.on('pageerror',lambda e:print('err:',e))
        await pg.goto('file:///home/claude/gh-profile/threed/scene.html')
        await pg.wait_for_function('window.ready===true',timeout=30000)
        for i in range(N):
            await pg.evaluate(f'renderAt({i/N})')
            await pg.screenshot(path=f'/tmp/f3d/f{i:03d}.png')
        await b.close()
asyncio.run(main())
