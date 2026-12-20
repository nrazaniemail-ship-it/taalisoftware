import json,sys
from pathlib import Path
d=Path(__file__).parent
app=(d/'app_data.json').read_text(encoding='utf-8')
html=(d/'head.html').read_text(encoding='utf-8')
js=(d/'engine.js').read_text(encoding='utf-8')+'\n'+'\n'.join((d/f).read_text(encoding='utf-8') for f in ['ui1.js','ui2.js','ui0.js','ui4.js','ui5.js','ui3.js'])
def tx(p):
    t=Path(p).read_text(encoding='utf-8');assert '</script' not in t;return t
src=''.join(f'<script type="text/plain" id="src-{n}">'+tx(p)+'</script>' for n,p in [('engine',d/'engine.js'),('model',d/'../../services/solver/silo_app/model.py'),('optimize',d/'../../services/solver/silo_app/optimize.py')])
out=html+src+'<script>const APP='+app+';</script><script>'+js+'</script></body></html>'
Path(sys.argv[1]).write_text(out,encoding='utf-8');print(len(out)//1024,'KB')

if len(sys.argv)>2 and sys.argv[2]=='--artifact':
    import re
    t=re.search(r'<title>.*?</title>',html,re.S).group(0)
    st=re.search(r'<style>.*?</style>',html,re.S).group(0)
    body=html.split('<body>',1)[1]
    page=t+'<meta name="claude:search" content="برنامهٔ بهینه‌سازی چندهدفهٔ احداث سیلوی گندم در خوزستان: شبکهٔ شهرستان، سیلو و مقصد روی نقشه، تحلیل حساسیت، سناریو و NPV با داده‌های فرضی قابل ویرایش. مشابه ابزار مکان‌یابی و زنجیره تأمین.">'+st+'<div dir="rtl" id="rtlroot">'+body+src+'<script>const APP='+app+';</script><script>'+js+'</script></div>'
    Path(sys.argv[3]).write_text(page,encoding='utf-8');print('artifact',len(page)//1024,'KB')
