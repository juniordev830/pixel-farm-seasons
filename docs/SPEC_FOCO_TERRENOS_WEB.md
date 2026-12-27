# Foco na grade de terrenos do jogo web

Ao selecionar um terreno pelo teclado, a grade deve continuar navegável sem voltar ao início da página.

## Critérios de aceitação

- Enter ou Espaço em um terreno seleciona o botão, atualiza seu `aria-pressed` e mantém o foco nele.
- Pressionar Tab em seguida foca o terreno seguinte na ordem existente.
- Plantar, regar, avançar o dia e colher continuam atualizando o estado visual e o salvamento, sem recriar os 16 botões.
- O nome acessível de cada terreno distingue vazio, plantado com 0 ou 1 dia de crescimento, regado ou seco, e pronto para colher. Um selo visual de confirmação identifica os terrenos regados sem depender da cor, e o detalhe textual exibe o estado do terreno selecionado. A interface não mostra rega concluída se a gravação falhar.
- Plantar em lote ocupa terrenos vazios por ordem numérica até acabar o saldo (2 moedas por terreno), preserva seleção/dia e grava uma única vez; não grava sem espaço/saldo, e falhas mantêm o progresso.
- Regar todos aplica água aos terrenos secos em crescimento com uma única gravação, mantém seleção, moedas e dia e não grava nada se nenhum terreno precisar de água. Uma falha não altera a grade.
- Colher todos libera somente terrenos maduros com uma gravação, soma as moedas e colheitas correspondentes e mantém dia e seleção. Sem terrenos prontos não grava; overflow, falha de armazenamento ou aba desatualizada preservam toda a partida.
- O formato do salvamento e o jogo Godot não mudam.

## Proteção do progresso local

A renderização não grava automaticamente uma partida. O carregamento verifica os valores inteiros e a estrutura dos 16 terrenos; um valor malformado continua intacto e a interface informa que reiniciar substitui esse valor somente após confirmação. A gravação de um candidato ocorre antes da atualização visual e falhas não alteram o progresso exibido. O controle da seleção antigo é preservado.

A aplicação compara o último valor lido com o atual antes de gravar. Assim, uma aba que detecta uma gravação anterior de outra aba recusa sobrescrevê-la. Esta comparação não garante atomicidade entre duas abas escrevendo simultaneamente; recomenda-se jogar em apenas uma aba ativa. Dados de navegador dependem da origem e podem ser apagados pelo próprio navegador.

Validação:

```sh
node --check game.js
node --test tests/web-save.test.cjs
python3 -m http.server 8080 --bind 127.0.0.1
```

Em sessão de teste isolada (origem local sem uma partida pessoal), abra `/tests/web-browser.html`. O teste usa um iframe e dados fictícios, valida recuperação, reinício, ciclo completo de cultivo, foco, estado visual e acessível da rega, plantio e colheita em lote, recarga, layout a 375, 320 e 1100 px e detecção de uma aba desatualizada. Ele recusa iniciar se a origem já contém uma partida; o CI executa o navegador em origem descartável.

Para executar a mesma verificação automatizada do CI, instale Node.js 22 e Chrome, depois execute na raiz:

```sh
npm ci --prefix tests/browser-runner --ignore-scripts
npm test --prefix tests/browser-runner
```

O executor usa Playwright Core com versão e integridade fixadas, servidor loopback com porta efêmera e contexto descartável. Aguarda o resultado explícito do teste por até 20 segundos e imprime falhas; não depende da velocidade de renderização nem do relógio virtual do navegador. `CHROME_PATH` permite indicar outro executável Chromium local.
