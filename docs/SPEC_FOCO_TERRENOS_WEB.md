# Foco na grade de terrenos do jogo web

Ao selecionar um terreno pelo teclado, a grade deve continuar navegável sem voltar ao início da página.

## Critérios de aceitação

- Enter ou Espaço em um terreno seleciona o botão, atualiza seu `aria-pressed` e mantém o foco nele.
- Pressionar Tab em seguida foca o terreno seguinte na ordem existente.
- Plantar, regar, avançar o dia e colher continuam atualizando o estado visual e o salvamento, sem recriar os 16 botões.
- O formato do salvamento e o jogo Godot não mudam.
