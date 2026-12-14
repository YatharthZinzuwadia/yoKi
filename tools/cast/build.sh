#!/bin/sh
# Rebuild the cast: body + clothes in Blender, textures, then compression. Names optional.
#   sh tools/cast/build.sh [mother father …]
blender -b -P tools/cast/make_cast.py -- "${@:-all}" 2>&1 | grep -E "\[cast\].*KB|Traceback|Error" 
python tools/cast/textures.py
node tools/cast/pack.mjs "$@" | grep "→"
