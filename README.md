# Plant IT Voice

**Speak. Manage. Grow.**

A multilingual, voice-first business management application
for independent Indian plant nurseries.

## Core Features

- Bengali and English voice commands
- Inventory management
- Sales recording
- Stock availability queries
- Daily revenue reporting
- Transaction confirmation
- Manual input fallback

## Proposed Technology Stack

- React
- TypeScript
- Tailwind CSS
- Python
- FastAPI
- SQLite
- Docker

## Hackathon

Scaler x Wispr Flow AI Hackathon 2026

## Development Status

Phase 4 adds a local bilingual command interpreter to the React dashboard, FastAPI and persistent SQLite. The microphone is marked offline. You can type a command or enter a transaction manually.

## Run on Windows

Use two PowerShell terminals. The commands below use the project’s own Python environment directly, so PowerShell activation scripts are optional. Package installation needs internet access. Running the nursery app uses local services and requires no API keys.

**Terminal 1 — API**

```powershell
cd C:\Users\Richik\Plant-IT-Voice
# First setup only
py -3.15 -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend\requirements.txt

# Run each time
.\backend\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

The backend was tested on 64-bit Windows with CPython 3.15.2. Packages install in `backend/.venv`. SQLite is included with Python. The `tzdata` package supplies named time zones on Windows.

**Terminal 2 — frontend**

```powershell
cd C:\Users\Richik\Plant-IT-Voice\frontend
# First setup, or after the lockfile changes
npm.cmd ci
# Run each time
npm.cmd run dev -- --host localhost --port 5173 --strictPort
```

Open [the dashboard](http://localhost:5173/). [API health](http://127.0.0.1:8000/api/health) checks database access. [Interactive API docs](http://127.0.0.1:8000/docs) describe request fields and allow real writes to the selected database. Press Ctrl+C in the corresponding terminal to stop a service. If port 5173 is already serving this project, use that running instance.

## Try a sale

Open Voice and use the example `Sell 2 Money Plant` or `বিক্রি ২ মানি প্ল্যান্ট`. Review displays a preview. Correct changes the draft, and Cancel closes it. Confirm submits it. At the seeded price, two Money Plants cost ₹240. A successful confirmation reduces stock by two and adds ₹240 to that day’s revenue. Refresh the browser or restart the API to see the same saved records.

## Bilingual commands

On the Voice page, enter one instruction and choose **Review**. English and Bengali can be mixed in the same sentence. The language selector controls the reply. You can change the text and review it again after any clarification.

| Intent | Try these commands |
|---|---|
| RECORD_SALE | `Sell two Money Plants`, `বিক্রি ২ মানি প্ল্যান্ট`, `sell দুটি MP`, `I sold three Snake Plants for 750 rupees total` |
| ADD_STOCK | `Add 3 Peace Lilies`, `Restock three PL`, `তিনটি পিস লিলি যোগ করুন` |
| CHECK_STOCK | `How many Money Plants are left?`, `মানি প্ল্যান্টের স্টক কত?`, `stock of MP` |
| DAILY_REVENUE | `Today's revenue`, `আজকের আয় কত?`, `আজকের revenue কত` |

Plant names, Bengali aliases and codes come from the current database. The parser recognizes regular English plural forms, English and Bengali digits, common standalone number words from zero through twenty, and Bengali counters such as `টি` and `টা`. It normalizes Unicode, whitespace and English letter case. Use digits for larger numbers and decimal rupee amounts.

**Price and quantity.** A catalog order such as `Sell 2 MP` previews the current catalog price. A past sale such as `Sold 2 MP` asks for the actual price. For `Sold three Snake Plants for 200 rupees`, choose **Unit price** or **Total price** to clarify. The existing transaction service accepts the catalog price only. With the initial catalog, ₹200 in either interpretation conflicts with the Snake Plant price. A valid example is `Sold three Snake Plants for 250 rupees each`. Stock additions track units only. A command mentioning a purchase cost asks you to review a quantity-only entry.

**Confirmation.** A stock or revenue query answers immediately. A sale or restock opens the confirmation card. **Correct** invalidates the command preview. Change the fields and choose **Review correction** to calculate a fresh preview before **Confirm** becomes available. **Cancel** discards the draft. Only Confirm submits to the existing transaction endpoint, which checks stock and price again and retains the retry protection described below.

### Interpretation API

`POST /api/commands/interpret` accepts JSON such as `{"text":"Sell two Money Plants","language":"en"}`. Text must contain 1–400 characters after trimming. Language is optional and defaults to `en`; use `bn` for Bengali replies. Supported and unrecognized instructions both return HTTP 200 with a structured result. Malformed requests return 422.

Example confirmation response with the initial inventory:

```json
{
  "intent": "RECORD_SALE", "productId": "MP", "quantity": 2, "unitPricePaise": 12000,
  "preview": {"productId":"MP","quantity":2,"unitPricePaise":12000,"totalPaise":24000,"stockAfter":44},
  "missingInformation": [], "requiresClarification": false, "requiresConfirmation": true,
  "message": "Review the transaction before confirming.",
  "availableStock": null, "revenuePaise": null, "day": null
}
```

