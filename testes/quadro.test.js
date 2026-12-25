import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  adicionarTarefa,
  contarPorColuna,
  criarEstadoComExemplos,
  criarEstadoVazio,
  desserializar,
  editarTarefa,
  excluirTarefa,
  filtrarTarefas,
  moverParaColunaVizinha,
  moverTarefa,
  reordenarTarefa,
  serializar,
  tarefasDaColuna,
  validarImportacao,
  validarTarefa,
} from '../js/quadro.js';

// Ids previsíveis para os testes não dependerem de sorte.
function geradorSequencial() {
  let n = 0;
  return () => `id-${++n}`;
}

function quadroCom(titulos, coluna = 'a-fazer') {
  const gerarId = geradorSequencial();
  let estado = criarEstadoVazio();
  for (const titulo of titulos) {
    estado = adicionarTarefa(estado, { titulo, coluna }, { gerarId, agora: '2026-12-25T12:00:00.000Z' });
  }
  return estado;
}

const titulos = (estado, coluna) => tarefasDaColuna(estado, coluna).map((t) => t.titulo);

describe('criar tarefa', () => {
  it('cria com os padrões: coluna a fazer, prioridade média, sem prazo', () => {
    const estado = adicionarTarefa(criarEstadoVazio(), { titulo: '  Comprar café  ' });
    assert.equal(estado.tarefas.length, 1);
    const [tarefa] = estado.tarefas;
    assert.equal(tarefa.titulo, 'Comprar café');
    assert.equal(tarefa.descricao, '');
    assert.equal(tarefa.prioridade, 'media');
    assert.equal(tarefa.prazo, null);
    assert.equal(tarefa.coluna, 'a-fazer');
    assert.ok(tarefa.id);
    assert.ok(tarefa.criadaEm);
  });

  it('gera ids únicos em várias tarefas', () => {
    let estado = criarEstadoVazio();
    for (let i = 0; i < 50; i++) {
      estado = adicionarTarefa(estado, { titulo: `Tarefa ${i}` });
    }
    const ids = new Set(estado.tarefas.map((t) => t.id));
    assert.equal(ids.size, 50);
  });

  it('recusa título vazio ou só com espaços', () => {
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), { titulo: '' }), /título é obrigatório/);
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), { titulo: '   ' }), /título é obrigatório/);
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), {}), /título é obrigatório/);
  });

  it('recusa título e descrição acima do limite', () => {
    assert.throws(
      () => adicionarTarefa(criarEstadoVazio(), { titulo: 'a'.repeat(121) }),
      /no máximo 120/,
    );
    assert.throws(
      () => adicionarTarefa(criarEstadoVazio(), { titulo: 'Ok', descricao: 'a'.repeat(1001) }),
      /no máximo 1000/,
    );
    // No limite exato entra.
    const estado = adicionarTarefa(criarEstadoVazio(), { titulo: 'a'.repeat(120) });
    assert.equal(estado.tarefas.length, 1);
  });

  it('recusa prioridade, coluna e prazo inválidos', () => {
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), { titulo: 'X', prioridade: 'urgente' }), /prioridade/);
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), { titulo: 'X', coluna: 'arquivo' }), /coluna/);
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), { titulo: 'X', prazo: '25/12/2026' }), /prazo/);
    assert.throws(() => adicionarTarefa(criarEstadoVazio(), { titulo: 'X', prazo: '2026-02-30' }), /prazo/);
  });

  it('aceita prazo válido e guarda como veio', () => {
    const estado = adicionarTarefa(criarEstadoVazio(), { titulo: 'X', prazo: '2027-01-15' });
    assert.equal(estado.tarefas[0].prazo, '2027-01-15');
  });

  it('não mexe no estado original', () => {
    const antes = criarEstadoVazio();
    adicionarTarefa(antes, { titulo: 'Nova' });
    assert.equal(antes.tarefas.length, 0);
  });

  it('validarTarefa lista os problemas sem lançar erro', () => {
    assert.deepEqual(validarTarefa({ titulo: 'Ok' }), []);
    assert.ok(validarTarefa({ titulo: '' }).length > 0);
  });
});

