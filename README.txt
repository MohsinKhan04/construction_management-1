Project Management — installable web app (PWA)

What is in this folder
  index.html             the whole app (single file)
  manifest.webmanifest   app name, icons, colours, shortcuts (New DPR, Approvals, Tasks)
  sw.js                  service worker — works offline after the first visit
  icons/                 home-screen and splash icons

How to put it online (any one of these, all free, all HTTPS — required for install)
  1. Netlify Drop: open https://app.netlify.com/drop and drag this whole folder in.
  2. GitHub Pages: create a repository, upload these files, Settings → Pages → deploy from main.
  3. Firebase Hosting / Cloudflare Pages / your own company web server: upload the folder as-is.
  Keep the files together in one folder; index.html must be the start page.

How to install
  Android / Chrome: open the site → tap "Install" on the dashboard card, or Chrome menu ⋮ → "Install app".
  Desktop Chrome / Edge: click the install icon at the right end of the address bar.
  iPhone / iPad (Safari): Share → "Add to Home Screen".

Notes
  • Phones get the app layout (bottom tabs, side drawer, full-screen forms); desktop looks exactly as before.
  • Data is saved on each device (browser storage). For several people sharing live data, the app needs a
    backend/database — that is what the Base44 build (prompt provided earlier) is for.
  • AI features (BOQ extraction fallback, BOQ-vs-drawing check, AI WBS) use Claude and only work when the app
    is opened inside Claude. Everything else, including Excel and PDF downloads, works on your own site.
