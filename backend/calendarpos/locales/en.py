# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Inglês. Chave = texto original em português (com as mesmas {variáveis}).

Desenvolvido por: Bypass-dev
"""

EN: dict[str, str] = {
    # ------------------------------------------------------------ app / contas
    "Conta {slot}": "Account {slot}",
    "Seus dados foram criados por uma versão mais nova do CalendarPosTG. "
    "Instale a versão mais recente para continuar — nada foi alterado.":
        "Your data was created by a newer version of CalendarPosTG. "
        "Install the latest version to continue — nothing was changed.",
    "Essa conta do Telegram já está conectada no app. Entre com outra conta.":
        "This Telegram account is already connected to the app. Sign in with another account.",
    "Backend já inicializado.": "Backend already initialized.",
    "Limite de {max} contas atingido.": "Limit of {max} accounts reached.",
    "Conta não encontrada.": "Account not found.",
    "A conta principal não pode ser removida. Use “Desconectar” nas Configurações.":
        "The main account can't be removed. Use “Disconnect” in Settings.",
    "Falha ao iniciar serviços do backend.": "Failed to start backend services.",
    "Chave de criptografia inválida.": "Invalid encryption key.",
    # ------------------------------------------------------------ não encontrado
    "{what} não encontrado.": "{what} not found.",
    "Registro": "Record",
    "Mídia": "Media",
    "Grupo": "Group",
    "Post": "Post",
    "Rascunho": "Draft",
    "Pasta": "Folder",
    "Modelo": "Template",
    # ------------------------------------------------------------ mídia
    "Caminho de mídia inválido.": "Invalid media path.",
    "A imagem deve ter até {mb} MB.": "The image must be at most {mb} MB.",
    "A imagem ficou grande demais após o processamento.": "The image is too large after processing.",
    "Arquivo não encontrado.": "File not found.",
    "Não foi possível ler o arquivo.": "Couldn't read the file.",
    "O arquivo não é uma imagem válida ou é grande demais.": "The file isn't a valid image or is too large.",
    "Formato não suportado. Use JPG, PNG, WEBP, BMP ou GIF.": "Unsupported format. Use JPG, PNG, WEBP, BMP or GIF.",
    "Proporção/dimensões da imagem não aceitas pelo Telegram.":
        "Telegram doesn't accept this image's aspect ratio/dimensions.",
    "Caminho inválido.": "Invalid path.",
    "Falha ao importar imagem.": "Failed to import image.",
    # ------------------------------------------------------------ RPC / validação
    "API Hash deve ter 32 caracteres hexadecimais.": "API Hash must be 32 hexadecimal characters.",
    "Telefone inválido. Use o formato internacional, ex.: +55 11 91234-5678.":
        "Invalid phone number. Use the international format, e.g. +1 555 123 4567.",
    "Código inválido.": "Invalid code.",
    "Este grupo não usa tópicos.": "This group doesn't use topics.",
    "Emoji inválido.": "Invalid emoji.",
    "Erro inesperado ao processar este post.": "Unexpected error while processing this post.",
    "Configuração desconhecida: {key}": "Unknown setting: {key}",
    "'{key}' deve ser verdadeiro/falso.": "'{key}' must be true/false.",
    "Informe as configurações a alterar.": "Provide the settings to change.",
    "'{key}' deve estar entre {min} e {max}.": "'{key}' must be between {min} and {max}.",
    "Valor inválido para '{key}'.": "Invalid value for '{key}'.",
    "Requisição inválida.": "Invalid request.",
    "Mensagem excede o tamanho máximo.": "Message exceeds the maximum size.",
    "Requisição sem id numérico.": "Request without a numeric id.",
    "Método desconhecido.": "Unknown method.",
    "Backend ainda não inicializado.": "Backend not initialized yet.",
    "Parâmetros devem ser um objeto.": "Parameters must be an object.",
    "Mensagem inválida.": "Invalid message.",
    "Erro interno no backend.": "Internal backend error.",
    "Campo '{key}' é obrigatório.": "Field '{key}' is required.",
    "Campo '{key}' deve ter entre {min} e {max} caracteres.": "Field '{key}' must have {min} to {max} characters.",
    "Campo '{key}' deve ser um número inteiro.": "Field '{key}' must be an integer.",
    "Campo '{key}' fora do intervalo permitido.": "Field '{key}' is out of the allowed range.",
    "Campo '{key}' deve ser verdadeiro/falso.": "Field '{key}' must be true/false.",
    "Campo '{key}' deve ser uma data ISO-8601.": "Field '{key}' must be an ISO-8601 date.",
    "Campo '{key}' deve ser uma lista.": "Field '{key}' must be a list.",
    "Campo '{key}' deve ter entre {min} e {max} itens.": "Field '{key}' must have {min} to {max} items.",
    "Data inválida em '{key}'.": "Invalid date in '{key}'.",
    "Itens de '{key}' devem ser inteiros.": "Items of '{key}' must be integers.",
    "Identificador de mídia inválido.": "Invalid media identifier.",
    # ------------------------------------------------------------ agendador
    "Envio do post #{id} foi interrompido.": "Sending of post #{id} was interrupted.",
    "Post #{id} não foi enviado no horário para {names} (app fechado/offline). Reagende ou envie agora.":
        "Post #{id} wasn't sent on time to {names} (app closed/offline). Reschedule or send now.",
    "Post não enviado": "Post not sent",
    "O post #{id} passou do horário em {count} destino(s).": "Post #{id} missed its time in {count} destination(s).",
    "Post #{id} publicado em {ok} de {total} destino(s) deste horário; próximo envio em {when}.":
        "Post #{id} published to {ok} of {total} destination(s) for this time; next send at {when}.",
    "Post #{id} publicado com sucesso.": "Post #{id} published successfully.",
    "Post publicado ✅": "Post published ✅",
    "Post #{id} enviado para {ok} destino(s).": "Post #{id} sent to {ok} destination(s).",
    "Post #{id} enviado para {ok} destino(s). Os demais seguem agendados.":
        "Post #{id} sent to {ok} destination(s). The others remain scheduled.",
    "Post não encontrado.": "Post not found.",
    "Só é possível apagar posts já publicados.": "Only published posts can be deleted.",
    "Conta do Telegram não conectada.": "Telegram account not connected.",
    "Post #{id} publicado parcialmente.": "Post #{id} partially published.",
    "Publicação parcial ⚠️": "Partial publication ⚠️",
    "Alguns destinos do post #{id} falharam.": "Some destinations of post #{id} failed.",
    "Post #{id} apagado automaticamente.": "Post #{id} deleted automatically.",
    "Post #{id} apagado manualmente.": "Post #{id} deleted manually.",
    "Post #{id} apagado em {count} destino(s) automaticamente.":
        "Post #{id} deleted from {count} destination(s) automatically.",
    "Post #{id} apagado em {count} destino(s) manualmente.": "Post #{id} deleted from {count} destination(s) manually.",
    "Post #{id} apagado, como agendado.": "Post #{id} deleted, as scheduled.",
    "Post #{id} apagado em {count} destino(s), como agendado.":
        "Post #{id} deleted from {count} destination(s), as scheduled.",
    "Post apagado 🗑️": "Post deleted 🗑️",
    "Falha ao apagar": "Delete failed",
    "Não foi possível apagar o post #{id} em {count} destino(s).":
        "Couldn't delete post #{id} from {count} destination(s).",
    "Envio interrompido (o app foi fechado). Verifique o chat antes de reenviar.":
        "Sending interrupted (the app was closed). Check the chat before resending.",
    "Falha ao publicar o post #{id}.": "Failed to publish post #{id}.",
    "Falha na publicação ❌": "Publication failed ❌",
    "O post #{id} não pôde ser enviado.": "Post #{id} couldn't be sent.",
    "Erro inesperado ao enviar.": "Unexpected error while sending.",
    # ------------------------------------------------------------ rascunhos / pastas / modelos
    "Uma das imagens não está mais disponível.": "One of the images is no longer available.",
    "Uma das imagens pertence a outro rascunho.": "One of the images belongs to another draft.",
    "Limite de {max} rascunhos atingido. Apague alguns antigos.":
        "Limit of {max} drafts reached. Delete some old ones.",
    "Dê um nome para a pasta.": "Give the folder a name.",
    "Já existe uma pasta com esse nome.": "A folder with this name already exists.",
    "Esta pasta já está cheia.": "This folder is already full.",
    "A ordem enviada não corresponde às pastas existentes.": "The given order doesn't match the existing folders.",
    "Limite de {max} pastas atingido.": "Limit of {max} folders reached.",
    "Dê um nome para o modelo.": "Give the template a name.",
    "O modelo precisa de um texto ou de uma imagem.": "The template needs text or an image.",
    "Limite de {max} modelos atingido. Apague alguns antigos.":
        "Limit of {max} templates reached. Delete some old ones.",
    # ------------------------------------------------------------ posts
    "Post #{id} agendado para {count} destino(s).": "Post #{id} scheduled for {count} destination(s).",
    "Post #{id} atualizado.": "Post #{id} updated.",
    "Exclusão automática do post #{id} removida.": "Auto-delete of post #{id} removed.",
    "Exclusão do post #{id} agendada.": "Deletion of post #{id} scheduled.",
    "Post #{id} reagendado.": "Post #{id} rescheduled.",
    "Envio imediato do post #{id} solicitado.": "Immediate send of post #{id} requested.",
    "Nova tentativa do post #{id}.": "Retrying post #{id}.",
    "Registro do post #{id} excluído do app.": "Post #{id} record removed from the app.",
    "A data de publicação já passou{where}.": "The publish date has already passed{where}.",
    "Agende com no máximo 1 ano de antecedência{where}.": "Schedule at most 1 year in advance{where}.",
    "A exclusão deve ocorrer pelo menos 1 minuto após a publicação{where}.":
        "Deletion must be at least 1 minute after publishing{where}.",
    "Este post não pode mais ser editado.": "This post can no longer be edited.",
    "Este post já foi publicado em parte dos destinos e não pode mais ser editado. "
    "Cancele os envios restantes ou ajuste a exclusão pelo menu do post.":
        "This post has already been published to some destinations and can no longer be edited. "
        "Cancel the remaining sends or adjust the deletion from the post menu.",
    "Apenas posts agendados podem ser cancelados.": "Only scheduled posts can be cancelled.",
    "Envios restantes do post #{id} cancelados.": "Remaining sends of post #{id} cancelled.",
    "Post #{id} cancelado.": "Post #{id} cancelled.",
    "As mensagens já foram apagadas.": "The messages have already been deleted.",
    "Não é possível agendar exclusão neste estado.": "Deletion can't be scheduled in this state.",
    "A data de exclusão já passou.": "The deletion date has already passed.",
    "A exclusão precisa ser depois do último envio agendado.": "Deletion must be after the last scheduled send.",
    "Só posts na fila, perdidos ou cancelados podem ser reagendados.":
        "Only queued, missed or cancelled posts can be rescheduled.",
    "Não há envios pendentes para reagendar.": "There are no pending sends to reschedule.",
    "Este post não pode ser enviado agora.": "This post can't be sent now.",
    "Só é possível tentar de novo posts com falha.": "Only failed posts can be retried.",
    "Aguarde o término do envio.": "Wait for the send to finish.",
    "Um dos destinos não está mais disponível. Atualize a lista de canais.":
        "One of the destinations is no longer available. Refresh the channel list.",
    "Escolha o tópico do grupo {title}.": "Choose the topic for the group {title}.",
    "Legenda com imagem pode ter no máximo {limit} caracteres (atual: {length}).":
        "A caption with an image can have at most {limit} characters (current: {length}).",
    "Escreva um texto ou anexe ao menos uma imagem.": "Write some text or attach at least one image.",
    "O texto pode ter no máximo {limit} caracteres (atual: {length}).":
        "The text can have at most {limit} characters (current: {length}).",
    "Há um horário para um destino que não foi selecionado.":
        "There is a time set for a destination that isn't selected.",
    "Filtro de status inválido.": "Invalid status filter.",
    # ------------------------------------------------------------ estatísticas / emojis
    "A mensagem não existe mais (foi apagada no Telegram).":
        "The message no longer exists (it was deleted on Telegram).",
    "O Telegram só mostra estatísticas detalhadas de canais.": "Telegram only shows detailed statistics for channels.",
    "Post apagado deste destino.": "Post deleted from this destination.",
    "Não publicado neste destino.": "Not published to this destination.",
    "Destino não encontrado neste post.": "Destination not found in this post.",
    "Este post não está mais publicado neste canal.": "This post is no longer published in this channel.",
    "O Telegram ainda não liberou estatísticas para este canal "
    "(costuma exigir um número mínimo de inscritos e ser administrador).":
        "Telegram hasn't made statistics available for this channel yet "
        "(it usually requires a minimum number of subscribers and admin rights).",
    "O Telegram não retornou estatísticas deste post agora. Tente mais tarde.":
        "Telegram didn't return statistics for this post right now. Try again later.",
    "Emojis Premium exigem uma conta com Telegram Premium.": "Premium emoji require a Telegram Premium account.",
    "Pacote de emojis não encontrado. Atualize a lista.": "Emoji pack not found. Refresh the list.",
    # ------------------------------------------------------------ Telegram
    "Falha inesperada ao falar com o Telegram.": "Unexpected error while talking to Telegram.",
    "API ID / API Hash inválidos. Confira em my.telegram.org.":
        "Invalid API ID / API Hash. Check them at my.telegram.org.",
    "Número de telefone inválido. Use o formato internacional (+55...).":
        "Invalid phone number. Use the international format (+1...).",
    "Este número está banido do Telegram.": "This number is banned from Telegram.",
    "Muitas tentativas com este número. Aguarde e tente novamente.":
        "Too many attempts with this number. Wait and try again.",
    "Código incorreto. Verifique e tente de novo.": "Incorrect code. Check it and try again.",
    "O código expirou. Solicite um novo.": "The code has expired. Request a new one.",
    "Informe o código recebido.": "Enter the login code you received.",
    "Senha de verificação em duas etapas incorreta.": "Incorrect two-step verification password.",
    "Sessão encerrada pelo Telegram. Faça login novamente.": "Session terminated by Telegram. Log in again.",
    "Sessão revogada. Faça login novamente.": "Session revoked. Log in again.",
    "Conta desativada.": "Account deactivated.",
    "Sem permissão para escrever neste chat.": "No permission to write in this chat.",
    "É preciso ser administrador com permissão de postar.": "You need admin rights with permission to post.",
    "Canal privado ou você não é mais membro.": "Private channel, or you're no longer a member.",
    "Você está restrito neste chat.": "You are restricted in this chat.",
    "Modo lento ativo neste grupo.": "Slow mode is on in this group.",
    "Mensagem longa demais.": "Message is too long.",
    "Legenda longa demais para mídia.": "Caption is too long for media.",
    "A mensagem está vazia.": "The message is empty.",
    "Sem permissão para apagar esta mensagem.": "No permission to delete this message.",
    "Dimensões da imagem não aceitas pelo Telegram.": "Telegram doesn't accept these image dimensions.",
    "Limite do Telegram atingido. Aguarde {seconds}s.": "Telegram is limiting requests; try again in {seconds}s.",
    "Sem conexão com o Telegram. Verifique sua internet.": "No connection to Telegram. Check your internet.",
    "Telegram recusou a operação ({name}).": "Telegram rejected the operation ({name}).",
    "Configure seu API ID e API Hash primeiro.": "Set up your API ID and API Hash first.",
    "Mensagens salvas": "Saved Messages",
    "Destino não encontrado. Atualize a lista de canais.": "Destination not found. Refresh the channel list.",
    "Dados do canal incompletos. Atualize a lista de canais.": "Incomplete channel data. Refresh the channel list.",
    "Solicite o código primeiro.": "Request the code first.",
    "Sem título": "Untitled",
    # Pastas compartilhadas
    "Escolha pelo menos uma conta.": "Choose at least one account.",
    "Conta": "Account",
    "A conta {name} já tem o limite de {max} pastas.": "The account {name} already has the limit of {max} folders.",
}
