# Publicando uma nova versão

🇧🇷 Português · [🇺🇸 English](RELEASING.en.md)

> CalendarPosTG — **Desenvolvido por: Bypass-dev** · Licença MIT

Guia para quem mantém o projeto. Os apps instalados consultam as **Releases** do GitHub
(`z5ta9b5tbMC5Jr/CalendarPosTG`) e se atualizam sozinhos. Por isso, cada release precisa seguir estas regras.

## Passo a passo

**Cada push na `main` gera uma Release sozinho.** Não precisa criar tag nem editar versão.

| Push com… | Versão gerada |
|---|---|
| Qualquer mudança de código (última Release `v0.1.4`) | `v0.1.5` (patch +1) |
| `desktop/package.json` com versão maior, p.ex. `python scripts/set_version.py 0.2.0` | `v0.2.0` |
| Só documentação (`*.md`, `docs/`) ou `.github/` (workflows, Dependabot) | Nenhuma |
| `[skip release]` na mensagem do commit | Nenhuma |

O workflow [`release.yml`](../.github/workflows/release.yml) faz o seguinte:

1. Calcula a versão e cria uma Release em **rascunho**, com as notas geradas a partir dos commits.
2. Em Windows, macOS e Linux: aplica a versão, roda os testes, empacota o backend (PyInstaller), gera os
   instaladores e envia tudo, inclusive os `latest*.yml` que o atualizador lê.
3. Publica a Release se o instalador do Windows foi enviado. Se ele faltar, a Release continua em rascunho para você investigar.

Depois de publicada, os apps instalados:
- **Windows / AppImage:** baixam em segundo plano e pedem **Reiniciar e atualizar**.
- **macOS / .deb / portátil:** detectam a versão nova pela API do GitHub e pedem para **baixar no GitHub**.

Também é possível rodar manualmente em **Actions → Release → Run workflow**.

## Regras que protegem os dados dos usuários

| Regra | Motivo |
|---|---|
| **Nunca** mude `appId` (`io.github.calendarpostg`) nem `productName` (`CalendarPosTG`) | Identificam a instalação; mudar cria um "app novo" que não atualiza o antigo |
| A pasta de dados é fixa (`app.setPath('userData', …/CalendarPosTG)`) | Não altere: é onde ficam a conta, os posts e a chave mestra |
| Migrações do banco são **só para frente e aditivas** | Acrescente uma nova entrada em `MIGRATIONS` e nunca edite as já publicadas |
| Não apague nem renomeie colunas e tabelas em uso | Uma versão antiga aberta depois não teria como ler os dados |
| Mudou o formato de settings? Dê valor padrão | `SETTINGS_SCHEMA` preenche o que faltar com o padrão |
| Versão sempre **maior** que a anterior (o CI já garante) | `allowDowngrade` está desligado; versões iguais não são oferecidas |
| Nada de pré-release no canal estável | `allowPrerelease` está desligado |

## O que acontece no computador do usuário

1. O app verifica 20 s após abrir e depois a cada 6 h. Ele baixa em segundo plano, se a opção estiver ligada.
2. O download é validado pelo hash SHA-512 publicado no `latest.yml`.
3. Ao clicar em **Reiniciar e atualizar**:
   - O main chama `system.prepareUpdate`. O agendador **pausa e espera o envio em andamento terminar** (até cerca de 2 min) e faz o checkpoint do WAL do SQLite.
   - O backend é encerrado de forma limpa e o instalador roda em modo silencioso. O app reabre.
4. Na primeira abertura da nova versão, se houver migração, o banco é **copiado para `backups/`**
   (os 5 mais recentes são mantidos) antes de ser alterado.
5. Se alguém abrir uma versão **mais antiga** com um banco mais novo, o backend recusa (`db_too_new`) e
   não toca nos dados. A tela inicial explica o que fazer.

## Assinatura de código (recomendado)

- **Windows:** sem assinatura, o SmartScreen avisa na instalação, mas a atualização automática funciona.
- **macOS:** o atualizador **exige** app assinado e notarizado. Configure `CSC_LINK` / `CSC_KEY_PASSWORD`
  (e as credenciais de notarização) como segredos do repositório e descomente no `release.yml`.
- **Linux:** o AppImage se atualiza sozinho; o `.deb` precisa ser baixado manualmente.

## Créditos

Os créditos **"Desenvolvido por: Bypass-dev"** estão no LICENSE, no README, no app (barra lateral,
Configurações, bandeja, tela inicial) e no cabeçalho de todos os arquivos de código. O `release:check`
falha se forem removidos dos arquivos principais.
