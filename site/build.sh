#!/usr/bin/env bash
# Build the public start page's demo viewer into site/demo/ from the made-up run in site/demo-run/.
# Only the demo run is read; no real assignment goes into the site.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
python3 "$HERE/../skill/arsenal/ui/build_static.py" "$HERE/demo-run" "$HERE/demo"
echo "The site is ready in $HERE (serve the folder and open index.html)."
