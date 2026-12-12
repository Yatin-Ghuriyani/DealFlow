# Requirements & Judging Traceability Matrix

This document maps every binding requirement from `01-dealflow.md` and every criterion from `JUDGING.md` to the exact implementation files and UI routes in DealFlow (`TS_Tech`).

## 1. Track 1 (`01-dealflow.md`) — Must-Have & Stretch Requirements

| Requirement | Where Satisfied (Backend / Core Logic) | Where Satisfied (Frontend / Pages) |
|---|---|---|
| **Company profile** (industry, location, size, offers, needs, MOQ, budget, regions served) | `server/models/Company.js`, `server/routes/companies.js`, `server/data/seed.js` | `/start` (`intake.js`), `/profile` (`profile.js`), `/company/:id` (`company.js`) |
| **User roles: Buyer, Seller, Collaborator** (one company holds offers + needs simultaneously) | `server/models/Company.js` (`offers[]` + `needs[]`), `server/services/matcher.js` | `/matches` (`matches.js` tabs: "For what you need" / "For what you offer") |
| **Structured intake from free text** (rule-based + optional LLM merge, confidence, source spans) | `server/services/parser.js`, `server/services/normalise.js`, `server/routes/intake.js` | `/start` (`intake.js` split view with underlined spans & editable chips) |
| **Two-sided matching & reciprocity bonus** (A need <-> B offer, plus B need <-> A offer) | `server/services/matcher.js` (`matchCompany`, `reciprocal_fit`) | `/matches` (`matches.js` "Two-way match" badge + reverse reason) |
| **Hard constraints EXCLUDE** (region, certification, min order/quantity, budget, relevance >= 0.30) | `server/services/matcher.js` (`evaluateNeedOfferPair`), `server/services/normalise.js` | `/matches` (`matches.js` "Why not?" excluded panel with exact failed values) |
| **Inspectable match explanation** (total score, 5-component breakdown, pass/fail checklist, semantic terms, Leaflet route map) | `server/services/matcher.js`, `server/routes/matches.js` | `/matches` (`matches.js` detail panel + Leaflet route map), `/requests` (`requests.js` snapshot) |
| **Filters** (location/state/city, industry, size band, budget, certifications, min trust, verified only) | `server/routes/matches.js`, `server/routes/companies.js` | `/matches` (`matches.js`), `/explore` (`explore.js`) |
| **Connection request with editable generated intro** | `server/services/intro.js`, `server/models/Request.js`, `server/routes/requests.js` | `/matches` (`matches.js` request modal), `/requests` (`requests.js`) |
| **Stretch: Trust score (0–100) with visible breakdown** | `server/services/trust.js`, `server/routes/meta.js` (`/api/trust/:id`) | `/company/:id` (`company.js`), `/matches` (`matches.js`), `/profile` (`profile.js`) |
| **Stretch: Opportunity feed** | `server/routes/matches.js` | `/dashboard` (`dashboard.js`) |
| **Stretch: Deal pipeline** (Requested -> In discussion -> Closed won/lost + timeline) | `server/models/Request.js`, `server/routes/meta.js` (`/api/pipeline/:id`), `server/routes/requests.js` | `/pipeline` (`pipeline.js` Kanban with drag-drop + keyboard move buttons) |
| **Stretch: Premium tier & business model** | `server/routes/meta.js` | `/pricing` (`pricing.js`), `/profile` (`profile.js` "Plan and usage") |
| **Demo scenario (Sharma Foods 6 steps)** | `server/data/seed.js`, `server/routes/meta.js` (`/api/demo/reset`), `server/tests/matcher.test.js` | Floating "Demo guide" (`ui.js`), `/start`, `/matches`, `/requests` |
| **Success metrics & evaluation** | `server/services/evaluation.js`, `server/models/EvalRun.js`, `eval/queries.json`, `eval/intake-samples.json` | `/evaluation` (`evaluation.js`), `/api/meta` |
| **Data ethics (synthetic only, no real contacts, mocked parts labelled)** | `server/data/seed.js`, `server/data/companies.starter.json` | `/login` (`login.js` account switcher), Footer "Demo data" badge (`ui.js`), `/about` (`about.js`), `/pricing` (`pricing.js`) |

## 2. Judging Criteria (`JUDGING.md`)

| Criterion (Weight) | How DealFlow Satisfies It | Live Proof Page / Endpoint |
|---|---|---|
| **Problem fit (25%)** | Solves MSME discovery beyond personal networks with need-to-capability matching, unit/money normalisation, two-way deals, and all 6 Sharma Foods demo steps live. | `/start`, `/matches`, `/requests`, `/judging` |
| **Working product (25%)** | Single deployable Express + MongoDB + Vanilla ES Module web app with 134 seeded companies, persistent requests/pipeline, and honest "Demo data" / mocked labels. | `/dashboard`, `/pipeline`, `/about`, `/api/health` |
| **Quality of the core logic (20%)** | Inspectable 5-gate hard exclusion + 5-component weighted scoring (0–100), ~40-category synonym taxonomy + TF-IDF cosine, unit/currency/per-vehicle normalisation, live evaluation suite (100% constraint accuracy, 94.5% P@5, 93.1% intake accuracy, 34.92 ms median). | `/evaluation`, `/matches` ("Why not?"), `npm test`, `npm run eval` |
| **Business viability (15%)** | Clear INR tiered SaaS pricing (Free ₹0 / Growth ₹1,499 / Scale ₹4,999), buyer-free monetisation, MSME cluster cold-start plan (Pithampur/Mandideep/Indore), pipeline leakage prevention. | `/pricing` |
| **Responsible use of data (10%)** | 100% synthetic data (`c001–c008` starter + 126 generated), zero real people/phones, `.example.invalid` only, business-attribute-only ranking, explicit real-vs-mocked table. | `/about`, `server/data/seed.js` |
| **Presentation (5%)** | Guided 6-step "Demo guide" drawer with "Take me there" jumps, "Reset demo", `/judging` trace matrix, and `/api/docs` + `/api/meta` live inspection. | `/judging`, `/api-docs`, `/api/meta`, Demo guide |
