#!/usr/bin/env python3
"""Reads Unreal's automation test report (index.json of -ReportExportPath) and fails on failures (doc 17, "CI").

    python3 unreal/Scripts/check_test_report.py <report dir> [--min-tests 10] [--summary $GITHUB_STEP_SUMMARY] [--public out.json]

Exit 0 when every test passed and at least --min-tests ran; 1 otherwise. Prints one line per test that did not pass
and, with --summary, appends a Markdown table for the GitHub job summary. The report folder itself holds the engine's own
report page and its messages, so it is never uploaded: --public writes the names, results and our own messages as JSON.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from public_log import test_message  # noqa: E402


def load(report_dir):
    p = Path(report_dir) / 'index.json'
    if not p.exists():
        raise FileNotFoundError('%s not found: did the tests run?' % p)
    text = p.read_text(encoding='utf-8-sig')     # Unreal writes a byte order mark
    return json.loads(text)


def summarize(report):
    tests = report.get('tests', [])
    rows = []
    for t in tests:
        state = t.get('state', 'Unknown')
        errors = [test_message(e.get('event', {}).get('message', ''), e.get('filename', '')) for e in t.get('entries', []) if e.get('event', {}).get('type') == 'Error']
        rows.append((t.get('fullTestPath', t.get('testDisplayName', '?')), state, errors))
    passed = sum(1 for r in rows if r[1] == 'Success')
    failed = [r for r in rows if r[1] not in ('Success', 'Skipped')]
    return rows, passed, failed


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('report_dir')
    ap.add_argument('--min-tests', type=int, default=10)
    ap.add_argument('--summary')
    ap.add_argument('--public')
    a = ap.parse_args(argv)
    try:
        report = load(a.report_dir)
    except (OSError, ValueError) as exc:
        print('test report: %s' % exc)
        return 1
    rows, passed, failed = summarize(report)
    print('automation tests: %d run, %d passed, %d not passed' % (len(rows), passed, len(failed)))
    for name, state, errors in failed:
        print('  %s: %s %s' % (name, state, ' | '.join(errors)[:500]))
    if a.public:
        with open(a.public, 'w', encoding='utf-8') as f:
            json.dump([dict(test=name, state=state, errors=errors) for name, state, errors in rows], f, indent=1)
    if a.summary:
        with open(a.summary, 'a') as f:
            f.write('### Unreal automation tests\n\n%d run, %d passed, %d not passed\n\n| test | result |\n|---|---|\n' % (len(rows), passed, len(failed)))
            for name, state, _errors in rows:
                f.write('| %s | %s |\n' % (name, state))
    if len(rows) < a.min_tests:
        print('only %d tests ran (want at least %d)' % (len(rows), a.min_tests))
        return 1
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
