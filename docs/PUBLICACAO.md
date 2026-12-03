# Validação e publicação

## Requisitos de hospedagem

A aplicação utiliza arquivos estáticos, sem servidor de aplicação. Pode ser hospedada em um serviço compatível com HTTPS, JavaScript, WebAssembly e Service Worker, como GitHub Pages.

Os caminhos relativos devem ser preservados. O bundle, o runtime e os manuais precisam estar acessíveis nas URLs referenciadas pela aplicação, quando sua distribuição estiver autorizada.

## Preparar a distribuição

Confirme que os arquivos da aplicação, o runtime versionado e o bundle correspondem à configuração que será disponibilizada. Verifique os direitos e as condições de distribuição dos recursos de terceiros, incluindo jogo, mods, manuais, imagens e runtime. Preserve os avisos de licença aplicáveis.

Não inclua backups pessoais, arquivos temporários, dados privados ou identificadores de usuários. Revise também o histórico de versionamento antes de tornar um repositório público; excluir um arquivo do diretório de trabalho não o remove de commits anteriores.

## Validação técnica

Execute os comandos na raiz do projeto:

```powershell
node --test tests/*.test.mjs
py scripts/validate_distribution.py
```

O validador verifica a presença dos arquivos necessários, os hashes do runtime, a integridade do bundle, o índice inicial vazio de saves e o tamanho individual dos arquivos. Ele não publica a aplicação nem verifica autorizações legais.

Além dos testes automatizados, valide o funcionamento real em Chrome e Firefox, com os renderizadores disponíveis, em janela e tela cheia. Verifique inicialização, controles, áudio, salvamentos, backups, exclusão de partidas, manuais e mensagens de erro.

## Hospedagem no GitHub Pages

Após verificar os requisitos de distribuição, configure o GitHub Pages para servir o diretório que contém `index.html`, mantendo os caminhos de `assets/`, `vendor/`, `private-game/` e `docs/arena/`. O arquivo `.nojekyll` permite servir a aplicação estática sem processamento pelo Jekyll.

Consulte as instruções oficiais de [configuração de uma fonte de publicação](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Após a publicação, abra o endereço HTTPS, verifique o diagnóstico do emulador e repita os testes funcionais na origem publicada. Os dados de salvamento de um ambiente local não são compartilhados automaticamente com o site hospedado.

## Privacidade e limitações

O progresso é armazenado no navegador e não é sincronizado com um servidor próprio. O navegador pode excluir dados locais conforme suas políticas de armazenamento; os backups permitem recuperação manual.

A persistência dos estados rápidos entre sessões não é garantida. A captura do mouse e a tela cheia dependem das regras do navegador. Backups de versões diferentes do jogo podem ser incompatíveis.

## Referências

- [GitHub Pages](https://docs.github.com/pages)
- [GitHub — remoção de dados sensíveis](https://docs.github.com/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [StorageManager.persist() — MDN](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)
