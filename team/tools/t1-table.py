import json,pathlib
root=pathlib.Path('team/reports')
for mode in ['high','low']:
    f=root/f'T1-{mode}.log'
    if not f.exists():continue
    lines=f.read_text().splitlines()
    meta=next((json.loads(l) for l in lines if l.startswith('["?')),None)
    if not meta:continue
    names=[p['name'] for p in meta[4]]+['Jeep']
    rows=[json.loads(l) for l in lines if l.startswith('{"i":')]
    print(mode,meta[:4])
    for row in rows:
        idx,f,r,b=[row[k] for k in ('i','f','info','b')]
        costs=' | '.join(str(g['ms']) for g in b['groups'].values()) if b else '— | '*7+'—'
        print(f"| {mode} | {names[idx]} | {f['fps']:.1f} | {f['p95Ms']:.1f} | {r['calls']} | {r['triangles']:,} | {b['total'] if b else '—'} | {costs} | {b['rest'] if b else '—'} |")
        if idx==10:print('Drive start, midpoint, end',f['trace'][::15],r['pos'])
