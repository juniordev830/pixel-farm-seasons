# 🌾 Pixel Farm Seasons — campanha 3D para PC (beta jogável)

**Navegação** · [🎮 Baixar e jogar no Windows 64 bits](#-baixar-e-jogar-no-windows-64-bits) · [O que você consegue fazer](#o-que-você-consegue-fazer) · [🕹️ Comandos PC](#-comandos-pc) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Simulador de fazenda em terceira pessoa, desenvolvido em **Godot 4.3**, com fazendeiro, ambiente rural low-poly, rotina diária, agricultura, animais, economia, veículo e uma campanha curta. A versão web 2D permanece separada.

> **Estado de 07/11/2026:** a versão 3D já foi integrada à `main`. Esta atualização acrescenta menu inicial, recuperação/backup de save e tela de conclusão da campanha. **Ainda é uma versão beta:** faltam validação manual em Windows, artes/animações finais, funcionalidades de mundo aberto avançado e adaptação para Android.

## 🎮 Baixar e jogar no Windows 64 bits

Em [GitHub Releases](https://github.com/juniordev830/pixel-farm-seasons/releases), procure a beta mais recente com o arquivo `PixelFarmSeasons-Windows64.zip`. As betas com tag `beta-*` recebem o pacote e o checksum após a validação no Windows. Se ainda não houver uma beta publicada, use o artefato abaixo.


1. Entre em [Actions — compilação Windows](https://github.com/juniordev830/pixel-farm-seasons/actions/workflows/godot-export-windows.yml) e abra uma execução concluída com sucesso da revisão desejada (`main` após integração ou o PR desta melhoria).
2. Em **Artifacts**, baixe `PixelFarmSeasons-Windows64` (pode ser necessário entrar na sua conta GitHub).
3. Extraia o ZIP externo e o ZIP interno, mantendo `PixelFarmSeasons.exe` e `PixelFarmSeasons.pck` **na mesma pasta**.
4. Abra `PixelFarmSeasons.exe`, escolha **Continuar** ou **Nova partida** no menu principal. Para salvar ou pausar durante o jogo, pressione **P**.

O executável não exige instalar o editor Godot. A compilação vem do projeto em `godot/`, não do protótipo 2D da raiz.

## O que você consegue fazer

- Explorar o sítio 3D com câmera fixa em terceira pessoa, sempre atrás do fazendeiro;
- Entrar na casa de dois andares e interagir com geladeira, refeições, cama, rede, TV, rádio e notebook demonstrativos;
- Cuidar de vaca e galinhas, alimentar, dar água, ordenhar e colher ovos;
- Plantar, regar e colher **30 canteiros**, com cenoura, milho e tomate;
- Dirigir o Fusca azul simplificado com aceleração progressiva, frenagem, ré e gravidade no terreno, além de consertá-lo na oficina da garagem;
- Visitar a venda da vila, comprar suprimentos e vender produção;
- Viver com dia/noite, estações, clima, lembretes de almoço e perda gradual extra de energia se atrasar a refeição após 12h;
- Evoluir até o nível 30 e concluir **seis missões** com recompensas, tela de vitória e opção de modo livre;
- Salvar automaticamente a cada 30 segundos e manualmente pelo menu de pausa, preservando também a posição do fazendeiro. A gravação agora usa arquivo temporário e uma cópia de recuperação (`.recovery`), independente do backup de nova partida (`.backup`); se a gravação falhar, o retorno ao menu é bloqueado para evitar perda de progresso.
- Retomar o progresso pelo menu inicial ou começar nova partida após confirmação; o save anterior recebe backup local `.backup`.

A bicicleta Monark vermelha é um **modelo decorativo** neste beta; ainda não é dirigível.

## 🕹️ Comandos PC

| Tecla | Ação |
| --- | --- |
| WASD | Andar ou dirigir |
| Mouse | Girar câmera |
| Shift | Correr |
| Espaço | Pular |
| Ctrl | Caminhar mais devagar |
| E | Interagir com objetos, horta, animais e mercado |
| F | Trocar ferramenta da horta |
| G | Alternar semente |

| P | Abrir menu de pausa, salvar e continuar |
| Esc | Liberar cursor do mouse |

## 🧑‍🌾 Objetivos da campanha

Você começa perto da **placa de objetivos**. A campanha introduz o ciclo completo da fazenda, com missões de colheita, cuidado dos animais, leite, ovos, vendas e sobrevivência por sete dias. Ao concluir os seis objetivos, o **modo livre permanece disponível**.

## 🛠️ Abrir o código no Godot

1. Baixe o código atualizado da `main` (após aprovação do PR) ou da branch de desenvolvimento que deseja testar.
2. Instale Godot 4.3 ou uma versão compatível.
3. Importe `godot/project.godot`.
4. Pressione **F5**; cena principal: `res://scenes/main_menu.tscn`. O jogo 3D está em `res://scenes/farm_world.tscn`.

O projeto é procedural e usa meshes low-poly temporários, reduzindo dependências de assets externos.

## Mapa da arquitetura

```mermaid
flowchart TD
    subgraph Web["PROTÓTIPO WEB 2D · navegador"]
        UI["index.html · botões, foco e estado da horta"]
        Game["game.js · cultivo em lote, previsão diária e moedas"]
        Store[("localStorage · v1")]
        UI -->|"comandos"| Game
        Game -->|"validação e gravação"| Store
        Store -->|"snapshot local"| Game
    end
    subgraph Engine["JOGO 3D · Godot"]
        Menu["main_menu.gd · iniciar e continuar"]
        World["farm_world.gd · cena rural"]
        Rules["life_sim / farming_system / rural_time"]
        Save["save_store.gd · temporário e recuperação"]
        Local[("user:// · save local")]
        Menu -->|"abre cena"| World
        World -->|"rotina e agricultura"| Rules
        World -->|"salvamento"| Save
        Save --> Local
        Local -->|"inspeção"| Menu
    end
    subgraph Python["MODELOS PYTHON INDEPENDENTES"]
        Logic["gameplay/ · necessidades e iluminação"]
        Tests["unittest"]
        Tests --> Logic
    end
    classDef web fill:#e6f4ea,stroke:#42815c,color:#123f2b
    classDef engine fill:#deebfa,stroke:#486ea0,color:#182f50
    classDef py fill:#fff1d7,stroke:#916c32,color:#543a10
    class UI,Game,Store web
    class Menu,World,Rules,Save,Local engine
    class Logic,Tests py
```

Os três ambientes são independentes. O protótipo web não carrega o save do Godot; os modelos Python testam regras isoladas e não controlam a cena 3D. Consulte [arquitetura](docs/ARQUITETURA.md) e [regressões web](docs/SPEC_FOCO_TERRENOS_WEB.md).

## Protótipo web 2D: progresso local

Para jogar em um servidor local, execute `python3 -m http.server 8080 --bind 127.0.0.1` na raiz e abra `http://127.0.0.1:8080/index.html`. Use um navegador com armazenamento local disponível. O protótipo não exige conta nem envia dados ao servidor.

- **Panorama da horta** mostra a quantidade de terrenos vazios, secos, regados e prontos, além da previsão de novos terrenos maduros e plantas que não crescerão no próximo dia se não forem regadas. A previsão não grava progresso nem altera a seleção; com salvamento bloqueado, fica indisponível.
- **Plantar em lote** planta em terrenos vazios por ordem de número, até onde as moedas permitirem (2 moedas por terreno). Usa uma única gravação e preserva seleção, dia e plantas existentes; sem terrenos livres ou moedas suficientes, não grava.
- **Regar todos** aplica água de uma vez aos terrenos plantados e secos que ainda estão crescendo. Não altera a seleção, o dia ou as moedas. A operação usa um único salvamento, e uma repetição sem terrenos elegíveis não grava nada.
- **Colher todos** libera os terrenos maduros em uma única gravação, acrescentando 6 moedas e uma colheita por terreno; preserva seleção, dia e plantas em crescimento. Se nenhum estiver pronto, nada é gravado. Caso o total ultrapasse o limite inteiro seguro ou o salvamento falhe, toda a operação é recusada.
- Cada terreno informa a etapa de crescimento e se precisa de água no nome acessível. Um selo de confirmação identifica terrenos regados sem depender da cor; o painel abaixo da grade detalha o terreno selecionado. Após avançar um dia, o selo desaparece, e a colheita pronta é indicada explicitamente.
- Se a partida não puder ser lida ou for incompatível, a interface bloqueia ações de jogo e informa a situação sem substituir automaticamente o valor salvo.
- Reiniciar exige confirmação explícita; uma seleção de terreno ausente em uma partida válida continua sendo reparada sem perder o progresso.
- Uma falha de gravação mantém o estado anterior tanto na tela quanto no armazenamento. Se outra aba já tiver alterado o save, recarregue antes de continuar; a comparação de snapshots detecta alterações anteriores, mas não é uma transação distribuída. Use uma única aba ativa.

O jogo 3D utiliza outro formato de save e não compartilha estes dados.

## ✅ Testes e manutenção

Os testes automáticos em `.github/workflows/godot-life-sim.yml` cobrem importação, plantio, relógio, visual, HUD, personagem, saciedade, experiência, campanha, direção do Fusca, menu, recuperação de salvamento e inicialização headless. A compilação Windows é gerada por `.github/workflows/godot-export-windows.yml`. O CI **não substitui** testes com teclado/mouse, FPS, colisões e inspeção visual no Windows real. O workflow web executa os testes Node.js e uma sessão Chromium em loopback, sem depender do Godot. Os filtros de caminho acionam somente os workflows afetados; uma mudança documental ou exclusão de mídia não referenciada pode não gerar uma execução.

A RC1 3D foi integrada à `main` pelo PR #23. As novas melhorias seguem em branch separada com validação por GitHub Actions; as branches históricas permanecem preservadas.

## Limites atuais

Na tela de vitoria, **Salvar e voltar ao menu** so encerra a partida apos confirmar a gravacao. Se salvar falhar, a partida permanece pausada e uma mensagem permite tentar novamente ou continuar no modo livre.

Este beta **não é o jogo comercial final** nem um mundo aberto 3D realista. Animações e modelos definitivos, bicicleta pilotável, missões avançadas, combate, otimização completa e versão Android ainda são etapas futuras. A prévia 2D `index.html` continua disponível separadamente.

## Continuidade do céu no protótipo de iluminação Python

O módulo independente `gameplay/day_night.py` interpola o céu entre noite, amanhecer, dia e pôr do sol por uma fase dourada intermediária, sem saltos bruscos de cor nos limites das fases. Os testes de `test_daily_cycle.py` verificam as transições e a repetição do relógio a cada 24 horas. **Isto melhora o modelo de iluminação Python; a aplicação desses parâmetros ao renderizador Godot ainda requer integração visual.**

## Próximos incrementos e validação

Consulte o [guia técnico do projeto](docs/GUIA_DE_VALIDACAO.md) para critérios de aceitação, verificações e limites do protótipo.

## Código e roteiro de estudo

Como definir um contrato para que o horário exibido acompanhe a rotina sem duplicar o relógio? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).
