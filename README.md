# DealFlow

**Track:** DealFlow  
**Team:** TS_Tech  
**Members:** Yatin Ghuriyani (Full-stack engineering, matching engine, UI/UX)

## What it does

DealFlow is a two-sided B2B matching platform for Indian MSMEs that turns plain-language business needs and spare production capacity into ranked, constraint-verified partner matches. Unlike static directories, DealFlow normalises Indian quantities and pricing, excludes impossible suppliers by hard constraints (region, certifications, minimum order, budget, and relevance), explains every score down to the values compared, and tracks introductions through a deal pipeline.

## Demo

- Live link or run instructions: Repository at `https://github.com/Yatin-Ghuriyani/DealFlow.git`. Deployable as a single Express + MongoDB service via `render.yaml` (`npm start` at `http://localhost:3000`). Use the top-bar **Demo guide** button to step through all 6 Sharma Foods steps and **Reset demo** between runs.
- Video (optional): Run live during HackNova judging.

## How to run

```bash
git clone https://github.com/Yatin-Ghuriyani/DealFlow.git
cd DealFlow
npm install
cp .env.example .env
# Start MongoDB locally (or set MONGODB_URI in .env to a MongoDB Atlas URI)
docker compose up -d
npm run seed
npm test
npm run eval
npm start
```

Open `http://localhost:3000` in your browser. On a fresh database, `npm start` automatically seeds all 134 synthetic companies (`c001–c008` starter records + 126 generated MSMEs) and baseline demo requests if the `companies` collection is empty.

Required environment variables (names only, no values):

- `MONGODB_URI`
- `PORT`
- `LLM_API_KEY` (optional — everything works deterministically with the rule-based engine without a key)
- `LLM_PROVIDER` (optional — `openai` or `anthropic`)
- `LLM_MODEL` (optional)
- `SESSION_SECRET` (optional)

### MongoDB Atlas Free Tier Setup (for Render / Cloud Deploy)

1. Create a free M0 cluster on MongoDB Atlas and add a database user.
2. In **Network Access**, allow access from your Render service (or `0.0.0.0/0` for demo evaluation).
3. Copy the SRV connection string into Render's `MONGODB_URI` environment variable (with database name `/dealflow`).
4. Deploy using the included `render.yaml` (`buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`).

## How it works

### Architecture

- **Frontend:** Full-page Vanilla HTML, CSS (`tokens.css`, `base.css`, `components.css`, `pages.css`), and ES modules (`public/js/`) with a History-API router, hand-drawn inline SVGs (`icons.js`), interactive Leaflet maps (`leaflet-src.esm.js` with OpenStreetMap tiles), and a dedicated `/login` company switcher.
- **Backend:** Single Node.js 20+ Express app (`server/index.js`) with Mongoose models (`Company`, `DealRequest`, `EvalRun`), Zod request validation, Helmet CSP, compression, and rate-limiting on LLM-backed endpoints.
- **Core Services (`server/services/`):**
  - `normalise.js`: Parses `20k`, `lakh`, `crore`, `kg <-> tonnes`, Indian rupee ranges (`Rs 2.5-4 per piece`), and per-vehicle fleet rates (`₹600–1,100/vehicle/month × 80 vehicles = ₹48,000–88,000/month`). Incomparable units return an explicit `"Could not verify"` note rather than silently passing.
  - `parser.js`: Splits plain-language text into `NEED` and `OFFER` clauses, extracts 60+ Indian cities and all states/UTs, quantities, budgets, MOQs, certifications, and source character spans with confidence dots (`Parsed by: rules`, or `rules + LLM` if `LLM_API_KEY` is configured).
  - `matcher.js`: Runs two-sided matching (`need -> offer` and `offer -> need`) in two stages:
    1. **5 Hard Exclusion Gates** (any failure sets `eligible = false` and populates the **"Why not?"** panel with exact compared values): Delivery region (`Pan India` or state match), Required certifications, Minimum order (`B.min_order <= A.quantity`), Budget overlap (offers without listed price pass with `"Price not listed"`), and Semantic relevance `>= 0.30`.
    2. **0–100 Weighted Score** for eligible matches:
       - **Semantic fit (40 pts):** ~40-category taxonomy match + synonym cluster overlap (`food-safe pouches` ↔ `flexible laminate`, `namkeen` ↔ `fried snacks`, `GPS tracking` ↔ `telematics`) + TF-IDF cosine similarity.
       - **Commercial fit (20 pts):** MOQ headroom + budget/price overlap ratio.
       - **Trust of partner (15 pts):** Derived from the 0–100 trust breakdown (`years_active` 25, `profile_completeness` 20, `certifications` 15, `registration_verified` 20, `response_rate` 20).
       - **Reciprocal fit (15 pts):** Awarded when the partner also holds a need/offer that passes all 5 hard gates in the reverse direction (`Two-way match` badge).
       - **Proximity (10 pts):** Same city (`10`), same state (`7`), neighbouring state (`4`), else `0`.
  - `intro.js`: Generates an editable `<120-word` introduction citing the top match reasons and normalised figures.

### Recorded Assumptions

