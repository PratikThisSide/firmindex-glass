<h1 align="center">FirmIndex Glass</h1>

<p align="center">
  Search 600 fictional Indian companies by current name, former name or CIN.<br>
  Compare similar records and download a PDF of one company or every match.
</p>

<p align="center">
  <a href="https://pratikthisside.github.io/firmindex-glass/"><strong>Open the live app</strong></a> &nbsp; · &nbsp;
  <a href="#try-a-search">Try a search</a> &nbsp; · &nbsp;
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp;
  <a href="ai-chats/codex-filesure.md">AI conversation</a>
</p>

[![FirmIndex homepage with a search box above a teal particle wave](docs/screenshots/home.png)](https://pratikthisside.github.io/firmindex-glass/)

## Try a search

<p align="center">
  <a href="https://pratikthisside.github.io/firmindex-glass/"><img width="480" src="https://readme-typing-svg.demolab.com?font=Fira+Code&amp;size=18&amp;duration=2200&amp;pause=1800&amp;color=219E90&amp;center=true&amp;vCenter=true&amp;width=480&amp;height=42&amp;lines=Chandkia+Textiles+Pvt+Ltd;EverlienFoods;U63241UP2023PTC100001" alt="Example searches cycling through a misspelled name, a former name and a near-match CIN"></a>
</p>

Press <kbd>/</kbd> to focus the search box. Paste a query and press <kbd>Enter</kbd>. Results update as you edit. Press <kbd>Esc</kbd> in the field to return home.

**Start with a typo.** Search for `Chandkia Textiles Pvt Ltd`. Five companies match, and three have the same registered name. Choose **Karnataka** and **Active** to narrow the list to one CIN, `U48131KA2018PTC181652`.

![Five Chandika Textiles results with separate CINs, states, statuses, incorporation dates and paid-up capital](docs/screenshots/results.png)

| Try next | What to look for |
| --- | --- |
| `Harbourly Electricals Private Limited` | The current name ranks first. Manthan Logistics appears second because it used to have that exact name. |
| `EverlienFoods` | A missing space and swapped letters still lead to Quillon Agro India Private Limited through its former name. |
| `U63241UP2023PTC100001` | **Possible CIN match** flags a one-digit difference. The registered number ends in `100000`. The typed query stays unchanged. |
| `zzzzzzzz` | The empty state suggests what to try next. |

### Narrow, compare and export

<table>
<tr><th>Filter and sort</th><th>Phone layout</th></tr>
<tr><td width="75%"><img src="docs/screenshots/filters.png" alt="State, status and sorting wheels with a preview of the result count"></td><td><img src="docs/screenshots/mobile.png" alt="Company cards on a 390-pixel phone viewport"></td></tr>
</table>

- **Filter** by state and status. Scroll, tap or use the arrow keys. Check the count on **Apply** before confirming. Escape cancels changes. **Clear filters** keeps your query.
- **Compare** up to three companies across searches. Selections survive a return to the homepage. The comparison button appears in results.
- **Save a report** with **PDF** beside a CIN or **Export all to PDF** beside the count. The full report respects filters and sort order across every page. Both include all seven CSV fields, the query, match reason and generation date. The browser loads pdf-lib on demand and creates the file locally.

## How a search works

| 600 records | 424 distinct current names | 90 records with former names |
| --- | --- | --- |
| Every CIN is unique | 132 names belong to multiple companies | 86 distinct former names, 29 also used as current names |

The CIN identifies each company. Using the name as a key would merge different companies. With 600 records, a browser scan keeps the ranking easy to inspect and test.

1. The app loads the [supplied CSV](public/data/companies.csv) once. [data.ts](src/data.ts) passes it to Papa Parse. The parser checks the header, 600 rows, distinct CINs, required fields, valid dates and amounts. A failed load offers Retry.
2. [search.ts](src/search.ts) prepares a CIN map and separate current and former name keys. It normalizes case, punctuation, spacing and common legal abbreviations. Registered text remains intact for display.
3. An exact CIN identifies one company. A nearly complete CIN can match at one edit. Shorter fragments with digits use substring matching. The app never silently corrects a number.
4. For names, literal current matches lead literal former matches. Normalized matches, word and partial matches, then spelling suggestions follow. Each query word needs its own matching word. A nearby letter swap counts as one edit. Words under four letters receive no fuzzy allowance, four to six get one edit and longer words get two. A fallback handles misspelled legal suffixes and joined names.
5. Each CIN keeps its strongest explanation. State and status narrow the matches before sorting and pagination. Ties use name and CIN. The result count before filtering lets the app explain why nothing is visible.

<details>
<summary><strong>How a missing space exposed a search bug</strong></summary>

The first pass returned no results for `ChandkiaTextiles`. Removing spaces worked for exact names, but spelling correction compared one long word with separate registered words. A [regression test](tests/search.test.ts) reproduced the miss. A new fallback compares the complete joined name for a single word of at least eight characters and allows only one edit. The same check covers the former name `EverlienFoods`.

</details>

## Run locally

Use Node.js 24 and pnpm 11.25.0. The app needs no API key, database or separate backend.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL Vite prints. To check the production build, run `pnpm build` and then `pnpm preview`. The preview uses [localhost on port 4175](http://127.0.0.1:4175/).

## Verify it

```sh
pnpm test
pnpm build
pnpm e2e
pnpm bench
```

The Playwright tests use installed Google Chrome. They start the preview automatically if port 4175 is free. Set `SCREENSHOTS=1` before running `pnpm e2e` to refresh the README images.

### Local results

- 31 unit tests and 29 browser tests cover exact lookups, typed mistakes, all 40 state and status combinations, missing data, touch and keyboard interaction, paging, PDF downloads, comparison, mobile layouts, and automated accessibility checks.
- The [benchmark](tests/bench.ts) made 4,264 changed queries with fixed insertions, deletions, substitutions and adjacent swaps. Each original field value defines the set of expected CINs. Mean Recall@5 was 100%. None of ten negative examples returned records. The cases helped tune the matcher, so these scores cannot predict accuracy on unseen inputs.
- On a Core i5-12500H with Node 24.24.0, the 95th percentile was 1.82 ms over 4,278 warm search calls. A local Chrome run measured 24.9 ms at the 95th percentile over 50 edits including two animation frames. Hardware and browser load affect both numbers.

## Code map

| Location | Responsibility |
| --- | --- |
| [src/main.tsx](src/main.tsx) | React state, loading, keyboard shortcuts, search, results, clipboard and comparison |
| [src/data.ts](src/data.ts), [src/search.ts](src/search.ts) | Validation, scoring and filters |
| [src/components/Filters.tsx](src/components/Filters.tsx), [src/components/Pagination.tsx](src/components/Pagination.tsx) | Filter dialog, sorting and 20 results per page |
| [src/components/motion](src/components/motion), [src/lib](src/lib) | BeUI wheel picker, touch and tick sound helpers |
| [src/components/Wave.tsx](src/components/Wave.tsx), [src/components/Art.tsx](src/components/Art.tsx), [src/components/Guide.tsx](src/components/Guide.tsx), [src/styles](src/styles) | WebGL wave, SVG illustration, interactive guide and responsive glass styling |
| [src/reports](src/reports) | PDF download controls and report layout |
| [ai-chats](ai-chats) | Original Codex conversation in Markdown and its attached images |
| [tests](tests) | Unit tests, Chrome interaction checks and benchmark |
| [docs](docs) | Screenshots and the original [planning brief](docs/engineering-brief.md) |

The wave reacts to pointer movement and scrolling. It pauses offscreen and in hidden tabs. A static background works without WebGL. Reduced motion skips the animated search transition, staggered reveals and continuous wave movement. Manrope and Instrument Serif ship locally through Fontsource with their [font licenses](public/fonts).

## Limits

The [FileSure assignment CSV](https://careers.filesure.in/public/data/companies.csv) is a fixed fictional snapshot. There is no live registry or GST lookup. A GSTIN-shaped input gets guidance. Check the CIN before relying on a suggested match. Input beyond 120 trimmed characters gets a shortening hint. Filter selections use URL parameters. Search text, comparison selections and sort order reset on reload. The app sends no search terms to a server.

For a much larger directory, measure the scan cost first. A server-side index could return the same ranked records and explanations while keeping the UI unchanged.

<details>
<summary><strong>Deploy to GitHub Pages</strong></summary>

The [live site](https://pratikthisside.github.io/firmindex-glass/) uses GitHub Pages. Build with `pnpm build`. Publish only the contents of `dist/` to a static host. Relative Vite asset paths allow GitHub Pages to serve the app under a repository subpath. For branch-based Pages deployments use the root of a dedicated `gh-pages` branch for the built files and keep the source on `main`. A source push alone does not rebuild that branch. Keep documentation and AI exports out of the deployed site.

</details>
