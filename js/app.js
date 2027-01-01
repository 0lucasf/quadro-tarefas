// Parte da página: desenha o quadro, ouve cliques/arrastar e salva no
// localStorage. A regra do quadro em si fica em quadro.js (testável sem
// navegador). Todo texto da pessoa entra na página com textContent,
// nunca como HTML — um título com <script> aparece como texto comum.

import {
  COLUNAS,
  ROTULOS_COLUNA,
  ROTULOS_PRIORIDADE,
  adicionarTarefa,
  contarPorColuna,
  criarEstadoComExemplos,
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
} from './quadro.js';

const CHAVE = 'quadro-tarefas:v1';

const elementoAviso = document.querySelector('#aviso');
const elementoBusca = document.querySelector('#busca');
const elementoFiltroPrioridade = document.querySelector('#filtro-prioridade');
const elementoResumoFiltro = document.querySelector('#resumo-filtro');
const dialogo = document.querySelector('#dialogo-tarefa');
const formulario = document.querySelector('#formulario-tarefa');
const campoTitulo = document.querySelector('#campo-titulo');
const campoDescricao = document.querySelector('#campo-descricao');
const campoPrioridade = document.querySelector('#campo-prioridade');
const campoPrazo = document.querySelector('#campo-prazo');
const campoColuna = document.querySelector('#campo-coluna');
const elementoErroFormulario = document.querySelector('#erro-formulario');
const tituloDialogo = document.querySelector('#titulo-dialogo');
const arquivoImportacao = document.querySelector('#arquivo-importacao');

let estado = carregar();
let idEditando = null;
let idArrastando = null;

// ---------- Salvar e carregar ----------

function carregar() {
  let salvo = null;
  try {
    salvo = localStorage.getItem(CHAVE);
  } catch {
    // Navegador bloqueando o armazenamento: o quadro funciona na sessão,
    // só não guarda ao fechar. O aviso aparece no salvar().
    return criarEstadoComExemplos();
  }
  if (salvo === null) {
    // Primeira visita: exemplos para ver o quadro funcionando. Depois que
    // a pessoa apagar tudo, a chave continua existindo e nada ressuscita.
    const exemplos = criarEstadoComExemplos();
    salvarEstado(exemplos);
    return exemplos;
  }
  // Dado corrompido ou de outro formato vira quadro vazio, sem quebrar.
  return desserializar(salvo);
}

function salvarEstado(estadoParaSalvar) {
  try {
    localStorage.setItem(CHAVE, serializar(estadoParaSalvar));
    return true;
  } catch {
    avisar('Não consegui salvar neste navegador (armazenamento bloqueado ou cheio). As mudanças valem só até fechar a página.', true);
    return false;
  }
}

function aplicar(novoEstado, mensagem) {
  estado = novoEstado;
  const salvou = salvarEstado(estado);
  desenhar();
  if (mensagem && salvou) {
    avisar(mensagem);
  } else if (mensagem && !salvou) {
    // Não apagar o aviso de erro com a mensagem de sucesso: a pessoa
    // precisa saber que a mudança não ficou salva neste navegador.
    avisar(
      `${mensagem} Mas não consegui salvar neste navegador (armazenamento bloqueado ou cheio): as mudanças valem só até fechar a página.`,
      true,
    );
  }
}

// Outra aba do mesmo navegador mexeu no quadro: recarrega daqui em vez
// de continuar com a cópia velha e sobrescrever a mudança dela na
// próxima ação desta aba.
window.addEventListener('storage', (evento) => {
  if (evento.key !== CHAVE) return;
  estado = desserializar(evento.newValue ?? '');
  desenhar();
  avisar('Quadro atualizado em outra aba.');
});

function avisar(mensagem, ehErro = false) {
  elementoAviso.textContent = mensagem;
  elementoAviso.classList.toggle('erro-aviso', ehErro);
}

// ---------- Desenhar ----------

function filtroAtual() {
  return { texto: elementoBusca.value, prioridade: elementoFiltroPrioridade.value };
}

function filtroAtivo() {
  const filtro = filtroAtual();
  return filtro.texto.trim() !== '' || filtro.prioridade !== '';
}

function formatarPrazo(prazo) {
  const [ano, mes, dia] = prazo.split('-');
  return `${dia}/${mes}/${ano}`;
}

