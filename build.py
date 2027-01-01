from pathlib import Path
p=Path(__file__).resolve().parent
s=p/'software'
html=(s/'desk.html').read_text(encoding='utf8')
for name in ['trace','sheet','ui']:
    tag='/* '+name.upper()+' */'
    assert html.count(tag)==1
    html=html.replace(tag,(s/(name+'.js')).read_text(encoding='utf8'))
(p/'LoomTrace-Workshop.html').write_text(html,encoding='utf8')
