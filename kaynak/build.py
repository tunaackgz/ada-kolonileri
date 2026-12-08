# Kaynak dosyaları tek bir index.html'de birleştirir: python3 build.py  (kaynak/ klasöründe çalıştır)
from pathlib import Path
here = Path(__file__).parent; src = here / 'src'; t = (src / 'index.template.html').read_text(encoding='utf-8')
for k, f in [('ENGINE', 'engine.js'), ('BOTS', 'bots.js'), ('NET', 'net.js'), ('RENDER3D', 'render3d.js'), ('APP', 'app.js')]:
    body = (src / f).read_text(encoding='utf-8'); assert '</script' not in body.lower(), f
    t = t.replace(f'/*{k}*/', body, 1)
out = here.parent / 'index.html'; out.write_text(t, encoding='utf-8'); print('yazıldı:', out, len(t) // 1024, 'KB')
