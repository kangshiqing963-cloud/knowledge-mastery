#!/usr/bin/env python3
"""Run the core offline checks using the Python standard library."""
import sys
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "skills" / "knowledge-mastery" / "scripts"))
suite = unittest.defaultTestLoader.discover(str(ROOT / "tests"))
ok = unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful()
raise SystemExit(0 if ok else 1)
