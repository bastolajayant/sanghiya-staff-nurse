# Sanghiya 5th-Level Staff Nurse — Daily MCQ App

Zero-backend, mobile-first practice app aligned to Federal PSC Syllabus `2080/10/22` (Falgun 8, 2083 BS / Feb 20, 2027).

## Quick Start
1. Double-click `index.html` (works offline via `bank/bundle.js`) **or** run:
   ```powershell
   python -m http.server 8000
   ```
   and open `http://localhost:8000` (on phone, use your laptop's LAN IP or host `index.html`, `style.css`, `app.js`, and `bank/` free on GitHub Pages / Cloudflare Pages).
2. Start drilling the built-in **600 verified MCQs** (**12 full weighted mocks**, unseen-first rotation, exact `10 IA + 10 IB + 30 Nursing` official split, 45:00 timer, −0.40 wrong), **23 Paper II subjective outlines**, and the interactive **Study Lab** (NIP timeline with Nepal-specific RIGHT/LEFT sites + VVM SVG, 8-contact ANC, ABG decoder, IMNCI classifier, Burns Rule of Nines SVG, no-calculator trainer, waste bins, flip cards). See [notes/source-directory.md](notes/source-directory.md) for external past-paper links, [notes/high-yield-cheatsheet.md](notes/high-yield-cheatsheet.md) for the master printable sheet, and [notes/all-extra-index.md](notes/all-extra-index.md) for the indexed local reference folder (`all extra/`, git-ignored).

## Adding Questions & Checking Integrity
1. Edit or append JSON objects in `bank/*.json` (keep `answer` strictly uppercase `A`/`B`/`C`/`D`).
2. Validate and rebuild `bank/bundle.js`:
   ```powershell
   python check_bank.py --self-test
   python check_bank.py
   ```
3. For **paid books / coaching sets**, save them in `private/` (git-ignored!) and load them per device via **Bank → Import Questions JSON**. Never commit `private/` to a public repository.

## One-Command Update & Auto-Deploy (GitHub Pages + Offline iPhone/Tab)
1. Drop new verified questions into `bank/*.json` (keep paid/personal scans strictly inside git-ignored `private/` or `all extra/`).
2. Run:
   ```powershell
   .\update.ps1 -Message "Added new questions"
   ```
   This validates every MCQ, checks JS syntax, bumps `?v=` & the offline Service Worker cache (`sw.js`), rebuilds the public-only `publish/` folder, guards against private leaks, and pushes to GitHub → **GitHub Pages** updates live in ~30–60 seconds.
3. On **iPhone Safari** or **Samsung Tab S11 Chrome**, open your live HTTPS URL → **Add to Home Screen** (`Nurse 5th` works fullscreen & **offline** on hospital shifts!). Use **Bank → Export Backup (.json)** weekly to sync progress between devices.
