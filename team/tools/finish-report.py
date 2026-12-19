"""File one completed report from stdin and annotate only its board item."""
from pathlib import Path
import sys,re
task,slug=sys.argv[1:]
board=Path('team/BOARD.md')
name=f'reports/2026-12-19-{task}-{slug}.md'
body=sys.stdin.read()
assert body.startswith('# '+task) and '## Findings' in body and '## Notes' in body
s=board.read_text()
pattern=r'(?ms)^- \[ \] \*\*'+task+r' .*?(?=\n- \[|\n\n|\n?\Z)'
match=re.search(pattern,s)
assert match and '→ reports/' not in match.group()
Path('team',name).write_text(body)
board.write_text(s[:match.start()]+match.group().replace('[ ]','[x]',1)+' → '+name+s[match.end():])
