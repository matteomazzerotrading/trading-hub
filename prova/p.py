import urllib.request, json
def g(u,d=None):
    r=urllib.request.urlopen(urllib.request.Request(u,data=d,headers={'User-Agent':'Mozilla/5.0','Content-Type':'text/plain','Origin':'https://matteomazzerotrading.github.io'}),timeout=25); return r.headers.get('Access-Control-Allow-Origin'), r.read()
def t(n,f):
    try: print('##',n,f())
    except Exception as e: print('##',n,'ERR',repr(e)[:150])
C='fiscal_period_fy_h fiscal_period_end_fy_h total_revenue_fy_h gross_profit_fy_h oper_income_fy_h ebitda_fy_h net_income_fy_h free_cash_flow_fy_h total_debt_fy_h net_debt_fy_h cash_n_equivalents_fy_h cash_n_short_term_invest_fq net_debt_fq total_debt_fq total_equity_fy_h total_shares_diluted_fy_h diluted_shares_outstanding_fy_h total_shares_outstanding_fundamental dps_common_stock_prim_issue_fy_h earnings_per_share_diluted_fy_h capital_expenditures_fy_h cash_f_operating_activities_fy_h return_on_equity_fy_h return_on_invested_capital_fy_h price_earnings_ttm enterprise_value_ebitda_ttm price_free_cash_flow_ttm price_book_fq dividends_yield_current market_cap_basic fundamental_currency_code currency return_on_invested_capital_fq return_on_equity_fq operating_margin_ttm net_margin_ttm gross_margin_ttm total_revenue_yoy_growth_ttm total_revenue_cagr_5y beta_5_year High.All price_52_week_high price_52_week_low Perf.YTD Perf.Y Perf.5Y employees number_of_employees'.split()
def s():
    a,b=g('https://scanner.tradingview.com/global/scan',json.dumps({'symbols':{'tickers':['MIL:ENEL','NASDAQ:AAPL','LSE:SHEL','NYSE:JPM']},'columns':C}).encode()); j=json.loads(b); print(a)
    for i,c in enumerate(C): print('  ',c,[str(x['d'][i])[:60] for x in j['data']])
t('scan',s)
t('nyfed',lambda:g('https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json'))
t('treasury',lambda:g('https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve&field_tdr_date_value=2026&_format=csv')[1][:400])
t('ecb cors',lambda:g('https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?lastNObservations=1&format=csvdata')[0])
for x in ['IT01Y','IT03Y','IT07Y','IT15Y','IT20Y','DE05Y','DE30Y','US02Y','US05Y','US10Y','US30Y','FR30Y','ES10Y']: t(x,lambda:g(f'https://scanner.tradingview.com/symbol?symbol=TVC:{x}&fields=close,change_abs&no_404=true'))
