# CSIR Institutional Platform: All Five Priority Technologies

A paperless, multi-institute operations platform for CSIR covering all five priority technologies identified for moving from traditional to digital operations:

- **#1 Institutional ERP** — fund requisitions, procurement, fixed assets, budgeting, HR/leave, project closure
- **#2 Laboratory Information Management System (LIMS)** — sample tracking, test results, quality review, certificate issuance, equipment calibration
- **#3 Research, Grants & IP / Technology-Transfer Platform** — grant proposal drafting and endorsement, consortium partner tracking, award-to-project conversion, invention disclosure, IP filing status, licensing, and a public investor-facing innovation catalog
- **#4 Digital Extension & Advisory Services** — published advisory bulletins and a farmer/industry query-and-diagnosis ticket system, both reachable without a login
- **#5 Institutional Knowledge Repository + Environmental Monitoring** — a searchable public/internal document repository (reports, publications, theses, datasets) and an environmental monitoring layer (water/soil/forest/weather stations) with a device API key ready for real IoT sensors

**Fund Requisition:** Project Lead → Director → Administration → Accountant, who then routes the request by purpose to Procurement, Accountable Imprest, Payroll, Audit, or straight to Cashier — see §2.4 for the full route map
**Procurement (Purchase Orders):** Project Lead/Registry → Director → Accountant → Cashier → vendor paid → goods received → (equipment auto-added to asset register)
**Retirement:** Project Lead → Director → Accountant → Auditor → expenditure cleared
**Closure:** Project Lead uploads final report → Director → Accountant → Auditor → Registry → HR → project closed
**Leave:** Staff member → HR → approved/rejected
**Sample testing:** Registry logs sample → Lab Analyst enters results → Quality Manager reviews → certificate of analysis (PDF) issued
**Grant proposal:** Project Lead drafts → Director endorses → submitted to funder → outcome recorded → awarded proposal converts into a live project
**Technology transfer:** Staff discloses an innovation → Registry manages filing status → licensed to industry, or listed on the public catalog while available
**Farmer advisory:** Extension Officer publishes a bulletin → farmer asks a question with a photo (no login) → Extension Officer answers → farmer checks the reply with a reference number (no login)
**Knowledge repository:** Staff deposits a report/publication/dataset → Information Officer promotes it to public → searchable at `/repository`
**Environmental monitoring:** Registry registers a field station → staff log manual readings, or a device pushes readings via API key → publicly viewable at `/monitoring`

Every step is timestamped, attributed to a named staff member, and visible to the requester in real time — no more chasing paper across offices, no more loose lab logbooks, no more untracked patent filings, no more one-off phone calls that never get logged, and no more decades of research trapped in individual laptops.

---

## 1. What's included

- **Backend** (`/backend`) — Node.js + Express API, SQLite database (`better-sqlite3`), JWT authentication, role-based + **institute-scoped** access control, real PDF certificate generation (`pdfkit`), file uploads, rate limiting and security headers (helmet).
- **Frontend** (`/frontend`) — React (Vite) single-page app with a role-aware dashboard and panels for **Project Lead, Director, Accountant, Cashier, Auditor, Registry, HR, Lab Analyst, Quality Manager**, plus a council-wide **Admin** role.

This is a genuine multi-institute platform: CSIR-IIR, Water Research Institute, or any of the other 11 institutes can all run on the same deployment without seeing each other's data. Admin accounts (Director-General's office / platform IT) are the only ones with cross-institute visibility.

**Public pages (no login required):**
- `/catalog` — investor-facing innovation & IP catalog
- `/advisories` — farmer/industry advisory bulletin board
- `/ask` — submit a question, with an optional photo
- `/check-status` — retrieve a reply using a reference number
- `/repository` — searchable public knowledge repository
- `/monitoring` — environmental monitoring transparency view

---

## 2. Modules

### 2.1 Fund requisition routing

Every fund request starts the same way — **Project Lead → Director → Administration → Accountant** — but at that first Accountant checkpoint, the Accountant chooses where it goes next based on the purpose of the request. This is a deliberate branch point, not a fixed chain: the same Accountant screen presents five options, and each leads down a different, fully-defined path back to a conclusion.

