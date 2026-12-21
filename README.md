# MiraCoach

Trainer de mira, tracker e coach em um app só, feito sobre o [openVaim 1.6.0](https://github.com/unkwsr/open-aim).

## Instalar (Windows 10 ou 11)

1. Baixe o `MiraCoach-Setup.exe` da [última versão](https://github.com/bloisi2001/MiraCoach/releases/latest) e abra.
2. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações > Executar assim mesmo**. O aviso aparece porque o executável não tem assinatura digital paga.
3. Escolha a pasta. Precisa de uns 25 GB livres. O instalador baixa o Electron, o trainer e o motor 3D com os mapas. Cada arquivo é conferido, e se a internet cair basta abrir de novo que ele continua.
4. No fim ficam atalhos **MiraCoach** na área de trabalho e no menu Iniciar.

Não é preciso instalar Node.js, Git nem o openVaim.

## Atualizar

Abra sempre pelo atalho **MiraCoach**. A cada abertura ele procura uma versão nova no GitHub, baixa só o que mudou e abre o jogo. Sem internet, abre a versão instalada.

Para conferir todos os arquivos do trainer, abra pelo terminal com `MiraCoach.exe --conferir`.

**Quem instalou pelo `git clone` antigo**: baixe o `MiraCoach-Setup.exe`, renomeie para `MiraCoach.exe` e coloque dentro da pasta do MiraCoach. O motor e as chaves já baixados são mantidos. Numa pasta com `.git`, ele não troca o código: atualize com `git pull`.

## Ligar o tracker e o coach

Em **Ajustes**:

- **Riot ID** no formato `Nome#TAG` e a região.
- **Chave do HenrikDev**, para importar partidas. É uma API não oficial: entre no [Discord deles](https://discord.com/invite/X3GaVkX2YN), verifique-se e peça a "VALORANT (Basic Key)" no canal `#get-a-key`.
- **Chave do Gemini**, criada em https://aistudio.google.com. Só para maiores de 18 anos, por regra do Google. No plano grátis, o Google pode usar o que é enviado para melhorar os produtos dele.

As chaves ficam cifradas pelo Windows em `dados/`. O coach também funciona sem Gemini, com o texto das regras.

## Passar para amigos

Mande o link da [última versão](https://github.com/bloisi2001/MiraCoach/releases/latest). Cada pessoa usa as próprias chaves.

## O que muda no trainer

O MiraCoach abre o trainer em português e tira os botões de doação da tela. O trainer é obra de unkwsr: se quiser apoiar o autor, o endereço está no [repositório original](https://github.com/unkwsr/open-aim).

## Para mexer no código

- Plano e situação de cada fase: [PLANO-DE-DESENVOLVIMENTO.md](PLANO-DE-DESENVOLVIMENTO.md).
- Testes: `node --test plataforma/testes/tudo.test.cjs`.
- Conferir o encaixe no trainer: `node aplicar.mjs --checar`.
- Gerar o executável: `cd instalador && npm ci && npm run build`. Sai em `instalador/dist/`.
- Publicar uma versão: mude `versao` em `versao.json`, faça o commit e crie a release no GitHub (**Releases > Draft a new release**, tag `v0.4.1`, **Publish**) ou mande a tag pelo terminal (`git tag v0.4.1 && git push --tags`). O GitHub gera o `MiraCoach-Setup.exe` e o `miracoach-codigo.zip` e publica a release. Todo mundo recebe na próxima vez que abrir.

## Se algo falhar

- **"O trecho esperado não está em..."**: abra pelo terminal com `MiraCoach.exe --conferir`. Ele baixa de novo os arquivos do trainer que estiverem diferentes.
- **"Preparação falhou" ou a rodada não abre**: quase sempre é o driver da placa de vídeo. Sem ele, o Windows usa o "Adaptador de Vídeo Básico da Microsoft" e nenhum motor 3D roda. Instale o driver da [AMD](https://www.amd.com/pt/support/download/drivers.html), da [NVIDIA](https://www.nvidia.com/pt-br/drivers/) ou da [Intel](https://www.intel.com.br/content/www/br/pt/support/detect.html) e reinicie o PC. O instalador avisa quando o Windows está sem o driver. Se só o motor 3D novo falhar, a rodada passa sozinha para o motor web e o Coach diz o motivo. O registro fica em `dados/trainer/AimTrainer/native-round.log`.
- **Porta em uso**: feche outra janela do MiraCoach.

## Avisos

Projeto de fã. A Riot Games não endossa nem patrocina este projeto. VALORANT, mapas e artes pertencem à Riot Games. O código do trainer é MIT, de unkwsr; essa licença não cobre os arquivos do jogo.
