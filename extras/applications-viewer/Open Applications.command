#!/bin/zsh -l
# Double-click to open the applications viewer. Close this window to stop it.
cd "$(dirname "$0")"
curl -s -o /dev/null http://localhost:4380/ && { open http://localhost:4380; exit; }
(sleep 1; open http://localhost:4380) &
exec node server.mjs
