# Contribuindo com o Estilos Visuais Coacus

Obrigado pelo interesse em melhorar a galeria. Este guia descreve como rodar o
estúdio localmente, onde editar estilos sem corromper artefatos gerados e quais
verificações executar antes de abrir um Pull Request.

## Antes de começar

- Leia o [`README.md`](README.md) para entender a estrutura do estúdio e das
  duas aparências por tema.
- Leia o [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Toda participação em
  issues, pull requests e revisões segue este código.
- **Vulnerabilidades de segurança não devem ser reportadas em issues ou PRs
  públicos.** Siga o canal privado descrito em [`SECURITY.md`](SECURITY.md).
- **Idioma:** documentação, interface, templates e comentários voltados à
  comunidade são escritos em **português brasileiro (PT-BR)**; mensagens de
  commit seguem **Conventional Commits em inglês**.

## Pré-requisitos e execução local

Não há etapa de build para abrir a galeria; basta servir o diretório por HTTP
para carregar os módulos ES:

```sh
python3 -m http.server 8000
# ou: npm start
```

Abra `http://localhost:8000/`.

Para executar o gerador e as auditorias automatizadas:

- **Python 3** e **Node.js** (usado para ler `styles/registry.js`).
- **Playwright** com um binário **Chromium** instalado (configure
  `COACUS_CHROMIUM_EXECUTABLE` se o ambiente exigir caminho customizado).
- **Pillow** (usado por `tools/audit_studio_effects.py`).

## Onde editar: fontes vs. arquivos gerados

- **Aparência padrão (`default`):** edite `styles/<slug>.css`.
- **Aparência alternativa (`alternate`):** edite apenas as fontes em
  `styles/variants/source/<slug>.json` e `styles/variants/source/<slug>.css`.
- **Não edite manualmente** os artefatos gerados:
  - `styles/variants/<slug>.css`
  - `styles/variants/registry.js`
  - chaves `appearance.<slug>.alternate.{name,description}` nos arquivos de
    tradução em `i18n/`.

Depois de alterar fontes de variantes, regenere os artefatos:

```sh
python3 tools/generate_variant_design.py
```

Para pré-visualizar candidatos sem alterar os arquivos de release:

```sh
python3 tools/generate_variant_design.py --review-root /tmp/estilos-review --slugs <slug1> <slug2>
```

Para validar a correspondência com uma cópia local da revisão fixada do Coacus
(`styles/coacus-catalog.json` / `release.json`):

```sh
python3 tools/generate_variant_design.py --coacus-root /caminho/para/Coacus
```

> **Escopo de novos estilos:** o catálogo acompanha as skills `ui-style-*`
> fixadas em [`styles/coacus-catalog.json`](styles/coacus-catalog.json).
> Pedidos ou inclusões de novos estilos devem partir da revisão canônica do
> Coacus.

## Testes e auditorias

Execute as verificações pertinentes antes de abrir um Pull Request:

```sh
# Regressões de fluxo público (mobile, teclado, recuperação de erro)
python3 tools/test_studio.py

# Auditoria estrutural (4 abas + 4 exemplos em 4 larguras: 320px, 375px, 768px, 1280px)
python3 tools/audit_studio.py --report /tmp/estilos-estrutura.json --screenshots /tmp/estilos-capturas --slugs <slug>

# Auditoria de efeitos, Pausar efeitos e prefers-reduced-motion
python3 tools/audit_studio_effects.py --report /tmp/estilos-efeitos.json --slugs <slug>

# Auditoria geral (console, overflow, contraste, foco, diálogo, reduced-motion)
python3 tools/audit.py <slug>
```

Use `--shard INDEX COUNT` para dividir auditorias completas em lotes menores.

## Estilo de commit

Use [Conventional Commits](https://www.conventionalcommits.org/) em inglês, com
um resumo imperativo e uma mudança lógica por commit:

```text
feat(studio): draw themed loading indicators for each style
fix(styles): adjust contrast on nordic alternate buttons
docs: add community standards and PR template
```

Mantenha os arquivos gerados no mesmo commit das fontes que os produziram.

## Fluxo de Pull Request

1. Crie uma branch focada a partir de `main`.
2. Faça a alteração e rode os testes/auditorias aplicáveis.
3. Inclua capturas de tela (antes/depois) no PR quando alterar CSS, layout,
   tipografia ou efeitos visuais.
4. Preencha o template de Pull Request e verifique o checklist de qualidade e
   segurança antes de solicitar revisão.

## Licença

As contribuições são aceitas sob a licença [MIT](LICENSE) deste repositório.
