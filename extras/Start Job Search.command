#!/bin/zsh -l
# Double-click to scan for jobs, then open Claude Code to go through what it found.
cd "${0:A:h:h}" || exit 1
command -v node >/dev/null || { echo "Node.js isn't installed. Get it at https://nodejs.org, then run this again."; read -k1; exit 1; }
[ -d node_modules/playwright ] || PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install || { read -k1; exit 1; }
node doctor.mjs
echo "\nScanning company job boards...\n"
node scan.mjs
command -v claude >/dev/null || { echo "\nScan finished, but Claude Code isn't installed. Get it at https://claude.com/claude-code, then run this again."; read -k1; exit 0; }
claude "/career-ops pipeline"
