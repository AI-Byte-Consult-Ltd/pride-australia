# PRIDE reels

Vertical clips (1080x1920, 11 to 14 s) for Threads. Needs Node with Playwright, ffmpeg, Python 3 with numpy, scipy and Pillow.

1. Describe the clips in `clips/<date>.json`. Scene kinds: `text`, `options`, `stripes`, `phone` (screens in `assets/`). The end card is added by itself.
2. `bash preview.sh clips/<date>.json <name>...` and look at `out/<name>-sheet.jpg`.
3. `bash make.sh clips/<date>.json videos/<date> <name>...` renders film and music.
4. Write captions in `clips/<date>-posts.json`, commit and push, then `python3 posts.py clips/<date>-posts.json <commit sha> videos/<date>` prints the rows for the queue.

One reel per day goes out from the queue. Captions are in English and end with a question people can answer in a word or two.
Never put in a clip or caption: a person's name, the company name, coin or investment talk, ownership claims.
Screens in `assets/` are cropped above the page footer for the same reason.
Font: Outfit (SIL Open Font License, see `assets/outfit-LICENSE.txt`).
