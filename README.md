<div align="center">

<img src="assets/banner.svg" alt="KaosCord: deixe o Discord do seu jeito" width="100%">

<br>

<a href="https://github.com/KaosCord/kaoscord/releases/latest"><img src="https://img.shields.io/github/v/release/KaosCord/kaoscord?style=for-the-badge&label=vers%C3%A3o&color=8B5CF6&labelColor=1E0B3B" alt="Versão"></a>
<a href="https://github.com/KaosCord/kaoscord-manager/releases/latest"><img src="https://img.shields.io/github/downloads/KaosCord/kaoscord-manager/total?style=for-the-badge&label=downloads&color=8B5CF6&labelColor=1E0B3B" alt="Downloads"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-8B5CF6?style=for-the-badge&labelColor=1E0B3B" alt="Licença GPL-3.0"></a>
<a href="https://discord.gg/AutoQuest"><img src="https://img.shields.io/badge/Discord-entrar-5865F2?style=for-the-badge&logo=discord&logoColor=white&labelColor=1E0B3B" alt="Discord"></a>

<h3>Um cliente modificado do Discord para Android, com plugins, temas e mais privacidade.</h3>

<a href="https://github.com/KaosCord/kaoscord-manager/releases/latest/download/KaosCord-Manager.apk"><img src="https://raw.githubusercontent.com/KaosCord/.github/main/profile/assets/baixar-manager.svg" alt="Baixar o KaosCord Manager" width="476"></a>

</div>

<img src="assets/divider.svg" width="100%" alt="">

## ✨ Recursos

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>🔌 Plugins</h3>
      Adicione recursos novos ao Discord com um toque, direto do explorador de plugins. Eles se atualizam sozinhos.
    </td>
    <td width="33%" valign="top">
      <h3>🎨 Temas</h3>
      Cores, fontes, ícones e emojis: mude a cara do Discord do jeito que quiser.
    </td>
    <td width="33%" valign="top">
      <h3>🛡️ Sem rastreamento</h3>
      Bloqueia a telemetria do Discord e do Sentry.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h3>🩹 Modo de recuperação</h3>
      Se um plugin quebrar o Discord, o KaosCord abre em modo seguro para você consertar.
    </td>
    <td width="33%" valign="top">
      <h3>🧪 Experimentos</h3>
      Teste recursos novos do Discord antes de todo mundo.
    </td>
    <td width="33%" valign="top">
      <h3>🇧🇷 Em português</h3>
      Feito no Brasil, com tudo em português. Plugins também em inglês.
    </td>
  </tr>
</table>

### 🌟 Plugins feitos pelo KaosCord

| | Plugin | O que faz |
| :---: | --- | --- |
| 🎯 | **AutoQuest** | Faz as missões do Discord e coleta os prêmios. |
| 🧹 | **MiniGerente** | Faxina da conta: feche DMs, saia de servidores e apague suas mensagens. |
| 🎮 | **Rich Presence** | Crie um Rich Presence personalizado no seu perfil. |
| 🔁 | **Status rotativo** | Troca o seu status entre várias frases. |
| 🚫 | **Sem propaganda do Nitro** | Esconde as ofertas de Nitro. |

Veja todos em **[KaosCord Plugins](https://github.com/KaosCord/kaoscord-plugins)**.

<img src="assets/divider.svg" width="100%" alt="">

## ⬇️ Instalação

1. Baixe o **KaosCord Manager** em [Releases](https://github.com/KaosCord/kaoscord-manager/releases/latest) e instale.
2. Abra o app e toque em **Instalar**.
3. Pronto! Abra o KaosCord e vá em **Configurações** > **KaosCord** para conhecer os plugins.

> [!TIP]
> O Manager avisa quando sai uma versão nova do KaosCord, e os plugins se atualizam sozinhos.

<img src="assets/divider.svg" width="100%" alt="">

## 🧩 Projetos

| Projeto | Descrição |
| --- | --- |
| 📱 **[KaosCord](https://github.com/KaosCord/kaoscord)** | O mod, que roda dentro do Discord. |
| 📦 **[KaosCord Manager](https://github.com/KaosCord/kaoscord-manager)** | Instala e atualiza o KaosCord. |
| 🔌 **[KaosCord Plugins](https://github.com/KaosCord/kaoscord-plugins)** | Plugins e temas oficiais. |

<img src="assets/divider.svg" width="100%" alt="">

## 👷 Código

O repositório tem três módulos:

- **[bundle](bundle)**: código em TypeScript que roda dentro do Discord, compilado para bytecode Hermes.
- **[core](core)**: código Kotlin compartilhado pelo loader, com o sistema de plugins.
- **[android](android)**: loader Android (módulo Xposed) que carrega o KaosCord no Discord.
  - **[android/patches](android/patches)**: patches que o KaosCord Manager aplica no Discord para carregar o módulo.

<details>
<summary><b>🔨 Compilar</b></summary>

<br>

Requisitos: [Deno](https://deno.land/) (versão em `bundle/.dvmrc`), JDK 25 e Android SDK.

```sh
cd bundle
deno install
deno run build
deno run test
cd ..
./gradlew :android:assembleDebug
```

O bundle fica em `bundle/dist/kaoscord.bundle` e o APK do loader em `android/build/outputs/apk/debug`.

</details>

<img src="assets/divider.svg" width="100%" alt="">

## 💜 Apoie

Gostou do KaosCord? Entre no nosso [Discord](https://discord.gg/AutoQuest) ou [faça uma doação](https://zpaysolution.com/donate/darkmode) para ajudar o projeto a continuar.

## 📄 Licença

Licenciado sob a GPL-3.0, veja [LICENSE](LICENSE). A pasta [android/patches](android/patches) é licenciada sob a AGPL-3.0, veja a [licença](android/patches/LICENSE) e o [aviso](android/patches/NOTICE) dela.

O KaosCord é baseado em outros projetos de código aberto, veja [CREDITS.md](CREDITS.md).
