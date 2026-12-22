# Estúdio de Cosméticos

Crie cosméticos para Minecraft: chapéus, asas, escudos, auras, pets e capas, com prévia 3D em tempo real.

![Tela do estúdio](docs/tela.jpg)

## Instalar (Windows)

1. Baixe o `Instalador-Estudio-de-Cosmeticos.exe` na página [Releases](../../releases/latest).
2. Execute e siga o assistente. Não precisa de administrador.
3. Abra pelo atalho na área de trabalho ou no menu Iniciar.

O instalador não é assinado digitalmente: o Windows ou o antivírus podem pedir confirmação ou bloquear.
Para remover, use "Aplicativos instalados" do Windows ou o `Desinstalar.exe` da pasta de instalação.

Sem instalar: baixe o código e abra o `index.html` no Edge ou no Chrome.

![Instalador](docs/instalador.png)

## O que dá para fazer

- Modelos prontos e construção livre com cubos; transforme um PNG em peças 3D ou importe um `.bbmodel`.
- Pintura direto no modelo, com textura em até 8x.
- Movimentos e efeitos de cor animados.
- Camadas (ocultar, bloquear, apagar) e coleção pessoal.
- Cenários 3D para fotos.
- Capas para Yin Client (160×256) e OptiFine.
- Ajuda de cada função dentro do programa (F1).

## Exportação

| Formato | Movimento | Efeito de cor |
|---|---|---|
| Blockbench (`.bbmodel`) | não | não |
| Bedrock | sim | não |
| Java (item de cabeça) | não | sim |
| OBJ / PNG | não | não |

O Yin Client 0.22.1 importa apenas capas paradas. Os arquivos exportados ainda não foram conferidos dentro do jogo.

## Desenvolvimento

```powershell
node core.test.js
```

```powershell
.\installer\build.ps1
```

Projeto de fãs, sem vínculo com a Mojang ou a Microsoft.
