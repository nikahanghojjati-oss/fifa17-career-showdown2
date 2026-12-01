#!/usr/bin/env python3
"""P3 Turquoise Clubhouse numeric bar: python3 tools/material-clubhouses/turquoise_check.py [ROOM ...] [--dir DIR] [--sib DIR].
Limits live in material_check.py LOOKS["TURQUOISE"]; the reasons are in project-documents/hc-art/material-clubhouses/turquoise/COLOUR_STUDY.md."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import material_check
sys.argv = [sys.argv[0], "turquoise"] + sys.argv[1:]
material_check.main()
