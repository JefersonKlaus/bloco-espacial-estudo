# Space Blocks: só o visual

Este pacote tem **apenas a parte visual** do jogo Space Blocks, para refazer o design:

- `src/ui/`: telas, botões, desenho das peças em 3D (three.js) e em 2D, mapa, cenário do login, efeitos do voo.
- `src/styles.css` e `index.html`: estilos, cores e fontes.
- `src/data/parts/`: um arquivo por peça de foguete.
- `src/data/planets/`: o planeta e as estações do mapa.
- `src/i18n/`: os textos em inglês e português.
- Alguns tipos de `src/domain/` que descrevem peças e planetas.

As regras do jogo (física, voo, piloto automático, missões, contas, servidor e deploy) **não** estão aqui. Por isso o pacote não compila nem roda sozinho: serve para ler e redesenhar.

Licença: PolyForm Strict 1.0.0 (veja `LICENSE`). Uso pessoal e sem fins comerciais; não pode ser vendido, redistribuído, publicado nem modificado.
