// Lógica do quadro de tarefas, sem nenhuma dependência da página (DOM).
// Separada assim de propósito: dá para testar tudo com `node --test`,
// sem navegador e sem biblioteca nenhuma.
//
// O estado é um objeto simples:
//   { versao: 1, tarefas: [ { id, titulo, descricao, prioridade, prazo, coluna, criadaEm } ] }
// A ordem das tarefas dentro do array é a ordem em que elas aparecem na
// coluna. Todas as funções devolvem um estado novo, sem mexer no original.

export const COLUNAS = ['a-fazer', 'fazendo', 'concluido'];

export const ROTULOS_COLUNA = {
  'a-fazer': 'A fazer',
  fazendo: 'Fazendo',
  concluido: 'Concluído',
};

export const PRIORIDADES = ['baixa', 'media', 'alta'];

export const ROTULOS_PRIORIDADE = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

export const LIMITES = {
  titulo: 120,
  descricao: 1000,
  tarefas: 1000,
};

const VERSAO = 1;

let contadorId = 0;

function gerarIdPadrao() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  contadorId += 1;
  return `tarefa-${Date.now().toString(36)}-${contadorId}-${Math.random().toString(36).slice(2, 8)}`;
}

export function criarEstadoVazio() {
  return { versao: VERSAO, tarefas: [] };
}

// Exemplos só para a primeira visita, para a pessoa ver o quadro funcionando.
// Quem chama decide quando usar (só quando ainda não existe nada salvo).
export function criarEstadoComExemplos() {
  const agora = new Date().toISOString();
  return {
    versao: VERSAO,
    tarefas: [
      {
        id: 'exemplo-1',
        titulo: 'Exemplo: organizar a semana',
        descricao: 'Esta é uma tarefa de exemplo. Edite ou apague sem medo.',
        prioridade: 'media',
        prazo: null,
        coluna: 'a-fazer',
        criadaEm: agora,
      },
      {
        id: 'exemplo-2',
        titulo: 'Exemplo: arrastar um cartão',
        descricao: 'Arraste este cartão para outra coluna, ou use as setas dele.',
        prioridade: 'alta',
        prazo: null,
        coluna: 'a-fazer',
        criadaEm: agora,
      },
      {
        id: 'exemplo-3',
        titulo: 'Exemplo: tarefa em andamento',
        descricao: '',
        prioridade: 'baixa',
        prazo: null,
        coluna: 'fazendo',
        criadaEm: agora,
      },
      {
        id: 'exemplo-4',
        titulo: 'Exemplo: tarefa concluída',
        descricao: '',
        prioridade: 'media',
        prazo: null,
        coluna: 'concluido',
        criadaEm: agora,
      },
    ],
  };
}

function prazoValido(prazo) {
  if (prazo === null || prazo === undefined || prazo === '') return true;
  if (typeof prazo !== 'string') return false;
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(prazo);
  if (!partes) return false;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  );
}

// Devolve a lista de problemas dos dados de uma tarefa (vazia = tudo certo).
export function validarTarefa(dados) {
  const erros = [];
  const titulo = typeof dados?.titulo === 'string' ? dados.titulo.trim() : '';
  if (titulo === '') {
    erros.push('O título é obrigatório.');
  } else if (titulo.length > LIMITES.titulo) {
    erros.push(`O título pode ter no máximo ${LIMITES.titulo} caracteres.`);
  }

  const descricao = dados?.descricao ?? '';
  if (typeof descricao !== 'string') {
    erros.push('A descrição precisa ser um texto.');
  } else if (descricao.length > LIMITES.descricao) {
    erros.push(`A descrição pode ter no máximo ${LIMITES.descricao} caracteres.`);
  }

  const prioridade = dados?.prioridade ?? 'media';
  if (!PRIORIDADES.includes(prioridade)) {
    erros.push('A prioridade precisa ser baixa, média ou alta.');
  }

  if (!prazoValido(dados?.prazo)) {
    erros.push('O prazo precisa ser uma data válida.');
  }

  const coluna = dados?.coluna ?? 'a-fazer';
  if (!COLUNAS.includes(coluna)) {
    erros.push('A coluna não existe.');
  }

  return erros;
}

