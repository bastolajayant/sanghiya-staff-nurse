#!/usr/bin/env python3
"""Validate bank/*.json + paper2/*.json and emit bank/bundle.js (stdlib only).

Usage:
  python check_bank.py              # validate & rebuild bank/bundle.js
  python check_bank.py --self-test  # run built-in validator assertion check
"""
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BANK_DIR = ROOT / "bank"
PAPER2_FILE = ROOT / "paper2" / "subjective-prompts.json"
BUNDLE_FILE = BANK_DIR / "bundle.js"

# Official Federal PSC 2080/10/22 Paper I question counts per unit
OFFICIAL_WEIGHTS = {
    "IA": 10, "IB": 10,
    "U01": 4, "U02": 4, "U03": 6, "U04": 5,
    "U05": 3, "U06": 2, "U07": 2, "U08": 2, "U09": 2,
}
REQUIRED_FIELDS = (
    "id", "scope", "paper", "part", "subject", "unit", "subtopic",
    "stem", "options", "answer", "explanation", "source", "source_type",
    "difficulty", "pattern", "status",
)
VALID_SCOPES = {"shared", "federal", "gandaki"}
VALID_ANSWERS = {"A", "B", "C", "D"}
VALID_DIFF = {"easy", "medium", "hard"}
VALID_PATTERNS = {"recall", "except_trap", "priority_first", "calc", "nepal_protocol", "vignette"}
VALID_SOURCE_TYPES = {
    "psc_past_recalled", "original_from_guideline", "textbook_rewrite",
    "paid_personal_import", "ai_draft_unverified",
}
VALID_STATUS = {"active", "draft"}


def validate_questions(items, origin="<memory>"):
    errors = []
    seen_ids = set()
    seen_stems = {}
    if not isinstance(items, list):
        return [f"{origin}: expected a JSON array"]
    for idx, q in enumerate(items, 1):
        label = f"{origin}[{idx}] ({q.get('id', '?')})" if isinstance(q, dict) else f"{origin}[{idx}]"
        if not isinstance(q, dict):
            errors.append(f"{label}: entry must be an object")
            continue
        for f in REQUIRED_FIELDS:
            if f not in q or q[f] in ("", None):
                errors.append(f"{label}: missing/empty '{f}'")
        qid = q.get("id")
        if qid in seen_ids:
            errors.append(f"{label}: duplicate id '{qid}'")
        seen_ids.add(qid)
        stem_key = " ".join(str(q.get("stem", "")).lower().split())
        if stem_key in seen_stems:
            errors.append(f"{label}: duplicate stem matches '{seen_stems[stem_key]}'")
        else:
            seen_stems[stem_key] = qid
        opts = q.get("options")
        if not isinstance(opts, dict) or set(opts.keys()) != VALID_ANSWERS:
            errors.append(f"{label}: options must be object with exact uppercase keys A, B, C, D")
        elif any(not str(v).strip() for v in opts.values()):
            errors.append(f"{label}: empty option text")
        if q.get("answer") not in VALID_ANSWERS:
            errors.append(f"{label}: answer must be uppercase A, B, C, or D (PSC Note 6)")
        if q.get("unit") not in OFFICIAL_WEIGHTS:
            errors.append(f"{label}: invalid unit '{q.get('unit')}'")
        if q.get("scope") not in VALID_SCOPES:
            errors.append(f"{label}: invalid scope '{q.get('scope')}'")
        if q.get("difficulty") not in VALID_DIFF:
            errors.append(f"{label}: invalid difficulty '{q.get('difficulty')}'")
        if q.get("pattern") not in VALID_PATTERNS:
            errors.append(f"{label}: invalid pattern '{q.get('pattern')}'")
        if q.get("source_type") not in VALID_SOURCE_TYPES:
            errors.append(f"{label}: invalid source_type '{q.get('source_type')}'")
        if q.get("status") not in VALID_STATUS:
            errors.append(f"{label}: invalid status '{q.get('status')}'")
        if q.get("source_type") == "ai_draft_unverified" and q.get("status") == "active":
            errors.append(f"{label}: unverified AI draft cannot have status='active'")
    return errors


