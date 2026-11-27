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

Phase 5 connects the bilingual command interpreter to browser speech input and spoken replies. Sales support custom prices and restocks can include a purchase cost. The typed and manual paths also work without API keys.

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

## Microphone and spoken replies

1. Open the local dashboard in a browser, select English or বাংলা, then open **Voice**. Use localhost on the same computer, or HTTPS on a deployment. Choose the system microphone you want the browser to use.
2. Press the microphone button. Allow microphone access when the browser prompts. If permission was denied, open the site's permissions beside the address bar, allow microphone access and retry. On Windows also check **Settings → Privacy & security → Microphone** if your browser cannot access the device.
3. Say `Stock of Money Plant` or `মানি প্ল্যান্টের স্টক কত`. Interim text appears while you speak. The final text goes to the local command API after listening ends. **Stop recording** asks the recognizer to finish; **Discard recording** ignores the session. You can edit the command field and press **Review**.
4. Say `বিক্রি ২ মানি প্ল্যান্ট`. A write command opens a preview. Check the plant, quantity, price basis and total. When the spoken summary finishes, press **Voice decision** to open a separate listening session. Say **Confirm**, **Yes, confirm**, **Cancel** or **Correct**. Bengali equivalents are **হ্যাঁ**, **নিশ্চিত করুন**, **বাতিল করুন** and **সংশোধন করুন**. A spoken or clicked confirmation writes a real local transaction. Try Cancel first. After correction, review the revised preview.
5. **Mute** disables spoken replies and **Stop speaking** interrupts the current one. Playback and recognition are mutually exclusive, with a short pause after playback. The app never re-arms the microphone automatically.

### Browser and language compatibility

The app checks for both `SpeechRecognition` and `webkitSpeechRecognition` on the current device. Recognition support varies by browser, operating system, selected language and browser service availability. Try an up-to-date Chrome or Safari with recognition enabled. Use typed commands and the manual forms in browsers without working recognition. Some recognition engines send audio to a browser-operated service and need a network connection. Plant IT Voice sends the resulting text to FastAPI; it does not record audio to SQLite. [MDN recognition documentation and compatibility table](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)

Recognition requests `en-IN` or `bn-IN`. The chosen recognizer may transcribe mixed speech or plant names incorrectly; inspect the editable text. Playback separately looks for a matching Indian voice, then another voice in the same language. Missing Bengali voices leave replies visible as text. The app checks again when the browser's voice list changes. [MDN synthesis voice documentation](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices)

In the tested Windows headless Edge profile, both recognition constructors were exposed and three English (US) voices were listed. This measures API exposure only. A real user and microphone are needed to verify acoustic recognition, permission prompts, accent accuracy and audible playback on the target device. No Bengali playback voice was available in that profile.

### Troubleshooting Listening → network error

