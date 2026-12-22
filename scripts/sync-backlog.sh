#!/usr/bin/env bash
# Creates the labels, milestones and issues in .github/backlog.json on GitHub.
# Safe to re-run: anything that already exists (by name or title) is skipped.
# Usage: scripts/sync-backlog.sh OWNER/REPO
set -euo pipefail

repo="${1:?usage: scripts/sync-backlog.sh OWNER/REPO}"
file="$(dirname "$0")/../.github/backlog.json"

existing_labels="$(gh api "repos/$repo/labels?per_page=100" --jq '.[].name')"
jq -c '.labels[]' "$file" | while read -r l; do
  name="$(jq -r .name <<<"$l")"
  if grep -Fxq "$name" <<<"$existing_labels"; then continue; fi
  gh api "repos/$repo/labels" -f name="$name" -f color="$(jq -r .color <<<"$l")" \
    -f description="$(jq -r .description <<<"$l")" --silent
  echo "label: $name"
done

existing_ms="$(gh api "repos/$repo/milestones?state=all&per_page=100" --jq '.[].title')"
jq -c '.milestones[]' "$file" | while read -r m; do
  title="$(jq -r .title <<<"$m")"
  if grep -Fxq "$title" <<<"$existing_ms"; then continue; fi
  gh api "repos/$repo/milestones" -f title="$title" -f description="$(jq -r .description <<<"$m")" --silent
  echo "milestone: $title"
done

ms_json="$(gh api "repos/$repo/milestones?state=all&per_page=100" --jq 'map({(.title): .number}) | add')"
existing_issues="$(gh api "repos/$repo/issues?state=all&per_page=100" --jq '.[].title')"
jq -c '.issues[]' "$file" | while read -r i; do
  title="$(jq -r .title <<<"$i")"
  if grep -Fxq "$title" <<<"$existing_issues"; then continue; fi
  ms_num="$(jq -r --arg t "$(jq -r .milestone <<<"$i")" '.[$t]' <<<"$ms_json")"
  jq -n --argjson i "$i" --argjson ms "$ms_num" \
    '{title: $i.title, body: $i.body, labels: $i.labels, milestone: $ms}' |
    gh api "repos/$repo/issues" --input - --silent
  echo "issue: $title"
done
