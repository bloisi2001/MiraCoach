# MiraCoach

Trainer de mira, tracker e coach em um app só, feito sobre o [openVaim 1.6.0](https://github.com/unkwsr/open-aim).

## Instalar (Windows 10 ou 11)

1. Baixe este repositório em um lugar com pelo menos 25 GB livres, de um destes jeitos:
   - Com Git: `git clone https://github.com/bloisi2001/MiraCoach.git`
   - Sem Git: no GitHub, clique em **Code > Download ZIP** e extraia.
2. Dê dois cliques em `INSTALAR.bat`. Ele instala o Node.js e o Git se faltarem (o Windows pede permissão), baixa o trainer e encaixa a plataforma.
3. O mesmo script baixa o motor 3D e os mapas da release oficial do openVaim: cerca de 3,1 GB, que ocupam 16 GB em disco. Cada arquivo é conferido, e se a internet cair basta rodar de novo. Não é preciso instalar o openVaim.
4. Abra com `INICIAR.bat`. Se o MiraCoach ainda não estiver instalado, ele chama o instalador sozinho.

## Ligar o tracker e o coach

Em **Ajustes**:

- **Riot ID** no formato `Nome#TAG` e a região.
- **Chave do HenrikDev**, para importar partidas. É uma API não oficial: entre no [Discord deles](https://discord.com/invite/X3GaVkX2YN), verifique-se e peça a "VALORANT (Basic Key)" no canal `#get-a-key`.
- **Chave do Gemini**, criada em https://aistudio.google.com. Só para maiores de 18 anos, por regra do Google. No plano grátis, o Google pode usar o que é enviado para melhorar os produtos dele.

As chaves ficam cifradas pelo Windows em `dados/`. O coach também funciona sem Gemini, com o texto das regras.

## Passar para amigos

Dê acesso a este repositório ou mande um zip dele, **sem** as pastas `trainer/`, `motor/` e `dados/`. Cada pessoa baixa o trainer do repositório original e usa as próprias chaves.

## O que muda no trainer

O MiraCoach abre o trainer em português e tira os botões de doação da tela. O trainer é obra de unkwsr: se quiser apoiar o autor, o endereço está no [repositório original](https://github.com/unkwsr/open-aim).

## Para mexer no código

- Plano e situação de cada fase: [PLANO-DE-DESENVOLVIMENTO.md](PLANO-DE-DESENVOLVIMENTO.md).
- Testes: `node --test plataforma/testes/tudo.test.cjs`.
- Conferir o encaixe no trainer: `node aplicar.mjs --checar`.

## Se algo falhar

- **"O trecho esperado não está em..."**: apague a pasta `trainer` e rode `INSTALAR.bat` de novo.
- **"Preparação falhou" ou a rodada não abre**: quase sempre é o driver da placa de vídeo. Sem ele, o Windows usa o "Adaptador de Vídeo Básico da Microsoft" e nenhum motor 3D roda. Instale o driver da [AMD](https://www.amd.com/pt/support/download/drivers.html), da [NVIDIA](https://www.nvidia.com/pt-br/drivers/) ou da [Intel](https://www.intel.com.br/content/www/br/pt/support/detect.html) e reinicie o PC. O `INSTALAR.bat` mostra qual placa o Windows está usando. Se só o motor 3D novo falhar, a rodada passa sozinha para o motor web e o Coach diz o motivo. O registro fica em `dados/trainer/AimTrainer/native-round.log`.
- **Porta em uso**: feche outra janela do MiraCoach.

## Avisos

Projeto de fã. A Riot Games não endossa nem patrocina este projeto. VALORANT, mapas e artes pertencem à Riot Games. O código do trainer é MIT, de unkwsr; essa licença não cobre os arquivos do jogo.
