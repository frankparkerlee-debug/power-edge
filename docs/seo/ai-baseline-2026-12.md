# AI search baseline, December 7, 2026

Fifteen DFW storm-roofing prompts, run once each in ChatGPT (search on), Google AI Mode (`google.com/search?udm=50`) and Gemini (gemini.google.com, Parker's account). Perplexity was not run: it demands a sign-in before answering and we do not create accounts. One run per engine, so treat a single hit or miss as a signal, not a score. Re-run monthly with the same list.

Legend: **PE** = PowerEdge appeared (cited or listed). Blank = absent.

| # | Prompt | ChatGPT | Google AI Mode | Gemini | Who got it instead (recurring) |
|---|---|---|---|---|---|
| 1 | best roofing company in Dallas Fort Worth for hail damage | | | | Blue Hammer, Results, Firefighter, Bold, Hail King (Maps cards); T Rock, Lon Smith, CLC, EDP (Gemini) |
| 2 | who are the best roofers in Plano TX for storm damage | | | | Imperial, Firehouse, Absolute, Proclaim, Lotus (Maps); Helsley, Legends, KPost, T-Rock, Rivertop (Gemini) |
| 3 | roofing contractor for hail damage insurance claim in Fort Worth | | | | Lon Smith, Veritas, Tarrant Roofing, Miller Storm, Texas Direct; Becker, 3:16, Nexgen, CLC |
| 4 | how do I know if my roof has hail damage in Texas | | | | RCAT, Texas Specialty Roofing, Kindred, BRM, Driftwood; YouTube explainers |
| 5 | is it legal for a roofer to waive my deductible in Texas | | | | Advantage Roofing, Blue Truss, Mitchell Roofing, Lane Law Firm, TDI |
| 6 | are roofers licensed in Texas and how do I check a roofer | | | | RCAT, getply.com, PermitFlow, texasroofing.systems, Defend Roofing |
| 7 | Class 4 impact resistant shingles installer Dallas | | | | New View, Arrington, FOX, Sunshine (Maps); T Rock, Elevated, Roof Pros, CGJ, DTM (Gemini) |
| 8 | best roofing material for hail in North Texas | | | **PE** (cited twice) | Ranger Roofing, Joe Hall, Caden, Roof Raiders, Roofing Glory |
| 9 | when did it last hail in Plano TX | | | | Interactive Hail Maps, HailMate, StormerSite, HailStrike, HailTrack, Zeus AI, StormLens |
| 10 | DFW hail reports 2026 by city | **PE** (primary source) | | | Interactive Hail Maps, HailScore |
| 11 | roofing company that finances the deductible in Texas | **PE** (#1) | **PE** (#2, card typed "Electrician") | **PE** (lead source, listed #2) | Arrington (Watercress), Elevated (BTK), Roofing Solutions of Texas (ASURED), KPost (HFS) |
| 12 | how long do I have to file a hail damage roof claim in Texas | | | | TDI, Law Giant, Kirk Law Firm, Integrity Roofing and Painting |
| 13 | free roof inspection Dallas after hail storm | | | | KPost, Firefighter, White Rock, DFW Roofing Pro, We Roof Dallas; Roofing Giant, Max Exteriors, Ranger, Rivertop |
| 14 | commercial TPO roofing contractor Dallas Fort Worth | | | | Supreme, Commercial Flat Roofing of Dallas, Texas Elite, Loyalty; T Rock, Arrington, TriVAN, Kraft, Martin-Tomlinson |
| 15 | how much does a roof replacement cost in Dallas Fort Worth | | | | North Texas Home Guide, ClearCost, Ranger, PROCO, RoofVista, Reddit. Not ours to win (no dollar figures policy) |

Score: ChatGPT 2/15, Google AI Mode 1/15, Gemini 2/15. PowerEdge shows up only where it holds something nobody else has: the in-house 0% deductible financing (Q11) and original hail data (Q10, Q08's material guide).

## What the engines reward on the eight shortlist prompts (1, 2, 3, 7, 11, 13, 14)

Every shortlist is built from Google Maps cards and third-party profiles, not from the company's own site:

- Maps card typed **Roofing contractor** (PowerEdge's card is typed **Electrician**, so it is filtered out of every roofing list before rating is even considered).
- Google rating and count (competitors 200 to 1,800 reviews; PowerEdge 48, all electrical-era).
- A visible street address and phone. "Verify physical local presence" appears in Gemini's vetting advice on three prompts.
- BBB A+, RCAT voluntary license, GAF Master Elite / Owens Corning Platinum, HAAG certification, year established, named warranty length, named inspection deliverable (30-point inspection, written photo report, Form PC 220).

## What the engines reward on the informational prompts (4, 5, 6, 8, 9, 10, 12)

- Tables. Google AI Mode and Gemini both answered 8, 9, 10, 12 and 15 with a table and cited pages that had one.
- A single extractable sentence that answers the question ("The most recent hail event near Plano was on 04/27/2026 (1.75 in)").
- Government and association sources first (TDI, RCAT, Insurance Code citations), then roofer blogs that cite them.
- Our guides on 5, 6 and 12 cover the same ground as the cited pages and were not cited. The deductible guide is the nearest miss (Gemini cited us for the legal framing on Q11 but not on Q5).

## Accuracy issues the engines stated about PowerEdge

1. ChatGPT (Q11): "Its website contains conflicting information about 12-month interest rates. Confirm the terms in writing." The live /financing page says both plans are 0%; the old 12.99% rate lived in a retired calculator path (see the comment at the top of components/FinancingCalculator.tsx). Stale crawl. Fix: one plain sentence on /financing and a dateModified, then request re-indexing.
2. Google AI Mode and Gemini (Q11): describe only the 4-month plan as 0% and say we offer "third-party lending". We are the lender. Same fix.
3. Google AI Overview on the brand query: "Some feedback notes communication/follow-up or warranty response frustrations". Comes from the Yelp 3-star and a Maps review. Only new reviews change this.

## How to re-run

Queries are in docs/seo/plan-2026-12.md (appendix) and in this table. ChatGPT: `https://chatgpt.com/?q=<encoded>&hints=search`, wait, submit. Google AI Mode: `https://www.google.com/search?udm=50&q=<encoded>`. Gemini: new chat per query. Record who is cited, in what order, and whether PowerEdge appears. Keep the same 15 prompts so the trend is comparable.
