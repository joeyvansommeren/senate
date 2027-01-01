#!/bin/zsh
# Draw the growth of great works from all four sides, and make their small pictures and tables.
# Use: art/great.sh great_bronze great_temple circus kit     SIDES=0 for one side, OUT = folder for the tables
# The pictures go to $TMPDIR/senate-art/s. Fill that folder first with art/unpack.py, and pack it after with art/pack.py: see art/README.md.
set -e; cd "${0:A:h}/.."; W=${TMPDIR:-/private/tmp}; B=/Applications/Blender.app/Contents/MacOS/Blender; sides=${SIDES:-0123}
for name in "$@"; do
    answers=($name); [[ $name == great_bronze ]] && answers+=(great_bronze-potter great_bronze-god)
    for work in $answers; do for side in ${(s::)sides}; do $B -b --factory-startup --python-exit-code 1 -P art/great_grow.py -- $work $side > $W/great-$work-$side.log 2>&1 || { grep -a -A12 Traceback $W/great-$work-$side.log; exit 1 }; done; done
done
python3 art/great_sheets.py $W/senate-art/s ${OUT:-art/out/works} "$@"
