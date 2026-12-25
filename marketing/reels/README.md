# PRIDE reels

Vertical clips (1080x1920, 11 to 14 s) for Threads. Needs Node with Playwright, ffmpeg, Python 3 with numpy, scipy and Pillow.

## The app as a city (use this for new reels)

Every section of the app is a district on a flag-coloured plan. The camera starts close, pulls out, flies to the next district and zooms in again.
- `npm ci`, then `npx vite --port 5199 --host 127.0.0.1` in the repository root starts the site for filming.
- `node takes.cjs [name...]` films live takes of the app (typing a post, stickers, the game, rules, languages). `app.cjs` signs in with demo answers: no real member, message or number is on screen, and nothing leaves this machine.
- A clip with `keys` in `clips/<date>.json` is rendered by `city.cjs` (camera points, captions, which take plays in which district). See `clips/2026-12-25-app.json`.
- Preview, render and queue as below. `"slot": "evening"` in the posts file goes out at 19:07, the rest at 13:07 (Sofia).

## Text reels

1. Describe the clips in `clips/<date>.json`. Scene kinds: `text`, `options`, `stripes`, `phone` (screens in `assets/`). The end card is added by itself.
2. `bash preview.sh clips/<date>.json <name>...` and look at `out/<name>-sheet.jpg`.
3. `bash make.sh clips/<date>.json videos/<date> <name>...` renders film and music.
4. Write captions in `clips/<date>-posts.json`, commit and push, then `python3 posts.py clips/<date>-posts.json <commit sha> videos/<date>` prints the rows for the queue. `REELS_BANNED` is a regular expression with the names that must never appear.
 Captions are in English and end with a question people can answer in a word or two.
Never put in a clip or caption: a person's name, the company name, coin or investment talk, ownership claims.
Screens in `assets/` are cropped above the page footer for the same reason.
Font: Outfit (SIL Open Font License, see `assets/outfit-LICENSE.txt`).