| Route | Full path from that point |
|---|---|
| **Direct to Cashier** | Accountant → Cashier |
| **Procurement** | Accountant → Procurement → Accountant → Director → Administration → Accountant → Cashier |
| **Accountable Imprest** | Accountant → Accountable Imprest Officer → Accountant → Cashier |
| **Payroll** | Accountant → Payroll Officer → Accountant → Administration → Head Office *(ends here — no Cashier disbursement)* |
| **Audit** | Accountant → Audit → Accountant → Cashier |

"Head Office" is served by the platform's council-wide Admin role, consistent with how that role already represents Director-General's-office-level authority elsewhere in the system. Every stage in every route — including repeated visits to Accountant, Director, or Administration within the Procurement and Payroll routes — is individually timestamped and attributed in the approval trail, so a request that loops back through the same office twice shows both actions distinctly, not merged into one.

The four new offices this introduces — **Administration, Procurement, Accountable Imprest, Payroll** — are institute-scoped roles like every other role on the platform: an Administration Officer at CSIR-IIR only ever sees CSIR-IIR's requests.

| Module | Covers |
|---|---|
| **Projects & Budgets** | Project registration, category-level budget lines, planned-vs-actual variance |
| **Fund Requisitions** | Director → Administration → Accountant, who routes by purpose to Procurement, Accountable Imprest, Payroll, Audit, or straight to Cashier — see §2.1 |
| **Procurement** | Vendor registry, purchase orders (same trusted 3-stage chain), vendor payment, goods receipt |
| **Fixed Assets** | Auto-created from received capital-equipment purchase orders; manual registration for donations/legacy equipment; status tracking |
| **Equipment Calibration** | Any asset can be flagged "lab equipment" with a calibration interval; logging a calibration rolls the next-due date forward; a dashboard alert surfaces anything due within 30 days |
| **Retirements** | Expenditure accounting with receipt uploads, cleared by Director → Accountant → Auditor |
| **Project Closure** | Final report upload, blocked until all requisitions/purchase orders are settled and retired, five-stage sign-off |
| **HR** | Staff account creation/deactivation, HR-issued password resets, leave requests and approval |
| **Financial Reports** | GIFMIS-reconciliation CSV export (does not push to GIFMIS directly — see §6) |
| **Clients** | Lab client registry (internal CSIR projects or external customers) |
| **Samples & Testing** | Sample registration, multiple test requests per sample, each assignable to a Lab Analyst |
| **Certificates of Analysis** | Auto-generated PDF once every test on a sample is reviewed and approved, numbered per institute per year |
| **Grant Proposals** | Draft → Director endorsement → submission tracking → funder outcome → one-click conversion of an awarded proposal into a live ERP project |
| **Consortium Partners** | Multi-institution/multi-country partner tracking per proposal (name, type, country, role) |
| **Innovations & IP** | Invention disclosure by any staff member, filing status progression (not filed → filed → granted), jurisdiction and filing number tracking |
| **Licensing** | Licensee, license type (exclusive/non-exclusive/option), royalty terms, tied to an innovation |
| **Public Innovation Catalog** | `/catalog` — no login required. Lists every innovation currently flagged "available for licensing" across all institutes, for investors and industry partners to browse |
| **Advisory Bulletins** | Extension Officers publish crop/livestock/soil/weather/pest/market advisories; `/advisories` — no login required — is the public bulletin board |
| **Farmer & Industry Queries** | `/ask` (no login) lets anyone submit a question with an optional photo; Extension Officers triage, assign, and respond from inside the platform; `/check-status` (no login) lets the asker retrieve the reply using a reference number — the exact pattern an SMS/USSD/WhatsApp gateway would use |
| **Knowledge Repository** | Any staff member deposits reports, publications, theses, or datasets (with file upload); starts "internal"; an Information Officer promotes items to "public" |
| **Public Repository Search** | `/repository` — no login required. Full-text search across title/author/abstract/keywords, filterable by type and institute, with direct file download for public items |
| **Environmental Monitoring** | Registry/Information Officer register field stations (water quality, weather, soil, forest cover, air quality); staff log manual readings, or a real IoT sensor can push readings automatically via a per-institute device API key |
| **Public Monitoring View** | `/monitoring` — no login required. Shows every active station's latest readings across all institutes, for public transparency |

## 3. How the roles map to the workflow

