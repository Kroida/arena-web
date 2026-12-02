# Hotfix — Música do Arena

## Contexto
O bundle utilizava General MIDI (`genmidi.adv`, porta 330, IRQ 2) para música e Sound Blaster para efeitos. No ambiente web, a saída MIDI pode não ter sintetizador disponível.

## Alteração
Trocar somente os argumentos de música por `-Msbfm.adv -IOM220 -IRQM7 -DMAM1` no autoexec de `.jsdos/dosbox.conf` e em `ARENA/ARENA.BAT`. O driver SBFM.ADV já existe no bundle. O mixer, a configuração SB16, os demais parâmetros, os arquivos do jogo e as chaves de armazenamento permanecem iguais. A síntese FM tem timbre diferente de General MIDI.

## Aplicação e teste
1. Exporte um backup dos saves e preserve uma cópia do bundle anterior fora do repositório.
2. Feche o jogo e extraia o ZIP na raiz de arena_web, substituindo os arquivos correspondentes.
3. Execute `py scripts/validate_distribution.py`.
4. Acesse o mesmo endereço e faça um recarregamento completo (Ctrl+Shift+R). Inicie o Arena.
5. Confira o volume de música nas opções do jogo, a trilha no menu e durante a partida, os efeitos e as vozes.
6. Confirme recuperação do save e persistência pelo disquete.

## Validação
Integridade do bundle, presença do driver e comparação de todas as entradas verificadas. Apenas os dois arquivos de configuração mudaram. Não foi realizado teste auditivo no navegador; a correção é uma hipótese técnica a validar. Não limpe o IndexedDB.

## Referências
- https://github.com/joncampbell123/dosbox-x/wiki/Guide%3ASound-card-support-in-DOSBox%E2%80%90X
- https://steamcommunity.com/app/1812290/discussions/0/3728449142716340315/
