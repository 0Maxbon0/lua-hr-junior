# Lua HR Junior Agent

A bilingual (Arabic and English) AI HR Agent built for **HeyLua** and **Node.js 24 (TypeScript)**.

The agent is designed for companies transitioning from manual/paper & WhatsApp HR workflows to structured digital HR management. It automates two core operational workflows (**Leave Management** and **Daily Performance Tracking**) along with essential regional HR tools (**Gratuity Calculation**, **Iqama Expiry Monitoring**, and **HR Policy & SOP Search**).

---

## Architecture & Data Flow

HeyLua manages conversational state and intent recognition, while TypeScript strictly controls business rules, balance validations, calculation formulas, and external integration boundaries.

```
                  ┌───────────────────────────────┐
                  │ Channels: WhatsApp / Web Chat │
                  └───────────────┬───────────────┘
                                  │
                                  ▼
                  ┌───────────────────────────────┐
                  │   HeyLua Agent (src/index.ts) │
                  └───────────────┬───────────────┘
                                  │
         ┌────────────────────────┴────────────────────────┐
         ▼                                                 ▼
┌─────────────────────────┐                     ┌─────────────────────────┐
│     Leave Management    │                     │  Performance Management │
│  (src/workflows/leave)  │                     │(src/workflows/perform.) │
└────────────┬────────────┘                     └────────────┬────────────┘
             │                                               │
             ▼                                               ▼
┌─────────────────────────┐                     ┌─────────────────────────┐
│     BambooHR Adapter    │                     │   Google Sheets Adapter │
│  - Fixture (In-Memory)  │                     │  - Fixture (In-Memory)  │
│  - Live (REST API v1)   │                     │  - Live (Sheets API v4) │
└────────────┬────────────┘                     └────────────┬────────────┘
             │                                               │
             └────────────────────┬──────────────────────────┘
                                  ▼
                     ┌─────────────────────────┐
                     │   Supporting Skills     │
                     │  - Gratuity Calculation │
                     │  - Iqama Expiry Check   │
                     │  - Policy & SOP Search  │
                     └─────────────────────────┘
```

---

## Core Workflows

### 1. Leave Management (`src/workflows/leave.ts`)

- **Balance Preview:** Fetches available time-off balance and tenure-based entitlement (e.g. 21 days for <5 years, 30 days for 5+ years under Saudi Labor Law) and presents a summary in the employee's language (Arabic or English) before confirmation.
- **Safe Submission:** Re-validates balances during submission to prevent balance-skipping races. Requests are created strictly with status `'requested'`.
- **Manager Decision:** Managers approve or reject submitted requests with an optional justification. The system updates the request record accordingly.

### 2. Daily Performance Tracking (`src/workflows/performance.ts`)

- **Direct Report Validation:** Team leads submit daily check-ins for direct reports (capturing accomplishments, blockers, and a 1–5 rating). Submissions for non-direct reports are rejected.
- **Google Sheets Persistence:** Appends check-in records to the `DailyCheckIns` sheet in Google Sheets.
- **Weekly Summary:** Computes objective, non-judgmental summaries (total check-ins, average productivity rating, logged blockers, and missing submission days) for a team across a given work week.

---

## Supporting Tools & Skills

- **End-of-Service Gratuity Calculator (`src/skills/gratuity.ts`):** Calculates statutory gratuity for KSA, UAE, and Jordan based on contract type, tenure, salary, and termination reason (resignation vs. employer termination). Complex or unlisted jurisdictions (e.g., Egypt) are escalated directly to HR.
- **Iqama Expiry Monitor (`src/skills/iqama.ts`):** Calculates remaining days until Iqama expiration and categorizes urgency (`critical` for <30 days, `warning` for 30–60 days, `notice` for 60–90 days, `ok`, or `expired`).
- **HR Knowledge & SOP Base (`src/knowledge.ts`):** Searches bilingual HR policies (annual leave, sick leave, probation, etc.) and SOPs. If a query matches no known policy, it gracefully escalates to HR.

---

## Project Structure

```
├── .env.example                  # Template for live credentials (.env)
├── service-account-key.json      # Google Service Account credentials (optional for live mode)
├── package.json                  # Dependencies and run scripts
├── tsconfig.json                 # TypeScript compiler configuration
├── vitest.config.ts              # Vitest test runner configuration
├── scripts/
│   └── demo.ts                   # Workflow walkthrough script (Fixture & Live)
├── src/
│   ├── config.ts                 # Environment loader and adapter mode switcher
│   ├── fixtures.ts               # In-memory mock employees and balances
│   ├── index.ts                  # HeyLua Agent composition root & tool definitions
│   ├── knowledge.ts              # Mock HR policy database & search
│   ├── types.ts                  # Shared domain types & adapter interfaces
│   ├── integrations/
│   │   ├── bamboohr.ts           # BambooHR Fixture & Live REST Adapters
│   │   └── googleSheets.ts       # Google Sheets Fixture & Live API v4 Adapters
│   ├── skills/
│   │   ├── gratuity.ts           # End-of-service gratuity calculation
│   │   └── iqama.ts              # Iqama expiration check
│   └── workflows/
│       ├── leave.ts              # Leave preview, submit, and decision logic
│       └── performance.ts        # Daily check-in and weekly summary logic
├── test-leave.ts                 # Dedicated script to test live BambooHR API
├── test-sheet.ts                 # Dedicated script to test live Google Sheet writes
└── tests/                        # Vitest automated test suite
    ├── adapters.spec.ts          # Adapter verification
    ├── agent.spec.ts             # HeyLua skill & tool registration tests
    ├── gratuity.spec.ts          # Labor law gratuity formula tests
    ├── iqama.spec.ts             # Iqama expiration interval tests
    ├── leave.spec.ts             # Leave preview/submit/decision tests
    └── performance.spec.ts       # Performance check-in & summary tests
```

