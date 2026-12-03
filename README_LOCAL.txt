Project Management – run locally (VS Code)

1. Unzip this folder and open it in VS Code (File > Open Folder).
2. Install the "Live Server" extension (by Ritwick Dey).
3. Right-click index.html > "Open with Live Server". It opens at http://127.0.0.1:5500
   (A local server is needed: opening index.html by double-click works, but the
   installable app and offline cache need http://localhost.)
   Without VS Code:  python -m http.server 8000   then open http://localhost:8000

Sign in: user ID  admin   password  Welcome@2026  (you will be asked to change it).
The administrator then gives each person their own temporary password in Masters > Users.

Data is saved in your browser on this computer until the shared database is connected.
GPS punch-in works on localhost; on a phone it needs the https Railway link.

Folders
  index.html            the whole app (built from src/)
  sw.js, manifest.webmanifest, icons/   installable app files
  DATA_MODEL.md         tables and fields for the shared database
  src/                  source files; edit here, then inside src run:  python build.py
                        (rebuilds the root index.html; also writes src/siteledger.html)
  artifact/             copy of the Claude artifact version
