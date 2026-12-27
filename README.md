# AI Resume Screener — Frontend

A lightweight, zero-build **HTML, CSS, and Vanilla JavaScript** web interface deployed on **Vercel** that connects to the FastAPI AI Resume Screener backend for batch resume screening, head-to-head candidate comparison, and K-Means talent clustering.

- **Live Web App:** [https://ai-resume-screener-frontend-six.vercel.app](https://ai-resume-screener-frontend-six.vercel.app)
- **Backend Repository:** [https://github.com/altamash8986/ai_screener_backend](https://github.com/altamash8986/ai_screener_backend)
- **Live Backend API:** [https://altamash007-ai-resume-screener-backend.hf.space](https://altamash007-ai-resume-screener-backend.hf.space)

---

## Key Features

- **Batch Resume Screener (`#screener`):**
  - Switch between **22 preset job roles** or a **Custom Job Description**.
  - Choose from 4 hiring strategies (`Entry-Level`, `Balanced`, `Medium-Level`, `Senior-Level`), minimum experience in **months**, and cutoff score (`30–95%`).
  - Client-side **Decision filter** (`All` / `Selected` / `Rejected`), color-coded authenticity badges, score progress bars, and matched/missed skill breakdowns.
  - One-click **Excel report download (`.xlsx`)** via `Blob` + `URL.createObjectURL()`.
- **Smart Upload Queue & Warning System:**
  - Powered by the browser `DataTransfer` API so users can add files across multiple selections without overwriting previous picks.
  - Enforces **`.pdf` / `.docx` only**, **3 MB max per file**, **empty-file rejection**, **duplicate detection** (`name + size + lastModified`), and a **30-resume batch cap** with clear inline warnings and live queue counter.
  - Preserves queued files if the user cancels the file picker.
- **Head-to-Head Comparison (`#comparison`):**
  - Upload two distinct resumes, choose a target role and chart style (**Bar** or **Line**), and inspect side-by-side metric scores with winner highlighting and rendered charts.
- **K-Means Clustering (`#clustering`):**
  - Displays the **Top Talent / Average / Below Cutoff** scatter plot returned from `/analyze` without triggering redundant API calls (falls back to `POST /get_clusters` when needed).
- **Settings, Guide & Cold-Start Ping (`#settings`):**
  - **Light / Dark mode toggle** persisted in `localStorage`.
  - **Server Status Ping** (`GET /`) with live latency readout and a 60-second cold-start wake-up timeout for Hugging Face Spaces.
  - **About & Scoring Guide** panel and report download controls.

---

## Project Structure

```text
├── index.html   # Multi-tab UI layout (Screener, Comparison, Clustering, Settings)
├── index.css    # Responsive styles, light/dark themes, upload warning styles
├── index.js     # API client, upload queue, validation, rendering, Excel export
└── README.md
```

---

## Tech Stack

- **Markup & Styling:** HTML5, CSS3 (Light/Dark themes via class toggling)
- **Logic:** Vanilla ES6+ JavaScript (zero frameworks, zero bundler step)
- **Browser APIs:** `fetch`, `FormData`, `DataTransfer`, `Blob` / `URL.createObjectURL`, `AbortSignal.timeout`, `localStorage`
- **Hosting:** Vercel (Static Deployment)

---

## Security & UX Safeguards

- **XSS Prevention:** All dynamic backend strings (`Resume`, `Decision`, `Authenticity`, `Matched`, `Missed`, error messages) pass through `escapeHtml()` before DOM insertion; warning banners use `textContent`.
- **Validate Before Loading:** Input checks (cutoff integer range `30–95`, non-empty JD in Custom JD mode, file presence, type/size/30-file cap) run before hiding previous results or locking buttons.
- **Timeout Handling:** Uses `AbortSignal.timeout()` (`180s` for `/analyze`, `120s` for `/comparison`, `60s` for `/get_clusters` and server ping).
- **Transparent Errors & Skipped Files:** Extracts real FastAPI `detail` error messages via `readErrorDetail()` and alerts users if any uploaded files were skipped server-side.
- **Consistent Visibility State:** Centralized `showEl()` / `hideEl()` helpers keep `.hidden` classes and inline `display` styles synchronized across clears and error resets.

---

## Local Development

1. Open the frontend project folder in VS Code.
2. *(Optional — to test against a local backend)* In `index.js`, swap the top `BACKEND_URL` line:
   ```javascript
   const BACKEND_URL = "[http://127.0.0.1:8000](http://127.0.0.1:8000)";
   ```
3. Start the folder with VS Code **Live Server** at `http://127.0.0.1:5500` (already allowlisted by the backend CORS policy).
4. Remember to switch `BACKEND_URL` back to `https://altamash007-ai-resume-screener-backend.hf.space` before pushing to GitHub/Vercel.

---

## Known Limitations & Future Improvements

- **Individual File Removal:** Queued files currently clear as a batch via **Clear Screener**; per-file remove chips are a planned UX addition.
- **Chunked Batch Progress:** Very large batches currently wait for one `/analyze` response; sending smaller chunks with a live `"Processed X / 30"` indicator would improve responsiveness.
- **Mobile Table Layout:** Wide multi-column screening tables benefit from horizontal scroll wrappers on smaller viewports.

---

## Author

**Mohd Altamash**  
GitHub: [@altamash8986](https://github.com/altamash8986)
