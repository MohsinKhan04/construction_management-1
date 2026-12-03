import json
sop=open('sop.json').read().replace('</','<\\/')
js=open('data.js').read().replace('__SOP__',sop)+'\n'+open('data2.js').read()+'\n'+open('data3.js').read()+'\n'+open('app.js').read()+'\n'+open('wbs.js').read()+'\n'+open('wbs2.js').read()+'\n'+open('pre2.js').read()+'\n'+open('ra2.js').read()+'\n'+open('ai2.js').read()+'\n'+open('boq2.js').read()+'\n'+open('flow2.js').read()+'\n'+open('wbsq.js').read()+'\n'+open('timeline.js').read()+'\n'+open('quote.js').read()+'\n'+open('admin.js').read()+'\n'+open('tko.js').read()+'\n'+open('clean.js').read()+'\n'+open('mb.js').read()+'\n'+open('bill2.js').read()+'\n'+open('bill3.js').read()+'\n'+open('pwa.js').read()+'\n'+''.join(open(f).read()+'\n' for f in ['res.js','subm.js','vend.js','equip.js','sales.js','acct.js','sopx.js','sopx2.js','theme.js','auth.js','link.js','xlsxw.js','fw.js','pre3.js','support.js','dpr2.js','rate4.js','aisrv.js','var.js'])+'const PMM = (() => {\n'+open('../server/merge.js').read().replace("'use strict';",'').replace("if (typeof module !== 'undefined') module.exports = { canon, kindOf, diff, applyPatch };",'')+'\nreturn { canon, kindOf, diff, applyPatch };\n})();\n'+open('sync.js').read()+'\n'+open('chat.js').read()+'\n'+open('shell.js').read()
import base64
js="const APP_ICON = 'data:image/png;base64,"+base64.b64encode(open('../icons/icon-192.png','rb').read()).decode()+"';\n"+js
open('all.js','w').write(js)
html=open('head.html').read()+'\n<div id="acct" hidden></div><div class="app" id="app"><nav class="nav" id="nav" aria-label="Modules"></nav><div class="main"><header class="top" id="top"></header><main class="work" id="work"></main></div></div>\n<script>\n'+js+'\n</script>\n'
open('siteledger.html','w').write(html)
open('../index.html','w').write('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">\n'+html+'</html>\n')
print(len(html))
