# Kadai Kanakku

Neighbourhood kirana shop owners track daily cash sales and customer credit (*udhaar*) in paper notebooks while serving busy counters, leading to missed entries and forgotten balances. Most existing billing apps require complex keyboards, multi-step menus, and English fluency that slow shopkeepers down.

**Kadai Kanakku** is a voice-first daily shop ledger in Tamil, Hindi, and English: speak a sale, confirm the itemized bill by voice or tap, track who owes money with WhatsApp reminders, and turn customer voice orders into ready-to-send bills.

## Quick Start

```bash
cp .env.example .env   # optional: set GEMINI_API_KEY for live microphone audio
docker compose up --build
open http://localhost:3000
```

Data is stored locally on the device in `./data` (`shop.json`, `db.json`, and `prices.json`) and persists across restarts. Run `npm test` for automated parser and ledger checks (no API key required).

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | No | *(empty)* | Server-side Gemini API key for `/api/voice`, `/api/voice-notes`, and `/api/tts`. When unset, voice prompts show *"key not set"* and typed/rule-based entry continues to work. |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Gemini Flash model used for audio transcription and intent parsing. |
| `UPI_ID` | No | *(empty)* | Optional merchant UPI ID included as a `upi://pay` link in WhatsApp draft bills. |
| `PORT` | No | `3000` | HTTP port for the Express + Vite server. |
| `APP_URL` | No | `http://localhost:3000` | Public application URL. |

## Supported Languages

- **Tamil (`தமிழ்`)**, **Hindi (`हिन्दी`)**, and **English**, including natural code-mixed shop speech.

## How Voice & Fallback Parsing Work

- **Voice (`@google/genai`)**: Recorded microphone audio (16 kHz mono WAV) or uploaded customer audio is sent only to the Express backend (`/api/voice` or `/api/voice-notes`). Gemini transcribes speech, extracts intent (`entry`, `owes`, `total`, `yes`, `no`, `unclear`), items, quantities, and payment mode (`cash`, `upi`, `credit`), while the server strictly prices known items from `prices.json` (plus any custom rates edited in `#/profile`) and builds localized read-back sentences.
- **Fallback parser**: When `GEMINI_API_KEY` is unset or unreachable, the shared deterministic multilingual parser (`shared/ledgerParser.ts`) handles typed input and offline ledger actions locally. Unknown items are never invented or silently priced, and missing quantities prompt the owner instead of guessing.

## Known Limits

- **Chrome recommended** for best Web Audio recording and `SpeechSynthesis` playback.
- **Internet needed for Gemini** audio transcription and TTS; typed and rule-based ledger entries work offline.
- **One shop per device** (no multi-store login, OTP, or cloud account sync).
- **Simple repayment tracking**: Customer balances clear via *"Got paid"* without a separate multi-invoice repayment ledger or GST invoicing.

## Privacy

- Spoken audio is sent exclusively from the backend to Google's Gemini API when `GEMINI_API_KEY` is configured; the browser never receives the API key.
- Shop profile, ledger entries, customer balances, and custom prices are stored locally on this device (`./data`).

*Built by voice using Wispr Flow.*
