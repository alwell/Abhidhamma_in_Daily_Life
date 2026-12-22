# Ask Abhidhamma in Daily Life

A one-page site for asking questions about the book. It searches the whole text in the browser and shows the passages that match. Opened as a Claude artifact, it also has Claude write a short answer from those passages, citing each one.

- `index.html`: the page.
- `passages.json`: the book split into 711 passages (preface and chapters, glossary entries and notes), made from the Markdown files in this repository. The wording is the book's own; only Markdown formatting and footnote markers are removed.
- `build.js`: run `node ask/build.js` after changing the book's Markdown to rebuild `passages.json` and the chapter list and study questions inside `index.html`.

Claude's answers run on the viewer's own Claude account, so they only appear when the page is opened as a Claude artifact. Anywhere else, such as GitHub Pages, the page works as a search of the book. To try it locally, serve the folder over HTTP, for example with `python3 -m http.server` run inside `ask/`. Opening `index.html` straight from disk doesn't load the passages.

Text: *Abhidhamma in Daily Life* by Nina van Gorkom (Zolag, 2015), licensed under Creative Commons Attribution-No Derivative Works 3.0.
