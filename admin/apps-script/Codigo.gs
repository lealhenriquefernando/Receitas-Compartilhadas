/**
 * Caderno de Receitas Compartilhadas: o "carteiro".
 *
 * Recebe as receitas enviadas pelo Google Forms e publica no GitHub,
 * atualizando o INDICE.md. Veja admin/CONFIGURACAO.md para instalar.
 *
 * Propriedades do script necessárias (Configurações do projeto > Propriedades do script):
 *   GITHUB_TOKEN  senha de acesso (token) do GitHub, restrita a este repositório
 *   CODIGO_GRUPO  palavra secreta que as pessoas recebem no convite
 */

const CONFIG = {
  OWNER: 'lealhenriquefernando',
  REPO: 'receitas-compartilhadas',
  BRANCH: 'main',
  FUSO: 'America/Sao_Paulo',
  INDICE: 'INDICE.md',
  INSTRUCOES: 'INSTRUCOES.md',
};

// Árvore de categorias: "Grupo › Subcategoria". A receita vai para receitas/<grupo>/<subcategoria>/.
// Se mudar aqui, mude também _data/categorias.yml e a seção 3 do INSTRUCOES.md, e rode configurar().
const SEPARADOR = ' › ';
const CATEGORIAS = [
  'Bebidas › Sucos e Vitaminas',
  'Bebidas › Chás e Cafés',
  'Bebidas › Drinks',
  'Doces › Bolos e Tortas Doces',
  'Doces › Biscoitos',
  'Doces › Sobremesas',
  'Doces › Caldas e Recheios',
  'Salgados › Petiscos',
  'Salgados › Tortas Salgadas e Pães',
  'Salgados › Sopas',
  'Salgados › Saladas',
  'Salgados › Massas',
  'Salgados › Carnes, Aves e Peixes',
  'Salgados › Acompanhamentos',
  'Salgados › Molhos',
  'Salgados › Marinadas',
];

// Títulos das perguntas do formulário (não mude depois de configurar).
const CAMPOS = {
  codigo: 'Código do grupo',
  nome: 'Seu nome',
  categoria: 'Categoria',
  titulo: 'Nome da receita',
  receita: 'Receita',
};

// ---------------------------------------------------------------------------
// Funções que você roda à mão
// ---------------------------------------------------------------------------

/** Passo de teste: confere se o token consegue ler o repositório. */
function testarConexao() {
  verificarPropriedades_();
  const indice = lerArquivo_(CONFIG.INDICE);
  if (!indice) throw new Error('Conectei no GitHub, mas não achei o ' + CONFIG.INDICE + ' na branch ' + CONFIG.BRANCH + '.');
  Logger.log('✅ Conexão com o GitHub funcionando. Índice encontrado.');
}

/**
 * Configuração única: cria o formulário (se ainda não existir), atualiza a
 * lista de categorias dele, liga o gatilho de envio e grava o link de envio
 * dentro do INSTRUCOES.md. Pode ser rodada de novo sem problema (rode de novo
 * sempre que mudar CATEGORIAS).
 */