| Role | What they do on the platform |
|---|---|
| **Project Lead** | Files fund requests, purchase orders and retirements against their own projects; uploads the final report to start closure; requests leave. |
| **Director** | First approval on fund requests (and again mid-chain on the Procurement route); first approval on purchase orders, retirements, and closures for projects they oversee. |
| **Accountant** | Second approval on fund requests, where they also choose the routing (Procurement / Imprest / Payroll / Audit / direct); reappears mid-chain on every non-direct route; second approval on purchase orders, retirements, and closures; manages the vendor register; runs GIFMIS export reports. |
| **Administration Officer** | Institute-level Administration office; approves every fund request early in its journey, and again on the Procurement and Payroll routes. |
| **Procurement Officer** | Handles fund requests routed for goods/services sourcing before they return to the Accountant. |
| **Accountable Imprest Officer** | Handles fund requests routed as retirable cash advances. |
| **Payroll Officer** | Handles staff-related fund requests, which conclude at Head Office rather than the Cashier. |
| **Cashier** | Final approval + payment on requisitions and purchase orders. |
| **Auditor** | Reviews and clears retirements; signs off on closures; read-only oversight of everything, including assets and samples. |
| **Registry** | Logs projects, manages vendors and lab clients, raises purchase orders, registers samples and test requests, confirms goods receipt, fourth sign-off on closure. |
| **HR** | Creates/deactivates staff accounts, issues password resets, approves leave, final sign-off on closure, views the asset register. |
| **Lab Analyst** | Receives assigned tests, enters results, submits for review; can log equipment calibration. |
| **Quality Manager** | Reviews submitted test results (ISO 17025-style technical sign-off), issues the final certificate of analysis. |
| **Admin** | Council/DG-office level — full cross-institute visibility, creates new institutes, technical administration. |
| **Extension Officer** | Publishes and unpublishes advisory bulletins; triages, assigns, and answers farmer/industry queries submitted through the public site. |
| **Information Officer** | Curates the knowledge repository (promotes deposited items to public), registers environmental monitoring stations, holds ISTI's real-world mandate on the platform. |

All roles that can act as a Project Lead's own account can also **draft grant proposals** and **disclose innovations** — these aren't gated to a single role, since research output comes from whoever's doing the research.

---

## 4. Local setup (development)

Requires Node.js 18+.

```bash
# Backend
cd backend
cp .env.example .env        # edit JWT_SECRET before going live
npm install
npm run seed                 # creates 2 demo institutes (IIR, WRI) + one account per role in each
npm run dev                  # http://localhost:4000

# Frontend (separate terminal)
cd frontend
npm install
npm run dev                  # http://localhost:5173, proxies /api to the backend
```

### Starter accounts (from `npm run seed`)

Every account uses the temporary password `ChangeMe123!` and is **forced to set a new password on first login**. Emails follow `role@{iir|wri}.csir.gov.gh`, e.g. `director@iir.csir.gov.gh`, `analyst@wri.csir.gov.gh`, `quality@iir.csir.gov.gh`. A council-wide `admin@csir.gov.gh` account is also created.

Going forward, new staff accounts are created from the **Staff** panel by an HR (own institute only) or Admin (any institute) user. To onboard a 3rd, 4th... 13th institute, an Admin adds it via `POST /api/institutes`, then creates that institute's first HR/Registry account to bootstrap it.

---

## 5. LIMS workflow in practice

1. **Registry** (or Lab Analyst/Quality Manager) registers a **client** — internal (another CSIR project) or external (a paying customer).
2. **Registry** logs a **sample** against that client, with a matrix (water, soil, food, alloy, etc.) and optional link to a project.
3. **Registry** (or the analyst themselves) adds one or more **test requests** to the sample, assigning each to a **Lab Analyst**. The sample status moves to `in_testing`.
4. The **Lab Analyst** enters parameter/value/unit results for their assigned test and submits for review. They can save a draft first without submitting.
5. The **Quality Manager** reviews each submitted test — approve (moves to `reviewed`) or send back for correction. Once every test on the sample is reviewed, the sample status becomes `completed`.
6. The **Quality Manager** issues the **certificate of analysis** — this generates a real PDF (via `pdfkit`, no external service needed) with a unique certificate number, all results, and the authorizing officer's name, and marks the sample `certified`.