function normalizarDados(dados) {
  return {
    titulo: dados.titulo.trim(),
    descricao: (dados.descricao ?? '').trim(),
    prioridade: dados.prioridade ?? 'media',
    prazo: dados.prazo ? dados.prazo : null,
    coluna: dados.coluna ?? 'a-fazer',
  };
}

function copiarEstado(estado) {
  return { versao: VERSAO, tarefas: estado.tarefas.map((t) => ({ ...t })) };
}

export function adicionarTarefa(estado, dados, opcoes = {}) {
  const erros = validarTarefa(dados);
  if (erros.length > 0) throw new Error(erros[0]);
  if (estado.tarefas.length >= LIMITES.tarefas) {
    throw new Error(`O quadro aceita no máximo ${LIMITES.tarefas} tarefas.`);
  }

  const gerarId = opcoes.gerarId ?? gerarIdPadrao;
  let id = gerarId();
  // Id repetido quebraria mover/editar; se o gerador repetir, tenta de novo.
  let tentativas = 0;
  while (estado.tarefas.some((t) => t.id === id) && tentativas < 10) {
    id = gerarId();
    tentativas += 1;
  }
  if (estado.tarefas.some((t) => t.id === id)) {
    throw new Error('Não foi possível gerar um identificador único para a tarefa.');
  }

  const nova = {
    id,
    ...normalizarDados(dados),
    criadaEm: opcoes.agora ?? new Date().toISOString(),
  };
  const novo = copiarEstado(estado);
  novo.tarefas.push(nova);
  return novo;
}

export function editarTarefa(estado, id, dados) {
  const atual = estado.tarefas.find((t) => t.id === id);
  if (!atual) throw new Error('Tarefa não encontrada.');

  // Editar sem mandar a coluna mantém a tarefa onde ela está.
  const mesclado = { ...atual, ...dados, coluna: dados?.coluna ?? atual.coluna };
  const erros = validarTarefa(mesclado);
  if (erros.length > 0) throw new Error(erros[0]);

  const novo = copiarEstado(estado);
  const indice = novo.tarefas.findIndex((t) => t.id === id);
  novo.tarefas[indice] = {
    ...atual,
    ...normalizarDados(mesclado),
    id: atual.id,
    criadaEm: atual.criadaEm,
  };
  return novo;
}

export function excluirTarefa(estado, id) {
  if (!estado.tarefas.some((t) => t.id === id)) {
    throw new Error('Tarefa não encontrada.');
  }
  const novo = copiarEstado(estado);
  novo.tarefas = novo.tarefas.filter((t) => t.id !== id);
  return novo;
}

export function tarefasDaColuna(estado, coluna) {
  return estado.tarefas.filter((t) => t.coluna === coluna);
}

// Move a tarefa para a coluna de destino, na posição `indiceDestino`
// contada dentro da coluna de destino já sem a tarefa movida
// (0 = primeira, tamanho da coluna = última). Índice fora do intervalo
// é ajustado para a ponta mais próxima, nunca corrompe o quadro.
export function moverTarefa(estado, id, colunaDestino, indiceDestino) {
  if (!COLUNAS.includes(colunaDestino)) {
    throw new Error('A coluna de destino não existe.');
  }
  const tarefa = estado.tarefas.find((t) => t.id === id);
  if (!tarefa) throw new Error('Tarefa não encontrada.');

  const semEla = estado.tarefas.filter((t) => t.id !== id);
  const daColuna = semEla.filter((t) => t.coluna === colunaDestino);

  let indice = Number(indiceDestino);
  if (!Number.isFinite(indice)) indice = daColuna.length;
  indice = Math.min(Math.max(Math.trunc(indice), 0), daColuna.length);

  const movida = { ...tarefa, coluna: colunaDestino };

  if (indice >= daColuna.length) {
    // No fim da coluna de destino: entra logo depois da última dela
    // (ou no fim do array, se a coluna estiver vazia).
    const ultima = daColuna[daColuna.length - 1];
    const posicao = ultima ? semEla.indexOf(ultima) + 1 : semEla.length;
    semEla.splice(posicao, 0, movida);
  } else {
    semEla.splice(semEla.indexOf(daColuna[indice]), 0, movida);
  }

  return { versao: VERSAO, tarefas: semEla.map((t) => ({ ...t })) };
}

