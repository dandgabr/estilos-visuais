<!-- Consulte CONTRIBUTING.md antes de abrir este Pull Request. -->

## Resumo

<!-- Descreva o que mudou e por quê em 1–3 frases. Vincule issues relacionadas (ex.: Fixes #12). -->

## Estilos ou áreas afetadas

<!-- Ex.: `nordic` (alternate), `app.js`, `tools/audit_studio.py`, documentação. -->

## Evidência visual

<!-- Opcional: adicione capturas Antes/Depois quando alterar CSS, layout, tipografia ou efeitos. -->

| Antes | Depois |
| :---: | :---: |
| <!-- imagem --> | <!-- imagem --> |

## Checklist de qualidade

- [ ] Alterações de aparência alternativa foram feitas apenas em `styles/variants/source/` e regeneradas com `python3 tools/generate_variant_design.py` (sem edição manual em arquivos gerados).
- [ ] `python3 tools/test_studio.py` passou localmente (quando aplicável).
- [ ] `python3 tools/audit_studio.py` e `python3 tools/audit_studio_effects.py` foram executados nos slugs afetados (sem overflow, título recortado ou erro de console).
- [ ] Verificação visual realizada em mobile (`320px`/`375px`) e desktop (`1280px`), nas aparências `default` e `alternate` (incluindo modo **Comparar**, quando aplicável).
- [ ] Comportamento verificado com **Pausar efeitos** e `prefers-reduced-motion: reduce`.
- [ ] Mensagens de commit seguem Conventional Commits em inglês e a documentação/interface está em PT-BR.

## Segurança e higiene

- [ ] Nenhum segredo, token, credencial ou dado pessoal foi incluído no código, logs, capturas ou descrição do PR.
- [ ] Alterações de HTML/JS/SVG evitam XSS/injeção de DOM (preferindo `textContent` e APIs seguras em vez de `innerHTML` com dados dinâmicos).
- [ ] Novos ativos de terceiros, fontes ou arquivos em `vendor/` têm origem confiável, licença compatível com MIT e justificativa clara.
- [ ] Alterações em `tools/` (Python/Playwright) evitam execução insegura de comandos/shell e escrita fora do diretório esperado.
- [ ] Este PR não divulga publicamente vulnerabilidades ainda não corrigidas (use `SECURITY.md`).
