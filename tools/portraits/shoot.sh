#!/bin/sh
# The sitters for the drawings of 02.1, each on green (needs `yarn dev`).
shot() { W=1000 H=1000 node tools/qa/lab-shot.mjs "lab=cast&who=$2&clip=idle&t=1&cam=face&key&dist=$4&turn=$3&face=smile:$5" "g_$1"; }
shot father father 0.22 1.7 0
shot mother mother -0.22 1.7 0.1
shot kid_boy kid_boy 0.15 1.6 0.15
shot brother kid_boy -0.25 1.6 0.25
shot yoki yoki 0.45 1.45 0
shot her her -0.4 1.5 0.1
