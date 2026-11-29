#!/bin/sh
# Pin FR1-FR8 to the RC SHA: r100-fable/fr_regen.sh <RC SHA> <gameplay/r100 checkout> (run from the audit-packets checkout)
set -e
RC="$1"; CO="$2"
git -C "$CO" fetch -q --depth 1 origin "$RC" && git -C "$CO" checkout -q --detach "$RC"
python3 r100-fable/build_fr.py "$CO" r100-fable "$RC"
