"""Write a linked interval index and print the aggregate QA counts."""
import json, pathlib
root=pathlib.Path('team/reports')
allrows=[json.loads(l) for l in (root/'T8.log').read_text().splitlines() if l.startswith('{')]
rows=[a for a in allrows if 'station' in a]
def pos(p):return f"{p['X']:.2f}, {p['Z']:.2f}"
def datum(r,key):
 p=r.get(key)
 if not p:return '—'
 n=p['mask'] if key=='min' else p['gap']
 return f"{n:.3f} at {pos(p)}"
out=['# T8 survey by distance from the junction','','Each row covers one side of up to 10 m. Coordinates are world x, z in metres. Positive uses the normal (−dz, dx) for an increasing-distance unit tangent (dx, dz). Each distance link opens a full segment view. Edge is the distance from centre to the half-strength asphalt contour, capped at 6 m. Paint values use the line centre. The mask is before smoothstep. Below 0.25 there is no asphalt, and below 0.375 asphalt contributes less than half. Heights compare the paint strip with bilinear ground. Negative means below ground. A dash means no edge paint sampled. These are geometric estimates. The rendered mesh and filtering can differ.','']
for i,name in enumerate(['Nainital','Sankri']):
 rr=[r for r in rows if r['id']==i]
 print(name,len(rr),rr[-1]['to'])
 for key,cond in [('weak',lambda r:r.get('min',{}).get('mask',1)<.375),('none',lambda r:r.get('min',{}).get('mask',1)<.25),('raised',lambda r:r.get('max',{}).get('gap',0)>.14),('buried',lambda r:r.get('sink',{}).get('gap',0)<-.015),('wave',lambda r:r['hi']<5.95 and r['span']>.5)]:
  ok=[r for r in rr if cond(r)]
  print(key,len(ok),len(set(r['from'] for r in ok)))
 out.extend(['## '+name+' Road','','| Start–end (m) | Side | Edge min–max (m) | Lowest mask at x, z | Max height (m) at x, z | Min height (m) at x, z |','|---|---|---|---|---|---|'])
 for r in sorted(rr,key=lambda r:(r['from'],r['s'])):
  shot=f"T8-{name[0]}-{r['from']}.png"
  assert (root/'shots'/shot).exists(),shot
  out.append(f"| [{r['from']}–{r['to']:.2f}](shots/{shot}) | {r['s']:+} | {r['lo']:.2f}–{r['hi']:.2f} | {datum(r,'min')} | {datum(r,'max')} | {datum(r,'sink')} |")
 out.append('')
(root/'T8-intervals.md').write_text('\n'.join(out)+'\n')
