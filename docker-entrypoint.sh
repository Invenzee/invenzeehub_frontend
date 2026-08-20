#!/bin/sh
set -eu

API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:5000/api}"

# Escape for safe embedding in a JS string
escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

mkdir -p ./public
cat > ./public/env.js <<EOF
window.__ENV__ = {
  NEXT_PUBLIC_API_URL: "$(escape_js "$API_URL")"
};
EOF

exec "$@"
