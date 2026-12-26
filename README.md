<div align="center">

<img src="apps/extension/src/icons/icon-128.png" alt="Ícone do Bunker: mostrador de cofre dourado" width="96" height="96" />

# 🛡️ Bunker

**Gerenciador de senhas para navegador, computador e Android, que sincroniza só o cofre cifrado pelo seu próprio Google Drive.**<br/>
Sem servidor do projeto e sem conta nova: a cifragem (AES-256-GCM, chave por PBKDF2-SHA256 com 600.000 iterações) acontece no seu dispositivo.

[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](https://github.com/juninmd/bunker/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/juninmd/bunker/validate.yml?branch=master&label=build)](https://github.com/juninmd/bunker/actions/workflows/validate.yml)
[![2FAC](https://img.shields.io/github/actions/workflow/status/juninmd/bunker/2fac.yml?branch=master&label=2fac)](https://github.com/juninmd/bunker/actions/workflows/2fac.yml)

[Tour](#-tour) · [Instalação](#-instalação) · [Segurança](#-segurança) · [Limitações](#-limitações) · [Documentação](#-documentação)

<br/>

<img src=".github/assets/screenshots/home.png" alt="Cofre aberto na extensão, com códigos 2FA ao vivo, sobre a janela do app desktop com as mesmas categorias" width="860" />

</div>

## 📦 Apps

| App | O que faz hoje | Estado |
| --- | --- | --- |
| [`apps/extension`](apps/extension) | Chrome, Edge e Firefox: cofre, preenchimento, gerador, 2FA, saúde das senhas, sincronização | principal, completo para uso diário |
| [`apps/2fac`](apps/2fac/README.md) | Electron: códigos 2FA (TOTP) num cofre local próprio, sem nuvem | completo, independente do Bunker |
| [`apps/desktop`](apps/desktop/README.md) | Electron: consulta o cofre baixado do Drive ou um CSV importado | só leitura |
| [`apps/mobile`](apps/mobile/README.md) | Android (Expo): cofre, gerador e preenchimento nativo | em transição, veja [Limitações](#-limitações) |

## 🖼️ Tour

### Extensão

<table>
<tr>
<td width="33%"><img src="docs/screenshots/06-lista.png" alt="Lista do cofre com filtros por pasta e código 2FA ao lado do item" /><br/><b>Cofre</b><br/>Pastas, busca e código 2FA na própria lista.</td>
<td width="33%"><img src="docs/screenshots/12-autofill-menu.png" alt="Formulário de login com o ícone do Bunker no campo de senha e o menu com a conta do site" /><br/><b>Preenchimento</b><br/>O ícone no campo mostra só as contas daquele site.</td>
<td width="33%"><img src="docs/screenshots/11-saude.png" alt="Saúde do cofre com nota 52 e a lista de senhas repetidas aberta" /><br/><b>Saúde</b><br/>Senhas fracas, repetidas, antigas e vazadas.</td>
</tr>
<tr>
<td><img src="docs/screenshots/10-gerador.png" alt="Gerador com uma senha de 20 caracteres e seletores de tipos de caractere" /><br/><b>Gerador</b><br/>Senha ou nome de usuário.</td>
<td><img src="docs/screenshots/13-desbloqueio-pin.png" alt="Tela de bloqueio com senha mestra e PIN rápido" /><br/><b>Bloqueio</b><br/>Senha mestra ou PIN, que some ao fechar o navegador.</td>
<td><img src="docs/screenshots/16-tema-claro-lista.png" alt="A mesma lista no tema claro" /><br/><b>Tema claro</b><br/>O escuro é o padrão.</td>
</tr>
</table>

### 2FAC e desktop

| 2FAC: contas em grade, código oculto até clicar | Desktop: item aberto, senha oculta |
| --- | --- |
| <img src="apps/2fac/.github/assets/screenshots/grid.png" alt="2FAC com cartões de GitHub, AWS, Google e Discord separados por categoria" width="430" /> | <img src="docs/screenshots/desktop-item.png" alt="Desktop com o item Netflix aberto, mostrando site, usuário e senha oculta" width="430" /> |

<details>
<summary>Android</summary>

<table><tr>
<td><img src="docs/screenshots/mobile-cofre.png" alt="App Android: lista do cofre" width="230" /></td>
<td><img src="docs/screenshots/mobile-gerador.png" alt="App Android: gerador de senhas" width="230" /></td>
<td><img src="docs/screenshots/mobile-bloqueio.png" alt="App Android: tela de bloqueio" width="230" /></td>
</tr></table>

Capturas de outubro de 2026; as demais são de dezembro de 2026.

</details>

Todos os dados dos prints são fictícios.

## 🚀 Instalação

Requisitos: Node.js 22+ e pnpm 10 (`corepack enable`).

```sh
git clone https://github.com/juninmd/bunker.git && cd bunker
pnpm install --frozen-lockfile
```

### Extensão no Chrome ou Edge

```sh
pnpm --filter ./apps/extension run build   # compila o TypeScript ao lado de src/, onde o manifest aponta
```

Em `chrome://extensions` ou `edge://extensions`, ative o **Modo do desenvolvedor**, clique em **Carregar sem compactação** e escolha `apps/extension`. Crie a senha mestra (mínimo de 12 caracteres) e comece a usar: o Google Drive é opcional.

A sincronização com o Drive precisa de um Client ID do Google criado por você. O passo a passo, e a instalação no Firefox, estão em [docs/SETUP.md](docs/SETUP.md).

### 2FAC, desktop e Android

```sh
pnpm --filter ./apps/2fac run build && pnpm --filter ./apps/2fac start
pnpm --filter ./apps/desktop run build && pnpm --filter ./apps/desktop start
pnpm --filter ./apps/mobile run build:apk   # precisa do Android SDK; sai em apps/mobile/dist/
```

### 🚚 Vindo do LastPass

1. No LastPass: **Opções avançadas > Exportar > Arquivo CSV**.
2. No Bunker: **Ajustes > Importar CSV do LastPass**. Pastas, notas seguras e códigos 2FA vêm junto.
3. Apague o CSV: ele tem todas as senhas legíveis.

## 🔐 Segurança

| Onde | Proteção na extensão |
| --- | --- |
| No disco e no Drive | cofre em AES-256-GCM; chave por PBKDF2-SHA256, 600.000 iterações. O Drive recebe só o `vault.enc`, nunca a senha mestra nem a chave |
| Com o cofre aberto | só a chave derivada, em `chrome.storage.session`; some ao bloquear, após 15 min parado e ao fechar o navegador |
| PIN | mínimo de 6 dígitos, só em memória, apagado após 5 erros |
| Nas páginas | o site vê apenas os nomes de usuário dele; a senha sai depois de um clique real no ícone |
| Área de transferência | senha copiada é apagada após 30 s |
| Vazamentos | a verificação envia só os 5 primeiros caracteres do SHA-1 |

O modelo de ameaça, os 14 achados já corrigidos e os riscos aceitos estão em [docs/SECURITY.md](docs/SECURITY.md). O 2FAC usa Argon2id e tem [política própria](apps/2fac/SECURITY.md).

> [!WARNING]
> Se você usou uma versão antiga, que gravava `passwords.csv` no Drive, apague esse arquivo e esvazie a lixeira do Drive.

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

Extensão e desktop leem o mesmo envelope, `bunkerpass.vault.v2`. O desktop confere sal e iterações (600.000 a 5.000.000) antes de decifrar.

## ⚙️ Configuração

Nada disto é necessário para usar a extensão sem sincronização.

| Variável | Propósito | Obrigatória / padrão | Exemplo |
| --- | --- | --- | --- |
| `GOOGLE_CLIENT_ID` | OAuth Client ID do Google Drive lido por `apps/desktop/src/drive-sync.ts` | opcional; sem ela usa o placeholder `YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com` | `seu-client-id.apps.googleusercontent.com` |
| `BUNKER_MANIFEST` | manifest da extensão que `scripts/setup-drive-oauth.mjs` altera | opcional; `apps/extension/manifest.json` | `/caminho/para/manifest.json` |
| `BUNKER_KEY_PATH` | chave privada da extensão, fora do repositório | opcional; `~/.bunker/extension-key.pem` | `/caminho/para/extension-key.pem` |
| `BUNKER_FIREFOX_CLIENT_ID` | Client ID do OAuth de computador gravado no build Firefox | opcional; placeholder `YOUR_CLIENT_ID.apps.googleusercontent.com` | `1234567890-xyz.apps.googleusercontent.com` |
| `BUNKER_FIREFOX_CLIENT_SECRET` | Segredo do cliente de computador, se o Google exigi-lo | opcional; fica embutido no pacote Firefox | `seu-client-secret` |

## 🧪 Desenvolvimento

```sh
pnpm run build                               # build de todos os apps
pnpm run test                                # testes de todos os apps (exige o build antes)
pnpm --filter ./apps/extension run e2e       # extensão no Chromium real; regrava docs/screenshots
pnpm --filter ./apps/extension run e2e:security   # ataques de página hostil
pnpm --filter ./apps/2fac run lint           # ESLint do 2FAC
python3 verification/verify_popup_layout.py  # layout do popup; precisa do Playwright para Python
bash scripts/bunker.sh                       # atalho: {extension|desktop|mobile|2fac} [start|build]
```

Commits seguem Conventional Commits. Regras do código, mapa e armadilhas: [AGENTS.md](AGENTS.md).

## 🚧 Limitações

- **Desktop**: a tela de bloqueio aceita qualquer senha não vazia ([#159](https://github.com/juninmd/bunker/issues/159)). O cofre do Drive só abre com a senha certa, mas um CSV importado fica visível para quem estiver na janela. Os itens ficam só em memória: fechou, precisa sincronizar ou importar de novo. Não edita nem envia.
- **Android**: a sincronização ainda procura o antigo `passwords.csv`, que a extensão não grava mais, e o Client ID é um valor de exemplo em `apps/mobile/src/SyncService.ts`. Na prática, só importação manual.
- **Passkeys**: ainda não funcionam; o código existente é só a estrutura (fase 4 do [roadmap](docs/ROADMAP.md)).
- **Instaladores**: nenhum release publicado traz arquivos; hoje se usa a partir do código.
- **Firefox**: a extensão temporária some ao fechar o navegador; o uso permanente exige assinatura da Mozilla.

## 📚 Documentação

| Documento | O que tem |
| --- | --- |
| [Setup](docs/SETUP.md) | Client ID do Google, ID fixo da extensão, Firefox |
| [Segurança](docs/SECURITY.md) | modelo de ameaça, achados, provas e como repetir |
| [Design](docs/DESIGN.md) | cores, tipografia e componentes "Bunker Midnight" |
| [Roadmap](docs/ROADMAP.md) | fases até a paridade com o LastPass |

## ⚖️ Licença

O `package.json` declara `ISC` na raiz e `MIT` no 2FAC, mas ainda não há arquivo `LICENSE`.
