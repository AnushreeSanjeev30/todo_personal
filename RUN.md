# Running MAGA locally

## ⚠️ First: rotate your OpenAI key
Your uploaded zip had a live key in `scheduler_backend/.env`. It's been stripped
from this returned copy — put your **new, rotated** key into
`scheduler_backend/.env` before running the backend.

## 1. Backend (FastAPI)

```powershell
cd scheduler_backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

If PowerShell blocks `Activate.ps1` with an execution-policy error, run once:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

Verify it's up: open http://localhost:8000/docs — you should see the Swagger UI
with `/tasks/extract`, `/schedule/generate`, `/schedule/today`, `/profile/`.

## 2. Frontend (Vite + React)

In a second terminal, from the project root (not `scheduler_backend`):
```powershell
npm install
npm run dev
```
Open the printed localhost URL (usually http://localhost:5173).

## What was fixed

- `App.jsx` now fetches the profile + today's schedule from the backend on
  load, instead of sitting on empty placeholder state forever.
- `VoiceModal.jsx`'s "Build schedule with AI" button now actually calls
  `/schedule/generate` and hands the result back up to `App.jsx`, instead of
  just closing the modal.
- `api.js` now converts the backend's `snake_case` fields (`start_hour`,
  `estimated_mins`, `ai_note`, etc.) into the `camelCase` shape your
  components (`TaskBlock`, `Timeline`, `Sidebar`, `FocusArc`) already expect
  (`startHour`, `estimatedMins`, `aiNote`).
- `getProfile()` now calls `/profile/` (trailing slash) to match the actual
  FastAPI route — it was 404/redirecting before.
- Added `getTodaySchedule()` so a refresh restores the last-generated
  schedule instead of going blank.
- Added an error banner in `App.jsx` so a backend-down state is visible
  instead of silently showing an empty timeline.

## Known limitation (by design, not a bug)
`/schedule/today` is in-memory on the backend — restarting `uvicorn` clears
it. That's a Step-4-with-a-database problem, not something this pass needed
to fix.

## Verified before handoff
- `npm run build` — compiles clean, no errors.
- Backend boots and `/health`, `/profile/`, `/schedule/generate` all tested
  directly against the real CP-SAT solver — confirmed critical tasks land
  centered on the focus-peak window as intended.
- Frontend↔backend field-shape mapping (`api.js`) verified against the
  actual `ScheduleResponse` JSON the backend returns.

Not tested here: `/tasks/extract` end-to-end (needs a live OpenAI key, which
I deliberately didn't use). The extractor code itself looks solid — worth a
quick manual test once your new key is in place.
