# Guia do usuário — Arena Web

## Iniciar uma partida

1. Abra a aplicação em um navegador moderno com teclado e mouse.
2. Aguarde o status **Pronto para iniciar**. Escolha Canvas 2D (padrão) ou WebGL e, se desejar, marque **Capturar mouse**.
3. Clique em **Iniciar TES: Arena**. Utilize o menu original para criar um personagem ou carregar uma partida.
4. Após iniciar, as opções de renderização e captura ficam desabilitadas. Salve e persista o progresso antes de recarregar para alterá-las.

O botão **Tela cheia** fica disponível após a inicialização. Esc pode liberar o cursor ou sair da tela cheia conforme as regras do navegador. Backspace envia Esc ao jogo no modo jogo.

## Controles

O layout abaixo corresponde ao modal da aplicação e ao remapeamento atual. As teclas não listadas continuam sujeitas ao comportamento do emulador/jogo.

| Tecla | Função |
| --- | --- |
| W / S | Avançar / recuar |
| Q / E | Girar à esquerda / direita |
| A / D | Deslocar lateralmente |
| V / Espaço | Salto no lugar / salto longo |
| F | Sacar ou guardar arma |
| Botão direito + arrastar | Atacar |
| G | Usar objeto |
| C / 2 | Selecionar magia / repetir última magia |
| Z / X | Roubar ou arrombar / largar item no inventário |
| R / T | Descansar ou acampar / estado do personagem |
| Tab / F1 | Ficha e inventário |
| M / tecla de acento grave | Mapa local |
| O | Mapa continental |
| L | Diário (tecla original, conforme modal) |
| F2 | Coordenadas do personagem |
| F3 | Alternar efeito visual de dano |
| F4 | Alternar pixelização das mensagens |
| F8 | Mostrar/ocultar bússola |
| Shift | Modificador original |
| F6 / F7 | Quick Save / Quick Load durante a sessão |
| F9 | Alternar jogo/digitação, com aviso temporário |
| Ctrl esquerdo | Digitação normal enquanto pressionado |
| Backspace | Esc no modo jogo; apagar no modo digitação |
| Esc | Liberar captura do mouse |

Para escrever nomes, pressione F9, digite, e pressione F9 novamente. O modo digitação restaura letras, números e caracteres mapeados; não é um editor de texto externo ao jogo. Os comandos originais podem diferir dos personalizados. A tecla J foi retirada do modal, mas seu mapeamento existente não foi alterado.

## Salvar e recuperar

O jogo grava arquivos no sistema virtual do emulador. Para persistir esses arquivos entre sessões:

1. Abra **Save Game** no jogo e salve em um slot.
2. Aguarde o jogo concluir a operação.
3. Saia da tela cheia, se necessário, e clique no disquete do js-dos.
4. Aguarde a confirmação de gravação no painel de armazenamento.
5. Reabra usando a mesma origem e o mesmo perfil, inicie o jogo e use **Load Game**.

F6 e F7 não garantem recuperação após fechar ou recarregar a página. A aplicação não tem salvamento automático periódico.

## Backups e exclusão

| Ação | Procedimento |
| --- | --- |
| Exportar backup | Grave pelo disquete e clique em Exportar backup. O nome começa com `arena_web-` e termina em `.cloudme-save`. |
| Importar backup | Antes de iniciar o jogo, selecione o arquivo e confirme a substituição quando solicitada. Exporte o progresso atual antes. |
| Excluir save | Antes de iniciar o jogo, escolha um slot persistido, clique em Excluir save e confirme no aviso vermelho. |
| Excluir todos os saves | Antes de iniciar o jogo, clique no botão correspondente e confirme. Os arquivos de trabalho da partida também são removidos. |
| Proteger armazenamento | Solicita retenção persistente ao navegador. Uma negativa não impede a gravação normal. |

Cancelar uma exclusão não altera os dados. A exclusão requer Web Locks; se indisponível, os botões ficam desabilitados. Os backups são deltas do sistema de arquivos, e não apenas um slot; a compatibilidade com bundles de outras versões não é garantida.

## Problemas comuns

| Sintoma | Orientação |
| --- | --- |
| Não inicia | Consulte Status e avisos e Diagnóstico técnico. Recarregue sem limpar os dados do site. |
| Não há música | Confira o áudio do navegador e do player. A configuração atual usa Sound Blaster FM. |
| Save desapareceu | Confira a origem e o perfil, e se houve confirmação após clicar no disquete. |
| Save congela | Não exclua os dados. Preserve o backup existente e teste separadamente com uma nova partida. |
| Aviso de retenção negada | Continue usando o disquete e mantenha backups externos. |
| Teclas digitam comandos | Pressione F9 para ativar digitação. |
| Exclusão desabilitada | Persista a partida, recarregue antes de iniciar e verifique o suporte do navegador. |

Não limpe dados do site como primeiro recurso: isso pode apagar os saves. Evite sessões concorrentes na mesma origem.

## Manuais originais

- [Manual](arena/Manual.pdf)
- [Player Guide](arena/Player%20Guide.pdf)
- [Quick Reference Card](arena/Quick%20Reference%20Card.pdf)
- [Arena Codex Scientia](arena/Arena%20Codex%20Scientia.pdf)