function prazoVencido(tarefa) {
  if (!tarefa.prazo || tarefa.coluna === 'concluido') return false;
  const hoje = new Date();
  const hojeTexto = [
    hoje.getFullYear(),
    String(hoje.getMonth() + 1).padStart(2, '0'),
    String(hoje.getDate()).padStart(2, '0'),
  ].join('-');
  return tarefa.prazo < hojeTexto;
}

function botao(texto, rotulo, aoClicar, opcoes = {}) {
  const elemento = document.createElement('button');
  elemento.type = 'button';
  elemento.textContent = texto;
  elemento.setAttribute('aria-label', rotulo);
  elemento.title = rotulo;
  if (opcoes.classe) elemento.className = opcoes.classe;
  elemento.disabled = Boolean(opcoes.desabilitado);
  elemento.addEventListener('click', aoClicar);
  return elemento;
}

function desenharCartao(tarefa) {
  const cartao = document.createElement('li');
  cartao.className = 'cartao';
  cartao.draggable = true;
  cartao.dataset.id = tarefa.id;

  const titulo = document.createElement('h3');
  titulo.textContent = tarefa.titulo;
  cartao.append(titulo);

  if (tarefa.descricao) {
    const descricao = document.createElement('p');
    descricao.className = 'descricao';
    descricao.textContent = tarefa.descricao;
    cartao.append(descricao);
  }

  const meta = document.createElement('div');
  meta.className = 'meta';

  const etiqueta = document.createElement('span');
  etiqueta.className = `etiqueta etiqueta-${tarefa.prioridade}`;
  etiqueta.textContent = `Prioridade ${ROTULOS_PRIORIDADE[tarefa.prioridade].toLowerCase()}`;
  meta.append(etiqueta);

  if (tarefa.prazo) {
    const prazo = document.createElement('span');
    prazo.className = 'prazo';
    if (prazoVencido(tarefa)) {
      prazo.classList.add('prazo-vencido');
      prazo.textContent = `Prazo ${formatarPrazo(tarefa.prazo)} (vencido)`;
    } else {
      prazo.textContent = `Prazo ${formatarPrazo(tarefa.prazo)}`;
    }
    meta.append(prazo);
  }
  cartao.append(meta);

  const acoes = document.createElement('div');
  acoes.className = 'acoes-cartao';

  acoes.append(
    botao('Editar', `Editar a tarefa ${tarefa.titulo}`, () => abrirFormulario(tarefa)),
    botao(
      'Excluir',
      `Excluir a tarefa ${tarefa.titulo}`,
      () => {
        if (confirm(`Excluir a tarefa "${tarefa.titulo}"?`)) {
          aplicar(excluirTarefa(estado, tarefa.id), 'Tarefa excluída.');
        }
      },
      { classe: 'botao-excluir' },
    ),
  );

  // Alternativa ao arrastar, que funciona no celular e no teclado.
  const daColuna = tarefasDaColuna(estado, tarefa.coluna);
  const posicao = daColuna.findIndex((t) => t.id === tarefa.id);
  const indiceColuna = COLUNAS.indexOf(tarefa.coluna);

  const setas = document.createElement('span');
  setas.className = 'setas';
  setas.append(
    botao(
      '←',
      `Mover ${tarefa.titulo} para a coluna anterior`,
      () => aplicar(moverParaColunaVizinha(estado, tarefa.id, -1), `Tarefa movida para ${ROTULOS_COLUNA[COLUNAS[indiceColuna - 1]]}.`),
      { desabilitado: indiceColuna === 0 },
    ),
    botao(
      '↑',
      `Subir ${tarefa.titulo} na coluna`,
      () => aplicar(reordenarTarefa(estado, tarefa.id, -1), 'Tarefa subiu uma posição.'),
      { desabilitado: posicao === 0 },
    ),
    botao(
      '↓',
      `Descer ${tarefa.titulo} na coluna`,
      () => aplicar(reordenarTarefa(estado, tarefa.id, 1), 'Tarefa desceu uma posição.'),
      { desabilitado: posicao === daColuna.length - 1 },
    ),
    botao(
      '→',
      `Mover ${tarefa.titulo} para a próxima coluna`,
      () => aplicar(moverParaColunaVizinha(estado, tarefa.id, 1), `Tarefa movida para ${ROTULOS_COLUNA[COLUNAS[indiceColuna + 1]]}.`),
      { desabilitado: indiceColuna === COLUNAS.length - 1 },
    ),
  );
  acoes.append(setas);
  cartao.append(acoes);

  cartao.addEventListener('dragstart', (evento) => {
    idArrastando = tarefa.id;
    cartao.classList.add('arrastando');
    evento.dataTransfer.effectAllowed = 'move';
    evento.dataTransfer.setData('text/plain', tarefa.id);
  });
  cartao.addEventListener('dragend', () => {
    idArrastando = null;
    limparIndicadores();
  });

  return cartao;
}

