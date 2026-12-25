# 선정 매체의 공개 RSS가 열리는지 확인만 한다 (제목은 남기지 않고 건수와 최신 시각만)
import urllib.request, re
F={'NYT World':'https://rss.nytimes.com/services/xml/rss/nyt/World.xml','NYT Business':'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml',
'Economist intl':'https://www.economist.com/international/rss.xml','Economist finance':'https://www.economist.com/finance-and-economics/rss.xml',
'FT world':'https://www.ft.com/world?format=rss','FT home':'https://www.ft.com/rss/home',
'WSJ World':'https://feeds.content.dowjones.io/public/rss/RSSWorldNews',
'Yonhap economy':'https://www.yna.co.kr/rss/economy.xml','Yonhap politics':'https://www.yna.co.kr/rss/politics.xml',
'Infomax':'https://news.einfomax.co.kr/rss/allArticle.xml','Hankyung economy':'https://www.hankyung.com/feed/economy',
'MK economy':'https://www.mk.co.kr/rss/30100041/','MK world':'https://www.mk.co.kr/rss/30300018/'}
for n,u in F.items():
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'rss-reader/1.0'}),timeout=25)
        t=r.read().decode('utf-8','replace')
        d=re.findall(r'<(?:pubDate|dc:date)>(.*?)</',t)
        print('RESULT',n,'|',r.status,'| items',len(re.findall(r'<item[ >]',t)),'|',d[0] if d else '-')
    except Exception as e: print('RESULT',n,'| FAIL',str(e)[:90])
