#!/usr/bin/env python3
"""Construit vision.html (proposition « vision ») à partir d'index.html : même appli, même questionnaire,
avec la couche d'affichage de prototype/vision/. Usage : python3 tools/build-vision.py
Produit aussi tools/out/vision-demo.html (avec les données d'exemple) pour les captures."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent
app = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'prototype/vision/vision.css').read_text(encoding='utf-8')
js = (root / 'prototype/vision/vision-layer.js').read_text(encoding='utf-8')
out = app.replace('</head>', '<style>\n' + css + '\n</style>\n</head>', 1)
i = out.rindex('</body>')
out = out[:i] + '<script>\n' + js + '\n</script>\n' + out[i:]
out = out.replace('<title>snowball</title>', '<title>snowball · vision</title>', 1)
(root / 'vision.html').write_text(out, encoding='utf-8')
demo = (root / 'prototype/capture/demo-data.js').read_text(encoding='utf-8')
j = out.index('<script>')
(root / 'tools/out').mkdir(parents=True, exist_ok=True)
(root / 'tools/out/vision-demo.html').write_text(out[:j] + '<script>\n' + demo + '\n</script>\n' + out[j:], encoding='utf-8')
print('OK vision.html + tools/out/vision-demo.html')
