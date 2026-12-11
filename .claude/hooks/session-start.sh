#!/bin/bash
# Instaluje zależności w sesjach Claude Code w chmurze (lokalnie nic nie robi).
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}"
npm ci --no-audit --no-fund
