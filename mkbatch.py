import os, json, sys, math
base='/tmp/nav'
target=sys.argv[1]           # 'all' or a dir name
limit=int(sys.argv[2]) if len(sys.argv)>2 else 140000
items=[]
for root,_,files in os.walk(base):
    for f in files:
        p=os.path.join(root,f); rel=os.path.relpath(p,base)
        d=os.path.dirname(rel) or '.'
        if target!='all' and d!=target: continue
        items.append((d,rel,os.path.getsize(p)))
items.sort()
batches=[]; cur=[]; size=0
for d,rel,s in items:
    if d!= (cur[-1][0] if cur else d) or size+s>limit:
        if cur: batches.append(cur)
        cur=[]; size=0
    cur.append((d,rel,s)); size+=s
if cur: batches.append(cur)
manifest=[]
for i,b in enumerate(batches,1):
    d=b[0][0]
    files=[]
    for _,rel,_ in b:
        files.append((os.path.basename(rel), open(os.path.join(base,rel),encoding='utf-8').read()))
    js = "const files = %s;\nconst dt = new DataTransfer();\nfor (const [n,c] of files) { dt.items.add(new File([c], n, {type:'text/html'})); }\nconst inp = document.querySelector('input[type=file]');\nif (!inp) return 'no-input';\ninp.files = dt.files;\ninp.dispatchEvent(new Event('change', {bubbles:true}));\nreturn 'dropped ' + files.length;\n" % json.dumps(files)
    path='/tmp/nav/%s_b%02d.js' % (target.replace('.','root'), i)
    open(path,'w',encoding='utf-8').write(js)
    manifest.append({'batch':i,'dir':d,'files':[f[0] for f in files],'js':path,'bytes':len(js)})
json.dump(manifest, open('/tmp/nav/manifest_%s.json'%target,'w'), indent=1)
for m in manifest: print(m['batch'], m['dir'], len(m['files']), m['bytes'], m['files'][:3])
