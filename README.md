# Estilos Visuais Coacus

Estúdio interativo para explorar estilos de interface em um mesmo projeto demonstrativo. Escolha um tema para ver como ele trata composição, tipografia, materiais e interação. O catálogo acompanha os estilos `ui-style-*` do Coacus e oferece duas aparências para cada estilo.

## Rodar a galeria

É necessário servir o diretório por HTTP para carregar os módulos JavaScript. Não há etapa de compilação para abrir a galeria.

```sh
python3 -m http.server 8000
```

Abra [a galeria local](http://localhost:8000/). O comando `npm start` também serve o projeto.

## Explorar e comparar

- O catálogo aceita busca por nome, slug e categoria traduzida. No celular, abra **Estilos** para pesquisar ou filtrar.
- **Anterior** e **Próximo** percorrem os resultados. Dentro do palco, selecione **Painel**, **Projetos**, **Equipe** ou **Relatórios**. As setas do teclado navegam entre essas abas.
- **Exemplos** reúne diálogos, login simulado, leitura editorial e estados da interface. Ao trocar de tema ou aparência, o palco conserva o exemplo e seus dados de demonstração. [Abra a leitura no estilo Editorial](http://localhost:8000/#editorial-archive-luxury/exemplos/documento).
- Selecione uma aparência ou abra **Comparar** para ver as duas na mesma aba. Use **Abrir no palco** para interagir com uma delas em tamanho integral.
- **Pausar efeitos** guarda sua preferência. Com movimento reduzido no sistema, o palco usa as versões estáticas. Os tours ficam em **Ajuda**.
- Compartilhe um link como [Nordic · Projetos](http://localhost:8000/#nordic/projetos). O ícone ao lado do título abre a skill canônica do tema na revisão de referência.

## Fontes e verificação

[O catálogo fixado](styles/coacus-catalog.json) registra a revisão e os hashes das skills. As folhas `styles/<slug>.css` definem as aparências padrão. As fontes em `styles/variants/source/` registram os sinais visuais, as diferenças entre aparências, os efeitos e o CSS alternativo. O gerador mantém as folhas, o registro e as traduções gerados a partir dessas fontes.

Para validar a correspondência com uma cópia da revisão fixada do Coacus:

```sh
python3 tools/generate_variant_design.py --coacus-root /caminho/para/Coacus
```

As verificações de navegador usam Playwright e um Chromium instalado. Configure `COACUS_CHROMIUM_EXECUTABLE` com o caminho do binário se o ambiente exigir.

```sh
python3 tools/test_studio.py
python3 tools/audit_studio.py --report /tmp/estilos-estrutura.json --screenshots /tmp/estilos-capturas
python3 tools/audit_studio_effects.py --report /tmp/estilos-efeitos.json
```

Use `--shard INDEX COUNT` para dividir as auditorias ou `--slugs` para verificar temas específicos. A auditoria estrutural cobre as quatro abas originais e os quatro exemplos em quatro larguras. A auditoria de efeitos registra quadros compostos e a estabilidade com movimento reduzido. As revisões visuais e os checks do release são vinculados à revisão descrita em [release.json](release.json).

## Licença

[MIT](LICENSE).
