#!/usr/bin/env python3
"""What of the Unreal tools' output may stand in a public log (docs/design/17-unreal-engine.md, "CI").

The engine's source is licensed: it may not be shown to everyone, and the logs, summaries and artifacts of a public
repository are open to everyone. Compilers quote the source lines around an error, the engine's assertions quote the
expression that failed, and its shader and call-stack lines name its files. So nothing passes here unless it is known to
be ours or a fixed answer of a tool:
  - our own log lines (LogRathayuga, the import script), our automation tests with their result;
  - errors in our own files: file, line, the compiler's sentence without any name that does not stand in our own line;
  - where an error inside the engine was reached from our files (file and line of ours);
  - results: BUILD FAILED, Result: Failed (...), exit codes, a full disk, no memory, a crash;
  - with --device: what the graphics driver is (the picture job).
Everything else is counted, not shown. The full output is only to be had on one's own machine with one's own engine.

    <engine tool> 2>&1 | python3 unreal/Scripts/public_log.py [--device]     (ci_docker.sh does this on GitHub's machines)
    python3 unreal/Scripts/public_log.py --in <log file> [--device]
"""
import argparse
import collections
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))      # unreal/

OWN = re.compile(r'[\\/](?:project|unreal)[\\/]+((?:Source|Config|Scripts)[\\/]+[\w.\\/-]+)')
DIAG = re.compile(r'^\s*(?P<path>.+?)(?::(?P<l1>\d+)(?::(?P<c1>\d+))?|\((?P<l2>\d+)(?:[,-]\d+)*\))\s*:\s*'
                  r'(?P<kind>fatal error|error|warning|note)(?:\s+(?P<code>[A-Z]{1,5}\d+))?\s*:\s*(?P<msg>.*)$', re.I)
INCLUDED = re.compile(r'^\s*(?:In file included|\s+) from ')
STAMP = re.compile(r'^(?:\x1b\[[0-9;]*m)*(?:\[[\d.:-]+\]\[\s*\d+\])?')
LINE = re.compile(r'^(?::|\(|", line )(\d+)')
ASSET = re.compile(r'(?<![\w.])/Game/[\w/.-]+')
CATEGORY = re.compile(r'^(Log\w+): (?:(Error|Fatal|Warning|Display|Log|Verbose): )?')
TROUBLE = re.compile(r'\b(?:errors?|fatal|assertion|ensure|exception|unresolved|undefined symbol|callstack)\b', re.I)
QUOTED_CODE = re.compile(r'condition failed|assertion failed|\[File:', re.I)

# a fixed answer of a tool: only the part in the brackets is shown, and it can hold nothing else
RESULTS = [
    re.compile(r'^\s*(Result: \w+(?: \(\w+\))?)'),
    re.compile(r'\b(BUILD (?:SUCCESSFUL|FAILED))\b'),
    re.compile(r'(AutomationTool exiting with ExitCode=-?\d+ \(\w+\))'),
    re.compile(r'\b((?:Success|Failure) - \d+ error\(s\), \d+ warning\(s\))'),
    re.compile(r'(Total execution time: [\d.]+ seconds)'),
    re.compile(r'\b(ExitCode[=: ]\s*-?\d+)\b'),
]
STEP = re.compile(r'^\s*(\[\d+/\d+\]) (Compile|Link|Archive|WriteMetadata)\b')
TEST = re.compile(r'Test Completed\. Result=\{?(\w+)\}?.*?Path=\{?(Rathayuga\.[\w.]+)')
LINKER = re.compile(r'(undefined symbol|undefined reference|unresolved external symbol|duplicate symbol|multiple definition|unable to find library)', re.I)
REFERENCED = re.compile(r'referenced by (?:\S*[\\/])?(\w+\.(?:cpp|h)):(\d+)')
# our own words for what went wrong, said once
REASONS = [
    (re.compile(r'No space left on device|not enough space on the disk', re.I), 'the disk is full'),
    (re.compile(r'\bout of memory\b|Cannot allocate memory|signal 9\b|^Killed\b', re.I), 'the machine ran out of memory'),
    (re.compile(r'Signal 11|Segmentation fault|SIGSEGV|EXCEPTION_ACCESS_VIOLATION', re.I), 'the program crashed (it read a wrong address)'),
    (re.compile(r'Assertion failed', re.I), 'the engine stopped on an assertion'),
    (re.compile(r'Ensure condition failed', re.I), 'the engine reported a failed "ensure"'),
    (re.compile(r'Unhandled Exception|=== Critical error', re.I), 'the program ended with an unhandled error'),
    (re.compile(r'^docker: ', re.I), 'docker could not start the engine container'),
    (re.compile(r'^(?:/bin/)?(?:ba)?sh: .*(?:No such file|not found|Permission denied)', re.I), 'a program of the engine image was not found or may not run'),
    (re.compile(r'error while loading shared libraries', re.I), 'a system library is missing'),
    (re.compile(r'cannot open display|SDL_Init failed|No available video device', re.I), 'the window could not be opened (no display)'),
    (re.compile(r'Refusing to run with the root', re.I), 'the program refuses to run as root'),
    (re.compile(r'(?:SDK|toolchain).*(?:not (?:found|installed|valid)|missing)|Unable to find.*(?:SDK|toolchain)', re.I), 'an SDK or toolchain is missing'),
]
VULKAN = re.compile(r'\b(VK_(?:ERROR|TIMEOUT|INCOMPLETE|SUBOPTIMAL)\w*)\b')
DEVICE = re.compile(r'^(?:LogRHI|LogVulkanRHI|LogInit): (?:(?:Display|Log): )?[\w .,:/()=+-]*'
                    r'\b(?:Vulkan|device|GPU|driver|vendor|llvmpipe|lavapipe|SM5|SM6|RHI)\b[\w .,:/()=+-]*$', re.I)


