import urllib.request,re
for isin,m in [('IT0005480980','mot/btp'),('US912810SZ21','eurotlx'),('US912810RX81','eurotlx')]:
    h=urllib.request.urlopen(urllib.request.Request(f'https://www.borsaitaliana.it/borsa/obbligazioni/{m}/scheda/{isin}.html?lang=it',headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read().decode('utf-8','replace')
    i=h.find('summary-value'); print('ZZ',isin,re.sub(r'\s+',' ',h[max(0,i-300):i+2300])); j=h.find('Var %'); print('ZV',re.sub(r'\s+',' ',h[max(0,j-900):j+1100]))
