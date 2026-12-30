# What the Game controls buttons do. WHAT and WHERE come from .github/workflows/controls.yml. Every press is one ordinary change, so nothing is ever lost.
set -euo pipefail
git config user.name "Game controls"; git config user.email "game-controls@users.noreply.github.com"
case "$WHERE" in Website) L=main;; "Online game") L=online;; Both) L="main online";; *) echo "Which game?"; exit 1;; esac
for b in $L; do
  git checkout -q -B "$b" "origin/$b"
  case "$WHAT" in
    "Show Back soon") echo "Everyone sees the Back soon page while this file is here." > closed; git add closed; git diff --cached --quiet || git commit -qm "Show Back soon";;
    "Bring the game back") git rm -q --ignore-unmatch closed; git diff --cached --quiet || git commit -qm "Bring the game back";;
    "Undo the last update") c=$(git log -1 --format=%H -- site server); echo "Undoing: $(git log -1 --format=%s "$c")"; git revert --no-edit "$c" >/dev/null;; # pressed twice, it puts the update back
    *) echo "Do what?"; exit 1;;
  esac
  [ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$b")" ] && echo "$b: nothing to change" || { git push -q origin "$b"; echo "$b: done. Live in a minute or two."; }
done
