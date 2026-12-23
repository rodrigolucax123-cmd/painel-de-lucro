# Como o site é montado

Estes arquivos servem para montar o site a partir do painel do Claude. O site em si não usa nada desta pasta.

- `fb-src.js`: o código do `fb.js` (login, banco e sincronização com o Firebase), antes de ser compactado.
- `build.py`: pega o `index.html` do painel do Claude, junta o `fb.js`, as fotos e o `config.js`, e monta o site.
- `firestore.rules.tpl`: o modelo das regras do Firestore. Troque `__DONOS__` pelo e-mail do dono, entre aspas (por exemplo `'dono@exemplo.com'`), e cole em Firestore Database → Regras.
- `package.json` e `package-lock.json`: as bibliotecas usadas (Firebase e esbuild).

## Montar de novo

```bash
npm install
npx esbuild fb-src.js --bundle --minify --format=iife --target=es2019 --outfile=fb.js --legal-comments=none
python3 build.py <pasta-do-painel>/index.html <pasta-do-site> <firebase-config.json>
```

A pasta do painel é a do `index.html` do painel do Claude, com a pasta `fotos/` ao lado. O arquivo `firebase-config.json` tem o `firebaseConfig` do projeto, em JSON.
