## THE ADVANCE ARUN AI

**Creator & Project Developer: Arun Shakyavanshi**

THE ADVANCE ARUN AI एक आधुनिक AI-आधारित स्मार्ट असिस्टेंट है — सवालों के जवाब, पढ़ाई में सहायता, नई जानकारी, इमेज जनरेशन, फोटो समझना, अनुवाद, लेख लिखना और आवाज़ से बातचीत — सब एक ही जगह, हिंदी / हिंग्लिश / अंग्रेज़ी में।

## Live App

Deployment URL AppJet hosting से मिलता है (build के बाद)। ऐप Express सर्वर से serve होता है जो API और built client दोनों देता है।

## Features

| सुविधा | कैसे इस्तेमाल करें |
| --- | --- |
| AI चैट | "AI चैट" टैब → मोड चुनें → सवाल लिखें |
| पढ़ाई में मदद | चैट में **पढ़ाई** मोड — कॉन्सेप्ट, फ़ॉर्मूला, अभ्यास सवाल |
| नई जानकारी | चैट में **जानकारी** मोड |
| अनुवाद | चैट में **अनुवाद** मोड (हिंदी ⇄ English) |
| लेख / आर्टिकल लेखन | चैट में **लेखन** मोड |
| इमेज बनाना | "इमेज बनाएँ" टैब → प्रॉम्प्ट लिखें |
| फोटो समझना | "फोटो समझें" टैब → फोटो अपलोड करें |
| आवाज़ से बात | चैट में 🎙 बटन (Chrome/Edge), जवाब सुनने के लिए 🔊 |

## Tech Stack

- **Server:** Node.js + Express 5 (`server/index.js`) — `/api` routes + static client, listens on `0.0.0.0:$PORT`
- **Client:** React 19 + Vite 8 (`client/`) → build to `dist/`
- **AI:** कोई भी OpenAI-compatible HTTP API (`server/ai.js`)
- **Tests:** `node --test` (`tests/api.test.js`)

## Environment Variables

| Variable | ज़रूरी | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` (या `AI_API_KEY`) | हाँ — AI जवाब के लिए | — |
| `AI_BASE_URL` | नहीं | `https://api.openai.com/v1` |
| `AI_CHAT_MODEL` | नहीं | `gpt-4o-mini` |
| `AI_IMAGE_MODEL` | नहीं | `gpt-image-1` |
| `PORT` | नहीं | `3000` |

> AppJet में key जोड़ें: **Settings → Environment variables → `OPENAI_API_KEY`**, फिर ऐप दोबारा खोलें।
> Key के बिना ऐप पूरी तरह खुलता है और UI में साफ़ संदेश दिखाता है; AI बटन `PROVIDER_NOT_CONFIGURED` (HTTP 503) लौटाते हैं।

## API

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | — | `{ status, app, providerConfigured, chatModel, modes }` |
| POST | `/api/chat` | `{ messages, mode }` | `{ reply, mode, model, provider }` |
| POST | `/api/image` | `{ prompt, size }` | `{ images: [url \| dataURL], prompt }` |
| POST | `/api/vision` | `{ image (dataURL), question }` | `{ reply, model }` |

Errors: `{ "error": { "code": "...", "message": "..." } }`

## Local Development

```bash
npm install
npm run dev     # Vite dev server (client) — API के लिए अलग से npm start
npm run build   # client → dist/
npm start       # Express server, http://localhost:3000
npm test        # API tests (mock provider, key की ज़रूरत नहीं)
```

## Tests

`tests/api.test.js` एक local mock provider चलाकर verify करता है:

- health response और modes
- बिना key के `PROVIDER_NOT_CONFIGURED` (503)
- चुने गए मोड का system prompt provider तक पहुँचना
- इमेज endpoint का provider proxy
- फोटो (vision) payload provider तक पहुँचना + गलत payload पर 400
- built client serve होना

> ये tests provider contract verify करते हैं; असली AI जवाब की quality provider key के बिना verify नहीं होती।

## Disclaimer

AI जवाब गलत भी हो सकते हैं — ज़रूरी जानकारी खुद जाँच लें।
