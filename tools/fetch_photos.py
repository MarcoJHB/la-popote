#!/usr/bin/env python3
"""Copies the recipe and ingredient photos from Wikimedia Commons into img/, with author and licence.
GitHub runs this by itself when recipes change (see .github/workflows/photos.yml). Only missing photos are fetched."""
import json,os,re,sys,time,html,urllib.request,urllib.parse,urllib.error
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); IMG=os.path.join(R,'img')
API=os.environ.get('COMMONS_API','https://commons.wikimedia.org/w/api.php')
UA='LaPopoteRecipeSite/1.0 (https://github.com/MarcoJHB/la-popote; personal recipe site) python-urllib'
def get(u,tries=6):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=40) as r:return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in(429,500,502,503,504) or n==tries-1:raise
            time.sleep(min(90,int(e.headers.get('Retry-After') or 0) or 5*2**n))
        except (urllib.error.URLError,TimeoutError):
            if n==tries-1:raise
            time.sleep(5*2**n)
load=lambda f:json.load(open(os.path.join(R,f),encoding='utf-8'))
want={}
for r in load('data/recipes.json'):
    if r.get('img'):want.setdefault(r['img']['k'],[r['img'],set()])[1].update((250,500,960))
for d in load('data/ingredients.json').values():
    if d.get('img'):want.setdefault(d['img']['k'],[d['img'],set()])[1].update((250,500))
mp=os.path.join(IMG,'manifest.json'); man=json.load(open(mp)) if os.path.exists(mp) else {}
strip=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',s or ''))).strip()
bad=0; os.makedirs(IMG,exist_ok=True)
for k,(p,sizes) in sorted(want.items()):
    miss=[w for w in sorted(sizes) if not os.path.exists(os.path.join(IMG,f'{k}-{w}.jpg'))]
    if not miss and man.get(k,{}).get('l'):continue
    try:
        for w in miss or [250]:
            q=urllib.parse.urlencode({'action':'query','format':'json','formatversion':2,'prop':'imageinfo','iiprop':'url|extmetadata','iiextmetadatafilter':'Artist|LicenseShortName','iiurlwidth':w,'titles':'File:'+p['f']})
            ii=json.loads(get(API+'?'+q))['query']['pages'][0]['imageinfo'][0]
            if w in miss:
                b=get(ii.get('thumburl') or ii['url'])
                if b[:3]!=b'\xff\xd8\xff':raise ValueError('not a JPEG')
                open(os.path.join(IMG,f'{k}-{w}.jpg'),'wb').write(b)
            time.sleep(float(os.environ.get('PAUSE','0.6')))
        m=ii.get('extmetadata',{})
        man[k]={'a':strip(m.get('Artist',{}).get('value'))[:120] or 'Unknown author','l':strip(m.get('LicenseShortName',{}).get('value')) or 'see file page'}
        print('ok ',p['f'])
    except Exception as e:
        bad+=1; print('SKIPPED',p['f'],e)
man={k:v for k,v in sorted(man.items()) if k in want}
json.dump(man,open(mp,'w',encoding='utf-8'),ensure_ascii=False,indent=0)
print(len(man),'of',len(want),'photos in place,',bad,'skipped (the site loads those straight from Wikimedia)')