function desenhar() {
  const contagem = contarPorColuna(estado);
  const visiveis = filtrarTarefas(estado, filtroAtual());
  const idsVisiveis = new Set(visiveis.map((t) => t.id));

  for (const coluna of COLUNAS) {
    const secao = document.querySelector(`.coluna[data-coluna="${coluna}"]`);
    const lista = secao.querySelector('[data-lista]');
    const contador = secao.querySelector('[data-contador]');
    const vazio = secao.querySelector('[data-vazio]');

    contador.textContent = String(contagem[coluna]);
    contador.setAttribute(
      'aria-label',
      contagem[coluna] === 1 ? '1 tarefa' : `${contagem[coluna]} tarefas`,
    );

    const daColuna = tarefasDaColuna(estado, coluna).filter((t) => idsVisiveis.has(t.id));
    lista.replaceChildren(...daColuna.map(desenharCartao));

    if (daColuna.length === 0) {
      vazio.hidden = false;
      vazio.textContent =
        contagem[coluna] === 0
          ? 'Nenhuma tarefa aqui ainda.'
          : 'Nenhuma tarefa desta coluna bate com o filtro.';
    } else {
      vazio.hidden = true;
    }
  }

  if (filtroAtivo()) {
    elementoResumoFiltro.hidden = false;
    elementoResumoFiltro.textContent =
      visiveis.length === 1
        ? '1 tarefa encontrada no filtro.'
        : `${visiveis.length} tarefas encontradas no filtro.`;
  } else {
    elementoResumoFiltro.hidden = true;
  }
}

// ---------- Arrastar e soltar ----------

function limparIndicadores() {
  for (const elemento of document.querySelectorAll('.inserir-antes, .inserir-depois, .soltar-aqui, .arrastando')) {
    elemento.classList.remove('inserir-antes', 'inserir-depois', 'soltar-aqui', 'arrastando');
  }
}

// Onde o cartão soltado entra: antes/depois do cartão sob o mouse, ou no
// fim da coluna quando solta no espaço vazio. O índice é contado na coluna
// inteira (sem a tarefa arrastada), então funciona mesmo com filtro ativo.
function posicaoAoSoltar(evento, coluna, idMovendo = idArrastando) {
  const cartaoAlvo = evento.target.closest('.cartao');
  const daColuna = tarefasDaColuna(estado, coluna).filter((t) => t.id !== idMovendo);
  if (cartaoAlvo && cartaoAlvo.dataset.id === idMovendo) {
    // Soltar o cartão sobre ele mesmo não muda nada.
    return { indice: null, cartaoAlvo: null, depois: true };
  }
  if (!cartaoAlvo) {
    return { indice: daColuna.length, cartaoAlvo: null, depois: true };
  }
  const caixa = cartaoAlvo.getBoundingClientRect();
  const depois = evento.clientY > caixa.top + caixa.height / 2;
  const indiceAlvo = daColuna.findIndex((t) => t.id === cartaoAlvo.dataset.id);
  return { indice: depois ? indiceAlvo + 1 : indiceAlvo, cartaoAlvo, depois };
}

for (const coluna of COLUNAS) {
  const secao = document.querySelector(`.coluna[data-coluna="${coluna}"]`);
  const lista = secao.querySelector('[data-lista]');

  lista.addEventListener('dragover', (evento) => {
    if (!idArrastando) return;
    evento.preventDefault();
    evento.dataTransfer.dropEffect = 'move';
    const { cartaoAlvo, depois } = posicaoAoSoltar(evento, coluna);
    limparIndicadores();
    document.querySelector(`.cartao[data-id="${CSS.escape(idArrastando)}"]`)?.classList.add('arrastando');
    if (cartaoAlvo) {
      cartaoAlvo.classList.add(depois ? 'inserir-depois' : 'inserir-antes');
    } else {
      lista.classList.add('soltar-aqui');
    }
  });

  lista.addEventListener('dragleave', (evento) => {
    if (!lista.contains(evento.relatedTarget)) limparIndicadores();
  });

  lista.addEventListener('drop', (evento) => {
    evento.preventDefault();
    const id = idArrastando ?? evento.dataTransfer.getData('text/plain');
    if (!id || !estado.tarefas.some((t) => t.id === id)) {
      limparIndicadores();
      return;
    }
    const { indice } = posicaoAoSoltar(evento, coluna, id);
    idArrastando = null;
    if (indice === null) {
      limparIndicadores();
      return;
    }
    aplicar(moverTarefa(estado, id, coluna, indice), `Tarefa movida para ${ROTULOS_COLUNA[coluna]}.`);
  });
}

