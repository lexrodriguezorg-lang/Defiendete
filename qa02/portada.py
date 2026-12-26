from playwright.sync_api import sync_playwright,expect
import os,sys,time,uuid,tempfile,subprocess,socket
from pathlib import Path
from contextlib import closing
# Laboratorio desechable con la aplicación compilada y sin Ollama.
# No enviar el caso a una instancia ajena ni usar un navegador con sesión previa.
root=Path(__file__).resolve().parents[1]
if not (root/"frontend/dist/index.html").is_file():
                raise RuntimeError("Primero compila frontend")
for port in [8010,11434]:
                with socket.socket() as probe:
                                if probe.connect_ex(("127.0.0.1",port))==0:
                                                raise RuntimeError(f"Puerto {port} ocupado. Usar un entorno aislado sin Ollama.")
with tempfile.TemporaryDirectory(prefix='producto') as tmp, sync_playwright() as pw:
    proc=subprocess.Popen([sys.executable,'-c','import sys,os;sys.path.insert(0,"backend");from run_local import keys;keys();import uvicorn;uvicorn.run("main:app",host="127.0.0.1",port=8010,access_log=False,proxy_headers=False)'],cwd=root,env={**os.environ,'DEF_LINA_HOME':tmp})
    try:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        for _ in range(60):
            try:
                with closing(socket.create_connection(('127.0.0.1',8010),.1)):break
            except OSError: time.sleep(.1)
        else: raise RuntimeError('FastAPI no inició')
        assert proc.poll() is None
        for w,h in [(1440,900),(390,844),(320,720),(768,1024),(900,768),(1280,820)]:
            p=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
            p.set_default_timeout(3200)
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('dialog',lambda d:d.dismiss())
            p.goto('http://127.0.0.1:8010/')
            p.locator('#df-story').wait_for()
            assert p.request.get("http://127.0.0.1:8010/health").json()["version"]=="03-portada"
            sent=[]
            p.on("request",lambda r: sent.append((r.method,r.url)))
            assert p.evaluate('document.body.scrollWidth<=innerWidth')
            assert p.evaluate('[...document.querySelectorAll(".df-home button,.df-home textarea,.s-nav button")].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)')
            p.get_by_text("Soportes",exact=True).click()
            expect(p.locator('#df-detail')).to_contain_text('Comprobantes')
            p.get_by_text("Pendientes",exact=True).click()
            expect(p.locator('#df-detail')).to_contain_text('¿Existe un proceso ejecutivo?')
            p.get_by_label('Caso anterior').click()
            expect(p.locator('.df-sheet h2')).to_have_text('El último turno')
            p.get_by_label('Caso siguiente').click()
            p.get_by_label('Caso siguiente').click()
            expect(p.locator('.df-sheet h2')).to_have_text('Una puerta cerrada')
            p.fill('#df-story','Borrador propio')
            p.click('.df-use')
            assert p.input_value('#df-story')=='Borrador propio'
            p.fill('#df-story','')
            p.click('.df-use')
            story=p.input_value('#df-story')
            assert story.startswith('Vivo en arriendo.')
            if w in (390,1440):
                p.click('.df-actions button')
                p.wait_for_url('**/login')
                p.reload()
                p.locator('a[href="/registro"]').click()
                secret=uuid.uuid4().hex+"Ab1"
                for k,v in zip(['nombre','reg-email','reg-password','confirm'],['Piloto Anónimo',uuid.uuid4().hex+'@example.org',secret,secret]):
                    p.fill('#'+k,v)
                p.locator('form button[type=submit]').click()
                expect(p.locator('.entry-textarea')).to_be_enabled()
                assert p.input_value('.entry-textarea')==story
                assert not any(m=='POST' and '/api/chat/' in url for m,url in sent)
                p.reload()
                expect(p.locator('.entry-textarea')).to_have_value(story)
                assert not any(m=='POST' and '/api/chat/' in url for m,url in sent)
                assert all(url.startswith('http://127.0.0.1:8010/') for m,url in sent),sent
                p.click(".entry-btn")
                expect(p.locator('[role="alert"]')).to_contain_text("Ollama",timeout=12000)
                assert p.locator(".chat-bubble--assistant").count()==0
                assert sum(m=='POST' and '/api/chat/lina' in url for m,url in sent)==1
                assert story==p.input_value(".entry-textarea")
                print("Offline error and draft OK",w)
                print('Draft preserved after signup on',w,flush=True)
            assert not errors, errors
            print('PASS',w,flush=True)
            p.close()
        b.close()
    finally: proc.terminate();proc.wait()