describe('editar e excluir', () => {
  it('editar mantém id, coluna e data de criação', () => {
    let estado = quadroCom(['Original'], 'fazendo');
    const id = estado.tarefas[0].id;
    estado = editarTarefa(estado, id, { titulo: 'Editada', prioridade: 'alta', prazo: '2027-02-01' });
    const [tarefa] = estado.tarefas;
    assert.equal(tarefa.id, id);
    assert.equal(tarefa.coluna, 'fazendo');
    assert.equal(tarefa.criadaEm, '2026-12-25T12:00:00.000Z');
    assert.equal(tarefa.titulo, 'Editada');
    assert.equal(tarefa.prioridade, 'alta');
  });

  it('editar pode trocar a coluna quando ela é informada', () => {
    let estado = quadroCom(['Mover no formulário']);
    estado = editarTarefa(estado, estado.tarefas[0].id, { titulo: 'Mover no formulário', coluna: 'concluido' });
    assert.equal(estado.tarefas[0].coluna, 'concluido');
  });

  it('editar com título vazio é recusado e nada muda', () => {
    const estado = quadroCom(['Fica']);
    assert.throws(() => editarTarefa(estado, estado.tarefas[0].id, { titulo: ' ' }), /obrigatório/);
    assert.equal(estado.tarefas[0].titulo, 'Fica');
  });

  it('editar ou excluir id que não existe dá erro', () => {
    const estado = quadroCom(['Só essa']);
    assert.throws(() => editarTarefa(estado, 'nada', { titulo: 'X' }), /não encontrada/);
    assert.throws(() => excluirTarefa(estado, 'nada'), /não encontrada/);
  });

  it('excluir remove só a tarefa certa', () => {
    let estado = quadroCom(['Um', 'Dois', 'Três']);
    estado = excluirTarefa(estado, estado.tarefas[1].id);
    assert.deepEqual(titulos(estado, 'a-fazer'), ['Um', 'Três']);
  });
});

