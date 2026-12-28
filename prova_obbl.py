import json,urllib.request,urllib.parse,re
UA={'User-Agent':'Mozilla/5.0','Content-Type':'text/plain','Origin':'https://matteomazzerotrading.github.io'}
F=['close','close[1]','change','currency','time','Perf.W','Perf.1M','Perf.3M','Perf.6M','Perf.Y','volume','update_mode']
S='''GETTEX:A3K0XL SWB:IT0005480980 FWB:IT548098 MUN:IT548098 DUS:IT548098 LSX:A3K0XL LS:A3K0XL BONDSCOM:IT0005480980 OTCB:IT0005480980
GETTEX:A19HBV SWB:US912810RX81 FWB:US912810RX8 TRADEGATE:US912810RX8 MUN:US912810RX8 DUS:US912810RX8 HAM:US912810RX8 OTCB:912810RX8 BONDSCOM:US912810RX81 EUROTLX:US912810RX81
GETTEX:A284HK SWB:IT0005425233 FWB:IT542523 DUS:IT542523 LSX:A284HK OTCB:IT0005425233
GETTEX:A3KUZ2 SWB:US912810SZ21 FWB:US912810SZ2 DUS:US912810SZ2 MUN:US912810SZ2 OTCB:912810SZ2 EUROTLX:US912810SZ21'''.split()
for m in ('global','bond','bonds'):
    try:
        r=urllib.request.urlopen(urllib.request.Request(f'https://scanner.tradingview.com/{m}/scan',data=json.dumps({'symbols':{'tickers':S},'columns':F}).encode(),headers=UA),timeout=30); j=json.loads(r.read()); print('SCAN',m,r.headers.get('access-control-allow-origin'),len(j.get('data') or []))
        for x in j.get('data') or []: print('  ',x['s'],x['d'])
    except Exception as e: print('SCAN',m,e)
for s in S:
    try:
        r=urllib.request.urlopen(urllib.request.Request('https://scanner.tradingview.com/symbol?'+urllib.parse.urlencode({'symbol':s,'fields':','.join(F),'no_404':'true'}),headers=UA),timeout=20); print('SYM',s,r.headers.get('access-control-allow-origin'),r.read().decode()[:420])
    except Exception as e: print('SYM',s,e)
for isin,m in [('IT0005480980','mot/btp'),('US912810RX81','eurotlx'),('IT0005425233','mot/btp'),('US912810SZ21','eurotlx')]:
    try:
        h=urllib.request.urlopen(urllib.request.Request(f'https://www.borsaitaliana.it/borsa/obbligazioni/{m}/scheda/{isin}.html?lang=it',headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read().decode('utf-8','replace')
        t=re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',h)); i=t.find(isin); print('BORSA',isin,len(h),t[max(0,i-60):i+260])
        for x in list(re.finditer(r'Prezzo di riferimento|Prezzo ufficiale|Var %|Variazione|Performance|Chiusura|Apertura|Min Anno|Max Anno|Data - Ora',t))[:14]: print('BORSA  -',t[max(0,x.start()-20):x.start()+90])
    except Exception as e: print('BORSA',isin,e)
