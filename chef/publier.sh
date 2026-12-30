#!/bin/sh
# Publie le travail en cours : vérification, branche, commit, pull request, fusion dans main (le site se met à jour seul).
#   sh chef/publier.sh 115 "titre court" "description de la pull request"
# Variables facultatives : SIGNATURE_COMMIT (lignes ajoutées au message), SIGNATURE_PR (ajoutées à la description),
# SANS_FUSION=1 (s'arrête après la pull request). Demande git et gh connectés. Rien n'est publié si la vérification échoue.
set -eu
[ $# -eq 3 ] || { echo 'usage : sh chef/publier.sh numero "titre" "description"'; exit 2; }
cd "$(dirname "$0")/.."
[ "$(git branch --show-current)" = main ] || { echo 'Place-toi sur main (tes modifications en cours suivent).'; exit 1; }
git pull -q --ff-only origin main
python3 chef/verifier.py
[ -n "$(git status --porcelain)" ] || { echo 'Rien à publier.'; exit 0; }
git checkout -q -b "chef/lot-$1"
git add -A
git commit -qm "Lot $1 : $2
${SIGNATURE_COMMIT:+
$SIGNATURE_COMMIT}"
git push -q origin "chef/lot-$1"
depot=$(git remote get-url origin | sed -E 's#^.*[:/]([^/]+/[^/]+)$#\1#; s#\.git$##')
pr=$(gh api "repos/$depot/pulls" -f title="Lot $1 : $2" -f head="chef/lot-$1" -f base=main -f body="$3${SIGNATURE_PR:+

$SIGNATURE_PR}" --jq .number)
echo "Pull request n° $pr créée."
[ "${SANS_FUSION:-}" = 1 ] && exit 0
sleep 4
gh api -X PUT "repos/$depot/pulls/$pr/merge" -f merge_method=merge --jq .merged
git checkout -q main
git pull -q --ff-only origin main
