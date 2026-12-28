# Setup

1. Edit profile/config.json: set "username" to your GitHub username, swap the four sample projects for your real repos, and fix the GitHub link.
2. Create a public repo named exactly like your username (github.com/<username>/<username>) and push this folder to it.
3. In the repo open Actions and run "Profile cards" once. It uses the built-in GITHUB_TOKEN and then refreshes the numbers daily.
4. The "Sample data" label on Stats, Languages and Streak disappears after the first run that fetches real numbers.

The animated header (profile/cards/header.gif) is pre-rendered 3D and is not touched by the daily job. To change it, edit threed/scenes.html and re-run threed/render4.py then threed/header.mjs.
Local run: npm ci, then npm run render.
