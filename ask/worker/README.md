# Answer server for the Ask page

The Ask page on GitHub Pages can search the book for anyone, but it needs Claude to write answers. Inside claude.ai the page uses the visitor's own Claude account. For everyone else, this small Cloudflare Worker asks Claude for them, paid by your Anthropic API key, which stays on Cloudflare and never reaches the page or this repository.

How it works: the page sends the question and the numbers of the passages its search found. The Worker builds the prompt from its own copy of the book, read from the site, and streams Claude's answer back.

## What it costs

- **Cloudflare:** the free plan is enough.
- **Anthropic:** you pay for each answer. With Claude Opus 5.6 at low effort, an answer costs about 2 to 4 US cents (about $20 to $40 per 1,000 answers), and at most about 11 cents. These are estimates from the size of the prompts; your Console shows the real figures.
- The daily limit below caps what you can spend in a day, and a monthly spend limit in the Claude Console caps the month.

## Set it up

All of this happens in the browser, and takes about 15 minutes.

1. **Anthropic API key.** Sign in to the [Claude Console](https://platform.claude.com/), add credits, and create an API key ([how](https://platform.claude.com/docs/en/get-api-key)). Keep the key somewhere safe for step 3, and never put it in this repository.
2. **Monthly spend limit.** On the Console's [Spend limits](https://platform.claude.com/spending/spend-limits) page, select **Set limit** next to **Monthly spend limit** and choose an amount you are comfortable with, for example $20.
3. **Deploy the Worker.** Create a free [Cloudflare](https://dash.cloudflare.com/sign-up) account. Open the [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) page of the dashboard, select **Create application** and choose **GitHub**. Cloudflare asks to install its GitHub app: allow it access to this repository, then pick the repository from the list. Name the project `ask-abhidhamma` (it must match `name` in `wrangler.toml`, or the build fails) and deploy it. Cloudflare builds from the repository's default branch, `master`.

   The setup screen may not ask where the Worker is in the repository. Cloudflare then serves the `ask` folder as a plain website, and the Worker's address shows a copy of the Ask page. To point it at the Worker, open it, go to **Settings**, then **Build**, edit the build configuration and set:
   - **Root directory:** `ask/worker`
   - **Build command:** empty
   - **Deploy command:** `npx wrangler deploy`

   Save, then build again: on the **Deployments** tab, select **View Build History**, then the **…** next to the latest build, and **Retry build**. When it is right, the Worker's address shows "This is the answer server for Ask Abhidhamma in Daily Life." Note the address, which looks like `https://ask-abhidhamma.<your-subdomain>.workers.dev`.
4. **Add the key.** Open the Worker and go to **Settings**. In the **Variables and Secrets** section, select **Add**, choose the type **Secret**, name it `ANTHROPIC_API_KEY`, paste the key as its value, and select **Deploy**. Don't use **Build variables and secrets** under **Build**: the Worker can't read keys put there. That form ends with **Save** instead of **Deploy**, which is how to tell the two apart.
5. **Connect the page.** In `ask/index.html`, put the Worker's address in this line near the top and commit it (GitHub's web editor is fine):

   ```html
   <meta name="ask-api" content="https://ask-abhidhamma.<your-subdomain>.workers.dev">
   ```

   GitHub Pages updates within a few minutes. Ask a question on the live site to check.

From then on, every push to `master` redeploys the Worker too. A push to any other branch builds a test copy instead, a Preview, set up in the `[previews]` part of `wrangler.toml`. A Preview has no API key, so it can't ask Claude or cost anything. To turn Previews off, go to **Settings**, then **Build**, then **Branch control**, and clear **Enable Preview Builds**.

### Or from a terminal

With Node.js installed:

```bash
cd ask/worker
```

```bash
npm install
```

```bash
npx wrangler deploy
```

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

Wrangler opens a browser to sign in to Cloudflare the first time, and asks you to paste the key for the last command. Then do step 5.

## Settings

These are in `wrangler.toml`. Change them there and push.

| Setting | Default | What it does |
|---|---|---|
| `SITE_URL` | the GitHub Pages copy of `ask/` | Where the Worker reads the book (`passages.json` and the chapter list in `index.html`). |
| `ALLOWED_ORIGINS` | `https://alwell.github.io` | Websites allowed to ask for answers, separated by commas. Add your own domain here if you move the site. |
| `MODEL` | `claude-opus-5-6` | The Claude model. `claude-sonnet-5-6` costs about half as much, and `claude-haiku-5-5` far less, with simpler answers. |
| `EFFORT` | `low` | How much thought goes into each answer: `low`, `medium` or `high`. Higher is slower and costs more. |
| `PER_HOUR` | `20` | Answers each visitor can get per hour. |
| `PER_DAY` | `100` | Answers in total per day (UTC). When they run out, the page shows passages only until the next day. |

## Limits and safety

- It only answers about the book. The page sends passage numbers, not text, and the Worker builds the prompt from its own copy of the book. Claude is told to answer only from those passages and to decline anything else.
- Browsers only let the sites in `ALLOWED_ORIGINS` use it. Scripts outside a browser can still call it, which is why the limits matter.
- Questions can be up to 500 characters, with at most 12 passages.
- Each visitor (an IP address, or an IPv6 /64 network) gets `PER_HOUR` answers per hour, and everyone together gets `PER_DAY` a day.
- If one of Claude's safety checks declines a question, Anthropic retries it on its recommended fallback model.
- The monthly spend limit in the Console stops all spending once it is reached.

## Privacy

To write an answer, the visitor's question and the matching passages go to Anthropic, and the page says so. For the limits, the Worker stores a scrambled form (a hash) of the visitor's IP address for at most an hour. It doesn't log or store questions or answers.

## If something goes wrong

The Worker's logs are in the Cloudflare dashboard, on the Worker's **Observability** tab.

- **The Worker's address shows the Ask page itself.** Cloudflare deployed the `ask` folder as a website. Set the root directory as in step 3 and build again.
- **"Answers are not available right now."** The key is missing or wrong, the model name is wrong, or the monthly spend limit you set has been reached. The logs say which. If they say the secret is not set, check that the key is under **Variables and Secrets**, not **Build variables and secrets** (step 4).
- **"Answers are paused because this site's monthly budget for Claude has been used."** The account has run out of credits, or reached its tier's monthly cap.
- **"Today's answers have all been used."** `PER_DAY` was reached. Answers return after midnight UTC.
- **"The book's text was just updated."** After you rebuild the book with `node ask/build.js` and push, pages opened before the update ask visitors to reload. The Worker picks up the new text by itself within ten minutes.
- **Error 1102 in the logs** means the Worker used more CPU time than the free plan allows. It passes Claude's answer straight through without reading it, to stay within the free plan, but if this happens often, the Workers Paid plan ($5 a month) raises the limit.

## Trying it locally

Put your key in a file named `.dev.vars` in this folder, as a line `ANTHROPIC_API_KEY="..."` (git ignores this file). In the same file, set `ALLOWED_ORIGINS="http://localhost:8000"` and `SITE_URL="http://localhost:8000/ask/"`. Then run `npx wrangler dev`, serve the repository with `python3 -m http.server 8000`, and set the page's `ask-api` line to `http://localhost:8787`.
