# Build the site folder from the Claude page: Firebase module, photos, and config.js for the Firebase settings.
# Usage: python3 build.py <index.html> <outdir> [firebase-config.json]
# Without a config file, config.js is written empty and the site shows how to finish the setup.
import json,shutil,sys,os
src,out=sys.argv[1],sys.argv[2];cfgf=sys.argv[3] if len(sys.argv)>3 else None
s=open(src,encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,a[:60];s=s.replace(a,b)
rep('const FBCFG=/*FBCFG*/null;','const FBCFG=window.PAINEL_FIREBASE&&window.PAINEL_FIREBASE.apiKey?window.PAINEL_FIREBASE:null;')
import hashlib
fbv=hashlib.sha256(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'fb.js'),'rb').read()).hexdigest()[:10]
rep("loadScript('fb.js?v=1')","loadScript('fb.js?v="+fbv+"')")
rep('\n<script>\n','\n<script src="config.js?v='+str(int(os.path.getmtime(src)))+'"></script>\n<script>\n')
rep("if(!use)return FBCFG&&location.protocol!=='file:'?hostedStart():goLocal();","if(!use)return FBCFG&&location.protocol!=='file:'?hostedStart():siteNoCfg();")
rep('function goLocal(){',r'''function siteNoCfg(){document.title='Painel de Lucro: falta configurar';document.body.innerHTML=`<main style="max-width:560px;margin:12vh auto;padding:24px;font:16px/1.55 system-ui,sans-serif"><h1 style="font-size:22px;margin:0 0 10px">Falta só ligar o site ao Firebase</h1><p>O site já está no ar, mas ainda não sabe onde guardar os dados e fazer o login. Abra o arquivo <b>config.js</b> deste site no GitHub e cole o <b>firebaseConfig</b> do seu projeto no lugar de <code>null</code>, ou mande o firebaseConfig para o Claude fazer isso.</p><p style="color:#777;font-size:14px">Enquanto isso, nada é salvo aqui.</p></main>`}
function goLocal(){''')
os.makedirs(out,exist_ok=True)
open(os.path.join(out,'index.html'),'w',encoding='utf-8').write(s)
cfg=json.load(open(cfgf)) if cfgf else None
open(os.path.join(out,'config.js'),'w',encoding='utf-8').write(
 '// Configuração do Firebase do Painel de Lucro.\n'
 '// Cole aqui o firebaseConfig do seu projeto (Firebase → Configurações do projeto → Seus apps → Web).\n'
 '// Esses valores não são senha: o Firebase foi feito para eles ficarem no site. Quem protege os dados são o login e as regras do Firestore.\n'
 'window.PAINEL_FIREBASE = '+(json.dumps(cfg,indent=2,ensure_ascii=False) if cfg else 'null')+';\n')
here=os.path.dirname(os.path.abspath(__file__))
shutil.copy(os.path.join(here,'fb.js'),os.path.join(out,'fb.js'))
fd=os.path.join(os.path.dirname(os.path.abspath(src)),'fotos');od=os.path.join(out,'fotos')
if os.path.isdir(od):shutil.rmtree(od)
shutil.copytree(fd,od)
open(os.path.join(out,'.nojekyll'),'w').close()
print('built',out,len(os.listdir(od)),'photos','config' if cfg else 'no config')
