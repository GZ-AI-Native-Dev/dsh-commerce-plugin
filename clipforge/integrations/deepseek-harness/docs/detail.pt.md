![Português](banner.pt.jpg)

Um plugin DeepSeek Harness que transforma um link de produto ou algumas imagens de produto em um pequeno vídeo de vendas. A saída é 720P, com 56 idiomas e legendas opcionais.

## Cinco modos

|  Modo  |  O que isso faz  |  Comprimento  |
| --- | --- | --- |
|  Cabeça falante  |  Um apresentador segura o produto e explica seus pontos de venda, com sincronização labial nativa  |  15–30 segundos  |
|  Moda  |  Enquadramento de moda de rua e close-ups de materiais, sem narração  |  6–30s  |
|  Refazer  |  Retoma a cena, a iluminação e o trabalho de câmera de um vídeo de referência com um novo produto e apresentador  |  6–120s  |
|  Programa de transição  |  Organiza de 2 a 9 clipes existentes em um vídeo com transições; nenhum modelo de geração é chamado  |  2–10 s por clipe  |
|  Promoção na web  |  Analisa os recursos e o estilo visual de uma página web pública, classifica a fonte e cria um briefing, coleta a captura de tela e os ativos da marca, escolhe 1 de 3 conceitos criativos, escreve um storyboard cronometrado e depois gera um vídeo promocional  |  6–30s  |

Exemplos finalizados de cada modo estão na vitrine na parte inferior desta página. Coloque o ponteiro sobre um clipe para reproduzi-lo.

## Instalar

1. Abra a página Plugins em Harness e clique em Adicionar plugin.
2. Digite o endereço do pacote e confirme: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

O pacote contém apenas o código do plugin e seu manifesto; FFmpeg e os componentes da imagem são baixados para o sistema atual no primeiro uso (cerca de 47–66 MB, verificado por soma de verificação e armazenado em cache posteriormente). Nenhuma etapa manual é necessária.

## Instalar a partir da linha de comando

Instale a versão mais recente da fonte do plugin pelo nome do pacote:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Atualizar

- **Em Harness**: abra a página de detalhes deste plugin na página Plugins e clique em Atualizar na seção Versão na parte inferior.
- **Da linha de comando**: execute o comando de instalação novamente para passar para a versão mais recente:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

A atualização baixa e verifica o novo pacote primeiro, e o plugin continua funcionando enquanto isso. Não adicione o mesmo endereço de pacote novamente para atualizar: algumas versões Harness relatam que não conseguem dizer qual pacote a alteração de dependência instalou. Se você vir essa mensagem, remova este plugin e adicione-o novamente ou use o botão Atualizar acima.

## Usar

1. No painel Commerce Ads à esquerda, escolha o modo, idioma, sexo do apresentador, duração e legendas.
2. Forneça um link de produto na conversa ou carregue imagens de produtos e uma imagem de referência do apresentador.
3. Antes de cada etapa paga (geração de imagem ou vídeo) o plugin lista o modelo, finalidade e custo, e só é executado após sua confirmação.

O progresso é mostrado no painel Produção à direita. O vídeo finalizado e seu relatório de qualidade são entregues na conversa. A música de fundo e as legendas estão desativadas por padrão.

## Configuração

Preencha os modelos e endpoints no painel Commerce Ads ou grave-os no arquivo `.env` local (`CLIPFORGE_ENV_FILE` seleciona seu caminho). Nomes de modelos, endpoints e parâmetros são personalizáveis ​​e não estão vinculados a um único provedor. As chaves permanecem nesta máquina e nunca são enviadas com o plugin. A interface suporta 17 idiomas comuns (chinês simplificado, chinês tradicional, inglês, japonês, coreano, espanhol, francês, alemão, português, russo, italiano, árabe, hindi, tailandês, vietnamita, indonésio e turco), segue o local Harness por padrão e pode ser alterado manualmente em Idioma da interface no painel. A página de detalhes do plugin também segue o idioma de interface selecionado.

|  Propósito  |  Campos do painel/prefixo do ambiente  |
| --- | --- |
|  Scripts, revisão, análise  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Tradução de imagem  |  `CLIPFORGE_TRANSLATION_*`  |
|  Refinamento de imagem de referência  |  `CLIPFORGE_IMAGE_*`  |
|  Vídeo  |  `CLIPFORGE_VIDEO_*`  |

Requisitos: Node 22 ou mais recente; Windows x64, macOS (silício Intel/Apple), Linux x64/arm64.