// ---------- Formulário de criar/editar ----------

function abrirFormulario(tarefa = null, colunaInicial = 'a-fazer') {
  idEditando = tarefa?.id ?? null;
  tituloDialogo.textContent = tarefa ? 'Editar tarefa' : 'Nova tarefa';
  campoTitulo.value = tarefa?.titulo ?? '';
  campoDescricao.value = tarefa?.descricao ?? '';
  campoPrioridade.value = tarefa?.prioridade ?? 'media';
  campoPrazo.value = tarefa?.prazo ?? '';
  campoColuna.value = tarefa?.coluna ?? colunaInicial;
  elementoErroFormulario.hidden = true;
  if (typeof dialogo.showModal === 'function') {
    dialogo.showModal();
  } else {
    dialogo.setAttribute('open', '');
  }
  campoTitulo.focus();
}

function fecharFormulario() {
  if (typeof dialogo.close === 'function' && dialogo.open) {
    dialogo.close();
  } else {
    dialogo.removeAttribute('open');
  }
}

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const dados = {
    titulo: campoTitulo.value,
    descricao: campoDescricao.value,
    prioridade: campoPrioridade.value,
    prazo: campoPrazo.value || null,
    coluna: campoColuna.value,
  };
  try {
    if (idEditando) {
      aplicar(editarTarefa(estado, idEditando, dados), 'Tarefa atualizada.');
    } else {
      aplicar(adicionarTarefa(estado, dados), 'Tarefa criada.');
    }
    fecharFormulario();
  } catch (erro) {
    elementoErroFormulario.textContent = erro.message;
    elementoErroFormulario.hidden = false;
    campoTitulo.focus();
  }
});

document.querySelector('#botao-cancelar').addEventListener('click', fecharFormulario);
document.querySelector('#botao-nova').addEventListener('click', () => abrirFormulario());
for (const botaoAdicionar of document.querySelectorAll('[data-adicionar]')) {
  botaoAdicionar.addEventListener('click', () => abrirFormulario(null, botaoAdicionar.dataset.adicionar));
}

// ---------- Filtro ----------

elementoBusca.addEventListener('input', desenhar);
elementoFiltroPrioridade.addEventListener('change', desenhar);

// ---------- Exportar e importar ----------

document.querySelector('#botao-exportar').addEventListener('click', () => {
  const arquivo = new Blob([serializar(estado)], { type: 'application/json' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = 'quadro-tarefas.json';
  link.click();
  URL.revokeObjectURL(endereco);
  avisar('Arquivo do quadro baixado. Guarde ele para importar depois ou em outro aparelho.');
});

document.querySelector('#botao-importar').addEventListener('click', () => arquivoImportacao.click());

arquivoImportacao.addEventListener('change', async () => {
  const arquivo = arquivoImportacao.files[0];
  arquivoImportacao.value = '';
  if (!arquivo) return;

  let texto;
  try {
    texto = await arquivo.text();
  } catch {
    avisar('Não consegui ler esse arquivo.', true);
    return;
  }

  const resultado = validarImportacao(texto);
  if (!resultado.ok) {
    // Arquivo inválido não toca no quadro atual.
    avisar(`Importação recusada: ${resultado.erro} Seu quadro continua como estava.`, true);
    return;
  }

  const total = resultado.estado.tarefas.length;
  const confirma = confirm(
    `Importar ${total} ${total === 1 ? 'tarefa' : 'tarefas'} desse arquivo? Isso substitui o quadro atual inteiro.`,
  );
  if (!confirma) {
    avisar('Importação cancelada. Seu quadro continua como estava.');
    return;
  }
  aplicar(resultado.estado, 'Quadro importado.');
});

desenhar();