// Botões de seta: move para a coluna vizinha, no fim dela.
// Na primeira/última coluna devolve o estado como está.
export function moverParaColunaVizinha(estado, id, direcao) {
  const tarefa = estado.tarefas.find((t) => t.id === id);
  if (!tarefa) throw new Error('Tarefa não encontrada.');
  const destino = COLUNAS.indexOf(tarefa.coluna) + (direcao < 0 ? -1 : 1);
  if (destino < 0 || destino >= COLUNAS.length) return estado;
  const colunaDestino = COLUNAS[destino];
  return moverTarefa(estado, id, colunaDestino, tarefasDaColuna(estado, colunaDestino).length);
}

// Botões de subir/descer: troca de lugar com a vizinha na mesma coluna.
// Na ponta devolve o estado como está.
export function reordenarTarefa(estado, id, direcao) {
  const tarefa = estado.tarefas.find((t) => t.id === id);
  if (!tarefa) throw new Error('Tarefa não encontrada.');
  const daColuna = tarefasDaColuna(estado, tarefa.coluna);
  const posicao = daColuna.findIndex((t) => t.id === id);
  const novaPosicao = posicao + (direcao < 0 ? -1 : 1);
  if (novaPosicao < 0 || novaPosicao >= daColuna.length) return estado;
  return moverTarefa(estado, id, tarefa.coluna, novaPosicao);
}

export function contarPorColuna(estado) {
  const contagem = {};
  for (const coluna of COLUNAS) contagem[coluna] = 0;
  for (const tarefa of estado.tarefas) contagem[tarefa.coluna] += 1;
  return contagem;
}

function semAcento(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Filtro só esconde: devolve as tarefas que batem, sem tocar no estado.
export function filtrarTarefas(estado, filtro = {}) {
  const texto = semAcento((filtro.texto ?? '').trim());
  const prioridade = filtro.prioridade ?? '';
  return estado.tarefas.filter((tarefa) => {
    if (prioridade && tarefa.prioridade !== prioridade) return false;
    if (!texto) return true;
    return (
      semAcento(tarefa.titulo).includes(texto) ||
      semAcento(tarefa.descricao).includes(texto)
    );
  });
}

export function serializar(estado) {
  return JSON.stringify({ versao: VERSAO, tarefas: estado.tarefas }, null, 2);
}

// Confere se um objeto qualquer tem o formato do quadro. Devolve o estado
// normalizado, ou null se qualquer parte estiver errada.
function validarEstrutura(obj) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return null;
  if (obj.versao !== VERSAO) return null;
  if (!Array.isArray(obj.tarefas) || obj.tarefas.length > LIMITES.tarefas) return null;

  const ids = new Set();
  const tarefas = [];
  for (const item of obj.tarefas) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return null;
    if (typeof item.id !== 'string' || item.id.trim() === '' || ids.has(item.id)) return null;
    if (validarTarefa(item).length > 0) return null;
    if (item.criadaEm !== undefined && typeof item.criadaEm !== 'string') return null;
    ids.add(item.id);
    tarefas.push({
      id: item.id,
      ...normalizarDados(item),
      criadaEm: item.criadaEm ?? '',
    });
  }
  return { versao: VERSAO, tarefas };
}

// Leitura do que estava salvo: qualquer lixo vira quadro vazio, sem erro.
export function desserializar(texto) {
  try {
    return validarEstrutura(JSON.parse(texto)) ?? criarEstadoVazio();
  } catch {
    return criarEstadoVazio();
  }
}

// Importação de arquivo: ou entra tudo válido, ou nada muda.
export function validarImportacao(texto) {
  let obj;
  try {
    obj = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'O arquivo não é um JSON válido.' };
  }
  const estado = validarEstrutura(obj);
  if (!estado) {
    return {
      ok: false,
      erro: 'O arquivo não tem o formato de um quadro exportado por esta página.',
    };
  }
  return { ok: true, estado };
}
