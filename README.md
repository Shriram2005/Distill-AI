# Distill

A Vercel-ready web scraper that extracts the main text of a public webpage and uses Gemini to produce a summary of up to 100 words. The frontend is static HTML, CSS, and JavaScript. The same Node.js handler serves local development and Vercel.

## Overview

https://github.com/user-attachments/assets/105db553-6295-4f84-87c6-862bf527deac


## Run locally

Use Node.js 22.16 or later in the 22.x series.

```powershell
npm ci
Copy-Item .env.example .env.local
```

Set `GEMINI_API_KEY` in `.env.local` to a [Google AI Studio key](https://aistudio.google.com/apikey). Optionally set `GEMINI_MODEL` to a Gemini text model available to your project that supports `generateContent`. The default is `gemini-3.1-flash-lite`.

```powershell
npm run dev
```

Open http://127.0.0.1:3000. Restart the dev server after editing source files or environment variables.

## Deploy to Vercel

1. Import the repository into Vercel with this folder as the project root.
2. Use the **Other** framework preset. The included `vercel.json` sets the build command to `npm run build` and the static output directory to `dist`. Vercel serves `api/summarize.js` as a Node.js Function.
3. Add `GEMINI_API_KEY` in the project's environment variables for Production and any Preview deployments that need it. Add `GEMINI_MODEL` if overriding the default.
4. Deploy. Redeploy after changing environment variables.

## Request and response

`POST /api/summarize` accepts JSON with a `url` field and returns `{ "title", "url", "summary" }`. The returned URL is the final source after redirects. Errors return an HTTP error status and `{ "error": "message" }`.

The scraper supports HTML and plain text over public HTTP(S) on standard ports. It extracts server-rendered content, removes navigation and other clutter, and uses Mozilla Readability to select the article. Pages that require login or client-side rendering may have too little text to summarize. Downloads are capped at 3 MiB. For text longer than 48,000 characters, the model receives excerpts distributed across the page.

The server checks destination addresses at connection time, revalidates redirects, and bounds download and generation time. The browser receives the summary and source metadata. No database is required.

## Verification

```sh
npm test
npm run build
```

The tests exercise the API, extraction, and Gemini response handling with deterministic fixtures. A live summary requires a configured Gemini key with available quota.
