# Arena Web

**The Elder Scrolls: Arena no navegador.** Projeto independente de emulação de um RPG clássico, com controles personalizados, manuais originais e salvamentos locais. Não possui vínculo oficial com a Bethesda ou a ZeniMax.

**Estado:** Fase 05, Sprint S05 — documentação e preparação da release. Publicação ainda pendente.

## Contexto

O Arena Web entrega os arquivos estáticos do jogo e executa o DOSBox-X no próprio navegador via WebAssembly. Não há backend próprio, login, banco de dados remoto ou sincronização em nuvem. O progresso pertence à origem e ao perfil do navegador; backups podem ser transportados manualmente.

## Funcionalidades

- Execução do Arena com js-dos 8.5.4 e emulators 8.5.3, hospedados localmente.
- Canvas 2D ou WebGL, proporção 4:3, captura do mouse e tela cheia.
- Controles personalizados e modo de digitação alternado por F9.
- Modal de controles, manuais originais e painel de status e avisos.
- Salvamentos manuais no IndexedDB, exportação, importação e exclusão de slots com confirmação.
- Bundle baseado na instalação limpa da Steam, acrescido de ReFonted e Sound Patch.

## Executar localmente

Requisitos de desenvolvimento: Python 3, navegador moderno com WebAssembly, IndexedDB e Service Worker. O runtime local e o bundle devem estar presentes. Se o runtime estiver ausente, `py scripts/setup_runtime.py` prepara as versões fixadas (requer Node.js/npm e acesso ao registro npm). A execução do site não requer Node.js.

No PowerShell, na raiz do projeto:

```powershell
py -m http.server 5500
```

Abra <http://localhost:5500/>. Aguarde a preparação do emulador, que pode incluir uma recarga automática para isolamento. Escolha a renderização e a captura do mouse; clique em **Iniciar TES: Arena**. Para encerrar o servidor, use `Ctrl+C` no terminal.

Use sempre o mesmo endereço e perfil para recuperar seus saves. Uma porta diferente cria outra origem de armazenamento. Para testar em ambiente limpo sem apagar partidas, use outra porta.

## Como jogar

| Comando | Ação |
| --- | --- |
| W / S | Avançar / recuar |
| Q / E | Girar à esquerda / direita |
| A / D | Deslocar lateralmente |
| F | Sacar ou guardar arma |
| Botão direito + arrastar mouse | Atacar |
| F9 | Alternar jogo e digitação |
| Ctrl esquerdo (segurar) | Digitação temporária |
| Backspace | Esc no modo jogo; apagar no modo digitação |
| Esc | Liberar captura do mouse (ou sair da tela cheia, conforme navegador) |

A lista completa está no botão **Ver controles** e no [guia de utilização](docs/GUIA-USUARIO.md).

## Salvamentos

1. Salve pelo menu original **Save Game** do Arena.
2. Em modo janela, clique no disquete do js-dos e aguarde a confirmação de gravação local.
3. Reabra o jogo na mesma origem e escolha **Load Game**.
4. Exporte backups regularmente; importe-os antes de iniciar uma sessão.

F6/F7 são estados rápidos da sessão, não persistência garantida. O salvamento automático está desativado. Excluir um slot ou todos os saves exige confirmação e está disponível antes de iniciar o emulador, com suporte a Web Locks. A proteção de armazenamento é opcional e não substitui backups.

## Documentação

- [Guia do usuário](docs/GUIA-USUARIO.md)
- [Arquitetura e manutenção](docs/ARQUITETURA.md)
- [Validação e preparação da publicação](docs/PUBLICACAO.md)
- [Manual original](docs/arena/Manual.pdf)
- [Player Guide](docs/arena/Player%20Guide.pdf)
- [Quick Reference Card](docs/arena/Quick%20Reference%20Card.pdf)
- [Arena Codex Scientia](docs/arena/Arena%20Codex%20Scientia.pdf)

## Testes

```powershell
node --test tests/*.test.mjs
py scripts/validate_distribution.py
```

O primeiro comando exige Node.js e executa os testes unitários; o segundo valida os arquivos de distribuição, incluindo o runtime e o bundle. Os testes de integração em `tests/test_saves.py` utilizam Playwright com player simulado e exigem ambiente Python/Chromium preparado. Eles não substituem testes reais no jogo.

## Roadmap

1. Arquitetura e configuração do ambiente — concluída.
2. Emulação e integração do jogo — concluída.
3. Persistência e salvamentos locais — concluída.
4. Preparação para distribuição pública — encerrada funcionalmente, com ressalvas.
5. Interface, testes e publicação — em andamento.

## Créditos e direitos

The Elder Scrolls: Arena pertence aos respectivos titulares de direitos. A distribuição gratuita do jogo não implica autorização automática para redistribuição. A aplicação usa js-dos, DOSBox-X e emulators; consulte os projetos e os avisos de licença do runtime. Os mods ReFonted (ArtInPinkerton) e Sound Patch (Corsafire1) mantêm seus próprios direitos e condições.

- [TES: Arena — Bethesda](https://elderscrolls.bethesda.net/en-US/arena)
- [js-dos](https://github.com/caiiiycuk/js-dos)
- [DOSBox-X](https://github.com/joncampbell123/dosbox-x)
- [TES Arena ReFonted](https://www.nexusmods.com/tesarena/mods/5)
- [Sound Patch](https://www.nexusmods.com/tesarena/mods/15)
- [Heyming DOS Player — referência arquitetural](https://joeheyming.github.io/dos/)
- [COI Service Worker — referência conceitual](https://github.com/gzuidhof/coi-serviceworker)

**Publicação bloqueada até revisão:** autorizações de redistribuição do jogo, mods, manuais e runtime; histórico Git com dados pessoais; inclusão deliberada do bundle limpo. Não há licença nova definida para o código próprio nesta etapa. Consulte [PUBLICACAO.md](docs/PUBLICACAO.md).
