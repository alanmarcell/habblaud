# O fork do Amom

Este é um fork do [marmottajr/habblaud](https://github.com/marmottajr/habblaud). A entrega é feita no Docker local
(`habblaud`, porta 4747).

Conferido em 13/11/2026.

## Branches

| Branch | O que é |
|---|---|
| `main` | Igual ao upstream (`origin/main`, v1.0.3 de 16/10/2026). Não recebe commit nosso. |
| `amom-local` | `main` + 1 commit nosso (abaixo). |
| `alanmarcell/habblaud-deploy` | `amom-local` + o campus (5 commits e merges). É o que roda no container. |
| `alanmarcell/habblaud-deterministico` | Onde o campus foi desenvolvido; já está dentro do deploy. |

Trabalho novo de layout parte de `alanmarcell/habblaud-deploy`, não da `main`.

## O que mudamos

### Agentes e contador (`amom-local`, 22/10)

`3845b08 feat(local): subagentes visíveis por mais tempo (env) e contador com principais/subagentes/shell`

- Subagentes ficam visíveis por mais tempo, com o tempo vindo de uma variável de ambiente
  (`server/sources/subagents.ts`, `server/model/office.ts`).
- O contador do topo separa principais, subagentes e shell (`shared/types.ts`, `server/http/app.ts`,
  `mod/habblaud/hooks/register.ts`).

### Campus (`habblaud-deploy`, 30/10)

- Planta do campus em `<dataDir>/campus.json`: estruturas por empresa (prédio ou terreno), salas fixas, temas e
  personagens fixos. O arquivo e a tela são reflexo um do outro (`shared/campus.ts`, `server/campus/store.ts`,
  `client/src/ui/campus.ts`).
- Cada pasta de projeto cai na estrutura cujo padrão em `projetos` casa (o mais longo vence).
- Personagem fixo: a sessão cujo título casa com `sessao` ganha sempre a mesma cara e trabalha na sala indicada.
- Mapa: praça central com fonte, núcleo comum (recepção, copa, banheiros, lounge) acima dela, passeios e fileiras de
  salas que crescem para fora (`client/src/world/layout/campus.ts`, `geometry.ts`, `building.ts`).
- Temas de sala novos: executivo (móveis de diretoria) e técnico (fios soltos).

Nada disso toca em `shared/world/` nem em `server/world/`: o que vai para o Habblaud World não mudou.

## Upstream e forks (13/11/2026)

O upstream não tem novidade desde a v1.0.3 (16/10); só há PRs do dependabot abertos. Ideias de forks que valem
olhar antes de reinventar:

- [GabrielG71/habblaud](https://github.com/GabrielG71/habblaud) (branch `personalizado`): teto de FPS e menos
  efeitos caros. Útil na tela ultrawide.
- [cjchotln/habblaud](https://github.com/cjchotln/habblaud): limite de FPS nas configurações.
- [GabriellyFerreiraa/habblaud](https://github.com/GabriellyFerreiraa/habblaud): `HABBLAUD_FIXED_ROOMS`, salas fixas
  sem sessão aberta.
- [CaioGuerras/habblaud](https://github.com/CaioGuerras/habblaud): `HABBLAUD_ROOM_MERGE`, várias pastas numa sala só
  (ex.: as worktrees de um projeto num salão).
- [vxxuz/habblaud](https://github.com/vxxuz/habblaud): escritórios fixos e sala atribuída por arrastar.
- [kaviskicorporation/habblaud](https://github.com/kaviskicorporation/habblaud): organograma editável com cor por área
  (grande; só referência).
- [EvotechBrazil/habblaud](https://github.com/EvotechBrazil/habblaud): cartão de uso e cota semanal (referência para o
  painel de números).
