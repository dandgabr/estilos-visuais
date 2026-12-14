# Política de Segurança

## Versões suportadas

Correções de segurança são aplicadas apenas ao estado mais recente da branch
`main` e à publicação correspondente no GitHub Pages (`estilos.dan.seg.br`).
Commits antigos e snapshots anteriores não recebem correções retroativas.

## Como reportar uma vulnerabilidade

Utilize o [formulário privado de relato de vulnerabilidades do GitHub](https://github.com/dandgabr/estilos-visuais/security/advisories/new)
para enviar suspeitas de falha diretamente à pessoa mantenedora. O recurso de
*Private vulnerability reporting* precisa estar habilitado nas configurações do
repositório para aceitar relatos.

**Não relate vulnerabilidades de segurança em *issues* públicas, discussões ou
*pull requests*.** Não inclua credenciais, tokens ou dados pessoais no relato.
Caso o formulário privado não esteja disponível, entre em contato pelo
[perfil do mantenedor no GitHub](https://github.com/dandgabr) para solicitar um
canal privado, sem divulgar detalhes técnicos publicamente.

Inclua no relato:

- Descrição do problema e do impacto esperado.
- Arquivo, rota, estilo ou script em `tools/` afetado.
- Passos mínimos ou prova de conceito segura para reproduzir o comportamento.
- Sugestão de mitigação (opcional).

## Escopo

- **No escopo:**
  - XSS ou injeção de DOM no frontend estático (HTML, CSS, JavaScript, SVG,
    manipulação de hash/parâmetros de URL ou renderização dinâmica).
  - Ativos de terceiros, fontes ou arquivos em `vendor/` adulterados ou sem
    origem confiável.
  - Manipulação insegura de arquivos, caminhos ou subprocessos nos scripts
    Python/Playwright em `tools/`.
  - Exposição acidental de segredos ou permissões excessivas em automações do
    repositório.
- **Fora do escopo:**
  - Infraestrutura do GitHub ou do GitHub Pages (reporte diretamente ao GitHub).
  - Bugs visuais, de layout ou de acessibilidade sem impacto de segurança (use
    as *issues* públicas).

## Divulgação e prazo de resposta

Este projeto é mantido em regime voluntário e *best effort*, **sem compromisso
formal de SLA** ou prazo garantido de resposta. Aguarde a avaliação e a
coordenação da correção antes de qualquer divulgação pública.

Se alguma credencial puder ter sido exposta, revogue ou rotacione-a
imediatamente além de enviar o relato privado.
