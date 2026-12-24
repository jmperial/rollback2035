#!/bin/bash
# Bundle the parts of three.js the game uses (entry.js) into one minified script: src/vendor/three.min.js
set -e
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm install --silent --no-audit --no-fund
mkdir -p ../../src/vendor
{ printf '/* three.js r187 (subset) — https://threejs.org\n\n'; cat node_modules/three/LICENSE; printf '\n*/\n'
  npx esbuild entry.js --bundle --format=iife --global-name=THREE --minify --legal-comments=none --target=es2020 --log-level=warning
} > ../../src/vendor/three.min.js
echo "src/vendor/three.min.js: $(wc -c < ../../src/vendor/three.min.js) bytes"
