"""Stack QA screenshots into one tall image: python tools/qa/stack.py out name1 name2 ... (files in tools/qa/out)."""
import os, sys
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
ims = [Image.open(os.path.join(D, n + ".png")).convert("RGB") for n in sys.argv[2:]]
W = Image.new("RGB", (max(i.width for i in ims), sum(i.height for i in ims)))
y = 0
for i in ims:
    W.paste(i, (0, y))
    y += i.height
W.save(os.path.join(D, sys.argv[1] + ".png"))
