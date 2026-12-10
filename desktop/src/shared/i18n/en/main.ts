/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Inglês — processo principal (bandeja, atualizações, erros internos). Chave = texto original em português. */
const en: Record<string, string> = {
  // Bandeja
  'agendador ativo': 'scheduler running',
  'Abrir CalendarPosTG': 'Open CalendarPosTG',
  'Novo post': 'New post',
  'Verificar atualizações': 'Check for updates',
  'Sair (pausa o agendador)': 'Quit (pauses the scheduler)',
  // Comunicação com a interface
  'Erro inesperado.': 'Unexpected error.',
  'Origem não autorizada.': 'Unauthorized origin.',
  'Operação não permitida.': 'Operation not allowed.',
  'Parâmetros inválidos.': 'Invalid parameters.',
  'Escolher imagens': 'Choose images',
  'Nenhuma imagem válida (JPG, PNG, WEBP, BMP, GIF).': 'No valid image (JPG, PNG, WEBP, BMP, GIF).',
  'Nenhuma imagem na área de transferência.': 'No image on the clipboard.',
  // Serviço interno
  'Falha ao abrir os dados.': 'Could not open your data.',
  'O serviço interno foi reiniciado. Tente novamente.': 'The background service restarted. Please try again.',
  'Serviço interno indisponível no momento.': 'The background service is unavailable right now.',
  'A operação demorou demais. Tente novamente.': 'The operation took too long. Please try again.',
  // Atualizações
  'As atualizações funcionam apenas no app instalado (não no modo de desenvolvimento).':
    'Updates only work in the installed app (not in development mode).',
  'A versão portátil não se atualiza sozinha.': 'The portable version does not update itself.',
  'Instalações .deb não se atualizam sozinhas.': '.deb installs do not update themselves.',
  'No macOS, a nova versão é instalada manualmente.': 'On macOS, new versions are installed manually.',
  'Nova versão {version} disponível': 'New version {version} available',
  'Você está usando a versão {current}. Atualize para receber as correções e novidades.':
    "You're on version {current}. Update to get the latest fixes and features.",
  'Você está usando a versão {current}. Baixe a atualização no GitHub.': "You're on version {current}. Download the update from GitHub.",
  'Atualização {version} pronta': 'Update {version} ready',
  'Será instalada ao reiniciar o CalendarPosTG. Seus posts, rascunhos e sua conta continuam intactos.':
    'It will be installed when CalendarPosTG restarts. Your posts, drafts and account stay intact.',
  'Sem conexão com o GitHub. Tentaremos de novo mais tarde.': "Can't reach GitHub. We'll try again later.",
  'Nenhuma versão publicada encontrada ainda.': 'No published version found yet.',
  'O arquivo baixado não passou na verificação de integridade e foi descartado.':
    'The downloaded file failed the integrity check and was discarded.',
  'Limite de consultas ao GitHub atingido. Tentaremos de novo mais tarde.': "GitHub's request limit was reached. We'll try again later.",
  'Não foi possível verificar ou baixar a atualização agora.': "Couldn't check for or download the update right now."
}

export default en
