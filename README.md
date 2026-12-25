<div align="center">

![Ateliê Voxel](docs/banner.jpg)

**Desenhe o seu visual bloco por bloco.** Asas, chapéus, escudos, auras, pets e capas para Minecraft, com prévia 3D em tempo real e sem precisar saber modelagem.

[![Baixar](https://img.shields.io/badge/Baixar_para_Windows-6366f1?style=for-the-badge&logo=windows&logoColor=white)](../../releases/latest/download/Instalador-Atelie-Voxel.exe)
[![Versão](https://img.shields.io/github/v/release/lvmmkkj/atelie-voxel?style=for-the-badge&label=vers%C3%A3o&color=23252e)](../../releases/latest)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-23252e?style=for-the-badge)](LICENSE)

</div>

![Tela do programa](docs/tela.jpg)

## O que você faz com ele

| | |
|---|---|
| 🧱 **Construa** | Comece de um modelo pronto ou monte cubo por cubo. Transforme um PNG em peças 3D ou importe um `.bbmodel`. |
| 🎨 **Pinte** | Direto no modelo, com textura em até 8x. |
| ✨ **Anime** | Bater de asas, órbitas, flutuação e efeitos de cor. |
| 🗂️ **Organize** | Camadas para ocultar, bloquear e apagar, e uma coleção com as suas criações. |
| 📸 **Fotografe** | Cenários 3D em blocos, com luzes e partículas. |
| 📦 **Exporte** | Para Blockbench, Bedrock, Java, OBJ e capas. |

Aperte **F1** dentro do programa para ver o que cada função faz.

## Cenários

![Seis dos cenários](docs/cenarios.jpg)

## Instalar

1. Baixe o **[Instalador-Atelie-Voxel.exe](../../releases/latest/download/Instalador-Atelie-Voxel.exe)**.
2. Execute e siga o assistente. Não precisa de administrador.
3. Abra pelo atalho na área de trabalho ou no menu Iniciar.

<p align="center"><img src="docs/instalador.png" alt="Instalador" width="640"></p>

O instalador é assinado com um certificado próprio (`CN=lvmmkkj`, impressão digital `E545C69E17A462CFCD1F304A2FEFEC49EC689670`), não emitido por uma autoridade reconhecida. Por isso o Windows ou o antivírus ainda podem pedir confirmação ou bloquear.

Para remover, use "Aplicativos instalados" do Windows ou o `Desinstalar.exe` da pasta de instalação. Sem instalar: baixe o código e abra o `index.html` no Edge ou no Chrome.

## Formatos de exportação

| Formato | Movimento | Efeito de cor |
|---|---|---|
| Blockbench (`.bbmodel`) | não | não |
| Bedrock | sim | não |
| Java (item de cabeça) | não | sim |
| OBJ / PNG | não | não |

Capas saem em 160×256 (Yin Client) e no formato OptiFine. O Yin Client 0.22.1 importa apenas capas paradas. Os arquivos exportados ainda não foram conferidos dentro do jogo.

## Desenvolvimento

HTML e JavaScript puros, sem dependências.

```powershell
node core.test.js
```

```powershell
.\installer\build.ps1
```

---

Licença [MIT](LICENSE). Projeto de fãs, sem vínculo com a Mojang ou a Microsoft.

---

<!-- assinatura -->
Feito por **Lucas Vinicius de Moura Medeiros** ([lvmmkkj](https://github.com/lvmmkkj) · yngs_ · yngskkj · yangss666 · lucas.vmm) · [yngs.dev](https://yngs.dev)