function configurar() {
  verificarPropriedades_();
  const props = PropertiesService.getScriptProperties();

  let form;
  const formId = props.getProperty('FORM_ID');
  if (formId) {
    form = FormApp.openById(formId);
    atualizarCategoriasDoFormulario_(form);
  } else {
    form = criarFormulario_();
    props.setProperty('FORM_ID', form.getId());
  }

  ScriptApp.getProjectTriggers()
    .filter(function (t) { return t.getHandlerFunction() === 'aoEnviar'; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('aoEnviar').forForm(form).onFormSubmit().create();

  atualizarInstrucoes_(montarBlocoFormulario_(form));

  Logger.log('✅ Tudo pronto!');
  Logger.log('Página de envio: ' + form.getPublishedUrl());
  Logger.log('Editar o formulário: ' + form.getEditUrl());
}

// ---------------------------------------------------------------------------
// Gatilho: roda sozinho a cada envio do formulário
// ---------------------------------------------------------------------------

function aoEnviar(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  let dados = null;
  try {
    dados = lerResposta_(e.response);

    const codigo = PropertiesService.getScriptProperties().getProperty('CODIGO_GRUPO');
    if (normalizar_(dados.codigo) !== normalizar_(codigo)) {
      avisarDono_('Receita recusada: código do grupo errado',
        'Alguém enviou uma receita com o código errado. Ela NÃO foi publicada.\n\n' + resumo_(dados));
      return;
    }

    const caminho = publicarReceita_(dados);
    Logger.log('Receita publicada em ' + caminho);
  } catch (err) {
    avisarDono_('Erro ao publicar receita',
      'A receita abaixo NÃO foi publicada por causa de um erro.\n\nErro: ' + (err && err.stack || err) +
      '\n\n' + (dados ? resumo_(dados) : '(não consegui ler a resposta)'));
    throw err;
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------
// Publicação
// ---------------------------------------------------------------------------

function publicarReceita_(dados) {
  const categoria = acharCategoria_(dados.categoria);
  if (!categoria) throw new Error('Categoria desconhecida: "' + dados.categoria + '"');

  const titulo = dados.titulo.replace(/\s+/g, ' ').trim();
  const nome = dados.nome.replace(/\s+/g, ' ').trim();
  if (!titulo) throw new Error('Receita sem nome.');

  const data = Utilities.formatDate(new Date(), CONFIG.FUSO, 'dd/MM/yyyy');
  const pasta = 'receitas/' + categoria.split(SEPARADOR).map(slug_).join('/');
  const base = slug_(titulo) || 'receita';

  // Se já existir um arquivo com o mesmo nome, vira -2, -3...
  let caminho = pasta + '/' + base + '.md';
  for (let i = 2; lerArquivo_(caminho); i++) caminho = pasta + '/' + base + '-' + i + '.md';

  const conteudo = montarReceita_(titulo, nome, data, dados.receita);
  gravarArquivo_(caminho, conteudo, null, 'Nova receita: ' + titulo + ' (enviada por ' + nome + ')');

  adicionarAoIndice_(titulo, categoria, nome, data, caminho);
  return caminho;
}

function montarReceita_(titulo, nome, data, corpo) {
  let texto = String(corpo || '').replace(/\r\n?/g, '\n').trim();
  // Se a IA mandou o título junto, tira para não repetir.
  texto = texto.replace(/^#\s+[^\n]*\n+/, '');
  return '# ' + titulo + '\n\n' +
    '**Enviada por:** ' + nome + ' · ' + data + '\n\n' +
    texto + '\n';
}

function adicionarAoIndice_(titulo, categoria, nome, data, caminho) {
  const link = 'https://raw.githubusercontent.com/' + CONFIG.OWNER + '/' + CONFIG.REPO + '/' +
    CONFIG.BRANCH + '/' + caminho;
  const celula = function (s) { return String(s).replace(/\|/g, '/').replace(/[\[\]]/g, ''); };
  const linha = '| [' + celula(titulo) + '](' + link + ') | ' + categoria + ' | ' + celula(nome) + ' | ' + data + ' |\n';

  // Tenta de novo se alguém mudou o índice ao mesmo tempo.
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const atual = lerArquivo_(CONFIG.INDICE);
    let texto = atual ? atual.texto : '# Índice do Caderno de Receitas Compartilhadas\n\n| Receita | Categoria | Enviada por | Data |\n|---|---|---|---|\n';
    if (!texto.endsWith('\n')) texto += '\n';
    const ok = gravarArquivo_(CONFIG.INDICE, texto + linha, atual && atual.sha,
      'Índice: ' + titulo, true);
    if (ok) return;
    Utilities.sleep(1000 * tentativa);
  }
  throw new Error('Não consegui atualizar o índice depois de 3 tentativas.');
}

// ---------------------------------------------------------------------------
// Formulário
// ---------------------------------------------------------------------------

function criarFormulario_() {
  const form = FormApp.create('Caderno de Receitas Compartilhadas: enviar receita');
  form.setDescription('Confira sua receita e toque em "Enviar". Só isso! 💛');
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setShowLinkToRespondAgain(false);
  form.setConfirmationMessage('Receita recebida! 💛 Em poucos minutos ela aparece no caderno. Obrigado por compartilhar!');
  try { form.setRequireLogin(false); } catch (e) { /* só existe em contas Google Workspace */ }

  form.addTextItem().setTitle(CAMPOS.codigo).setHelpText('A palavra que veio junto com o seu convite.').setRequired(true);
  form.addTextItem().setTitle(CAMPOS.nome).setRequired(true);
  form.addListItem().setTitle(CAMPOS.categoria).setChoiceValues(CATEGORIAS).setRequired(true);
  form.addTextItem().setTitle(CAMPOS.titulo).setRequired(true);
  form.addParagraphTextItem().setTitle(CAMPOS.receita).setRequired(true);
  return form;
}

/** Troca as opções da pergunta Categoria pela lista CATEGORIAS atual. */
function atualizarCategoriasDoFormulario_(form) {
  const item = form.getItems(FormApp.ItemType.LIST).filter(function (i) { return i.getTitle() === CAMPOS.categoria; })[0];
  if (!item) throw new Error('Não achei a pergunta "' + CAMPOS.categoria + '" no formulário.');
  item.asListItem().setChoiceValues(CATEGORIAS);
}

/** Descobre o número "entry.X" de cada pergunta, para a IA montar o link já preenchido. */
function idsDasPerguntas_(form) {
  const ids = {};
  form.getItems().forEach(function (item) {
    const chave = Object.keys(CAMPOS).filter(function (k) { return CAMPOS[k] === item.getTitle(); })[0];
    if (!chave) return;
    let resposta;
    switch (item.getType()) {
      case FormApp.ItemType.TEXT: resposta = item.asTextItem().createResponse('x'); break;
      case FormApp.ItemType.PARAGRAPH_TEXT: resposta = item.asParagraphTextItem().createResponse('x'); break;
      case FormApp.ItemType.LIST: resposta = item.asListItem().createResponse(CATEGORIAS[0]); break;
      default: return;
    }
    const url = form.createResponse().withItemResponse(resposta).toPrefilledUrl();
    const m = url.match(/entry\.(\d+)=/);
    if (m) ids[chave] = m[1];
  });
  Object.keys(CAMPOS).forEach(function (k) {
    if (!ids[k]) throw new Error('Não achei a pergunta "' + CAMPOS[k] + '" no formulário.');
  });
  return ids;
}

function montarBlocoFormulario_(form) {
  const ids = idsDasPerguntas_(form);
  const base = form.getPublishedUrl().replace(/\?.*$/, '');
  const modelo = base + '?usp=pp_url' +
    '&entry.' + ids.codigo + '={CODIGO}' +
    '&entry.' + ids.nome + '={NOME}' +
    '&entry.' + ids.categoria + '={CATEGORIA}' +
    '&entry.' + ids.titulo + '={NOME_DA_RECEITA}';
  // A receita não vai no link (receitas longas quebram o link): a pessoa cola no campo Receita.

  return [
    '- **Endereço simples da página de envio** (para copiar e colar à mão): ' + base,
    '- **Modelo do link de envio.** Troque cada `{...}` pelo valor codificado:',
    '',
    '```',
    modelo,
    '```',
    '',
    '| No modelo | O que colocar |',
    '|---|---|',
    '| `{CODIGO}` | o código do grupo que a pessoa informou |',
    '| `{NOME}` | o nome de quem está enviando |',
    '| `{CATEGORIA}` | a categoria **já codificada**, copiada da tabela de categorias logo abaixo |',
    '| `{NOME_DA_RECEITA}` | o nome da receita |',
  ].join('\n');
}

function atualizarInstrucoes_(bloco) {
  const atual = lerArquivo_(CONFIG.INSTRUCOES);
  if (!atual) throw new Error('Não achei o ' + CONFIG.INSTRUCOES + ' no repositório.');
  const re = /(<!-- FORMULARIO:INICIO -->)[\s\S]*?(<!-- FORMULARIO:FIM -->)/;
  if (!re.test(atual.texto)) throw new Error('Não achei as marcações FORMULARIO no ' + CONFIG.INSTRUCOES + '.');
  const novo = atual.texto.replace(re, function (_, ini, fim) { return ini + '\n' + bloco + '\n' + fim; });
  if (novo === atual.texto) { Logger.log('INSTRUCOES.md já estava atualizado.'); return; }
  gravarArquivo_(CONFIG.INSTRUCOES, novo, atual.sha, 'Configura o link de envio de receitas');
  Logger.log('INSTRUCOES.md atualizado com o link de envio.');
}

function lerResposta_(response) {
  const dados = { codigo: '', nome: '', categoria: '', titulo: '', receita: '' };
  response.getItemResponses().forEach(function (r) {
    const titulo = r.getItem().getTitle();
    Object.keys(CAMPOS).forEach(function (k) {
      if (CAMPOS[k] === titulo) dados[k] = String(r.getResponse() || '');
    });
  });
  return dados;
}

// ---------------------------------------------------------------------------
// GitHub
// ---------------------------------------------------------------------------

function github_(metodo, caminho, corpo) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const opcoes = {
    method: metodo,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    muteHttpExceptions: true,
  };
  if (corpo) {
    opcoes.contentType = 'application/json';
    opcoes.payload = JSON.stringify(corpo);
  }
  const res = UrlFetchApp.fetch('https://api.github.com/repos/' + CONFIG.OWNER + '/' + CONFIG.REPO + caminho, opcoes);
  const texto = res.getContentText();
  return { status: res.getResponseCode(), json: texto ? JSON.parse(texto) : null };
}

function caminhoApi_(caminho) {
  return '/contents/' + caminho.split('/').map(encodeURIComponent).join('/');
}

/** Devolve {texto, sha} ou null se o arquivo não existir. */
function lerArquivo_(caminho) {
  const r = github_('get', caminhoApi_(caminho) + '?ref=' + encodeURIComponent(CONFIG.BRANCH));
  if (r.status === 404) return null;
  if (r.status !== 200) throw new Error('GitHub respondeu ' + r.status + ' ao ler ' + caminho + ': ' + JSON.stringify(r.json));
  const bytes = Utilities.base64Decode(r.json.content.replace(/\n/g, ''));
  return { texto: Utilities.newBlob(bytes).getDataAsString('UTF-8'), sha: r.json.sha };
}

/**
 * Cria ou substitui um arquivo. Com podeFalhar=true, devolve false em caso de
 * conflito (alguém mudou o arquivo ao mesmo tempo) em vez de dar erro.
 */
function gravarArquivo_(caminho, texto, sha, mensagem, podeFalhar) {
  const corpo = {
    message: mensagem,
    content: Utilities.base64Encode(texto, Utilities.Charset.UTF_8),
    branch: CONFIG.BRANCH,
  };
  if (sha) corpo.sha = sha;
  const r = github_('put', caminhoApi_(caminho), corpo);
  if (r.status === 200 || r.status === 201) return true;
  if (podeFalhar && (r.status === 409 || r.status === 422)) return false;
  throw new Error('GitHub respondeu ' + r.status + ' ao gravar ' + caminho + ': ' + JSON.stringify(r.json));
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

function verificarPropriedades_() {
  const p = PropertiesService.getScriptProperties();
  ['GITHUB_TOKEN', 'CODIGO_GRUPO'].forEach(function (nome) {
    if (!p.getProperty(nome)) {
      throw new Error('Falta cadastrar a propriedade ' + nome + ' em Configurações do projeto > Propriedades do script.');
    }
  });
}

function normalizar_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

/**
 * Aceita a categoria escrita de jeitos parecidos: "Salgados › Acompanhamentos",
 * "Salgados > Acompanhamentos", "salgados - acompanhamentos" ou só
 * "Acompanhamentos" (quando o nome da subcategoria não se repete).
 */
function acharCategoria_(valor) {
  const chave = function (s) { return normalizar_(s).replace(/[^a-z0-9]+/g, ''); };
  const alvo = chave(valor);
  if (!alvo) return null;
  const exata = CATEGORIAS.filter(function (c) { return chave(c) === alvo; });
  if (exata.length) return exata[0];
  const porSub = CATEGORIAS.filter(function (c) { return chave(c.split(SEPARADOR)[1]) === alvo; });
  return porSub.length === 1 ? porSub[0] : null;
}

function slug_(s) {
  return normalizar_(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}

function resumo_(d) {
  return 'Nome: ' + d.nome + '\nCategoria: ' + d.categoria + '\nReceita: ' + d.titulo + '\n\n' + d.receita;
}

function avisarDono_(assunto, corpo) {
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '[Caderno de Receitas] ' + assunto, corpo);
  } catch (e) {
    Logger.log('Não consegui mandar e-mail: ' + e);
  }
}
