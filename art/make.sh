#!/bin/zsh
# Draw all art, or refresh named models in a warm cache. Use: art/make.sh [model names]
# PARTS = Blender processes at once, OUT = folder for the sheets, TMPDIR = folder for the work files.
set -e; cd "${0:A:h}/.."; W=${TMPDIR:-/private/tmp}/senate-art; B=/Applications/Blender.app/Contents/MacOS/Blender; N=${PARTS:-3}; mkdir -p $W/r $W/s $W/g
[[ $N == <1-> ]] || { echo 'PARTS must be a positive integer'; exit 1 }
# A depth study ends at the raw renders, even on a cold cache.
study=0
for name in "$@"; do
    if [[ $name == depth_* ]]; then study=1; fi
done
if ((study)); then
    for name in "$@"; do
        [[ $name == depth_* ]] || { echo 'Keep depth studies separate from game art'; exit 1 }
    done
else
    # Without the pictures of an earlier run, a part is not enough: then draw all.
    [[ -f $W/s/baths_1_0_0.png && ! -f $W/incomplete ]] || set --
    touch $W/incomplete
    [[ $# -eq 0 ]] && find $W -name "*.png" -delete
fi
pids=(); for ((i = 0; i < N; i++)); do $B -b --factory-startup --python-exit-code 1 -P art/render.py -- $W/r $i/$N "$@" > $W/log$i.txt 2>&1 & pids+=$!; done
failed=0
for p in $pids; do wait $p || failed=1; done
if ((failed)); then grep -h -A12 Traceback $W/log*.txt; exit 1; fi
if ((study)); then exit 0; fi
# In a long run Metal sometimes loses a material and paints it black. A short new run of those names repairs it.
# What is black again after that is deep shade, or a floor that another picture covers.
lost=(${=$(python3 art/check_black.py $W/r)})
if ((#lost)); then
    echo "Black places, drawn again: $lost"
    $B -b --factory-startup --python-exit-code 1 -P art/render.py -- $W/r 0/1 $lost > $W/log-again.txt 2>&1
    echo "Still black, look at them: $(python3 art/check_black.py $W/r)"
fi
python3 art/ground.py $W/g
python3 art/reduce.py $W/r $W/s --changed
python3 art/pack.py $W/s $W/g ${OUT:-art/out}
mv -f $W/incomplete $W/complete
