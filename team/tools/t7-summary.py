from statistics import median
from pathlib import Path
import json
def read(k):
 f=Path('team/reports/T7-'+k+'.log')
 return [json.loads(l) for l in f.read_text().splitlines() if l.startswith('{')] if f.exists() else []
hi,lo=read('high'),read('low')
for r in (hi,lo):
 a=[d for d in r if 'dir' in d]
 if a:print(len(a),min(d['ms'] for d in a),set(tuple(d['size']) for d in a))
print('| Destination | High early F / R | High warm F / R | High p95 F / R | Low early F / R | Low warm F / R | Low p95 F / R |')
print('|---|---|---|---|---|---|---|')
def pair(data,i,period,field):
 out=[]
 for d in data:
  if d.get('i')!=i or 'dir' not in d:continue
  v=d[period][field]
  if d[period]['n']<3:
   check=next((a for a in lo if 'recheck' in a and a['fps']>1),None)
   out.append(str(check['fps' if field=='fps' else 'p95Ms'])+'*' if check and period=='warm' else '—')
  else:out.append(f'{v:.1f}')
 return ' / '.join(out)
for i in range(10):
 name=next(d['name'] for d in hi if d.get('i')==i)
 print('| '+name+' | '+' | '.join(pair(q,i,period,field) for q in [hi,lo] for period,field in [('early','fps'),('warm','fps'),('warm','p95')])+' |')
print()
print('| Destination | Largest median GPU delta | GPU trials (ms) | Frame delta trials (ms) | Median frame delta (ms) |')
print('|---|---|---|---|---|')
for i in range(10):
 a=[d['budget']['groups'] for d in hi if d.get('i')==i and 'trial' in d]
 if not a:continue
 key=max(a[0],key=lambda k:median(g[k]['ms'] for g in a))
 b=next((d for d in lo if d.get('verify')==i),None)
 if b:assert b['key']==key
 v=[d['delta'] for d in b['rows']] if b else []
 name=next(d['name'] for d in hi if d.get('i')==i)
 print('|',name,'|',key,'|',' / '.join(str(g[key]['ms']) for g in a),'|',' / '.join(f'{x:.2f}' for x in v),'|',round(median(v),2) if v else '','|')
