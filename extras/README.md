# Extras

Three small tools that sit on top of career-ops. They run on your own computer. None of them submits an application: you review each form and submit it yourself.

Run `npm install` in the repository root first. The `.command` files are for macOS; the commands shown work anywhere Node.js does.

## Try it with sample data

```bash
node extras/applications-viewer/server.mjs --sample
```

Open http://localhost:4380. The people, companies and jobs are made up and live in a temporary folder, so your own tracker is not touched. **Open application** on a sample job leads to a sample form for trying the autofill extension.

## Applications viewer

Shows the jobs in your tracker with their resume, cover letter, answers and history. Status changes go through `set-status.mjs`.

```bash
node extras/applications-viewer/server.mjs
```

On macOS, you can double-click `applications-viewer/Open Applications.command` instead.

It reads the tracker, `output/`, `reports/` and your name and country from `config/profile.yml`. Pay, location, answers and cover letter text come from an optional file, `data/applications-viewer/packets.json`, keyed by tracker number:

```json
{
  "12": {
    "pay": "$90,000", "location": "Remote", "travel": "None", "posted": "2026-01-02",
    "verdict": "Why it fits", "gap": "Main gap", "warning": "", "url": "https://...",
    "cover": "Cover letter text",
    "answers": [
      { "q": "Email", "a": "you@example.com", "kind": "ready" },
      { "q": "Why this company?", "a": "Draft text", "kind": "draft", "note": "Check the tone" },
      { "q": "Salary expectations", "a": "", "kind": "you" }
    ]
  }
}
```

- `ready`: a fact that can be filled in as it is.
- `draft`: written for you, so check it.
- `you`: only you can answer it. Use this for salary, work authorization, sponsorship and demographic questions.

career-ops does not write this file by itself. Ask your agent to create it in this format from your evaluated jobs. What you type in the viewer is saved beside it in `edits.json`. Git ignores both files; keep it that way, because they hold personal details.

## Autofill extension

Fills an open application form from the viewer, then lists what it filled, what to check and what needs you. It works in Chrome on Greenhouse, Ashby, Lever, Rippling and Workday pages. Workday has no special handling, so expect more to do by hand there. Any form can change without notice. State names and phone numbers follow US formats.

1. Start the viewer.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select `extras/autofill`.
3. Open a form for a job in your tracker and click the extension's button.

It matches the page to a job by the posting ID in the link. It never clicks Submit, and it blocks the page from submitting while it is filling. Sensitive questions are filled only with an answer you typed for a `you` question. It does not run on LinkedIn.

## Scan launcher (macOS)

Double-click `Start Job Search.command` to scan the job boards in `portals.yml`, then open Claude Code on what it found. Set up career-ops first (see the main README).
