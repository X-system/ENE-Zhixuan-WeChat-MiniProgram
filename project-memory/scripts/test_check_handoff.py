"""Negative-path tests use in-memory fixtures and never modify project files."""
import unittest
from pathlib import Path
from check_handoff import check_manifest


class ManifestTests(unittest.TestCase):
    def test_pending_is_not_archived(self):
        asset = {"id": "X-001", "purpose": "pending file", "approval_status": "unknown", "storage_status": "pending"}
        self.assertEqual(check_manifest({"assets": [asset]}, Path("/nonexistent")), [])

    def test_duplicate_id(self):
        asset = {"id": "X-001", "purpose": "pending file", "approval_status": "unknown", "storage_status": "pending"}
        self.assertTrue(any("duplicate asset ID" in x for x in check_manifest({"assets": [asset, asset]}, Path("/nonexistent"))))

    def test_false_approval(self):
        asset = {"id": "X-001", "purpose": "pending file", "approval_status": "approved", "storage_status": "pending"}
        self.assertTrue(any("approval has no user evidence" in x for x in check_manifest({"assets": [asset]}, Path("/nonexistent"))))

    def test_missing_original(self):
        asset = {"id": "X-001", "purpose": "test", "approval_status": "unknown", "storage_status": "repo_archived", "repo_path": "project-memory/references/test.png", "bytes": 1, "sha256": "0" * 64}
        self.assertTrue(any("missing local original" in x for x in check_manifest({"assets": [asset]}, Path("/nonexistent"))))

    def test_missing_runtime_inventory(self):
        tree = {"assets/test.png": {"type": "blob", "sha": "0" * 40, "size": 1}}
        self.assertIn("runtime asset inventory incomplete or stale", check_manifest({"assets": []}, Path("/nonexistent"), tree))


if __name__ == "__main__":
    unittest.main()
