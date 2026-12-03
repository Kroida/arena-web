# Validação e preparação da publicação — Arena Web

## Estado da release

Fase 05, Etapa 08 (CLD-037). Documentação preparada; deploy e validação da release pertencem às Etapas 09 e 10. Não há publicação executada neste checkpoint.

## Validação técnica registrada

Base: `arena_web(6).zip`, auditado em 03/12/2026.

| Verificação | Resultado |
| --- | --- |
| Testes unitários Node.js | 34 aprovados, 0 falhas |
| Validador de distribuição | 54 arquivos validados |
| Integridade ZIP do bundle | Aprovada |
| Arquivos ARENA/ correspondentes à origem | 375/375, conteúdo idêntico |
| Configuração interna versus origem | Divergência em ciclos e scaler |
| Bundle executável | Aproximadamente 26,24 MiB |

A aprovação do validador não equivale à aprovação de licenças, ausência de dados pessoais em todo o histórico ou teste real de execução. Os resultados acima são desta auditoria; não houve novo teste real de navegador. O teste contínuo de 15 minutos e os benchmarks comparativos não possuem resultados quantitativos registrados aqui.

## Checklist antes do deploy

- [ ] Confirmar a configuração definitiva de CPU e scaler, sincronizar a origem com o bundle executável e testar o jogo.
- [ ] Validar Chrome e Firefox, Canvas 2D e WebGL, em janela e tela cheia; registrar resultados reais.
- [ ] Validar música, efeitos sonoros, controles, F9, manuais e avisos.
- [ ] Validar persistência, exclusão, importação e exportação, incluindo compatibilidade de backups antigos.
- [ ] Confirmar autorização de redistribuição do jogo, manuais, capa e mods; revisar condições e avisos do runtime. ReFonted possui restrições de redistribuição identificadas anteriormente.
- [ ] Tratar os dados pessoais nos commits antigos antes de tornar o repositório público. O `.gitignore` não limpa o histórico. A estratégia para um único repositório deve ser aprovada pelo mantenedor antes de operações destrutivas.
- [ ] Revisar o `.gitignore`: `private-game/` e `arena-bundle/` estão ignorados. Incluir apenas o bundle limpo autorizado, sem publicar os arquivos de preparação ou backups pessoais.
- [ ] Definir, se desejado, licença para o código próprio e preservar avisos de terceiros. Não aplicar licença do projeto aos arquivos do jogo ou dos mods.
- [ ] Validar todos os caminhos relativos no subdiretório de hospedagem e repetir os testes na origem publicada.
- [ ] Definir release e registrar limitações conhecidas.

## Privacidade

Os saves ficam no navegador, sem sincronização com servidor próprio. O navegador pode excluir dados sob pressão de armazenamento, salvo proteções aplicáveis; exclusão manual também pode apagar o progresso. A publicação está planejada para GitHub Pages, que é um serviço externo de hospedagem. Não prometa ausência de coleta pelo provedor sem revisar suas políticas.

## Limitações conhecidas

- Quick Save e Quick Load não possuem persistência garantida entre sessões.
- Esc e captura de mouse obedecem às restrições do navegador.
- A retenção persistente pode ser negada; manter backups.
- A compatibilidade de backups entre diferentes bundles não está garantida.
- O congelamento em saves deixou de ocorrer após reimportação relatada pelo mantenedor; a causa raiz não foi confirmada.
- A experiência sonora FM difere da General MIDI; qualidade e estabilidade devem ser avaliadas.

## Referências técnicas

- [js-dos — Player API](https://js-dos.com/player-api.html)
- [DOSBox-X](https://github.com/joncampbell123/dosbox-x)
- [GitHub Pages — documentação](https://docs.github.com/pages)
- [GitHub — remoção de dados sensíveis](https://docs.github.com/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [IndexedDB — MDN](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [StorageManager.persist() — MDN](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)