In Brave, the presence of the Chromium speech constructor does not establish a working transcription service. The app checks whether Brave reports an already-installed on-device recognizer for the selected locale and sets `processLocally` for that path. If the check fails, use the same localhost URL in another browser, type, or dictate into the command box with Wispr Flow. No speech packs are downloaded by the app. Brave describes its initial on-device implementation as English-only. [Brave's implementation tracker](https://github.com/brave/brave-browser/issues/56487) · [Brave's remote-recognition issue](https://github.com/brave/brave-browser/issues/2802)

1. Open **Voice → Check microphone** in the browser profile you normally use. Allow the site to access the microphone. The check opens a real input track with `getUserMedia` and stops every track immediately. A pass verifies access; it does not measure volume or transcribe speech. If denied, check both site and Windows microphone permissions. If missing or busy, verify the Windows input device.
2. In a browser that enables **Start microphone**, choose **English**, open DevTools → Console, filter on `Plant IT Voice speech`, and say **Stock of Money Plant**. Repeat with **বাংলা** and **মানি প্ল্যান্টের স্টক কত**. Read-only queries are sufficient. For a sale preview choose **Cancel**.
3. A healthy trace typically includes `start-request`, `start`, `audiostart`, `speechstart`, `result` and `end`. Engines may omit individual events. `network` before a final result locates the failure at the browser recognition stage. A successful capture check narrows it further; `network` alone does not identify a firewall or prove an internet outage. If the result is final but the API returns an error, check the local FastAPI server. The console includes elapsed time, locale, engine mode and browser errors with sensitive details filtered. It omits transcripts, audio and device IDs.
4. To use Wispr Flow, select Bengali in Flow's language settings if needed, focus Plant IT Voice's command input, dictate using Flow's own shortcut, then press **Review**. Confirmation is still separate. [Flow language settings](https://docs.wisprflow.ai/articles/3191899797-use-flow-with-multiple-languages)

**Alternatives for the hackathon.** These are options for review. Bengali nursery-command accuracy and latency have not been benchmarked on this machine. Compare exact plant, quantity, price and total/unit interpretation using the same spoken commands before choosing a provider.

| Option | Bengali and latency | Compute, cost and deployment |
|---|---|---|
| Local multilingual Whisper / faster-whisper | Supports Bengali. Model size, accent and mixed plant names affect accuracy. Warm inference avoids a network round trip; startup and CPU inference take time. | No per-minute service fee. Model storage, CPU and RAM are required. In the project's small-model CPU benchmark, INT8 faster-whisper used about 1.5 GB RAM and processed 13 minutes in 102 seconds on eight i7-12700K threads; this is not a short-command latency measurement. An optional Docker service could receive short clips and return text for the existing Review flow. [Whisper](https://github.com/openai/whisper) · [faster-whisper benchmarks](https://github.com/SYSTRAN/faster-whisper) |
| Optional cloud STT, e.g. Google Cloud V2 | Bengali (India) models are available. Test plant names and numbers; streaming latency depends on the network, region and model. | Low local CPU; server-side credentials, internet and billing required. Listed standard first-tier price is USD 0.016/minute. Could run behind a FastAPI container. [Language matrix](https://docs.cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages) · [Pricing](https://cloud.google.com/speech-to-text/pricing) |
| Wispr Flow dictation | Select Bengali explicitly. One language is detected per dictation, so review mixed-language names. Online dictation inserts text into the active field after the utterance. | Desktop client handles capture without running a model in our container; subject to Flow's free/paid plan. Works alongside a Docker-hosted UI. Use visible Confirm/Cancel when the browser recognizer is unavailable. [Languages](https://docs.wisprflow.ai/articles/3191899797-use-flow-with-multiple-languages) · [Plans](https://wisprflow.ai/pricing) |

## Bilingual commands

On the Voice page, enter one instruction and choose **Review**. English and Bengali can be mixed in the same sentence. The language selector controls the reply. You can change the text and review it again after any clarification.

| Intent | Try these commands |
|---|---|
| RECORD_SALE | `Sell two Money Plants`, `বিক্রি ২ মানি প্ল্যান্ট`, `sell দুটি MP`, `I sold three Snake Plants for 750 rupees total` |
| ADD_STOCK | `Add 3 Peace Lilies`, `Restock three PL`, `তিনটি পিস লিলি যোগ করুন` |
| CHECK_STOCK | `How many Money Plants are left?`, `মানি প্ল্যান্টের স্টক কত?`, `stock of MP` |
| DAILY_REVENUE | `Today's revenue`, `আজকের আয় কত?`, `আজকের revenue কত` |

Plant names, Bengali aliases and codes come from the current database. The parser recognizes regular English plural forms, English and Bengali digits, common standalone number words from zero through twenty, and Bengali counters such as `টি` and `টা`. It normalizes Unicode, whitespace and English letter case. Use digits for larger numbers and decimal rupee amounts.

**Price and quantity.** Without a stated selling price, the preview labels the catalog unit price. Say `Sell 3 Snake Plants for 200 rupees each` for a ₹600 sale, or `Sell 3 Snake Plants for 200 rupees total` for a ₹200 sale. An amount without a clear basis prompts for clarification. A total stays fixed if the quantity is corrected; an amount per plant is multiplied by the new quantity. The catalog itself does not change. `Add 3 MP for 50 rupees each` records a ₹150 purchase cost. Omit the amount for a quantity-only restock. The manual forms offer the same optional amount and basis.

**Confirmation.** A stock or revenue query answers immediately. A sale or restock opens the confirmation card. **Correct** invalidates the command preview. Change the fields and choose **Review correction** to calculate a fresh preview before **Confirm** becomes available. **Cancel** discards the draft. Only Confirm submits to the existing transaction endpoint, which checks stock and price again and retains the retry protection described below.

### Interpretation API

`POST /api/commands/interpret` accepts JSON such as `{"text":"Sell two Money Plants","language":"en"}`. Text must contain 1–400 characters after trimming. Language is optional and defaults to `en`; use `bn` for Bengali replies. Supported and unrecognized instructions both return HTTP 200 with a structured result. Malformed requests return 422.

Example confirmation response with the initial inventory:

```json
{
  "intent": "RECORD_SALE", "productId": "MP", "quantity": 2, "unitPricePaise": 12000,
  "preview": {"priceBasis":"catalog","explicitPrice":null,"productId":"MP","quantity":2,"unitPricePaise":12000,"totalPaise":24000,"stockAfter":44},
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
| sales | Transaction ID, product reference, quantity, catalog/unit/total basis, integer paise, exact total and UTC timestamp in milliseconds. |
| purchase_costs | Optional unit or total purchase amount linked to one confirmed restock movement. |
| inventory_movements | Unique transaction ID, product reference, opening/restock/sale kind, signed change in stock and UTC timestamp. Each sale links to its movement. |

Existing version-1 databases upgrade to version 2 on API startup inside one SQLite transaction. Existing IDs, product balances, prices, sale totals, movement records and timestamps are retained. Prior sales keep the catalog basis. Version 2 can store a whole-transaction price even when division into equal integer-paise unit prices is impossible.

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
| POST /sales | Confirm a sale with requestId, productId, quantity and either expectedPricePaise or sellingPrice. |
| POST /inventory/restock | Add units using requestId, productId, quantity and optional purchaseCost. |
| GET /inventory/movements | Opening balances and subsequent changes, newest first. |
| GET /reports/daily | Today’s Kolkata report. Use the optional query parameter `?day=2026-11-27` for a specific date. |

Example sale body (generate a fresh UUID for each distinct confirmation):

```json
{"requestId":"d614f82d-b1e1-4df2-a57c-77ab49226e7d","productId":"MP","quantity":2,"expectedPricePaise":12000}
```

Quantity must be a JSON integer from 1 through 9999. For a catalog sale, expectedPricePaise must still match the catalog. For a custom sale, send sellingPrice instead, for example `{ "basis": "total", "amountPaise": 20000 }`. Restocks accept the same object as optional purchaseCost. A supplied amount must be 1–100,000,000 paise. The server derives the stored total from that basis and rejects extra fields. An identical retry must match the original quantity and pricing terms. New writes return 201, identical retries return 200, unknown products return 404, insufficient stock, changed prices or conflicting request IDs return 409, and invalid input returns 422. SQLite availability errors return 503. After an uncertain response, use Retry in the same confirmation dialog. If you already closed it, check Sales or Inventory before starting another entry.

## Verification

From the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m pip check
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
cd frontend
npm.cmd run build
npm.cmd run typecheck
node tests/workspace.mjs
```

The backend tests launch temporary local API servers against isolated SQLite files. One test intentionally causes a database failure to verify rollback. The build runs TypeScript checks before producing `frontend/dist/`. The browser smoke test uses an installed Microsoft Edge through the development-only Playwright driver, an isolated browser profile and a disposable database. It covers Bengali correction/cancellation, price clarification, corrected quotes, stale interpretations, both read queries, retry after a lost response, refresh persistence and unavailable-backend feedback.

The browser suite runs existing end-to-end scenarios, then speech scenarios using test-only recognition and synthesis mocks against the real local HTTP API. It tests permission and device errors, listening, final and interim results, timeout, unsupported recognition, bilingual replies, stale decisions, and lost-response retries. The tests do not use a live microphone. Use the microphone walkthrough above for device acceptance.

## Current limits

This phase targets one locally run nursery. The app understands the listed typed patterns and supports manual forms. Enter one plant and one action at a time. Arbitrary paraphrases, profit/cost-of-goods accounting and multi-turn conversation are outside this phase. For missing information, edit the full command and review again. Authentication, payments, generative AI and Compose deployment are future phases. Vite forwards relative `/api` requests to the local API during development. Serving the production frontend later will require routing that same path to FastAPI. Sales history currently loads in full. The screen refreshes after writes, on window focus and once per minute. If the API goes offline, the screen reports the error and previously loaded figures may be stale.