- **Workspace root:** Project lives directly at the team folder (`TS_Tech/`), ready for `render.yaml` deployment from repo root or team directory.
- **Incomparable units:** When a supplier's MOQ unit dimension differs from a buyer's need unit dimension (e.g., `units` vs `tonnes`), DealFlow surfaces a visible `"Could not verify"` warning check instead of fabricating a conversion or silently passing.
- **Authentication:** Replaced with a dedicated `/login` company switcher (`Demo mode` session cookie) so judges can switch between Sharma Foods (`c001`), Malwa Crunch (`c004`), Narmada Flexipack (`c002`), Vindhya Logistics (`c005`), RouteGrid (`c006`), or any of the 134 MSMEs in one click.

## Demo scenario coverage

| Step in the track's demo scenario | Done | Notes |
|---|---|---|
| 1. Sharma Foods signs up with plain-language description | Yes | `/start?preset=sharma` highlights extracted spans and confidence dots |
| 2. System builds structured profile from free text | Yes | Extracts pouch need (20k/mo, MP, FSSAI, ₹2.5-4) and 8 tonnes/mo namkeen capacity |
| 3. Top pouch matches with scores & reasons | Yes | `/matches?direction=need` ranks Narmada Flexipack #1; Coastal Pack excluded with 3 reasons in "Why not?" |
| 4. Contract-manufacturing buyer for spare capacity | Yes | `/matches?direction=offer` shows Malwa Crunch #1 ("2 tonnes of your 8 tonnes") |
| 5. Connection request with editable generated intro | Yes | Modal drafts <120-word intro with match snapshot and character count |
| 6. Recipient sees request & match reasons | Yes | `/requests?box=in` as Malwa Crunch (`c004`) shows frozen match breakdown + Accept/Decline |

## Metric

- **Metric:** Constraint accuracy, Match Precision@5, Intake field extraction accuracy, and Median match latency
- **Result:** **100%** constraint accuracy (124/124 returned matches pass all hard constraints), **94.5%** Precision@5, **93.1%** intake extraction accuracy, **39.65 ms** median match latency across 134 companies
- **How we measured it:** Deterministic evaluation runner (`server/services/evaluation.js`, runnable via `npm run eval` and live at `/evaluation`) evaluated over 20 hand-labelled queries (`eval/queries.json`) and 20 plain-language MSME inputs (`eval/intake-samples.json`) on synthetic data.

## What is real and what is mocked

| Part | Real / Mocked | Notes |
|---|---|---|
| Intake parser, unit/money normaliser, two-sided matcher, hard exclusions | **Real** | Runs live over MongoDB company documents |
| Connection requests, frozen match snapshots, Kanban deal pipeline | **Real** | Persisted in MongoDB (`DealRequest` collection) |
| Live evaluation suite (`/evaluation` & `npm run eval`) | **Real** | Runs over the 20 queries & 20 intake samples in `eval/` |
| Company records (134 profiles) | **Synthetic** | 8 HackNova starter companies (`c001–c008`) + 126 seeded generator records |
| Authentication | **Mocked** | Session cookie company switcher ("Demo mode") |
| Registry verification & response rates | **Simulated / Synthetic** | Explicitly labelled in trust cards ("Illustrative signals, not a credit check") |
| Payments, invoices, plan upgrades & email delivery | **Mocked** | Marked in `/pricing` ("Payments are mocked") and `/about` |

## Data sources

| Source | Licence or terms | How we used it |
|---|---|---|
| `sample-data/dealflow/companies.json` (`c001–c008`) | HackNova 2026 repository synthetic starter data | Inserted verbatim as `c001–c008` (`source: "hacknova-starter"`) |
| `server/data/seed.js` deterministic generator | MIT (authored by team TS_Tech) | Generates 126 fictional Indian MSMEs across 16 industries & 13+ states (`source: "synthetic-generator"`) |

## Business model

- **Who pays:** Basic buying and constraint-checked supplier discovery are **free** (`₹0/mo`, 3 active needs, 3 requests/mo) so MSME buyers adopt without friction. Suppliers selling spare capacity and high-volume procurement teams subscribe to **Growth (`₹1,499/mo`)** or **Scale (`₹4,999/mo`)** for unlimited needs, real-time opportunity alerts, deal pipeline tracking, and API access.
- **Cold start (first 100 and 500 users):** Seed the first 500 MSMEs cluster-by-cluster via local industrial associations in **Pithampur, Mandideep, and Indore** (plus Vadodara and Pune), viral supplier-invite links embedded in every buyer RFQ, and a 6-month free verified badge for early cluster adopters.
- **Leakage prevention:** Companies stay on-platform after their first match because DealFlow hosts the deal pipeline (quote/PO milestones), ties verified trust reviews to closed deals, and sends automated repeat-order reminders for recurring consumables like pouches and BOPP film.

## Next steps

- Plug dense multilingual embeddings (Hindi/Hinglish/English) into `matcher.js`'s `setEmbeddingProvider` hook alongside the rule/taxonomy gate.
- Integrate authorised public GSTIN/Udyam verification APIs under official terms to replace simulated registry checks.
- Add WhatsApp Business notification webhooks for supplier RFQs and repeat-order reminders.
- Automate one-click supplier-invite onboarding links for out-of-network vendors.