Equipment calibration is deliberately built on top of the existing asset register rather than a separate table: any asset can be flagged "lab equipment" with a calibration interval, and logging a calibration event rolls the next-due date forward automatically. A dashboard banner on the Assets page surfaces anything due within 30 days.

---

## 6. Research, Grants & IP workflow in practice

**Grant proposals:**
1. A **Project Lead** drafts a proposal (title, target funder, amount, call reference, deadline) and adds consortium partners (name, type, country, role) — useful for exactly the kind of multi-country consortium bids CSIR runs (e.g. an SGCI bid with partners in Kenya and Rwanda).
2. They submit it for **Director** endorsement — a single-stage approval, since proposals are drafted collaboratively and don't need the full multi-office chain that money movement does.
3. Once endorsed, the Project Lead marks it "submitted to funder" and later records the outcome: awarded, not funded, or withdrawn.
4. If **awarded**, **Registry or Admin** converts it directly into a live ERP project — no re-typing the title, funder, or lead; it's the same record, just promoted.

**Technology transfer:**
1. Any staff member can **disclose an innovation** — patent, utility model, trademark, copyright, trade secret, or general know-how — with a description and inventor names, optionally linked to the project it came from.
2. **Registry** tracks it through filing status (not filed → filed → granted) with filing number, jurisdiction, and grant date.
3. When Registry marks something **"available for licensing,"** it automatically appears on the **public catalog at `/catalog`** — a no-login page any investor or industry partner can browse, filterable by category and institute. This is the direct, working answer to CSIR's own call to "turn Ghanaian research into bankable projects": instead of an investor needing an introduction to a specific researcher, they can browse what's actually available today.
4. When Registry records a **license**, the innovation automatically moves to "licensed" and drops off the public catalog — it's no longer available.

---

## 7. Extension services workflow in practice

This module is deliberately built "outside-in" — the farmer/industry side needs no account at all, because in reality a smallholder farmer isn't going to register for a web platform. Everything is designed so a future SMS/USSD short-code or WhatsApp Business bot can call the exact same endpoints:

1. An **Extension Officer** writes an advisory (a pest alert, a weather bulletin, market price info) and publishes it. It immediately appears on the public bulletin board at **`/advisories`** — no login, filterable by category and institute.
2. A farmer with a problem — a diseased crop, a sick animal — visits **`/ask`**, picks their institute, describes the issue, and optionally attaches a photo. No account needed. They receive a **reference number** (e.g. `Q-2026-00001`) — in a real deployment this is exactly what an SMS or USSD reply would contain.
3. Inside the platform, the **Extension Officer** sees it land in their queue, assigns it to themselves (or a colleague), and replies in plain language.
4. The farmer returns to **`/check-status`**, enters their reference number, and sees the reply — again, no login. In production this lookup is what an SMS "check my request" or USSD menu option would trigger.

The photo attached to a query is stored and viewable by staff inside the platform (for diagnosis), but isn't exposed on the public status-check page — only the officer's written reply is shown back to the asker.

---

## 8. Knowledge repository & environmental monitoring in practice

**Knowledge repository:**
1. Any staff member deposits an item — title, type (report/publication/thesis/dataset/policy brief), authors, abstract, keywords, year, optionally linked to a project, optionally with a file attached.
2. It starts **internal** — visible only inside the depositing institute (or, for Admin, everywhere).
3. An **Information Officer** reviews it and, when appropriate, flips it to **public** — at which point it's immediately searchable at `/repository`, no login, with the file directly downloadable. This mirrors how real institutional repositories moderate self-deposit rather than exposing everything a researcher uploads by default.

