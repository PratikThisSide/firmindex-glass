# FileSure company search

**Engineering brief for Codex · Planning only · 29 December 2026**

Build a search page that helps someone identify the right company even when they remember only part of its name, know its old name or mistype its number. The hardest case is a plausible wrong answer. A lawyer checking a contract needs to know which legal entity a result represents and why it appeared.

This document describes intended behaviour. It does not certify an implementation, a benchmark or a deployment. Read it in full before changing files.

## 1. Working agreement

1. Start in read-only planning mode. Inspect the repository, applicable project instructions, the assignment and the supplied data. If an early prototype exists, review what is reusable. Preserve the user's changes. Do not scaffold, install, write code, commit, publish or submit during planning.
2. Return the requested plan and wait for explicit implementation approval. Identify the smallest design that meets every employer requirement. Challenge suggestions that would make it less reliable or harder to explain.
3. After approval, work in small, testable steps. Explain major decisions in plain English. Show the actual query, expected result, observed problem, fix and retest when something goes wrong. Never stage mistakes for the recording.
4. Treat the employer's assignment as the requirements. Technology choices, extra features and internal performance goals below are recommendations. If they conflict, protect the required work first.
5. Keep private information, credentials and unrelated conversations out of the deployed app. Never generate, rewrite or silently trim an AI transcript. Leave submission to the applicant.

## 2. Employer requirements