Clarifications have a null preview and a field to resolve, such as `quantity`, `productId`, `price` or `priceBasis`. Unsupported or conflicting actions can return a null intent. Read results use `availableStock` or `revenuePaise` and `day`. The interpreter only receives a catalog and report snapshot. A small Python provider interface in `backend/commands.py` allows another interpreter to be added later without giving it database write access.

## Storage and transactions

The default database is `backend/data/nursery.db`. On first setup, FastAPI creates three tables and seeds five named plants with their Bengali aliases, opening balances and five sample sales. Remaining stock starts at 32 Snake Plants, 46 Money Plants, 5 Monstera, 18 Adenium and 3 Peace Lilies. The initial sales total ₹2,160. Schema creation, seeding and the version marker commit together. Later starts reopen the existing file.

| Table | Contents |
|---|---|
| products | Plant code, English and Bengali names, current units and catalog price in integer paise. |
| sales | Transaction ID, product reference, quantity, price at sale, database-calculated total and UTC timestamp in milliseconds. |
| inventory_movements | Unique transaction ID, product reference, opening/restock/sale kind, signed change in stock and UTC timestamp. Each sale links to its movement. |

100 paise = ₹1. Every connection enables foreign keys. A sale locks the database for writing, checks the confirmed price and available units, then changes stock and records the movement and sale. SQLite commits all three together or rolls them all back. Other writers wait their turn. Each confirmed draft carries a UUID. Replaying an identical write returns the updated dashboard without applying it twice. Reusing its UUID with different details returns a conflict.

Daily reports include records from midnight in Asia/Kolkata up to, but excluding, the following midnight. Reports use the price saved at the time of each sale. Products with five units or fewer count as low stock.

For a different database file, set `$env:PLANT_IT_DB` to an absolute path in the API terminal **before** starting it. A new path starts a separate seeded workspace. This setting can point at a mounted volume in a future container. To back up the default workspace, stop the API cleanly and copy the database file.

## REST API

All routes below use the `/api` prefix. JSON money fields ending in `Paise` contain whole paise.

| Method and path | Response or action |
|---|---|
| POST /commands/interpret | Interpret one typed command. Returns a read result, clarification or proposed transaction. |
| GET /health | Database availability. |
| GET /dashboard | One consistent snapshot of products, sales, stock metrics and the daily report. The frontend also receives this snapshot after a write. |
| GET /products | Catalog and current stock. |
| GET /products/{id} | One product, e.g. MP for Money Plant. |
| GET /sales | Sales history, newest first. |
| POST /sales | Record a confirmed sale using requestId, productId, quantity and expectedPricePaise. |
| POST /inventory/restock | Add units using requestId, productId and quantity. |
| GET /inventory/movements | Opening balances and subsequent changes, newest first. |
| GET /reports/daily | Today’s Kolkata report. Use the optional query parameter `?day=2026-11-27` for a specific date. |

Example sale body (generate a fresh UUID for each distinct confirmation):

```json
{"requestId":"d614f82d-b1e1-4df2-a57c-77ab49226e7d","productId":"MP","quantity":2,"expectedPricePaise":12000}
```

Quantity must be a JSON integer from 1 through 9999. A sale must match the catalog price. The server rejects client-supplied totals and extra fields. New writes return 201, identical retries return 200, unknown products return 404, insufficient stock, changed prices or conflicting request IDs return 409, and invalid input returns 422. SQLite availability errors return 503. After an uncertain response, use Retry in the same confirmation dialog. If you already closed it, check Sales or Inventory before starting another entry.

## Verification

From the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m pip check
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
cd frontend
npm.cmd run build
node tests/workspace.mjs
```

The backend tests launch temporary local API servers against isolated SQLite files. One test intentionally causes a database failure to verify rollback. The build runs TypeScript checks before producing `frontend/dist/`. The browser smoke test uses an installed Microsoft Edge through the development-only Playwright driver, an isolated browser profile and a disposable database. It covers Bengali correction/cancellation, price clarification, corrected quotes, stale interpretations, both read queries, retry after a lost response, refresh persistence and unavailable-backend feedback.

## Current limits

This phase targets one locally run nursery. The app understands the listed typed patterns and supports manual forms. Enter one plant and one action at a time. Arbitrary paraphrases, discounts, purchase-cost accounting and multi-turn conversation are outside this phase. For missing information, edit the full command and review again. Authentication, payments, speech recognition, AI and Compose deployment are future phases. Vite forwards relative `/api` requests to the local API during development. Serving the production frontend later will require routing that same path to FastAPI. Sales history currently loads in full. The screen refreshes after writes, on window focus and once per minute. If the API goes offline, the screen reports the error and previously loaded figures may be stale.
