#!/usr/bin/env python3
"""Run unittest modules with `import torch` blocked, so no model can be loaded."""
import sys
import unittest

sys.modules["torch"] = None
program = unittest.main(module=None, argv=["model-free", *sys.argv[1:]], exit=False)
result = program.result
print(f"MODEL_FREE ran={result.testsRun} failures={len(result.failures)} "
      f"errors={len(result.errors)} skipped={len(result.skipped)}")
sys.exit(0 if result.wasSuccessful() and result.testsRun else 1)
