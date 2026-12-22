# Painel de Lucro

Painel de lucro das vendas da Shopee, do TikTok Shop e do Mercado Livre. É um site estático: os dados e o login ficam no Firebase (Firestore e Authentication), e este repositório guarda só o site.

## Arquivos

- `index.html`: o painel inteiro.
- `config.js`: a configuração do Firebase (`firebaseConfig`). Enquanto estiver `null`, o site mostra uma tela dizendo o que falta.
- `fb.js`: o módulo do Firebase usado pelo painel (login, banco e sincronização).
- `fotos/`: as fotos dos produtos e das variações.
- `.nojekyll`: faz o GitHub Pages servir os arquivos como estão.

## Ligar ao Firebase

1. No Firebase, abra Configurações do projeto → Seus apps → Web e copie o `firebaseConfig`.
2. Aqui no GitHub, abra `config.js`, clique no lápis e troque `null` pelo objeto copiado, por exemplo:

   ```js
   window.PAINEL_FIREBASE = {
     "apiKey": "...",
     "authDomain": "seu-projeto.firebaseapp.com",
     "projectId": "seu-projeto",
     "appId": "..."
   };
   ```

3. Salve (Commit changes). O site atualiza em um ou dois minutos.

Esses valores não são senha: o Firebase foi feito para eles ficarem no site. Quem protege os dados são o login e as regras do Firestore, que ficam no próprio Firebase e não neste repositório.

## Publicar com o GitHub Pages

Settings → Pages → Source: "Deploy from a branch", branch `main`, pasta `/ (root)`. O endereço fica `https://<usuário>.github.io/painel-de-lucro/`.

No plano grátis do GitHub, o Pages só funciona com repositório público. Com o repositório privado é preciso o GitHub Pro, ou publicar por outro serviço que leia repositórios privados.

Depois de publicar, coloque o endereço do site em Firebase → Authentication → Configurações → Domínios autorizados.