- [Company list](https://careers.filesure.in/public/data/companies.csv) · [FileSure](https://www.filesure.in/) · [Send your work](https://careers.filesure.in/project/send)
- **Time budget** — about three hours. **Deadline** — Friday, 1 January 2027 at 11:59 pm IST.
- Target users include Indian CAs, lawyers and business owners. A first-time visitor should be able to use the page without instructions.
- The company list is fictional. Show a discreet “Sample data” label. Avoid claims of official verification, live coverage or a relationship with FileSure.
- Expect automated checks and human review. Use standard accessible controls, predictable state and real visible text. Do not detect reviewers or special-case test queries.

| Employer criterion | Points | Evidence to produce |
| --- | ---: | --- |
| AI steering | 35 | Original chats showing context, decisions, challenges, checks and corrections |
| System architecture | 20 | Search independent of UI, clear data flow, meaningful tests and documented trade-offs |
| Functionality | 20 | Working searches, accurate matching, distinct entities, combined filters and recovery |
| Presentation | 15 | Applicant demonstrates the live page and explains a real debugging example |
| Design | 10 | Clear type, spacing, colour, states and usable layouts at phone and laptop sizes |

### Definition of done for the product

| Required outcome | Acceptance check |
| --- | --- |
| Find by registered name, former name or number | Run lookups for every populated value and confirm the expected CIN is present |
| Handle spelling errors | Test insertions, deletions, substitutions and adjacent swaps on all three lookup types |
| Distinguish similar companies | Show each CIN separately, plus state, status, incorporation date and paid-up capital |
| Filter by state and status | Verify each filter and all combinations, including combinations with zero results |
| Explain no matches | Show a helpful reason when known, with an action that actually restores a usable state |
| Handle blank, incorrect and long input | Browse on blank, reject unusable input clearly, avoid slow or clipped UI |
| Work on laptop and phone | Test real interactions with mouse, keyboard and touch-sized controls |
| Open publicly | Test the production link signed out, including a refresh with active filters |

## 3. Source data and identity

Use the supplied CSV unchanged. Keep a local copy under `public/data/companies.csv` after implementation is authorised. Load it once per page from the same origin, using a base-aware URL. A runtime dependency on the careers website could fail during review.

Observed source snapshot, SHA-256:

```text
fad7d590ec092e0fd3c67a2cd499b39f7e7a84906cfc5357fde6277b1a572e09
```

Recompute these facts before implementation. If a newer official file differs, report the differences and update the expectations with evidence. Do not alter data to fit tests.

| Field | Meaning and handling |
| --- | --- |
| `company_number` | Unique CIN string. Preserve every character. Use for keys, selection, bookmarks and joins. |
| `name` | Original registered name. Preserve spelling and punctuation for display. |
| `old_name` | Optional former name. Convert blank to null internally. Never index a placeholder. |
| `state` | Registered state. Derive filter choices from the data. |
| `incorporated` | ISO calendar date. Avoid time-zone shifts. Display as 04 Nov 2018. |
| `status` | Original status label. Use exact equality for filters. |
| `paid_up_capital_inr` | Whole rupees. Sort numerically. Format with Indian grouping. This is not revenue or valuation. |

**Snapshot findings**

- 600 rows and 600 unique CINs, but only 424 distinct current names. Some current names appear five times.
- 90 populated former names, 86 distinct former names and 510 blank former names.
- 29 distinct former names are also current names elsewhere, using literal string equality. Normalisation can introduce further collisions.
- 10 states. Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85.
- No GSTIN, directors, addresses, telephone numbers, financial statements or official documents are included.

Use a CSV parser that can handle a BOM, quotes, embedded commas, CRLF and blank lines. Validate headers, required fields, number uniqueness, real dates and nonnegative safe integer amounts. Show a recoverable error for missing or corrupt data. Never quietly discard duplicate legal names or silently publish a partial directory. Keep raw values separate from derived search keys.

### Reference cases from the actual file

| Query | Expected evidence |
| --- | --- |
| `Chandika Textiles` | Five distinct current-name matches, including two with “India” |
| `Chandika Textiles Private Limited` | Three exact current matches before less exact variants. See table below. |
| `Manthan Logistics Private Limited` | All five exact current entities survive |
| `Everline Foods Pvt Ltd` | Quillon Agro India Private Limited, CIN `U91543WB1991PTC100411`, with the former name visible |
| `Harbourly Electricals Private Limited` | Current company `U78609RJ2019PTC145210` and former-name match `U16488TG1997PTC100685` for Manthan Logistics Private Limited. Show both. |
| `Chandika Textiles` + Karnataka + Active | One entity, `U48131KA2018PTC181652` |
| Same query + Karnataka + Strike Off | No matches. Offer to clear the filters without deleting the query. |

Three exact Chandika Textiles Private Limited records:

| CIN | State | Status | Incorporated | Paid-up capital |
| --- | --- | --- | --- | ---: |
| U63241UP2023PTC100000 | Uttar Pradesh | Strike Off | 22 Jul 2023 | ₹1,42,00,000 |
| U64234WB1998PTC181515 | West Bengal | Active | 04 Jan 1998 | ₹42,00,000 |
| U48131KA2018PTC181652 | Karnataka | Active | 04 Nov 2018 | ₹4,53,00,000 |

## 4. Search contract

### From typing to results

1. Keep the original text in the input. Use a separate normalised value for matching. Whitespace-only means browse. Apply a reasonable raw length guard before expensive work. Proposed maximum search length is 120 characters after trimming. Explain the limit, preserve the input for editing and do not truncate silently.
2. Normalise Unicode, case, punctuation and repeated spaces. Expand standalone “Pvt” and “Ltd” consistently on both sides. Retain legal suffixes for exact ranking. Keep secondary keys for joined words and meaningful terms. Preserve “India” and distinguish Limited from Private Limited.
3. Decide whether the input resembles a CIN, an unsupported identifier or a name. A digit alone within a word is insufficient evidence of a CIN. Use the structure of the whole input. Keep an alternative lookup path when ambiguous.
4. Retrieve candidates from current names, former names and CIN keys. Keep one record per CIN and the strongest match evidence. Store lists of CINs for repeated names.
5. Score evidence, apply state AND status, then order and paginate. Keep the unfiltered match count for recovery messages. Reset to page one on query, filter or sort changes. Never filter only the visible page.
6. Return matches with a reason and the actual field that matched. Keep display formatting outside the search engine.

### Suggested ordering

1. Exact CIN. Return the identified company without approximate distractions.
2. Exact registered name, then exact former name.
3. Equivalent punctuation, case and legal abbreviations.
4. Clear prefix, phrase and complete meaningful token coverage.
5. Partial matches and close spelling suggestions.

Within a tier prefer fewer edits, more matching meaningful terms, fewer extra terms and the original word order. Break ties consistently by registered name and CIN. An exact former name should beat a weak current-name match. Explicit user sorting must be reversible via “Best match”. Avoid invented accuracy percentages.

### Fuzzy search policy

- Compare bounded edit distance with a small library such as Fuse.js or MiniSearch. Recommend one approach after testing actual examples. A bounded Damerau-style algorithm can handle adjacent swaps. Document the precise variant used.
- Start with exact and prefix matching for very short terms. Try one edit for medium words and up to two for longer words. Tune against a labelled query set. Avoid accepting an unrelated company simply because “Private Limited” matches.
- Handle reordered tokens, omitted spaces and common abbreviations. Match each significant token to a suitable term. Penalise extra words when the user supplied a complete name.
- For a partial CIN allow exact prefixes and useful fragments, including registration-number suffixes. Keep short numeric searches conservative. Prefer exact CIN lookup over any guess.
- For a near-complete mistyped CIN, suggest close records only when evidence is strong. Label each “Possible CIN match”, show the actual number and ask the user to verify it. Never change the query automatically or imply the two numbers identify the same business.
- Show “Formerly …” or “Matched old name …” on an alias hit. For a fuzzy former-name match, explain both facts. Highlight matched text safely only if the mapping to the displayed name is reliable.

### GSTIN observation from the applicant

The applicant tried a family-owned sole proprietorship's GSTIN on FileSure and got no results. Other sites returned the business for the same number. This is one observation. The cause is unknown. Do not claim that FileSure excludes all sole proprietorships or that the GSTIN was invalid. Keep the family story and any actual GST number out of public product copy.

The supplied file has no GSTIN field. Recognise a complete GSTIN-like pattern conservatively after trimming and uppercasing. A shape check is not verification. Do not misclassify a 15-character CIN prefix or ordinary company name. Use synthetic fixtures only.

> This looks like a GST number. This list doesn’t include GST details. Try the company’s current name, old name or CIN.

Offer “Clear search” and return focus to the field. Keep unsupported identifiers out of URLs, logs, analytics and browser storage. No external GST requests, fake registration checks or personal data collection. Additional PAN or LLPIN detection is outside the core scope.

A future authorised GST source would need its own adapter and identifiers. Model multiple registrations per business, source dates, provenance and uncertain links. Avoid joining entities by name alone or assuming every business has a CIN.

## 5. Interface and behaviour

**Example journey** — A CA knows a supplier by its former name. They enter “Everlien Foods Pvt Ltd”, see the current name and the old name together, check the state, then copy the CIN. Every screen should help them complete that task.

### Layout

- Keep the header compact, with the page identity and a sample-data marker. Start with a visible search label and an input such as “Company name, old name or CIN”. Put results within the first screen on a laptop. No oversized marketing area.
- Use a native search field, clear action, keyboard submission and immediate updates. Make state and status visible, labelled and usable without a mouse. Include “All states” and “All statuses”. Display the current result count and a clear reset control.
- Desktop results should use a semantic table or equivalent labelled structure. Give most space to the full company name, old name when relevant and selectable CIN. Then show state, written status, incorporation date and paid-up capital. Keep numbers aligned. Avoid shortening CINs.
- Phone results should use readable stacked rows. Move filters to a second line or sheet with a visible active count. Keep the state, status and CIN visible without opening another screen. Allow long names to wrap. Offer full filter values even on a 320px screen.
- If a detail drawer is added, show the seven original fields, exact amount and a copy-CIN button. Restore focus and scroll position on close. Show success only when copying succeeds. Offer manual selection if blocked.
- Use restrained navy text, a deep teal primary action and a neutral background. Suggested starting colours are #102A43, #00796B and #F7F9FC. Verify contrast. Prefer a locally available readable sans-serif, monospace CINs, 16px search input, consistent 8px spacing and modest borders. Avoid copied branding, fake trust badges and unnecessary decoration.
- Use written statuses with colour as a secondary cue. Ensure keyboard focus, accessible labels, logical tab order, reduced motion, 200% zoom and touch targets around 44px. Announce result counts politely without repeatedly reading the whole list.

### State behaviour

| Situation | Expected response |
| --- | --- |
| Loading | Indicate that the list is loading. Avoid flashing a false empty result. |
| Blank query | Browse all records within current filters. Use stable ordering and pagination. |
| Only punctuation or non-searchable text | Explain what to enter. Avoid treating it as a blank search. |
| Likely misspelling | Show close matches with the reason. Leave the typed text unchanged. |
| Filters hide valid matches | Show how many matches exist outside the filters and offer “Clear filters”. |
| No reliable candidates | Suggest fewer words, another spelling, the old name or CIN. Provide a reset. |
| Unsupported GSTIN | Explain the data limitation as described above. |
| Oversized paste | Give an inline length hint and an easy way to clear. Avoid rendering the entire pasted text in a message. |
| Load or parse failure | Show a distinct error with Retry. Never report “0 companies” for a failed dataset. |
| No saved records | Explain how to save one and offer a return to all companies. Only needed if bookmarks ship. |

### Feature budget

| Priority | Feature | Why it earns its place |
| --- | --- | --- |
| Required | Search, ranking, all filters, identifying fields, error recovery, responsive layout | Directly answers the brief |
| High | Former-name match explanation, CIN warning, GSTIN guidance, copy CIN | Builds trust and addresses the applicant's experience |
| High | Comparison of two or three companies | Directly helps with name collisions. Use CIN as the selection key, highlight differing values and allow removal. |
| Medium | Shareable searches, sorting, keyboard shortcut | Helps repeated research. Validate URL state, handle Back and Forward and use replaceState while typing. Avoid raw unsupported identifiers. |
| Optional | Local bookmarks, filtered CSV download | Add only after core checks pass. Save only CINs, handle unavailable storage, export every filtered record across pages and protect spreadsheet users from formula injection. |
| Excluded | Login, dashboard, AI chatbot, real GST integration, invented records, risk scores, paid dependencies | Adds friction or suggests unsupported capabilities |

If time is short, cut optional features first. A broken comparison panel is worse than a reliable table. Never leave buttons that do nothing.

## 6. Engineering plan

**Recommended baseline** — React, strict TypeScript, Vite and a tested CSV parser. Use plain CSS or Tailwind with a small set of design tokens. Prefer native controls. Use Radix only for complex accessible interactions if justified. Avoid two styling systems. Existing clean vanilla JS is a viable option if the review finds a framework migration unnecessary.

For 600 rows a single local load and in-memory search keep interactions fast and avoid backend availability issues. Precompute normalised keys. Consider a CIN map and arrays for name matches. Measure before adding workers, caching layers or specialised indexes. No database or external inference service is needed.

| Responsibility | Suggested location | Boundary |
| --- | --- | --- |
| Raw data | `public/data/companies.csv` | Original bytes |
| Load and validate | `src/data/companies.ts` | Fetch, parse, validate and report failures |
| Domain model | `src/types.ts` | Company, SearchRequest, MatchEvidence, SearchResult |
| Search logic | `src/search/` | Normalisation, intent, distance, matching, ranking and filters. Pure testable functions. |
| Page state | `src/useCompanySearch.ts` | Query, filters, sort, pagination and optional URL state |
| Interface | `src/components/` | Search controls, results, feedback and optional comparison |
| Formatting | `src/format.ts` | Indian currency, dates and display helpers |
| Tests | `src/search/*.test.ts` and `tests/` | Unit, integration, browser and benchmark fixtures |
| Evidence | `docs/` and `ai-chats/` | Decisions, verified results and authentic exports outside public assets |

Use the fewest files needed to keep these responsibilities clear. The search interface should accept query, state, status, sort and page, and return rows, evidence, filtered total and pre-filter total. Keep UI-specific state out of ranking. Derive counts and visible rows from one source of truth.

For millions of records the same request and result contract could sit behind a server. Move retrieval, indexing and pagination there, add cancellation of stale requests, and benchmark exact identifier and full-text indexes separately. Mention this path in the documentation without building it now.

### Safety and maintenance

- Treat all input, CSV cells and URL parameters as untrusted text. Use safe text rendering, avoid raw HTML insertion and avoid building regexes from user input.
- Limit work for extreme strings. Never send queries to analytics. Keep secrets, chat exports, local files and tokens out of the production build. Publish only the static build directory.
- Use pinned dependencies and a lockfile. Choose maintained packages that earn their cost. Document the runtime version and reproducible commands actually supported by the repository.
- Prefer Vitest for pure functions, Testing Library for component behaviour and Playwright for critical browser journeys. A smaller equivalent test setup is acceptable. CI should run reproducible checks without secrets.

## 7. Verification plan

### Search fixtures

| Input | Expected behaviour |
| --- | --- |
| `  cHaNdIkA   tEXtiles  ` | Same current matches as the clean query |
| `Chandkia Textiles Pvt Ltd` | The three closer names rank ahead of the variants with “India” |
| `Chand1ka Textiles` | Search as a misspelled name despite the digit |
| `ChandikaTextiles`, `Textiles Chandika` | Relevant Chandika Textiles companies remain discoverable |
| `Everlien Foods Pvt Ltd` | Show Quillon Agro India Private Limited and its matched former name |
| `u63241 up 2023 ptc 100000` | Exactly the registered CIN after harmless formatting cleanup |
| `U63241UP2023PTC100001` | Suggest the nearby ending 100000 with an explicit warning, assuming the input has no exact record |
| `181652` | Include U48131KA2018PTC181652 |
| `zzzzzzzz`, `!!!`, 5,000 characters | Helpful distinct states and no crashes |
| Synthetic GSTIN-shaped input | Unsupported-search message and no external lookup |

The initial exploration exposed two concrete regression risks. Treating every digit as a CIN signal lost “Chand1ka Textiles”. Sorting tied fuzzy scores alphabetically placed variants with the extra word “India” first for a misspelled full name. Reproduce these on the chosen implementation and preserve tests. Describe the actual history accurately if the new version behaves differently.

### Repeatable checks

1. Verify all 600 exact CIN lookups return the right single company. For all 600 registered names and 90 populated old names assert membership by CIN over the complete result set. Report rows tested and distinct queries separately.
2. Use an independent expected set for each state and status combination. Check all pages for missing or repeated CINs. Test filter resets on the last page and sort dates and capital numerically.
3. Build a fixed, labelled typo set before tuning. Include different name lengths, former names, collisions, edits at different positions and invalid identifiers. Keep some fixtures for a final holdout. Generate expected IDs independently of the search engine.
4. For each query calculate Recall@5 as the number of relevant CINs in the top five divided by all relevant CINs. Report the average and flag queries with more than five relevant records. Also report the share with at least one correct result in the top five. For labelled negatives report the fraction that returned any result. Review failure examples alongside the totals.
5. Measure search-only latency separately from browser rendering after warm-up. Record device, runtime, query count and p95. Aim for under 50 ms p95 locally and at least 95% mean Recall@5 on the defined typo set. These are internal goals, not employer thresholds. Never invent measurements.
6. Test at 320, 375, 430, 768, 1024 and 1440px. Check long names, full filter values, keyboard navigation, focus after dialogs, status readability, 200% zoom and page overflow. Test unavailable storage and a missing CSV. Run accessibility and performance audits where available. Record skipped checks.
7. Test the actual production build. Check fresh load, hard refresh, query links, CSV fetch, signed-out access, phone layout, console and network failures. Confirm that only intended public assets are served.

## 8. Execution plan after approval

| Minutes | Work | Exit condition |
| --- | --- | --- |
| 0–15 | Inspect assignment, data and existing files | Confirm constraints and examples |
| 15–30 | Agree on search behaviour and layout | Approve architecture and priorities |
| 30–65 | Build parser, matching and regression tests | Exact, old-name, typo and collision examples pass |
| 65–105 | Implement search UI, filters, feedback and responsive results | Required workflows work end to end |
| 105–130 | Improve usability and add the best feasible extra | Complete one useful feature before starting another |
| 130–155 | Run browser, accuracy and accessibility checks | Fix highest-impact failures and retest |
| 155–170 | Document, package and deploy when authorised | Reproducible build and working public link |
| 170–180 | Verify submission materials and links | List outstanding applicant actions honestly |

Reserve separate time for the applicant to record and review their video. Time-box extras if the core takes longer. Do not skip checks to claim completion.

## 9. Repository and submission checklist

Before release, keep this planning brief in `docs/engineering-brief.md` and create a concise root README describing what actually shipped. Include live URL, setup, tests, build, deployment, architecture, ranking examples, limitations and measured results. Do not claim a proposed feature was delivered.

- [ ] Public live link opens without signing in. Check from a private window.
- [ ] Public GitHub repository contains all source code, data, tests, lockfile and setup instructions. Verify a clean checkout. Review files for secrets and personal information before publishing.
- [ ] Preserve every AI conversation used for this task. For ChatGPT or Claude.ai provide share links **and** original Markdown exports from a chat-export browser extension. For Codex, Cursor or other editors export the original chat history too. Put each export under `ai-chats/` in the repository. Verify the applicant's own messages are present in full. PDFs, screenshots and AI reconstructions do not count.
- [ ] This planning conversation also contains earlier application discussion. Review privacy before public sharing. If an unedited export exposes unrelated private information, ask FileSure how to handle it before making it public. Never silently alter an export.
- [ ] Applicant records their own screen and camera walkthrough, about five minutes, no more than ten. Cover use, one query from input to result, possible failures, checks, decisions, AI steering, one real mistake and the fix. Use a few personal notes only. Do not ask AI to write a script.
- [ ] Check chat links, readable Markdown and video access. FileSure requires both the chats and video for review.
- [ ] Applicant submits through [Send your work](https://careers.filesure.in/project/send) before the stated deadline.
- [ ] Prepare for the 30-minute live change round. Know where to adjust ranking, filters and displayed fields and how to rerun relevant tests.

## 10. What Codex should return first

Respond with a read-only assessment, dataset findings, source limitations, prioritised scope, architecture options and recommendation, desktop and phone wireframe descriptions, ranking and tie examples, test matrix, time budget, likely failure modes and any decisions requiring the applicant's input. Map each employer requirement to an implementation step and a verification method. Explain trade-offs in simple English. Stop and wait for approval.

