# Design da galeria

O visitante explora a galeria no modo *Experience*. A moldura e os seletores ficam discretos para dar espaço ao tema. Dentro do palco, as abas de trabalho seguem o modo *Operate* e o exemplo de leitura segue o modo *Read*.

## Autoridade visual

- Use os tokens `--s-*` de [shell.css](shell.css) para a moldura. O texto de navegação usa `system-ui` a `14px/1.4` e os botões da barra principal têm alvo mínimo de `44px`.
- No palco, [styles/base.css](styles/base.css) define a estrutura de referência. Cada tema pode ajustar tela, superfícies, tinta, acento, bordas e foco. A base usa texto `16px/1.55`, espaçamento de `20px` e margens internas de palco de `16px`.
- Preserve os sinais de composição, tipografia e material de cada estilo e confira ambos os conjuntos de cores, inclusive em estados de foco, hover e seleção. As folhas canônicas e as fontes das contrapartes estão em [styles](styles/) e [styles/variants/source](styles/variants/source/). Cada estilo aponta para sua skill pelo [catálogo fixado](styles/coacus-catalog.json).
- Planeje o reflow pela largura disponível no palco. Preserve a ordem de leitura e mantenha o controle selecionado visível. Verifique textos longos, direção direita–esquerda e telas largas com pouca altura.
- Mantenha efeitos decorativos em camadas próprias, com a leitura e os controles disponíveis na composição estática. Aplique a orientação de verificação renderizada e os limites de cada estilo. [Diretiva de estilos do Coacus](https://github.com/dandgabr/Coacus/blob/e3f69e095904e2f0a73bf0de04e09068522607ca/docs/standards/ui-style-architecture.md).