def own_file(text):
    """(path from the repository's root, what follows it) when the text names a file of ours, else (None, '')."""
    for m in OWN.finditer(text):
        rel = re.sub(r'[\\/]+', '/', m.group(1)).rstrip('.')
        if '..' not in rel and os.path.isfile(os.path.join(ROOT, rel)):
            return 'unreal/' + rel, text[m.end():]
    return None, ''


_lines = {}


def own_line(path, number):
    """The text of a line of ours, '' when there is none."""
    if path not in _lines:
        try:
            with open(os.path.join(os.path.dirname(ROOT), path), encoding='utf-8', errors='replace') as f:
                _lines[path] = f.read().splitlines()
        except OSError:
            _lines[path] = []
    return _lines[path][number - 1] if 0 < number <= len(_lines[path]) else ''


def own_place(text):
    """'unreal/Source/...:12' for the first file of ours with a line number in the text, else None."""
    path, rest = own_file(text)
    m = LINE.match(rest)
    return '%s:%s' % (path, m.group(1)) if path and m else None


def sentence(msg, line=''):
    """The compiler's sentence: a quoted name stays only when it stands in our own line; what follows a colon goes."""
    if msg.endswith('No such file or directory'):
        return 'a file is not found'
    flag = re.search(r'\[-W[\w,+=-]+\]\s*$', msg)
    kept = []

    def quote(m):
        inner = m.group(1)
        kept.append("'%s'" % inner if (inner and inner in line) or re.fullmatch(r'[^\w\s]{1,2}', inner) else "'...'")
        return '\0%d\0' % (len(kept) - 1)

    msg = re.sub(r"""['"\u2018\u201c](.*?)['"\u2019\u201d]""", quote, msg[:flag.start()] if flag else msg)
    msg = re.split(r'''[:;(\[{<>'"\u2018\u201c]''', msg, maxsplit=1)[0]
    msg = re.sub(r'[^\w ,.\0-]', '', msg)[:200]
    msg = re.sub(r'\0(\d+)\0', lambda m: kept[int(m.group(1))], msg).replace('\0', '').strip()
    return (msg or 'the message is left out') + (' ' + flag.group(0).strip() if flag else '')


def test_message(message, filename=''):
    """The text of a failed automation test: ours when our own file or our own check wrote it."""
    ours = own_file((filename or '').replace('\\', '/'))[0] is not None or message.startswith("Expected '")
    return message if ours and not QUOTED_CODE.search(message) else '(a message of the engine, left out)'