**Environmental monitoring:**
1. **Registry or an Information Officer** registers a field station — a unique code, a type (water quality, weather, soil, forest cover, air quality), and optionally GPS coordinates.
2. Staff can **log readings manually** — useful for the field-notebook-to-spreadsheet workflow environmental institutes run today.
3. For a future where CSIR deploys **real IoT sensors**, each institute has a **device API key** (visible to Registry/Admin under a station's institute). A sensor or gateway posts to `POST /api/monitoring/ingest` with an `X-Device-Key` header and a station code — no staff login involved, and readings are tagged `source: device` so they're visually distinguishable from manual entries. I tested this exact flow: a correct key successfully logs a reading, and an incorrect key is rejected with 401.
4. Every active station's latest readings are visible at `/monitoring` — no login — for public transparency, the same spirit as a public water-quality or air-quality dashboard.

---

## 9. On GIFMIS integration

There's no live API access to the Ghana Integrated Financial Management Information System configured here — that requires credentials issued by the Controller and Accountant General's Department, which is outside what can be set up from this environment. What's built instead: **Reports → GIFMIS reconciliation export**, which produces a CSV of every disbursement and vendor payment in a chosen period, in a column layout that mirrors GIFMIS transaction fields, so Accounts can upload or reconcile it manually. If/when CSIR obtains GIFMIS API credentials, this export endpoint (`GET /api/reports/gifmis-export`) is the natural place to swap the CSV response for a direct API push.

## 10. On payroll

Payroll was deliberately **not** built here. Ghanaian public-sector payroll (SSNIT, PAYE tax tables, statutory deductions) already runs through GIFMIS/CAGD — building a parallel payroll system would risk double-paying staff or falling out of sync with statutory tables. The HR module here covers what's genuinely institute-level: staff accounts, leave, and the asset register.

---

## 11. Deploying to a real server

Same as before — one small VPS (or an existing CSIR server) running both processes under a process manager, behind Nginx for TLS.

```bash
# On the server
git clone <your-repo> csir-platform && cd csir-platform

# Backend
cd backend
npm install --production
cp .env.example .env   # set a strong JWT_SECRET
npm run seed             # first time only
npm install -g pm2
pm2 start server.js --name csir-platform-api
pm2 save

# Frontend — build static files and serve them via Nginx (or any static host)
cd ../frontend
npm install
npm run build             # outputs to frontend/dist
```

Point Nginx at `frontend/dist` for the site, and reverse-proxy `/api` to `http://localhost:4000`:

```nginx
server {
    listen 443 ssl;
    server_name platform.csir.gov.gh;

    root /path/to/csir-platform/frontend/dist;
    index index.html;
    location / { try_files $uri /index.html; }

    location /api {
        proxy_pass http://localhost:4000;
        proxy_set_header Host $host;
    }
}
```

Take regular backups of `backend/csir_iir.db` (and `backend/uploads/`, which holds receipts, final reports, vendor/asset records, and now certificate PDFs) — this is the entire institutional record once the platform is live.

---

## 12. What's still not built

Honest gaps, in priority order if this keeps growing:

- **Two-factor authentication** for Director/Accountant/Cashier accounts, given they authorize real money movement.
- **Multi-currency handling beyond a label** — `currency` is stored per project but nothing converts or reports across currencies.
- **Bulk/CSV import** for onboarding many staff, vendors, or clients at once (currently one-by-one via the UI).
- **Direct GIFMIS API push** — see §6.
- **Payroll** — deliberately out of scope; see §7.
- **Email/SMS delivery** of notifications and temporary passwords — currently in-app only.
- **LIMS extensions**: no sample chain-of-custody transfer log between staff, no automated QC/control-chart tracking, no direct instrument data import (results are entered manually) — reasonable v1 scope, but a real ISO 17025 accreditation push would likely want these next.
- **Research/Grants/IP extensions**: no proposal budget line-items or document attachments (just title/funder/amount metadata), no multi-stage IP committee review (filing decisions are Registry/Admin only, not a formal committee vote), no automated licensing-royalty invoicing — the licensing record is informational, not connected to the money-collection side of the ERP yet.
- **Extension services extensions**: no actual SMS/USSD/WhatsApp gateway wired up — `/ask` and `/check-status` are the web equivalent, built so a telco/WhatsApp integration can call the same endpoints later without a data-model change; no automated image-based pest/disease identification (photos are stored for a human expert to review, not run through a classifier); no market-price data feed; the public status-check page is keyed by reference number only, which is reasonable for a demo but would want a phone-number confirmation step in production to prevent one farmer guessing another's reference number.
- **Repository/monitoring extensions**: search is simple substring matching, not a real search engine (no relevance ranking, no fuzzy matching, no full-text indexing of file contents — only the metadata fields are searched); no version control for repository items (re-uploading replaces nothing, it just adds a new item); the device API key is a single shared secret per institute rather than per-device credentials, which is fine for a pilot with a handful of stations but wouldn't scale cleanly to hundreds of individually-managed sensors; no automated anomaly detection on incoming readings (a sensor reporting garbage data wouldn't be flagged).


