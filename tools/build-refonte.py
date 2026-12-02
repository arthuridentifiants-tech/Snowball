#!/usr/bin/env python3
"""Construit refonte.html (proposition de refonte complète) à partir d'index.html : mêmes données, mêmes calculs,
même questionnaire d'accueil, avec la nouvelle interface de prototype/refonte/. Usage : python3 tools/build-refonte.py
Produit aussi tools/out/refonte-demo.html (avec les données d'exemple) pour les captures et les tests."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent
app = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'prototype/refonte/refonte.css').read_text(encoding='utf-8')
js = (root / 'prototype/refonte/refonte.js').read_text(encoding='utf-8')
out = app.replace('</head>', '<style>\n' + css + '\n</style>\n</head>', 1)
i = out.rindex('</body>')
out = out[:i] + '<script>\n' + js + '\n</script>\n' + out[i:]
out = out.replace('<title>snowball</title>', '<title>snowball · refonte</title>', 1)
(root / 'refonte.html').write_text(out, encoding='utf-8')
demo = (root / 'prototype/capture/demo-data.js').read_text(encoding='utf-8')
j = out.index('<script>')
(root / 'tools/out').mkdir(parents=True, exist_ok=True)
(root / 'tools/out/refonte-demo.html').write_text(out[:j] + '<script>\n' + demo + '\n</script>\n' + out[j:], encoding='utf-8')
print('OK refonte.html + tools/out/refonte-demo.html')
