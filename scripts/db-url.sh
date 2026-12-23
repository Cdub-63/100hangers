#!/usr/bin/env bash
# Prints the Supabase session pooler URL for the CLI's --remote flag.
#
# Why the pooler: the project's direct host (db.<ref>.supabase.co) is IPv6 only,
# and GitHub's hosted runners have no IPv6. The session pooler (Supavisor) speaks
# IPv4 on port 5432 and supports everything migrations need.
#
# Needs: PROJECT_REF, SUPABASE_POOLER_HOST, SUPABASE_DB_PASSWORD
set -euo pipefail
: "${PROJECT_REF:?}" "${SUPABASE_POOLER_HOST:?}" "${SUPABASE_DB_PASSWORD:?}"

# The password goes inside a URL, so characters like @ or / must be percent-encoded.
pw="$(python3 -c 'import os, urllib.parse; print(urllib.parse.quote(os.environ["SUPABASE_DB_PASSWORD"], safe=""))')"
[ -n "${GITHUB_ACTIONS:-}" ] && echo "::add-mask::$pw" >&2

echo "postgresql://postgres.${PROJECT_REF}:${pw}@${SUPABASE_POOLER_HOST}:5432/postgres"
