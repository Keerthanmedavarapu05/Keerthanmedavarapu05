# Profile README

`profile/page.svg` is the whole profile as one animated image. `README.md` just shows it.

To rebuild after editing `profile/config.json` or the 3D scenes:

1. `npm install`
2. Render the 3D scenes with `threed/` (scenes.html, header.mjs, radar.mjs), which writes the header and radar GIFs.
3. `CARDS_DIR=/tmp/flat FLAT=1 node profile/render.mjs`, then `node profile/compose.mjs`.
