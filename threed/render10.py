import asyncio
from playwright.async_api import async_playwright
N=30
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files','--ignore-gpu-blocklist'])
        for s in range(1,11):
            pg=await b.new_page(viewport={'width':1280,'height':360})
            pg.on('pageerror',lambda e,s=s:print('err',s,e))
            await pg.goto(f'file:///home/claude/gh-profile/threed/scenes.html#{s}')
            try: await pg.wait_for_function('window.ready===true',timeout=20000)
            except Exception as e: print('timeout',s)
            for i in range(N):
                await pg.evaluate(f'renderAt({i/N})')
                await pg.screenshot(path=f'/tmp/s3d/{s:02d}_{i:02d}.png')
            await pg.close()
        await b.close()
asyncio.run(main())
