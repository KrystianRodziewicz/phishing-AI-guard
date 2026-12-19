import importlib.util
import json
import subprocess
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("comparison", HERE / "compare_validation.py")
comparison = importlib.util.module_from_spec(spec)
spec.loader.exec_module(comparison)


class ComparisonTests(unittest.TestCase):
    def test_confusion_matrix_uses_phishing_as_positive(self):
        result = comparison.metrics([0, 0, 1, 1], [0, 1, 0, 1])
        self.assertEqual([result[k] for k in ("tn", "fp", "fn", "tp")], [1, 1, 1, 1])
        self.assertEqual(result["precision"], 0.5)
        self.assertEqual(result["recall"], 0.5)
        self.assertEqual(result["false_positive_rate"], 0.5)

    def test_no_detections_is_not_perfect_precision(self):
        result = comparison.metrics([0, 1], [0, 0])
        self.assertEqual(result["precision"], 0.0)
        self.assertEqual(result["recall"], 0.0)
        self.assertEqual(result["fn"], 1)

    def test_worker_distinguishes_invalid_low_medium_and_no_warning(self):
        completed = subprocess.run(
            ["node", "--experimental-strip-types", str(HERE / "evaluate_url_rules.mjs")],
            input=json.dumps([
                "https://demobank.example", "http://127.0.0.1/login",
                "https://demobnak.example", "https://example.com/?token=TEST#TEST",
                "https://",
            ]), text=True, capture_output=True, check=True,
        )
        outcomes = json.loads(completed.stdout)
        self.assertEqual([o["level"] for o in outcomes], [0, 1, 2, 0, 0])
        self.assertEqual([o["valid"] for o in outcomes], [True, True, True, True, False])
        self.assertEqual(set(outcomes[1]["codes"]), {"http_address", "ip_address_host"})
        self.assertEqual(outcomes[2]["codes"], ["brand_typo_candidate"])
        self.assertNotIn("TEST", completed.stdout)


if __name__ == "__main__":
    unittest.main()