class Filter:
    """feed() a line, get the lines that may be shown."""

    def __init__(self, device=False):
        self.device, self.seen, self.hidden, self.read = device, set(), 0, 0
        self.pending = []          # "included from" places of ours, shown when an error follows
        self.in_error = False      # after an error: the notes that belong to it

    def once(self, text):
        if text in self.seen:
            return []
        self.seen.add(text)
        return [text]

    def feed(self, raw):
        self.read += 1
        line = STAMP.sub('', raw.rstrip('\r\n'))
        if re.match(r'LogRathayuga: ', line) or re.match(r'LogPython: (?:\w+: )?\[Rathayuga import\] ', line):
            return [line[:600]]

        if INCLUDED.match(line):
            place = own_place(line)
            if place:
                self.pending.append(place)
            return []
        m = DIAG.match(line)
        if m:
            return self.diagnostic(m)
        self.pending = []

        m = TEST.search(line)
        if m:
            return ['test %s: %s' % (m.group(2), m.group(1))]
        m = STEP.match(line)
        if m:
            own = re.search(r'\b[\w.-]*Rathayuga[\w.-]*', line)
            return ['%s %s %s' % (m.group(1), m.group(2), own.group(0))] if own else []
        out = []
        for rx in RESULTS:
            m = rx.search(line)
            if m:
                return [m.group(1)]
        for rx, words in REASONS:
            if rx.search(line):
                out += self.once('reason: ' + words)
        m = VULKAN.search(line)
        if m:
            out += self.once('the graphics driver answered ' + m.group(1))
        elif self.device and DEVICE.match(line) and not re.search(r'\w\(|\(\)|==|::', line) and not TROUBLE.search(line):
            out += self.once(line[:300])

        m = REFERENCED.search(line)
        if m:
            for folder, _dirs, files in os.walk(os.path.join(ROOT, 'Source')):
                if m.group(1) in files:
                    rel = os.path.relpath(os.path.join(folder, m.group(1)), os.path.dirname(ROOT)).replace(os.sep, '/')
                    return out + self.once('  used in %s:%s' % (rel, m.group(2)))
            return out
        m = LINKER.search(line)
        if m:
            own = re.search(r'[\w:~]*Rathayuga[\w:~]*', line[m.end():])
            return out + self.once('linker: %s %s' % (m.group(1).lower(), own.group(0) if own else '(a name of the engine)'))

        place = own_place(line)
        if place:                  # a call stack or a Python traceback that goes through a file of ours
            return out + self.once('  at ' + place)
        cat = CATEGORY.match(line)
        if cat and cat.group(2) not in ('Error', 'Fatal'):
            return out
        if TROUBLE.search(line):
            self.hidden += 1
            assets = ' '.join(sorted(set(ASSET.findall(line)))[:4])
            if cat or assets:
                out += self.once('%s: %s%s' % (cat.group(1) if cat else 'tool', 'error, text left out', ', about ' + assets if assets else ''))
        return out

    def diagnostic(self, m):
        kind, number = m.group('kind').lower(), int(m.group('l1') or m.group('l2'))
        path, rest = own_file(m.group('path'))
        if rest:                   # the path must end where our file's name ends
            path = None
        where = '%s:%d%s' % (path, number, ':' + m.group('c1') if m.group('c1') else '')
        if kind == 'warning':
            self.pending, self.in_error = [], False
            return []
        if kind == 'note':
            return self.once('  %s: reached from here' % where) if path and self.in_error else []
        self.in_error = True
        out = [line for p in self.pending for line in self.once('  %s: included from here' % p)]
        self.pending = []
        if path:
            code = ' ' + m.group('code') if m.group('code') else ''
            return self.once('%s: %s%s: %s' % (where, kind, code, sentence(m.group('msg'), own_line(path, number)))) + out
        self.hidden += 1
        return self.once('an error inside a file of the engine or the system (name and text left out)') + out

    def end(self):
        text = '(public_log.py: %d lines read; ' % self.read
        return [text + ('%d with an error of the engine or its tools left out: they may quote its source, doc 17 "CI")' % self.hidden
                        if self.hidden else 'no error left out)')]


def filtered(lines, device=False, head=200, tail=200):
    """Yields what may be shown: the first lines as they come, then the last ones when all is read."""
    f, n, last = Filter(device), 0, collections.deque(maxlen=tail)
    for raw in lines:
        try:
            shown = f.feed(raw)
        except Exception:          # never show a line because it was not understood
            f.hidden += 1
            continue
        for line in shown:
            n += 1
            if n <= head:
                yield line
            else:
                last.append(line)
    if n > head + tail:
        yield '... (%d lines left out: too many) ...' % (n - head - tail)
    yield from last
    yield from f.end()


def opened(path):
    """A log file as text: UTF-8, or UTF-16 with its mark (Windows)."""
    with open(path, 'rb') as f:
        mark = f.read(2)
    return open(path, encoding='utf-16' if mark in (b'\xff\xfe', b'\xfe\xff') else 'utf-8', errors='replace')


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--in', dest='source', help='a log file (else: standard input)')
    ap.add_argument('--device', action='store_true', help='also the lines about the graphics driver')
    a = ap.parse_args(argv)
    for stream in (sys.stdin, sys.stdout):
        stream.reconfigure(encoding='utf-8', errors='replace')
    if a.source and not os.path.exists(a.source):
        print('(public_log.py: there is no log)')
        return 0
    with (opened(a.source) if a.source else sys.stdin) as f:
        for line in filtered(f, a.device):
            print(line, flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