describe('mover e reordenar', () => {
  it('move entre colunas para o fim da coluna de destino', () => {
    let estado = quadroCom(['A', 'B']);
    estado = adicionarTarefa(estado, { titulo: 'C', coluna: 'fazendo' }, { gerarId: () => 'id-c' });
    estado = moverTarefa(estado, estado.tarefas[0].id, 'fazendo', 99);
    assert.deepEqual(titulos(estado, 'a-fazer'), ['B']);
    assert.deepEqual(titulos(estado, 'fazendo'), ['C', 'A']);
  });

  it('move entre colunas para o início e para o meio', () => {
    let estado = quadroCom(['X', 'Y'], 'fazendo');
    estado = adicionarTarefa(estado, { titulo: 'Nova' }, { gerarId: () => 'id-nova' });

    const noInicio = moverTarefa(estado, 'id-nova', 'fazendo', 0);
    assert.deepEqual(titulos(noInicio, 'fazendo'), ['Nova', 'X', 'Y']);

    const noMeio = moverTarefa(estado, 'id-nova', 'fazendo', 1);
    assert.deepEqual(titulos(noMeio, 'fazendo'), ['X', 'Nova', 'Y']);
  });

  it('reordena dentro da coluna: para o início, meio e fim', () => {
    const estado = quadroCom(['A', 'B', 'C', 'D']);
    const [a, b, , d] = estado.tarefas;

    assert.deepEqual(titulos(moverTarefa(estado, d.id, 'a-fazer', 0), 'a-fazer'), ['D', 'A', 'B', 'C']);
    assert.deepEqual(titulos(moverTarefa(estado, a.id, 'a-fazer', 2), 'a-fazer'), ['B', 'C', 'A', 'D']);
    assert.deepEqual(titulos(moverTarefa(estado, b.id, 'a-fazer', 3), 'a-fazer'), ['A', 'C', 'D', 'B']);
  });

  it('posição inválida não corrompe: negativa vai ao início, gigante ao fim, NaN ao fim', () => {
    const estado = quadroCom(['A', 'B', 'C']);
    const [a, , c] = estado.tarefas;

    assert.deepEqual(titulos(moverTarefa(estado, c.id, 'a-fazer', -10), 'a-fazer'), ['C', 'A', 'B']);
    assert.deepEqual(titulos(moverTarefa(estado, a.id, 'a-fazer', 9999), 'a-fazer'), ['B', 'C', 'A']);
    assert.deepEqual(titulos(moverTarefa(estado, a.id, 'a-fazer', NaN), 'a-fazer'), ['B', 'C', 'A']);

    for (const indice of [-1, 0, 1, 2, 3, 50]) {
      const movido = moverTarefa(estado, a.id, 'fazendo', indice);
      assert.equal(movido.tarefas.length, 3);
      assert.equal(new Set(movido.tarefas.map((t) => t.id)).size, 3);
    }
  });

  it('mover para coluna vazia funciona', () => {
    const estado = quadroCom(['Sozinha']);
    const movido = moverTarefa(estado, estado.tarefas[0].id, 'concluido', 0);
    assert.deepEqual(titulos(movido, 'concluido'), ['Sozinha']);
    assert.deepEqual(titulos(movido, 'a-fazer'), []);
  });

  it('mover para coluna que não existe ou id que não existe dá erro', () => {
    const estado = quadroCom(['A']);
    assert.throws(() => moverTarefa(estado, estado.tarefas[0].id, 'arquivo', 0), /coluna/);
    assert.throws(() => moverTarefa(estado, 'nada', 'fazendo', 0), /não encontrada/);
  });

  it('botão de coluna vizinha anda uma coluna e para nas pontas', () => {
    let estado = quadroCom(['Andarilha']);
    const id = estado.tarefas[0].id;

    // Já está na primeira: voltar não muda nada.
    assert.equal(moverParaColunaVizinha(estado, id, -1), estado);

    estado = moverParaColunaVizinha(estado, id, 1);
    assert.equal(estado.tarefas[0].coluna, 'fazendo');
    estado = moverParaColunaVizinha(estado, id, 1);
    assert.equal(estado.tarefas[0].coluna, 'concluido');
    // Última coluna: avançar não muda nada.
    assert.equal(moverParaColunaVizinha(estado, id, 1), estado);
    estado = moverParaColunaVizinha(estado, id, -1);
    assert.equal(estado.tarefas[0].coluna, 'fazendo');
  });

  it('subir e descer trocam com a vizinha e param nas pontas', () => {
    const estado = quadroCom(['A', 'B', 'C']);
    const [a, b, c] = estado.tarefas;

    assert.deepEqual(titulos(reordenarTarefa(estado, b.id, -1), 'a-fazer'), ['B', 'A', 'C']);
    assert.deepEqual(titulos(reordenarTarefa(estado, b.id, 1), 'a-fazer'), ['A', 'C', 'B']);
    assert.equal(reordenarTarefa(estado, a.id, -1), estado);
    assert.equal(reordenarTarefa(estado, c.id, 1), estado);
  });
});

describe('filtro e contadores', () => {
  function quadroMisto() {
    const gerarId = geradorSequencial();
    let estado = criarEstadoVazio();
    estado = adicionarTarefa(estado, { titulo: 'Pagar conta de luz', prioridade: 'alta' }, { gerarId });
    estado = adicionarTarefa(estado, { titulo: 'Estudar Laravel', descricao: 'Revisar filas e jobs', prioridade: 'media', coluna: 'fazendo' }, { gerarId });
    estado = adicionarTarefa(estado, { titulo: 'Comprar café', prioridade: 'baixa' }, { gerarId });
    estado = adicionarTarefa(estado, { titulo: 'Reunião com cliente', prioridade: 'alta', coluna: 'concluido' }, { gerarId });
    return estado;
  }

  it('conta as tarefas de cada coluna', () => {
    assert.deepEqual(contarPorColuna(quadroMisto()), {
      'a-fazer': 2,
      fazendo: 1,
      concluido: 1,
    });
    assert.deepEqual(contarPorColuna(criarEstadoVazio()), {
      'a-fazer': 0,
      fazendo: 0,
      concluido: 0,
    });
  });

  it('filtra por texto no título, sem diferenciar maiúsculas nem acento', () => {
    const estado = quadroMisto();
    assert.deepEqual(filtrarTarefas(estado, { texto: 'laravel' }).map((t) => t.titulo), ['Estudar Laravel']);
    assert.deepEqual(filtrarTarefas(estado, { texto: 'REUNIAO' }).map((t) => t.titulo), ['Reunião com cliente']);
    assert.deepEqual(filtrarTarefas(estado, { texto: 'cafe' }).map((t) => t.titulo), ['Comprar café']);
  });

  it('filtra por texto na descrição', () => {
    const estado = quadroMisto();
    assert.deepEqual(filtrarTarefas(estado, { texto: 'filas' }).map((t) => t.titulo), ['Estudar Laravel']);
  });

  it('filtra por prioridade e combina com o texto', () => {
    const estado = quadroMisto();
    assert.equal(filtrarTarefas(estado, { prioridade: 'alta' }).length, 2);
    assert.deepEqual(
      filtrarTarefas(estado, { texto: 'conta', prioridade: 'alta' }).map((t) => t.titulo),
      ['Pagar conta de luz'],
    );
    assert.equal(filtrarTarefas(estado, { texto: 'conta', prioridade: 'baixa' }).length, 0);
  });

  it('filtro vazio devolve tudo e não apaga nada do estado', () => {
    const estado = quadroMisto();
    assert.equal(filtrarTarefas(estado, {}).length, 4);
    assert.equal(filtrarTarefas(estado, { texto: 'nada disso' }).length, 0);
    assert.equal(estado.tarefas.length, 4);
  });
});