---

## Configuration & Adapter Modes

The system operates in two interchangeable modes controlled by the `ADAPTER_MODE` environment variable in `.env`:

### 1. Fixture Mode (`ADAPTER_MODE=fixture`) — Default

- Runs completely offline with in-memory stores.
- Requires **zero credentials or API keys**.
- Used by default for automated tests (`npm test`) and instant demonstrations.

### 2. Live Mode (`ADAPTER_MODE=live`)

Connects to real external services:

- **BambooHR REST API:** Live employee profiles and leave balance calculations.
- **Google Sheets API v4:** Live row appending and querying for daily check-ins.

#### Setting Up `.env` for Live Mode:

```bash
# Set mode to live
ADAPTER_MODE=live

# BambooHR Configuration
BAMBOOHR_COMPANY_DOMAIN=trial0c70db20
BAMBOOHR_API_KEY=your_api_key
BAMBOOHR_TEST_EMPLOYEE_ID=4
BAMBOOHR_TIME_OFF_TYPE_ANNUAL_ID=78
BAMBOOHR_TIME_OFF_TYPE_SICK_ID=79
BAMBOOHR_TIME_OFF_TYPE_EMERGENCY_ID=77

# Google Sheets Configuration
GOOGLE_APPLICATION_CREDENTIALS=service-account-key.json
GOOGLE_SPREADSHEET_ID=your_spreadsheet_id
GOOGLE_SHEET_RANGE=DailyCheckIns!A1
GOOGLE_SHEET_READ_RANGE=DailyCheckIns!A:K
```

> **Note:** Ensure your Google Service Account email (e.g. `client_email` in your JSON credentials) has **Editor** permissions on your Google Spreadsheet.

---

## Commands & Execution

| Command                           | Description                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run demo` _(or `npm start`)_ | Runs the full workflow walkthrough in **fixture mode** (offline in-memory simulation).                                                |
| `npm run demo:live`               | Runs the full workflow walkthrough in **live mode** (against live BambooHR and live Google Sheets).                                   |
| `npm run test:leave`              | Executes isolated live **BambooHR API** test (employee lookup, balance calculation, leave preview, submission, and manager approval). |
| `npm run test:sheet`              | Executes isolated live **Google Sheets API** test (appends daily check-in row and aggregates weekly summary).                         |
| `npm run dev`                     | Starts the **HeyLua Agent development server** in watch mode (`tsx watch src/index.ts`).                                              |
| `npm test`                        | Runs the automated Vitest test suite in isolated fixture mode (31 unit tests across 6 files).                                         |
| `npm run test:watch`              | Runs Vitest in interactive watch mode for TDD.                                                                                        |
| `npm run validate`                | Complete CI pipeline: Prettier format check + TypeScript typecheck + ESLint + Vitest + TypeScript compilation.                        |
| `npm run build`                   | Compiles TypeScript source to `dist/`.                                                                                                |
| `npm run typecheck`               | Validates TypeScript types strictly without emitting files.                                                                           |
| `npm run lint`                    | Runs ESLint code analysis.                                                                                                            |
| `npm run format`                  | Automatically formats all TypeScript, JSON, and Markdown files with Prettier.                                                         |

### Quick Start Examples:

**1. Run the instant local demonstration (offline fixture):**

```bash
npm run demo
```

**2. Test live BambooHR leave management:**

```bash
npm run test:leave
```

**3. Test live Google Sheet writing:**

```bash
npm run test:sheet
```

**4. Run full project validation:**

```bash
npm run validate
```

---

## Key Design Principles

1. **Explicit Confirmation Before Writes:** Balance previews are required before leave submission, and submission repeats balance checks to prevent balance exhaustion.
2. **Never Auto-Approve Leave:** Submissions are created strictly in the `requested` state awaiting explicit manager decision.
3. **Hierarchical Authority:** Only designated team leads can submit check-ins for direct reports.
4. **Factual Metrics:** Weekly performance summaries produce transparent counts, averages, and missing submission dates without subjective ranking.
5. **Fail-Safe Live Operations:** Google Sheets API integrations authenticate via Service Account OAuth tokens with standard Bearer authorization headers and safe error reporting.
