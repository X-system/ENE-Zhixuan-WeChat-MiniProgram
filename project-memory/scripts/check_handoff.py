#!/usr/bin/env python3
"""Read-only continuity checks. Run from any directory; no upload/network/rewrites."""
import argparse
import hashlib
import json
import re
from pathlib import Path, PurePosixPath

REQUIRED = ["START.md", "STATE.json", "HANDOFF.md", "DESIGN.md", "FUNCTION_MAP.md",
            "STORAGE.md", "ASSETS.json", "ASSET_INDEX.md", "VALIDATION.md", "BRANCHES.md"]


def check_manifest(data, root, runtime_tree=None, full_local=False):
    errors = []
    ids = set()
    paths = set()
    assets = data.get("assets", [])
    for item in assets + data.get("historical_candidates", []):
        ident = item.get("id")
        if not ident or ident in ids:
            errors.append("missing/duplicate asset ID: " + str(ident))
        ids.add(ident)
        if not item.get("purpose") or not item.get("approval_status"):
            errors.append(f"{ident}: missing purpose/approval status")
        if item.get("approval_status") == "approved" and not item.get("approval_evidence"):
            errors.append(f"{ident}: approval has no user evidence")
        repo_path = item.get("repo_path")
        source = item.get("source", {})
        if not repo_path and not source.get("library_file_id") and item.get("storage_status") != "pending":
            errors.append(f"{ident}: no durable locator")
        if not repo_path:
            continue
        path = PurePosixPath(repo_path)
        if path.is_absolute() or ".." in path.parts or "scratch" in path.parts:
            errors.append(f"{ident}: unsafe/transient repo path")
            continue
        if repo_path in paths:
            errors.append(f"{ident}: duplicate repo path")
        paths.add(repo_path)
        if item.get("storage_status") != "repo_archived":
            continue
        if not item.get("sha256") and not item.get("git_blob_sha"):
            errors.append(f"{ident}: archived file has no content hash")
        is_runtime = repo_path.startswith("assets/")
        if is_runtime and runtime_tree is not None:
            entry = runtime_tree.get(repo_path)
            if not entry or entry.get("sha") != item.get("git_blob_sha") or entry.get("size") != item.get("bytes"):
                errors.append(f"{ident}: runtime tree/hash/size mismatch")
        if full_local or not is_runtime or runtime_tree is None:
            local = root / repo_path
            if not local.is_file():
                errors.append(f"{ident}: missing local original: {repo_path}")
                continue
            content = local.read_bytes()
            if len(content) != item.get("bytes"):
                errors.append(f"{ident}: byte count mismatch")
            if item.get("sha256") and hashlib.sha256(content).hexdigest() != item["sha256"]:
                errors.append(f"{ident}: SHA256 mismatch")
            blob_hash = hashlib.sha1(b"blob " + str(len(content)).encode() + b"\0" + content).hexdigest()
            if item.get("git_blob_sha") and blob_hash != item["git_blob_sha"]:
                errors.append(f"{ident}: Git blob mismatch")
    if runtime_tree is not None:
        expected = {p for p, e in runtime_tree.items() if p.startswith("assets/") and e.get("type") == "blob"}
        actual = {a.get("repo_path") for a in assets
                  if a.get("storage_status") == "repo_archived"
                  and a.get("repo_path", "").startswith("assets/")}
        if expected != actual:
            errors.append("runtime asset inventory incomplete or stale")
    return errors


def check(root, tree_path=None, full_local=False):
    memory = root / "project-memory"
    errors = ["missing document: " + name for name in REQUIRED if not (memory / name).is_file()]
    for name in ["AGENTS.md", "PROJECT_STATE.md", "VERSION_HISTORY.md", "project.config.json"]:
        if not (root / name).is_file():
            errors.append("missing root file: " + name)
    if errors:
        return errors
    state = json.loads((memory / "STATE.json").read_text())
    manifest = json.loads((memory / "ASSETS.json").read_text())
    if state.get("repository") != manifest.get("repository"):
        errors.append("repository mismatch")
    for key in ["working_branch", "bootstrap_branch", "code_baseline_commit", "user_acceptance_status", "storage_policy"]:
        if not state.get(key):
            errors.append("missing state key: " + key)
    if not re.fullmatch(r"[0-9a-f]{40}", state.get("code_baseline_commit", "")):
        errors.append("invalid code baseline SHA")
    if not state.get("stable_branch") or state.get("stable_branch") == state.get("working_branch"):
        errors.append("stable and development branches must be distinct")
    if not re.fullmatch(r"[0-9a-f]{40}", state.get("stable_baseline_commit", "")):
        errors.append("missing stable baseline SHA")
    if state.get("branch_policy") != "project-memory/BRANCHES.md":
        errors.append("missing branch policy locator")
    tree = None
    if tree_path:
        raw_tree = json.loads(tree_path.read_text())
        if raw_tree.get("truncated"):
            errors.append("remote tree is truncated")
        tree = {x["path"]: x for x in raw_tree["tree"]}
    errors.extend(check_manifest(manifest, root, tree, full_local))
    config = json.loads((root / "project.config.json").read_text())
    ignores = config.get("packOptions", {}).get("ignore", [])
    if not any(x.get("type") == "folder" and x.get("value", "").strip("/") == "project-memory" for x in ignores):
        errors.append("project-memory not excluded from mini-program package")
    design = (memory / "DESIGN.md").read_text()
    for i in range(1, 12):
        if f"D{i:02}" not in design:
            errors.append(f"missing design requirement D{i:02}")
    return errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--runtime-tree", type=Path, help="GitHub recursive tree JSON, for read-only API workspaces")
    parser.add_argument("--full-local", action="store_true", help="also require runtime bytes in local checkout")
    args = parser.parse_args()
    try:
        problems = check(args.root.resolve(), args.runtime_tree, args.full_local)
    except (OSError, ValueError, KeyError) as exc:
        problems = [str(exc)]
    print(json.dumps({"ok": not problems, "errors": problems,
                      "note": "Static check only; not remote-write proof, user design approval, or device testing."}, ensure_ascii=False, indent=2))
    raise SystemExit(1 if problems else 0)
