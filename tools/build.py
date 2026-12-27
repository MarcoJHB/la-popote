#!/usr/bin/env python3
"""Turns the two .src.json files into data/recipes.json and data/ingredients.json, and checks them.
Run after editing recipes.src.json or ingredients.src.json:  python3 tools/build.py"""
import json,hashlib,re,os
H=os.path.dirname(os.path.abspath(__file__)); L=lambda f:json.load(open(os.path.join(H,f),encoding='utf-8'))
ing,rec,cq=L('ingredients.src.json'),L('recipes.src.json'),L('ciqual.json')
# photos whose original is narrower than 1024 px (Wikimedia can't upscale them)
W={"Red Wine Glass.jpg":428,"White Wine Glas.jpg":401,"Rolled oats.jpg":695,"Vanillezucker.jpg":700,"Canned tomatoes.jpg":720,"ChampignonMushroom.jpg":800,"Shallots - sliced and whole.jpg":770,"Brioche.jpg":909,"Potimarron01.jpg":800,"Pimentón Tap de Cortí (cropped).jpg":320,"Tadka Daal (Indian lentil curry).jpg":640,"Granola, yogurt, fruit. (16696981528).jpg":640,"Cuillere de tapenade.jpg":931,"Ratatouille home cooked.jpg":903,"Courgettes au marché de Valréas.jpg":988}
# share you actually eat of what you weigh (shells, bones, the lemon that only flavours the chicken)
EDIBLE={"mussels":.3,"chicken_whole":.65,"lemon":0}
def photo(n):
    if not n: return None
    n=n.replace('_',' '); u=n.replace(' ','_'); m=hashlib.md5(u.encode()).hexdigest()
    o={"f":u,"h":m[0]+"/"+m[:2],"k":m[:10]}
    if n in W:o["w"]=W[n]
    return o
I={}
for id,en,pl,fr,code,d,pc,img,where,tip,note in ing:
    assert id not in I,id
    o={"en":en,"fr":fr,"where":where}
    if pl:o["pl"]=pl
    if d:o["d"]=d
    if pc:o["pc"]=pc
    if tip:o["tip"]=tip
    if note:o["note"]=note
    if img:o["img"]=photo(img)
    if id in EDIBLE:o["ed"]=EDIBLE[id]
    n=cq[str(code)] if code else {}
    o["n"]=[n.get(k,0) for k in("kcal","p","c","f","fib","salt")]
    I[id]=o
seen=set()
for r in rec:
    assert r['id'] not in seen,r['id']; seen.add(r['id'])
    assert r['course'] in('apero','starter','breakfast','main','dessert'),r['id']
    assert r['protein'] in('chicken','beef','pork','duck','fish','seafood','egg','cheese','pulses','none'),r['id']
    have={x[0] for x in r['ing']}; assert len(have)==len(r['ing']),r['id']
    for x in r['ing']:
        o=I[x[0]]; assert (x[2]=='pc')==('pc' in o),(r['id'],x)
        if x[2]=='ml':assert 'd' in o,(r['id'],x)
    for s in r['steps']:
        for t in re.findall(r'\{(\w+)\}',s[0]):assert t in have,(r['id'],t)
    r['img']=photo(r['img'])
out=os.path.join(H,'..','data')
json.dump(rec,open(os.path.join(out,'recipes.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=1)
json.dump(I,open(os.path.join(out,'ingredients.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(rec),'recipes,',len(I),'ingredients OK')
for r in rec:
    t=[0]*6
    for i,q,u,*_ in r['ing']:
        o=I[i]; g=q*o['pc'] if u=='pc' else q*o['d'] if u=='ml' else q
        for k in range(6):t[k]+=g*o.get('ed',1)*o['n'][k]/100
    print(f"{r['id']:22}",*[f"{x/r['serves']:7.1f}" for x in t])
