import ast
import hashlib
import importlib.util
import ipaddress
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("path_controls", HERE / "check_path_controls.py")
controls = importlib.util.module_from_spec(spec)
spec.loader.exec_module(controls)


class PathControlTests(unittest.TestCase):
    def test_curated_controls_are_twelve_distinct_urls_on_four_groups(self):
        rows = controls.load_controls(HERE / "legitimate-path-controls.csv")
        self.assertEqual(len(rows), 12)
        self.assertEqual(len({r["domain_group"] for r in rows}), 4)

    def test_features_match_original_training_without_running_training(self):
        source = ast.parse((HERE / "train_baseline.py").read_text())
        function = next(n for n in source.body if isinstance(n, ast.FunctionDef) and n.name == "features")
        namespace = {"urlsplit": urlsplit, "ipaddress": ipaddress}
        exec(compile(ast.Module(body=[function], type_ignores=[]), "training-features-only", "exec"), namespace)
        for url in ["https://docs.python.org/3/library/pathlib.html", "https://example.com", "http://127.0.0.1/a/2?x=3&y=4#test", "https://user:pass@example.com/a"]:
            self.assertEqual(controls.features(url), namespace["features"](url))

    def test_path_change_preserves_host_only_features(self):
        names = ["host_length", "host_dots", "host_hyphens", "host_digits", "host_unique_characters", "ip_host"]
        idx = [controls.FEATURE_NAMES.index(n) for n in names]
        values = [controls.features(url) for url in ["https://docs.python.org", "https://docs.python.org/", "https://docs.python.org/3/library/pathlib.html"]]
        self.assertEqual([values[0][i] for i in idx], [values[2][i] for i in idx])
        self.assertEqual([v[8] for v in values], [0, 1, 3])

    def test_cli_with_locally_trained_fixture_models_does_not_modify_them(self):
        import joblib
        import numpy as np
        import sklearn
        from sklearn.linear_model import LogisticRegression
        from sklearn.pipeline import make_pipeline
        from sklearn.preprocessing import StandardScaler

        with tempfile.TemporaryDirectory() as td:
            folder = Path(td)
            split = folder / "splits-v1"
            split.mkdir()
            manifest = {"label_mapping": "1 phishing / 0 legitimate", "parts": {}}
            for name in ("train", "validation"):
                path = split / (name + ".csv")
                path.write_text("record_id,domain_group\nfixture,python.org\n")
                manifest["parts"][name] = {"sha256": controls.file_hash(path)}
            manifest_path = split / "split-manifest.json"
            manifest_path.write_text(json.dumps(manifest))
            # A sentinel that cannot be parsed as CSV; it must never be opened.
            (split / "test.csv").write_bytes(b"\xffNOT TEST DATA")
            addresses = ["https://docs.python.org", "https://example.com", "http://127.0.0.1/a/2", "http://demobnak.example/login"]
            x = np.array([controls.features(url) for url in addresses], dtype=float)
            y = np.array([0, 0, 1, 1])
            hashes = {}
            for name, variants in [("baseline-v1", ["logistic_with_protocol", "logistic_without_protocol"]), ("baseline-host-v1", ["logistic_host_only"])]:
                path = folder / name
                path.mkdir()
                metadata = {"sklearn": sklearn.__version__, "label_mapping": "1 phishing / 0 legitimate", "decision_threshold": 0.5,
                            "split_manifest_sha256": controls.file_hash(manifest_path), "test_evaluated": False}
                saved = {"models": {}, "metadata": metadata}
                for variant in variants:
                    names = (controls.FEATURE_NAMES if variant == "logistic_with_protocol" else controls.FEATURE_NAMES[:-1] if variant == "logistic_without_protocol" else
                             ["host_length", "host_dots", "host_hyphens", "host_digits", "host_unique_characters", "ip_host"])
                    idx = [controls.FEATURE_NAMES.index(n) for n in names]
                    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
                    model.fit(x[:, idx], y)
                    saved["models"][variant] = {"pipeline": model, "feature_names": names}
                joblib.dump(saved, path / "models.joblib")
                (path / "validation-results.json").write_text(json.dumps(dict(metadata, results={})))
                hashes[name] = controls.file_hash(path / "models.joblib")
            command = [sys.executable, str(HERE / "check_path_controls.py"), "--data-dir", str(folder)]
            subprocess.run(command, capture_output=True, text=True, check=True)
            result_path = folder / "path-controls-v1/results.json"
            result = json.loads(result_path.read_text())
            self.assertEqual(len(result["cases"]), 12)
            self.assertEqual(result["summary"]["rules"]["any_warning"], 0)
            self.assertEqual(result["overlap_with_existing_splits"]["train"]["shared_domain_groups"], ["python.org"])
            for name, digest in hashes.items():
                self.assertEqual(controls.file_hash(folder / name / "models.joblib"), digest)
            for row in result["cases"]:
                predictions = row["predictions"]["logistic_host_only"]
                self.assertEqual(predictions["documentation_path"]["score"], predictions["synthetic_empty_path"]["score"])
            second = subprocess.run(command, capture_output=True, text=True)
            self.assertNotEqual(second.returncode, 0)
            self.assertIn("Report already exists", second.stderr)


if __name__ == "__main__":
    unittest.main()
