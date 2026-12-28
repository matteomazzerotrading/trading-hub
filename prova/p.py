import urllib.request, json, gzip, sys
SEC={'User-Agent':'TradingHub matteomazzerotrading@users.noreply.github.com','Accept-Encoding':'gzip'}
def g(u,h=None,n=None,t=40):
    r=urllib.request.urlopen(urllib.request.Request(u,headers=h or {'User-Agent':'Mozilla/5.0'}),timeout=t); b=r.read() if n is None else r.read(n)
    if r.headers.get('Content-Encoding')=='gzip' and n is None: b=gzip.decompress(b)
    return r,b
def t(nome,f):
    try: print('##',nome,'\n  ',f())
    except Exception as e: print('##',nome,'ERR',repr(e)[:200])
t('sec tickers',lambda:g('https://www.sec.gov/files/company_tickers_exchange.json',SEC)[1][:200])
def facts():
    b=g('https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json',SEC)[1]; j=json.loads(b); return len(b), list(j['facts'].keys()), json.dumps(j['facts']['us-gaap']['NetIncomeLoss']['units']['USD'][-2:])
t('facts',facts)
t('bulk facts',lambda:urllib.request.urlopen(urllib.request.Request('https://www.sec.gov/Archives/edgar/daily-index/xbrl/companyfacts.zip',headers=SEC,method='HEAD'),timeout=30).headers.get('Content-Length'))
def subs():
    j=json.loads(g('https://data.sec.gov/submissions/CIK0000320193.json',SEC)[1]); r=j['filings']['recent']; i=r['form'].index('4'); return {k:r[k][i] for k in r}
t('subs',subs)
for s in ['DGS1MO','DGS2','DGS10','DGS30','DFEDTARU','T10YIE']:
    t('fred '+s,lambda:g('https://fred.stlouisfed.org/graph/fredgraph.csv?id='+s)[1].decode().strip().split('\n')[-2:])
E='https://data-api.ecb.europa.eu/service/data/'
for s in ['FM/D.U2.EUR.4F.KR.DFR.LEV','YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y','YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y','IRS/M.IT.L.L40.CI.0000.EUR.N.Z','IRS/M.DE.L.L40.CI.0000.EUR.N.Z','ICP/M.IT.N.000000.4.ANR','ICP/M.U2.N.000000.4.ANR','HICP/M.IT.N.000000.4D0.ANR','HICP/M.U2.N.000000.4D0.ANR']:
    t('ecb '+s,lambda:[','.join(x.split(',')[:12])[:160] for x in g(E+s+'?lastNObservations=2&format=csvdata&detail=dataonly')[1].decode().strip().split('\n')])
for d in ['prc_hicp_manr','prc_hicp_minr']:
    for q in ['coicop=CP00&unit=RCH_A','coicop18=TOTAL&unit=RCH_A']:
        t('eurostat '+d+q,lambda:g(f'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{d}?geo=IT&{q}&lastTimePeriod=2')[1][-600:])
def scan(tk,cols):
    r=urllib.request.Request('https://scanner.tradingview.com/global/scan',data=json.dumps({'symbols':{'tickers':tk},'columns':cols}).encode(),headers={'User-Agent':'Mozilla/5.0','Content-Type':'text/plain'}); return json.loads(urllib.request.urlopen(r,timeout=30).read())
C=['currency','fiscal_period_fy_h','total_revenue_fy_h','net_income_fy_h','free_cash_flow_fy_h','net_debt_fy_h','total_debt_fy_h','cash_n_short_term_invest_fy_h','total_shares_outstanding_fy_h','dps_common_stock_prim_issue_fy_h','gross_margin_fy_h','operating_margin_fy_h','oper_income_fy_h','earnings_per_share_diluted_fy_h','fiscal_period_end_fy']
def eu():
    j=scan(['MIL:ENEL','XETR:SAP'],C); return [{c:str(v)[:110] for c,v in zip(C,x['d'])} for x in j['data']]
t('scanner EU',eu)
for s in ['IT02Y','IT05Y','IT10Y','IT30Y','DE10Y','DE02Y','FR10Y']:
    t('tv '+s,lambda:g(f'https://scanner.tradingview.com/symbol?symbol=TVC:{s}&fields=close,change_abs&no_404=true')[1])
import yfinance as yf
for s in ['EXSH.DE','XZMJ.DE','EDMW.DE','XMLC.DE','HDR0.DE','WELD.DE','FVSA.DE','VVMX.DE','FOHW.DE','EMGM.DE','LU1989769465','0P0001IJ2X.F']:
    def f():
        d=yf.Ticker(s).funds_data; h=d.top_holdings; return len(h), h.head(3).to_dict(), dict(list(d.sector_weightings.items())[:3]), str(d.fund_operations)[:200]
    t('etf '+s,f)
