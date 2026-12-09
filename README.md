# Medical Report Analyzer Using RAG (Research Only)

IIMTU Biothon 2026 — Problem 01  
Team Members: Sunny, Abhijeet, Ankush, Nikhil

## Start the Application

```bash
npm start
```

- Dedicated URL: `http://localhost:5185` (if port `5185` is occupied on the host, the server automatically selects the next available port and prints the active URL in the terminal).
- **Report Dashboard & History Tracking**: Track uploaded or built-in sample reports with KPI cards, reopen saved reports directly in the analyzer, or delete entries.
- **Upload PDF, Image, or Text Reports**: Supports `.pdf` (local text extraction via `unpdf` + scanned PDF fallback via Gemini Vision), `.png`/`.jpg`/`.webp` report images (via Gemini Vision when API key is set), plus `.txt`, `.csv`, and `.json` files, with automatic personal-identifier stripping and an **Explain All Terms** summary view.
- **6 Languages**: Plain-language explanations in **English, Hindi (हिन्दी), Punjabi (ਪੰਜਾਬੀ), Bengali (বাংলা), Tamil (தமிழ்), and Spanish (Español)** while keeping the verified MedlinePlus source passage and URL attached.
- **Multi-Key AI Rotation**: Supports `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3`, plus optional `GROQ_API_KEY`, `OPENROUTER_API_KEY`, and `OPENAI_API_KEY` in `.env` (copy from `.env.example`). Without a key, the app runs reliably in `Source-Only Fallback` mode.

## Run Tests

```bash
npm test
```
