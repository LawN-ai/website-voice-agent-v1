#!/usr/bin/env bash
# Pushes screenshots to the `pr-evidence` branch so a PR or issue comment can show them inline
# (GitHub has no API to attach images to a comment). The branch holds only evidence
# files, never app code, and is never merged.
# Usage: push-evidence.sh <source-dir> <path-in-branch>
set -euo pipefail

source_dir="$1"
dest_path="$2"
branch="pr-evidence"
worktree="evidence-branch"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

if git ls-remote --exit-code --heads origin "$branch" > /dev/null; then
  git fetch --depth 1 origin "$branch"
  git worktree add -B "$branch" "$worktree" FETCH_HEAD
else
  git worktree add --orphan -b "$branch" "$worktree"
fi

mkdir -p "$worktree/$dest_path"
find "$source_dir" -maxdepth 1 -name '*.png' -exec cp {} "$worktree/$dest_path/" \;

cd "$worktree"
git add -A
if git diff --cached --quiet; then
  echo "No screenshots to push"
  exit 0
fi
git commit -q -m "Evidence for $dest_path"
git push -q origin "HEAD:refs/heads/$branch"
echo "Pushed screenshots to $branch/$dest_path"
