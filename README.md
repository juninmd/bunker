<div align="center">

<img src="apps/extension/src/icons/icon-128.png" alt="Ícone do Bunker: mostrador de cofre dourado" width="96" height="96" />

# 🛡️ Bunker

**Gerenciador de senhas multiplataforma que sincroniza só o cofre cifrado com o seu Google Drive.**<br/>
A senha mestra nunca sai do dispositivo em texto puro; o cofre (`vault.enc`) é cifrado com AES-256-GCM antes de subir.

[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](https://github.com/juninmd/bunker/releases)
[![Status: Active](https://img.shields.io/badge/Status-Active-brightgreen.svg)]()
[![Release: Latest](https://img.shields.io/github/v/release/juninmd/bunker)]()
[![Protocol: Antigravity](https://img.shields.io/badge/Protocol-Antigravity-orange.svg)]()
[![Build](https://img.shields.io/github/actions/workflow/status/juninmd/bunker/validate.yml?branch=master&label=build)](https://github.com/juninmd/bunker/actions/workflows/validate.yml)

<br/>

<img src="docs/screenshots/desktop-bloqueio.png" alt="Tela de bloqueio do app desktop: campo da senha mestra e atalho global Ctrl+Shift+L" width="860" />

</div>

> **Cofre de senhas no seu dispositivo, sincronizado pelo seu Drive.** Para começar, na raiz: `pnpm install --frozen-lockfile && pnpm --filter ./apps/extension run build`, depois carregue a pasta `apps/extension` como extensão sem compactação no navegador.

## 💡 Por que o Bunker

Escopo deliberadamente pequeno: **guardar, preencher e gerar senhas, com sincronização pelo seu Google Drive**. Repositório monorepo, uma coleção de aplicativos localizados e documentação, com foco em privacidade e código de alta integridade.

- 🔒 **Privado.** Cofre cifrado com AES-256-GCM; a chave vem da senha mestra por PBKDF2-SHA256 com 600.000 iterações.
- 🔁 **Seu Drive.** Só o `vault.enc` cifrado sai do dispositivo; o `.csv` serve para importar e exportar manualmente.
- 🚚 **Migração.** Importa o CSV do LastPass mantendo pastas, notas seguras e códigos 2FA.

## 🖼️ Tour

<table>
<tr>
<td width="33%"><img src="docs/screenshots/06-lista.png" alt="Extensão: lista do cofre com busca e filtros por categoria" /><br/><b>Cofre</b> &ndash; busca e categorias.</td>
<td width="33%"><img src="docs/screenshots/10-gerador.png" alt="Extensão: gerador de senhas com 20 caracteres e força forte" /><br/><b>Gerador</b> &ndash; tamanho e classes de caracteres.</td>
<td width="33%"><img src="docs/screenshots/11-saude.png" alt="Extensão: saúde do cofre com senhas fracas e repetidas" /><br/><b>Saúde</b> &ndash; senhas fracas, repetidas e sem 2FA.</td>
</tr>
</table>

<sub>Capturas da extensão, geradas pelo <code>pnpm --filter ./apps/extension run e2e</code> (<code>apps/extension/tests/e2e/homologation.mjs</code>).</sub>

## 📦 Instalação

### Extensão (Chrome e Edge)

```sh
# na raiz do repositório
pnpm install --frozen-lockfile
pnpm --filter ./apps/extension run build   # compila o TypeScript ao lado de src/, onde o manifest aponta
```

Em `chrome://extensions` (ou `edge://extensions`), ative o **Modo do desenvolvedor**, clique em **Carregar sem compactação** e escolha `apps/extension`.

Firefox: `BUNKER_FIREFOX_CLIENT_ID=<client-id> pnpm --filter ./apps/extension run build:firefox` (veja [docs/SETUP.md](docs/SETUP.md) para o cliente OAuth de computador).

### Desktop (Electron)

```sh
pnpm --filter ./apps/desktop run build
pnpm --filter ./apps/desktop run test    # 4 testes do sync cifrado
GOOGLE_CLIENT_ID="seu-client-id.apps.googleusercontent.com" pnpm --filter ./apps/desktop start
```

O desktop importa CSV manualmente e sincroniza com o Drive baixando e decifrando o `vault.enc` (o mesmo envelope cifrado da extensão).

### 2FAC (Electron)

App desktop local de códigos 2FA (TOTP RFC 6238), com cofre cifrado em AES-256-GCM/Argon2id, importação do Authy/Google Authenticator e backup JSON. Vive em `apps/2fac/` e tem README próprio em [apps/2fac/README.md](apps/2fac/README.md).

```sh
pnpm --filter ./apps/2fac run build
pnpm --filter ./apps/2fac exec jest --ci
pnpm --filter ./apps/2fac start
```

### Android (APK)

`pnpm --filter ./apps/mobile run build:apk` gera `apps/mobile/dist/bunkerpass-mobile-1.0.0.apk` (requer Android SDK).

> [!NOTE]
> A sincronização com o Google Drive exige um OAuth Client ID próprio. Veja [docs/SETUP.md](docs/SETUP.md) e a seção Configuração.

## ⌨️ Uso

Os scripts de orquestração ficam em `scripts/bunker.sh`; sem argumentos ele mostra a ajuda:

```sh
bash scripts/bunker.sh
```

```text
Usage: scripts/bunker.sh {extension|desktop|mobile} [start|build]
```

No primeiro uso, crie a senha mestra (mínimo de 12 caracteres), adicione itens ou importe o CSV em **Ajustes**, e use **Sincronizar Drive** na extensão ou no desktop.

## ✨ Features

- **Isolated Applications**: Multiple apps stored within the `apps/` directory for clean separation.
- **Unified Documentation**: Centralized docs for all sub-projects.
- **Automation Scripts**: Comprehensive shell and python scripts for management and verification.
- **Release Automation**: Integrated with `release-please` para geração automatizada de tags e atualizações do `README.md`.
- **2FAC local**: app Electron em `apps/2fac/` para códigos TOTP, sem nuvem, com cofre cifrado, importação do Authy/Google Authenticator e backup JSON.
- **Sincronização com Google Drive**: a extensão envia e o desktop baixa apenas o cofre cifrado (`vault.enc`, AES-256-GCM); nenhuma senha sai do dispositivo em texto puro. O mobile ainda está no fluxo legado (veja Limitações).
- **GitHub Actions Integration**: Automated generation of releases and tags, keeping the README.md updated via scripts.

## 🎨 Design

Interface escura e moderna, a "Bunker Midnight": fundo quase preto, acento dourado e um mostrador de cofre como marca. A mesma linguagem vale para a extensão, o desktop e o mobile (guia completo em [docs/DESIGN.md](docs/DESIGN.md)).

| Extensão | Desktop | Mobile |
| --- | --- | --- |
| <img src="docs/screenshots/06-lista.png" alt="Extensão: lista do cofre" width="230"> | <img src="docs/screenshots/desktop-cofre.png" alt="Desktop: cofre" width="440"> | <img src="docs/screenshots/mobile-cofre.png" alt="Mobile: cofre" width="210"> |
| <img src="docs/screenshots/13-desbloqueio-pin.png" alt="Extensão: bloqueio" width="230"> | <img src="docs/screenshots/desktop-bloqueio.png" alt="Desktop: bloqueio" width="440"> | <img src="docs/screenshots/mobile-bloqueio.png" alt="Mobile: bloqueio" width="210"> |

## 🛠️ DrivePass (Substituto do LastPass)

O DrivePass é um gerenciador de senhas multiplataforma, que sincroniza um cofre cifrado (`vault.enc`) no Google Drive. O `.csv` é só para importar/exportar manualmente (compatível com LastPass).

### 🔐 Modelo de segurança (extensão)
- Cofre local e remoto cifrados com AES-256-GCM; chave derivada da senha mestra via PBKDF2-SHA256 com 600.000 iterações (cofres antigos com 250.000 são migrados no próximo desbloqueio).
- Senha mestra de no mínimo 12 caracteres para criar um cofre novo.
- PIN de no mínimo 6 dígitos, apenas em memória (`chrome.storage.session`): some ao fechar o navegador e é apagado após 5 tentativas erradas.
- Páginas só veem os nomes de usuário do próprio site; a senha é preenchida após um clique real no ícone.
- Autofill usa o domínio informado pelo navegador (não pela página) e nunca devolve a senha salva ao verificar um login.
- ⚠️ Se você usou uma versão anterior que gravava `passwords.csv` no Drive, apague esse arquivo e a lixeira do Drive.
- A sessão aberta usa só a chave derivada em `chrome.storage.session`; ela some no bloqueio automático (15 min), ao bloquear o computador e ao fechar o navegador.
- Senhas copiadas saem da área de transferência após 30 s. Oferta de salvar login fica 60 s na memória do service worker e só grava após confirmação.

### 🚚 Migrar do LastPass
1. No LastPass: **Opções avançadas > Exportar > Arquivo CSV**.
2. No Bunker: **Ajustes > Importar CSV do LastPass** (mantém pastas, notas seguras e códigos 2FA). Apague o CSV depois.
3. Sincronização entre computadores: `node scripts/setup-drive-oauth.mjs` e [docs/SETUP.md](docs/SETUP.md).

### ✅ Homologação
`pnpm --filter ./apps/extension run build && pnpm --filter ./apps/extension run test && pnpm --filter ./apps/extension run e2e` roda a extensão real no Chromium (criar cofre, importar CSV, 2FA, busca, gerador, saúde do cofre, autofill, salvar login, PIN, bloqueio automático, tema escuro por padrão e tema claro opcional) e grava os prints em [docs/screenshots](docs/screenshots). `pnpm --filter ./apps/extension run e2e:security` ataca a extensão como uma página hostil e um ladrão de disco; o relatório está em [docs/SECURITY.md](docs/SECURITY.md).
- Extensão (Firefox/Chrome)
- App Desktop (Electron - offline)
- Android APK (React Native / Expo, Android Autofill Framework, Sincronização Automática com Google Drive)
- Features de Paridade com o LastPass mapeadas no ROADMAP: Painel de Segurança, Passkeys, Login sem senha e SaaS Protect.

## 🔐 Segurança

| Camada | Proteção |
| --- | --- |
| Armazenamento | cofre local e remoto com AES-256-GCM; chave por PBKDF2-SHA256 (600.000 iterações) |
| Sessão | PIN apenas em memória (`chrome.storage.session`); bloqueio automático em 15 min |
| Rede | só o `vault.enc` cifrado vai ao Google Drive; páginas veem apenas o usuário do próprio site |

Modelo completo, homologação e como repeti-la em [docs/SECURITY.md](docs/SECURITY.md).

## 🧭 Como funciona

```mermaid
flowchart LR
  POP["popup.ts"] --> VS["services/vault-service.ts"]
  POP --> SS["services/sync-service.ts"]
  VS --> LS["utils/local-storage.ts"]
  SS --> ENV["utils/vault-envelope.ts"]
  SS --> GD["services/google-drive.ts"]
  GD --> DRIVE[("Google Drive: vault.enc")]
  DESK["renderer/sync.ts"] -->|IPC sync-google-drive| MAIN["drive-sync.ts"]
  MAIN --> DRIVE
```

- Cifragem no cliente: o Drive recebe só o `vault.enc`, nunca a senha mestra nem a chave.
- Extensão e desktop usam o mesmo envelope `bunkerpass.vault.v2`; o desktop valida salt e iterações (600.000–5.000.000) antes de decifrar.
- A sessão guarda só a chave derivada, em `chrome.storage.session`; ela some ao bloquear ou fechar o navegador.

## ⚙️ Configuração

| Variável | Propósito | Obrigatória / padrão | Exemplo |
| --- | --- | --- | --- |
| `GOOGLE_CLIENT_ID` | OAuth Client ID do Google Drive lido por `apps/desktop/src/drive-sync.ts` | opcional; sem ela usa o placeholder `YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com` | `seu-client-id.apps.googleusercontent.com` |
| `BUNKER_MANIFEST` | manifest da extensão que `scripts/setup-drive-oauth.mjs` altera | opcional; `apps/extension/manifest.json` | `/caminho/para/manifest.json` |
| `BUNKER_KEY_PATH` | chave privada da extensão, fora do repositório | opcional; `~/.bunker/extension-key.pem` | `/caminho/para/extension-key.pem` |
| `BUNKER_FIREFOX_CLIENT_ID` | Client ID do OAuth de computador gravado no build Firefox | opcional; placeholder `YOUR_CLIENT_ID.apps.googleusercontent.com` | `1234567890-xyz.apps.googleusercontent.com` |
| `BUNKER_FIREFOX_CLIENT_SECRET` | Segredo do cliente de computador, se o Google exigi-lo | opcional; fica embutido no pacote Firefox | `seu-client-secret` |

## 🧪 Desenvolvimento

```sh
# Raiz: instala todos os workspaces pelo pnpm-lock.yaml
pnpm install --frozen-lockfile
pnpm run build                               # roda o build de todos os apps que têm script
pnpm run test                                # roda os testes de todos os apps
python3 verification/verify_popup_layout.py  # layout do popup (requer Playwright Python)

# Extensão
pnpm --filter ./apps/extension run build     # compila o TypeScript; os testes importam os .js gerados
pnpm --filter ./apps/extension run test      # testes unitários (node tests/*.mjs); exige o build antes
pnpm --filter ./apps/extension run e2e       # Chromium real, grava prints em docs/screenshots
pnpm --filter ./apps/extension run e2e:security

# Desktop
pnpm --filter ./apps/desktop run build       # tsc + cópia de assets para dist/
pnpm --filter ./apps/desktop run test        # testes do sync cifrado
GOOGLE_CLIENT_ID="seu-client-id.apps.googleusercontent.com" pnpm --filter ./apps/desktop start

# 2FAC (Electron)
pnpm --filter ./apps/2fac run build          # tsc --noEmit + main/preload (esbuild) + renderer (webpack)
pnpm --filter ./apps/2fac run lint           # ESLint
pnpm --filter ./apps/2fac exec jest --ci     # 19 suítes, 224 testes
pnpm --filter ./apps/2fac run test:scripts   # testes do cálculo de versão
pnpm --filter ./apps/2fac start              # abre o Electron usando dist/

# Mobile
pnpm --filter ./apps/mobile run test         # tsc --noEmit
pnpm --filter ./apps/mobile run build:apk    # requer Android SDK

# OAuth da extensão
node scripts/setup-drive-oauth.mjs --client-id <id>.apps.googleusercontent.com
```

## 🤝 Contribuição

Commits seguem Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`), como no histórico atual. As regras de desenvolvimento estão em [AGENTS.md](AGENTS.md).

## 📚 Documentação

| Documento | O que tem |
| --- | --- |
| 🛠️ <a href="docs/SETUP.md">Setup</a> | criar o projeto no Google Cloud e obter o OAuth Client ID |
| 🛡️ <a href="docs/SECURITY.md">Segurança</a> | homologação da extensão: escopo, data e como repetir |
| 🎨 <a href="docs/DESIGN.md">Design</a> | linguagem visual "Bunker Midnight" para extensão, desktop e mobile |
| 🗺️ <a href="docs/ROADMAP.md">Roadmap</a> | plano por fases rumo à paridade com o LastPass |
| 🖥️ <a href="apps/desktop/README.md">Desktop</a> · 🔐 <a href="apps/2fac/README.md">2FAC</a> · 📱 <a href="apps/mobile/README.md">Mobile</a> | README de cada app |

## 🚧 Limitações conhecidas

- **Passkeys**: suporte básico, scaffolding e interceptadores WebAuthn presentes; fluxos criptográficos nativos pendentes para a fase 4.
- **Google Drive**: exige OAuth Client ID próprio. No mobile o ID está fixo como placeholder em `apps/mobile/src/SyncService.ts` e a sincronização ainda lê o legado `passwords.csv`; a extensão e o desktop usam só `vault.enc`.
- **Desktop**: a sincronização com o Drive é somente leitura (baixa e decifra `vault.enc`); edição e upload pelo app ainda não existem.
- **Autofill**: melhorias de Android e iOS ainda em andamento.
- **Capturas**: só as da extensão são regeneradas pelo `pnpm --filter ./apps/extension run e2e`; as de desktop e mobile não têm script de regeneração.

## 🛠️ Tech Stack

- **Structure**: Monorepo
- **Documentation**: Markdown-driven
- **Automation**: Bash + Python
- **Release**: GitHub Actions + Release Please

## 🛡️ Antigravity Protocol

This project follows the **Antigravity** code standards:
- **Modular Apps**: Each application in `apps/` is strictly isolated.
- **150-Line Limit**: Applied to all management scripts in the `scripts/` directory.
- **Strict Verification**: Every change must pass the `verification/` suite.

## 📌 Status atual

- **Extensão**: cofre AES-256-GCM, PIN em memória, autofill, compartilhamento, passkeys em scaffolding e SaaS Protect; o sync com o Drive usa só `vault.enc`.
- **Desktop**: Electron com bloqueio, importação manual de CSV e sync somente leitura do `vault.enc`; testes em `apps/desktop/tests/`.
- **2FAC**: app Electron/React de códigos TOTP em `apps/2fac/`, com testes Jest, ESLint, build esbuild/webpack e validação própria no workflow `.github/workflows/2fac.yml`.
- **Mobile**: Expo/React Native com gerador, saúde do cofre, painéis e autofill nativo; a sincronização ainda usa o fluxo legado `passwords.csv`.
- **Dependências**: workspace pnpm (`pnpm-lock.yaml`) com overrides de segurança na raiz e versões atualizadas via Release Please. Não use `npm install` na raiz.
- **Próximo passo**: [Fase 4 do roadmap](docs/ROADMAP.md), incluindo WebAuthn nativo e a migração do sync mobile para `vault.enc`.

## ⚖️ Licença

Não definida no repositório: o `package.json` da raiz declara `ISC`, não há arquivo `LICENSE` e a API do GitHub retorna `license: null`. Pendente de decisão do autor.

---

*"Security is not a feature; it is the foundation."*
