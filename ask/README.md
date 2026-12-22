# Ask Abhidhamma in Daily Life

A one-page site for asking questions about the book. It searches the whole text in the browser and shows the passages that match, and Claude writes a short answer from those passages, citing each one.

- `index.html`: the page.
- `passages.json`: the book split into 711 passages (preface and chapters, glossary entries and notes), made from the Markdown files in this repository. The wording is the book's own; only Markdown formatting and footnote markers are removed.
- `build.js`: run `node ask/build.js` after changing the book's Markdown to rebuild `passages.json` and the chapter list and study questions inside `index.html`.
- `worker/`: the answer server, a Cloudflare Worker that lets visitors without a Claude account get answers. See [worker/README.md](worker/README.md) to set it up.

Where the answers come from:

- **Opened as a Claude artifact,** the page asks Claude on the viewer's own Claude account.
- **Anywhere else,** such as GitHub Pages, it asks the answer server named in the `<meta name="ask-api">` line near the top of `index.html`, which runs on the site owner's Anthropic API key.
- **With neither,** the page works as a search of the book.

To try it locally, serve the folder over HTTP, for example with `python3 -m http.server` run inside `ask/`. Opening `index.html` straight from disk doesn't load the passages.

Text: *Abhidhamma in Daily Life* by Nina van Gorkom (Zolag, 2015), licensed under Creative Commons Attribution-No Derivative Works 3.0.
