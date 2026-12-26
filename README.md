# Quadro de tarefas

[![CI](https://github.com/0lucasf/quadro-tarefas/actions/workflows/ci.yml/badge.svg)](https://github.com/0lucasf/quadro-tarefas/actions/workflows/ci.yml)

**Demo online:** https://0lucasf.github.io/quadro-tarefas/

Quadro kanban que roda só no navegador: três colunas (A fazer, Fazendo,
Concluído), arrastar e soltar para mover as tarefas, e tudo salvo no
próprio aparelho. Sem conta, sem servidor, sem instalar nada.

![Quadro com as três colunas e as tarefas de exemplo](docs/screenshot.png)

*Captura real da página na primeira visita, com as tarefas de exemplo.*

## O problema

Organizar as tarefas do dia costuma exigir criar conta em mais um serviço.
Aqui é abrir a página e usar: as tarefas ficam guardadas no navegador
(localStorage) e continuam lá quando a página é aberta de novo.

## Funcionalidades

- Criar, editar e excluir tarefas (título obrigatório, descrição, prioridade
  baixa/média/alta e prazo opcional; prazo vencido aparece destacado)
- Arrastar e soltar entre as colunas e para reordenar dentro da coluna,
  soltando na posição exata
- Setas em cada cartão (← ↑ ↓ →) para mover sem arrastar — funciona no
  celular e só com o teclado
- Busca por título/descrição (sem diferenciar acento) e filtro por prioridade
- Contador de tarefas em cada coluna
- Exportar o quadro em JSON e importar de volta, para não perder tudo ao
  limpar o navegador ou para levar para outro aparelho
- Na primeira visita aparecem algumas tarefas de exemplo, editáveis e
  apagáveis; depois que você apaga, elas não voltam

## Tecnologias

- HTML, CSS e JavaScript puro (módulos ES), sem framework, sem build e sem
  dependência nenhuma — nem fonte ou script de fora, funciona offline
- `localStorage` para guardar o quadro (chave `quadro-tarefas:v1`)
- Testes com o test runner nativo do Node (`node --test`), também sem
  dependência

## Como rodar

Precisa de um servidor estático simples, porque a página usa módulos ES
(abrir o arquivo direto com `file://` é bloqueado pelo navegador).
Com Python, que já vem em quase todo sistema:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador.

Alternativa com Node: `npx serve .` e abra o endereço que ele mostrar.

## Como rodar os testes

A regra do quadro (criar, mover, reordenar, filtrar, salvar/carregar,
importar) fica separada da página em `js/quadro.js`, então dá para testar
sem navegador:

```bash
node --test "testes/*.test.js"
# ou
npm test
```

São 32 testes, também rodados no CI do GitHub Actions a cada push.

## Arquitetura e modelagem dos dados

- `js/quadro.js` — regra do quadro sem depender da página: criar, editar,
  mover, reordenar, filtrar, validar importação e serializar.
- `js/app.js` — desenho da página, arrastar e soltar, setas dos cartões e
  salvar/carregar no `localStorage`.
- Uma tarefa tem título (até 120 caracteres), descrição (até 1000),
  prioridade (`baixa`, `media` ou `alta`), prazo opcional e coluna
  (`a-fazer`, `fazendo` ou `concluido`); a ordem dentro da coluna é a
  ordem da lista. O quadro inteiro (até 1000 tarefas) fica numa chave só,
  `quadro-tarefas:v1`, e o JSON exportado é esse mesmo formato.

Não há backend, conta nem variável de ambiente — é HTML/CSS/JS estático,
publicado no GitHub Pages e funcionando offline depois de carregado.

## Roteiro manual de conferência

1. Abra a demo (link no topo): aparecem as tarefas de exemplo nas três
   colunas, como na captura acima.
2. Arraste um cartão para outra coluna e recarregue a página: ele continua
   lá (localStorage).
3. Mova um cartão só com as setas dele e busque por um termo sem acento.
4. Exporte o JSON, apague uma tarefa e importe o arquivo de volta: o
   quadro volta ao estado exportado. Importar um arquivo inválido é
   recusado sem mexer no quadro atual.

## Decisões

- **Sem backend**: o quadro é de uma pessoa só, num aparelho só. Isso mantém
  o projeto simples e os dados com você, mas significa sem sincronização
  entre aparelhos — para levar o quadro para outro lugar, exporte o JSON e
  importe lá.
- **Arrastar com HTML5 Drag and Drop** (nativo, sem biblioteca) **mais
  botões de seta**: o arrastar nativo não funciona bem em tela de toque,
  então as setas de cada cartão fazem o mesmo serviço no celular e no
  teclado.
- **Texto sempre como texto**: título e descrição entram na página com
  `textContent`, nunca como HTML. Um título com `<script>` aparece escrito,
  não executa.
- **Dado salvo estragado não quebra a página**: se o que está no
  localStorage estiver corrompido ou em formato desconhecido, o quadro abre
  vazio em vez de travar.
- **Importação é tudo ou nada**: arquivo inválido é recusado com mensagem e
  o quadro atual fica intacto; arquivo válido substitui o quadro depois de
  uma confirmação.

## Limitações

- Os dados vivem só neste navegador: limpar os dados do site apaga o
  quadro (exporte o JSON de vez em quando se ele for importante).
- Sem contas, sem compartilhamento e sem sincronização entre aparelhos.
- Arrastar por toque é limitado pelo próprio navegador; no celular, use as
  setas do cartão.
- Limites simples de tamanho: título até 120 caracteres, descrição até
  1000, quadro até 1000 tarefas.

## Estrutura

```
index.html          página
css/estilo.css      visual (responsivo, colunas empilham no celular)
js/quadro.js        regra do quadro, sem depender da página
js/app.js           desenho da página, arrastar, salvar no localStorage
testes/             testes da regra com node --test
```

## Licença e autoria

Projeto de portfólio de Lucas França. Este repositório ainda não tem um
arquivo de licença definido; sem licença, o padrão do GitHub é que todos
os direitos ficam reservados ao autor — ou seja, dá para ler e estudar o
código, mas não reutilizar em outro projeto sem permissão.