describe('salvar, carregar, exportar e importar', () => {
  it('serializar e desserializar faz a ida e volta sem perder nada', () => {
    const gerarId = geradorSequencial();
    let estado = criarEstadoVazio();
    estado = adicionarTarefa(estado, { titulo: 'Com <script>alert(1)</script> no título', descricao: 'Aspas "e" acento ção', prioridade: 'alta', prazo: '2027-01-20' }, { gerarId });
    estado = adicionarTarefa(estado, { titulo: 'Segunda', coluna: 'concluido' }, { gerarId });

    const texto = serializar(estado);
    const deVolta = desserializar(texto);
    assert.deepEqual(deVolta, estado);
  });

  it('desserializar lixo cai para quadro vazio, sem lançar erro', () => {
    for (const lixo of ['', 'não é json', '{quebrado', 'null', '42', '"texto"', '[]', '{}']) {
      assert.deepEqual(desserializar(lixo), criarEstadoVazio(), `entrada: ${lixo}`);
    }
    assert.deepEqual(desserializar(null), criarEstadoVazio());
    assert.deepEqual(desserializar(undefined), criarEstadoVazio());
  });

  it('desserializar estrutura errada cai para quadro vazio', () => {
    const errados = [
      { versao: 2, tarefas: [] },
      { versao: 1 },
      { versao: 1, tarefas: 'não é lista' },
      { versao: 1, tarefas: [{ id: 'x', titulo: '', coluna: 'a-fazer', prioridade: 'media' }] },
      { versao: 1, tarefas: [{ id: 'x', titulo: 'Ok', coluna: 'arquivo', prioridade: 'media' }] },
      { versao: 1, tarefas: [{ titulo: 'Sem id', coluna: 'a-fazer', prioridade: 'media' }] },
      {
        versao: 1,
        tarefas: [
          { id: 'repetido', titulo: 'Uma', coluna: 'a-fazer', prioridade: 'media' },
          { id: 'repetido', titulo: 'Outra', coluna: 'fazendo', prioridade: 'alta' },
        ],
      },
    ];
    for (const errado of errados) {
      assert.deepEqual(desserializar(JSON.stringify(errado)), criarEstadoVazio());
    }
  });

  it('importação válida devolve o estado do arquivo', () => {
    const original = quadroCom(['Importada']);
    const resultado = validarImportacao(serializar(original));
    assert.equal(resultado.ok, true);
    assert.deepEqual(resultado.estado, original);
  });

  it('importação inválida é recusada com mensagem', () => {
    for (const texto of ['lixo', '{"versao":1,"tarefas":[{"id":"x"}]}', '{"outra":"coisa"}']) {
      const resultado = validarImportacao(texto);
      assert.equal(resultado.ok, false);
      assert.ok(resultado.erro.length > 0);
      assert.equal(resultado.estado, undefined);
    }
  });

  it('exemplos da primeira visita são válidos e passam na ida e volta', () => {
    const exemplos = criarEstadoComExemplos();
    assert.equal(exemplos.tarefas.length, 4);
    assert.deepEqual(contarPorColuna(exemplos), { 'a-fazer': 2, fazendo: 1, concluido: 1 });
    assert.deepEqual(desserializar(serializar(exemplos)), exemplos);
  });
});
