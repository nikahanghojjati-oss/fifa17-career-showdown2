"""Cut JavaScript / Rules files to named functions, with real line numbers.
Used by build_fr.py. A name resolves to the line that declares it
(function NAME( / NAME=function / NAME=( / NAME( ... ){ method / match /path/{ for Rules)
and runs to the brace that closes it. Missing names fail the build (so a pin that
renamed a function is noticed, not silently dropped)."""
import re

def _scan_to_close(text, start):
    """Index of the '}' closing the first '{' at or after start (JS-aware enough)."""
    i, n = start, len(text)
    depth = 0; stack = []  # stack of 'tpl' when inside ${ } of a template
    prev_sig = '('  # last significant char, for regex detection
    opened = False
    while i < n:
        c = text[i]
        if c in ' \t\r\n':
            i += 1; continue
        if c == '/' and i+1 < n and text[i+1] == '/':
            j = text.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and i+1 < n and text[i+1] == '*':
            j = text.find('*/', i+2); i = n if j < 0 else j+2; continue
        if c in '"\'':
            j = i+1
            while j < n and text[j] != c:
                if text[j] == '\\': j += 1
                elif text[j] == '\n': break
                j += 1
            i = j+1; prev_sig = 'a'; continue
        if c == '`':
            i = _skip_template(text, i+1); prev_sig = 'a'; continue
        if c == '/' and prev_sig in '(,=:[!&|?{};+-*%<>~^' :
            j = i+1; incls = False
            while j < n:
                ch = text[j]
                if ch == '\\': j += 2; continue
                if ch == '\n': break
                if incls:
                    if ch == ']': incls = False
                elif ch == '[': incls = True
                elif ch == '/': break
                j += 1
            i = j+1
            while i < n and text[i].isalpha(): i += 1
            prev_sig = 'a'; continue
        if c == '{':
            depth += 1; opened = True
        elif c == '}':
            depth -= 1
            if opened and depth == 0:
                return i
        prev_sig = c if not (c.isalnum() or c in '_$') else 'a'
        if c == ')' or c == ']': prev_sig = 'a'
        i += 1
    raise ValueError('no closing brace')

def _skip_template(text, i):
    n = len(text)
    while i < n:
        c = text[i]
        if c == '\\': i += 2; continue
        if c == '`': return i+1
        if c == '$' and i+1 < n and text[i+1] == '{':
            close = _scan_to_close(text, i+1)
            i = close+1; continue
        i += 1
    return n

def _line_of(text, idx):
    return text.count('\n', 0, idx) + 1

PATTERNS = [
    r'(?:async\s+)?function\s*\*?\s*{N}\s*\(',
    r'(?:const|let|var)\s+{N}\s*=',
    r'(?<![\w$.]){N}\s*:\s*(?:async\s+)?function\b',
    r'(?<![\w$.]){N}\s*=\s*(?:async\s+)?(?:function\b|\()',
    r'^\s*(?:async\s+)?{N}\s*\([^)]*\)\s*\{',
]

def find(text, name, pos=0):
    """(start_line, end_line) of the declaration called name."""
    if name.startswith('match '):  # Rules: match /path {
        idx = text.find(name)
        if idx < 0: raise KeyError(name)
        body = text.find(' {', idx + len(name) - 1)  # the block brace, not the {wildcard} braces of the path
        return _line_of(text, idx), _line_of(text, _scan_to_close(text, body + 1))
    if name.startswith('line:/'):  # only the line(s) holding the match
        m = re.compile(name[5:].strip('/'), re.M).search(text, pos)
        if not m: raise KeyError(name)
        return _line_of(text, m.start()), _line_of(text, m.end())
    if name.startswith('/'):  # raw regex anchor: /regex/  (runs to the brace that closes the first { after it)
        m = re.search(name.strip('/'), text, re.M)
        if not m: raise KeyError(name)
        return _line_of(text, m.start()), _line_of(text, _scan_to_close(text, m.start()))
    for p in PATTERNS:
        m = re.search(p.replace('{N}', re.escape(name)), text, re.M)
        if m:
            s = m.start()
            if 'const|let|var' in p:
                # const X = ... : run to the end of the statement if it is not a function body
                rest = text[m.end():m.end()+400]
                if not re.match(r'\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|\w+\s*=>|\{|\[)', rest):
                    e = text.find(';', m.end())
                    return _line_of(text, s), _line_of(text, e)
            j = m.end()
            if text[j-1] == '(':  # skip the parameter list (defaults like {a=1}={} hold braces)
                depth = 1
                while j < len(text) and depth:
                    if text[j] == '(': depth += 1
                    elif text[j] == ')': depth -= 1
                    elif text[j] in '"\'`':
                        q = text[j]; j += 1
                        while j < len(text) and text[j] != q: j += 2 if text[j] == '\\' else 1
                    j += 1
            return _line_of(text, s), _line_of(text, _scan_to_close(text, j-1 if text[j-1]=='{' else j))
    raise KeyError(name)

LEAD_CAP = 30  # leading // comment lines kept above an anchor (a packet may lower it)


def _lead_comments(text, a, cap=30):
    L = text.split('\n'); i = a-1; k = 0
    while i-1 >= 0 and k < cap:
        t = L[i-1].strip()
        if t.startswith('//') or t.startswith('/*') or t.startswith('*'):
            i -= 1; k += 1
        else: break
    return i+1

def ranges(text, items, pad=0, merge_gap=3):
    lines = text.count('\n') + 1
    out = []
    for it in items:
        if isinstance(it, tuple):
            a, b = it
        elif ' .. ' in it or ('..' in it and not it.startswith(('/', 'line:', 'match '))):
            x, y = it.split(' .. ') if ' .. ' in it else it.split('..')
            a = find(text, x)[0]
            start_pos = sum(len(l) + 1 for l in text.split('\n')[:a-1])
            b = find(text, y, start_pos)[1]
            if b < a: raise ValueError(f'span {it} runs backwards')
        elif re.fullmatch(r'L\d+-\d+', it):
            a, b = map(int, it[1:].split('-'))
        else:
            a, b = find(text, it)
        a = _lead_comments(text, a, LEAD_CAP)
        out.append((max(1, a-pad), min(lines, b+pad)))
    out.sort()
    merged = []
    for a, b in out:
        if merged and a <= merged[-1][1] + merge_gap:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    return merged