def validate_paper2(items):
    errors = []
    if not isinstance(items, list):
        return ["paper2: expected a JSON array"]
    seen = set()
    for idx, p in enumerate(items, 1):
        pid = p.get("id", f"idx-{idx}") if isinstance(p, dict) else f"idx-{idx}"
        if pid in seen:
            errors.append(f"paper2[{idx}]: duplicate id '{pid}'")
        seen.add(pid)
        for f in ("id", "section", "unit", "marks", "prompt", "key_points"):
            if f not in p or not p[f]:
                errors.append(f"paper2[{pid}]: missing '{f}'")
        if p.get("section") not in {"A", "B"}:
            errors.append(f"paper2[{pid}]: section must be A or B")
        if p.get("marks") not in {5, 10}:
            errors.append(f"paper2[{pid}]: marks must be 5 or 10")
    return errors


def self_test():
    good = [{
        "id": "t-0001", "scope": "shared", "paper": "P1", "part": "I",
        "subject": "GA", "unit": "IA", "subtopic": "test", "stem": "Q?",
        "options": {"A": "1", "B": "2", "C": "3", "D": "4"}, "answer": "B",
        "explanation": "Why.", "source": "S", "source_type": "original_from_guideline",
        "difficulty": "easy", "pattern": "recall", "status": "active",
    }]
    assert validate_questions(good) == [], "valid question failed"
    bad_ans = [dict(good[0], id="t-0002", answer="b")]
    assert any("uppercase" in e for e in validate_questions(bad_ans)), "lowercase answer not caught"
    bad_ai = [dict(good[0], id="t-0003", source_type="ai_draft_unverified", status="active")]
    assert any("unverified AI draft" in e for e in validate_questions(bad_ai)), "active AI draft not caught"
    dup = [good[0], dict(good[0])]
    assert any("duplicate" in e for e in validate_questions(dup)), "duplicate not caught"
    print("self-test OK")


def main():
    if "--self-test" in sys.argv:
        self_test()
        return 0
    all_q = []
    errors = []
    for path in sorted(BANK_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            errors.append(f"{path.name}: expected JSON array")
            continue
        all_q.extend(data)
    errors.extend(validate_questions(all_q, "bank/*.json"))

    paper2 = []
    if PAPER2_FILE.exists():
        paper2 = json.loads(PAPER2_FILE.read_text(encoding="utf-8"))
        errors.extend(validate_paper2(paper2))

    if errors:
        print(f"VALIDATION FAILED ({len(errors)} error(s)):", file=sys.stderr)
        for e in errors:
            print("  -", e, file=sys.stderr)
        return 1

    active = [q for q in all_q if q["status"] == "active"]
    counts = Counter(q["unit"] for q in active)
    print(f"OK: {len(active)} active MCQs ({len(all_q) - len(active)} draft), {len(paper2)} Paper II prompts")
    for unit, target in OFFICIAL_WEIGHTS.items():
        have = counts.get(unit, 0)
        flag = "" if have >= target else " [NEEDS MORE FOR FULL MOCK]"
        print(f"  {unit}: {have:3d} (mock needs {target:2d}){flag}")

    # ponytail: generated static bundle so index.html works offline on file:// AND GitHub Pages with zero build tools.
    # Upgrade to lazy per-unit fetch() if bank exceeds ~3,000 questions (>2 MB).
    payload = (
        "// Auto-generated by check_bank.py — edit bank/*.json instead.\n"
        f"window.BUILTIN_BANK = {json.dumps(all_q, ensure_ascii=False, indent=2)};\n"
        f"window.PAPER2_PROMPTS = {json.dumps(paper2, ensure_ascii=False, indent=2)};\n"
    )
    BUNDLE_FILE.write_text(payload, encoding="utf-8")
    print(f"Wrote {BUNDLE_FILE.relative_to(ROOT)} ({BUNDLE_FILE.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
