// ============================================================
// Camada de dados do Clube CMC.
// TODA leitura/gravação passa por aqui (async/await), então
// trocar localStorage por Supabase ou Node/Express é só
// reescrever o corpo destas funções; as telas não mudam.
// ============================================================
import {
  CHAVE_DB, CHAVE_MODELO_CARTEIRA, DIA_VENCIMENTO, EXIGIR_CAIXA_ABERTO, FORMAS_LEGADAS,
  FORMAS_PAGAMENTO, SECRETARIA, SENHA_PADRAO_ASSOCIADO, TIPOS_MOVIMENTO, VALOR_CONVITE,
  VALOR_MENSALIDADE, competenciaAtual, criarDadosIniciais, fichaVazia, validadePadrao,
} from './mockData';

// ---------- Formatadores e máscaras ----------
export const formatarMoeda = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarData(iso) {
  if (!iso) return '—';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

export const formatarHora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
export function formatarCompetencia(c) {
  const [a, m] = c.split('-');
  return `${MESES[Number(m) - 1]}/${a}`;
}

export function nomeMesCompleto(c) {
  const [a, m] = c.split('-').map(Number);
  const nome = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' });
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)}/${a}`;
}

export const mascararCpf = (v) =>
  v.replace(/\D/g, '').slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');

export function mascararCep(v) {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function mascararTelefone(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// A validade fica guardada como "MM/AAAA"; o <input type="month"> usa "AAAA-MM"
export function validadeParaInput(v) {
  if (!v) return '';
  const [m, a] = v.split('/');
  return m && a ? `${a}-${m}` : '';
}
export function validadeDeInput(v) {
  if (!v) return '';
  const [a, m] = v.split('-');
  return a && m ? `${m}/${a}` : '';
}

export function hojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const normalizarForma = (f) => FORMAS_LEGADAS[f] || f;
const soDigitos = (v) => (v || '').replace(/\D/g, '');
const agoraIso = () => new Date().toISOString();

// ---------- Imagens (fotos e arte da carteira) ----------
// Recorta no centro e reduz a imagem para caber no localStorage. Devolve um dataURL JPEG.
export function processarImagem(arquivo, { largura, altura, qualidade = 0.85 }) {
  return new Promise((resolve, reject) => {
    if (!arquivo || !arquivo.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem (JPG ou PNG).'));
      return;
    }
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const escala = Math.max(largura / img.width, altura / img.height);
      const w = img.width * escala;
      const h = img.height * escala;
      const canvas = document.createElement('canvas');
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; // fundo branco para PNG com transparência
      ctx.fillRect(0, 0, largura, altura);
      ctx.drawImage(img, (largura - w) / 2, (altura - h) / 2, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', qualidade));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler esta imagem. Use JPG ou PNG.'));
    };
    img.src = url;
  });
}

// ---------- Persistência (localStorage) ----------
const esperar = (ms = 250) => new Promise((r) => setTimeout(r, ms)); // simula latência de rede

function salvarDb(db) {
  try {
    localStorage.setItem(CHAVE_DB, JSON.stringify(db));
  } catch {
    throw new Error('Não foi possível salvar: o armazenamento do navegador está cheio (muitas fotos). Use um banco de dados real.');
  }
}

// Completa dados gravados por versões anteriores (campos novos, nomes antigos de forma de pagamento)
function normalizar(db) {
  db.caixas = db.caixas || [];
  db.movimentos = db.movimentos || [];
  db.associados = db.associados.map((a) => ({ ...fichaVazia(), ...a }));
  db.mensalidades.forEach((m) => { if (m.forma) m.forma = normalizarForma(m.forma); });
  db.convites.forEach((c) => { c.forma = normalizarForma(c.forma || FORMAS_PAGAMENTO.PIX); });
  return db;
}

function lerDb() {
  try {
    const bruto = localStorage.getItem(CHAVE_DB);
    if (bruto) return normalizar(JSON.parse(bruto));
  } catch { /* dados corrompidos: recria abaixo */ }
  const db = normalizar(criarDadosIniciais());
  try { salvarDb(db); } catch { /* sem espaço: segue só em memória */ }
  return db;
}

const novoId = (db, prefixo) => { db.seq += 1; return `${prefixo}${db.seq}`; };

export function resetarDadosDemo() {
  localStorage.removeItem(CHAVE_DB);
  localStorage.removeItem('clubecmc_sessao_v1');
}

// ---------- Autenticação ----------
export async function autenticar({ perfil, identificador, senha }) {
  await esperar();
  if (perfil === 'secretaria') {
    if (identificador.trim().toLowerCase() === SECRETARIA.usuario && senha === SECRETARIA.senha) {
      return { perfil: 'secretaria', id: SECRETARIA.id, nome: SECRETARIA.nome };
    }
    throw new Error('Usuário ou senha da secretaria inválidos.');
  }
  const db = lerDb();
  const ident = identificador.trim();
  const digitos = soDigitos(ident);
  const titular = db.associados.find(
    (a) => a.tipo === 'titular' &&
      (a.matricula === ident || (digitos.length === 11 && soDigitos(a.cpf) === digitos))
  );
  if (!titular || senha !== SENHA_PADRAO_ASSOCIADO) throw new Error('CPF/matrícula ou senha inválidos.');
  return { perfil: 'associado', id: titular.id, nome: titular.nome };
}

// ---------- Associados ----------
export async function obterAssociado(id) {
  await esperar(100);
  return lerDb().associados.find((a) => a.id === id) || null;
}

// Retorna [titular, ...dependentes]
export async function listarFamilia(titularId) {
  await esperar(100);
  const { associados } = lerDb();
  const titular = associados.find((a) => a.id === titularId);
  return titular ? [titular, ...associados.filter((a) => a.titularId === titularId)] : [];
}

// Lista para a secretaria: inclui a mensalidade pendente mais antiga de cada titular
export async function listarSocios() {
  await esperar(150);
  const db = lerDb();
  return db.associados.map((a) => {
    if (a.tipo === 'dependente') {
      const t = db.associados.find((x) => x.id === a.titularId);
      return { ...a, titularNome: t?.nome || '—', pendente: null };
    }
    const pendente = db.mensalidades
      .filter((m) => m.associadoId === a.id && m.status === 'PENDENTE')
      .sort((x, y) => x.competencia.localeCompare(y.competencia))[0] || null;
    return { ...a, pendente };
  });
}

// Campos da ficha copiados do formulário para o cadastro
const CAMPOS_FICHA = [
  'categoria', 'foto', 'postoGraduacao', 'carreira', 'om', 'rg', 'orgaoExpedidor',
  'dataNascimento', 'naturalidade', 'estadoCivil', 'tipoSanguineo', 'fatorRh',
  'cep', 'logradouro', 'numero', 'bairro', 'cidade', 'uf', 'telefone', 'email', 'validade',
];

// Cria (sem dados.id) ou atualiza (com dados.id) um titular ou dependente
export async function salvarAssociado(dados, operador = 'Secretaria') {
  await esperar();
  const db = lerDb();
  const atual = dados.id ? db.associados.find((a) => a.id === dados.id) : null;
  if (dados.id && !atual) throw new Error('Sócio não encontrado.');
  const ehDep = dados.categoria === 'Dependente';
  if (atual && (atual.tipo === 'dependente') !== ehDep) {
    throw new Error('Não é possível transformar titular em dependente (nem o contrário).');
  }

  const nome = (dados.nome || '').trim();
  if (nome.split(/\s+/).length < 2) throw new Error('Informe o nome completo.');
  const cpf = soDigitos(dados.cpf);
  if (!ehDep && cpf.length !== 11) throw new Error('Informe um CPF com 11 dígitos.');
  if (cpf && cpf.length !== 11) throw new Error('O CPF deve ter 11 dígitos.');
  if (cpf && db.associados.some((a) => a.id !== dados.id && soDigitos(a.cpf) === cpf)) {
    throw new Error('Já existe um sócio com este CPF.');
  }

  let titular = null;
  if (ehDep) {
    titular = db.associados.find((a) => a.id === (dados.titularId || atual?.titularId) && a.tipo === 'titular');
    if (!titular) throw new Error('Selecione o titular do dependente.');
  }

  const novo = !atual;
  const alvo = atual || {
    ...fichaVazia(), id: novoId(db, 'a'),
    tipo: ehDep ? 'dependente' : 'titular', titularId: titular ? titular.id : null,
  };
  if (novo) db.associados.push(alvo);

  CAMPOS_FICHA.forEach((c) => { if (dados[c] !== undefined) alvo[c] = dados[c]; });
  alvo.nome = nome;
  alvo.cpf = dados.cpf || '';
  alvo.parentesco = ehDep ? dados.parentesco || 'Outro' : null;
  if (ehDep) alvo.titularId = titular.id;

  // Matrícula
  if (ehDep) {
    if (novo) {
      const irmaos = db.associados.filter((a) => a.titularId === titular.id);
      const prox = Math.max(0, ...irmaos.map((d) => parseInt(String(d.matricula).split('-').pop(), 10) || 0)) + 1;
      alvo.matricula = `${titular.matricula}-${String(prox).padStart(2, '0')}`;
    }
  } else {
    const outros = db.associados.filter((a) => a.tipo === 'titular' && a.id !== alvo.id);
    const maior = Math.max(0, ...outros.map((a) => parseInt(a.matricula, 10) || 0));
    const mat = (dados.matricula || '').trim() || alvo.matricula || String(maior + 1).padStart(4, '0');
    if (outros.some((a) => a.matricula === mat)) throw new Error(`A matrícula ${mat} já está em uso.`);
    if (!novo && mat !== alvo.matricula) {
      // Mantém a matrícula dos dependentes acompanhando a do titular
      db.associados.filter((d) => d.titularId === alvo.id).forEach((d) => {
        d.matricula = `${mat}-${String(d.matricula).split('-').pop()}`;
      });
    }
    alvo.matricula = mat;
  }
  if (!alvo.validade) alvo.validade = ehDep ? titular.validade : validadePadrao(12);

  // Situação (ativo, afastado, transferido, inativo) com histórico
  const novoStatus = dados.status || alvo.status || 'ATIVO';
  if (!novo && novoStatus !== alvo.status) {
    const motivo = (dados.statusMotivo || '').trim();
    if (novoStatus !== 'ATIVO' && !motivo) throw new Error('Informe o motivo da alteração de situação.');
    const data = dados.statusData || hojeIso();
    alvo.historico = [
      { data, de: alvo.status, para: novoStatus, motivo: motivo || 'Reativação', operador },
      ...(alvo.historico || []),
    ];
    alvo.status = novoStatus;
    alvo.statusMotivo = motivo;
    alvo.statusData = data;
  }

  // Todo titular novo já nasce com a mensalidade do mês pendente
  if (novo && !ehDep) {
    const comp = competenciaAtual(0);
    db.mensalidades.push({
      id: novoId(db, 'm'), associadoId: alvo.id, competencia: comp, valor: VALOR_MENSALIDADE,
      vencimento: `${comp}-${String(DIA_VENCIMENTO).padStart(2, '0')}`,
      status: 'PENDENTE', pagoEm: null, forma: null, operador: null,
    });
  }

  salvarDb(db);
  return alvo;
}

export async function reativarAssociado(id, operador = 'Secretaria') {
  await esperar();
  const db = lerDb();
  const a = db.associados.find((x) => x.id === id);
  if (!a) throw new Error('Sócio não encontrado.');
  if (!['AFASTADO', 'TRANSFERIDO'].includes(a.status)) {
    throw new Error('Apenas sócios afastados ou transferidos podem ser reativados.');
  }
  const data = hojeIso();
  a.historico = [{ data, de: a.status, para: 'ATIVO', motivo: 'Reativação', operador }, ...(a.historico || [])];
  a.status = 'ATIVO';
  a.statusMotivo = 'Reativação';
  a.statusData = data;
  salvarDb(db);
  return a;
}

export async function removerDependente(id) {
  await esperar();
  const db = lerDb();
  const dep = db.associados.find((a) => a.id === id);
  if (!dep || dep.tipo !== 'dependente') throw new Error('Só é possível remover dependentes.');
  db.associados = db.associados.filter((a) => a.id !== id);
  salvarDb(db);
}

// ---------- Mensalidades ----------
export async function listarMensalidades({ titularId, competencia } = {}) {
  await esperar(120);
  return lerDb().mensalidades
    .filter((m) => (!titularId || m.associadoId === titularId) && (!competencia || m.competencia === competencia))
    .sort((a, b) => b.competencia.localeCompare(a.competencia));
}

function exigirCaixaAberto(db) {
  if (!EXIGIR_CAIXA_ABERTO) return;
  const c = db.caixas.find((x) => x.data === hojeIso());
  if (!c || c.status !== 'ABERTO') {
    throw new Error('O caixa de hoje está fechado. Abra o caixa no Painel (aba Caixa diário) antes de registrar pagamentos no balcão.');
  }
}

// Usada pelo Pix do sócio (forma "Pix") e pela baixa manual (Dinheiro Balcão / Cartão Maquininha / Cortesia)
export async function registrarPagamentoMensalidade(id, forma = FORMAS_PAGAMENTO.PIX, operador = 'Secretaria') {
  await esperar();
  const db = lerDb();
  const f = normalizarForma(forma);
  const balcao = f !== FORMAS_PAGAMENTO.PIX;
  if (balcao) exigirCaixaAberto(db);
  const m = db.mensalidades.find((x) => x.id === id);
  if (!m) throw new Error('Mensalidade não encontrada.');
  if (m.status === 'PAGO') throw new Error('Esta mensalidade já está paga.');
  m.status = 'PAGO';
  m.pagoEm = hojeIso();
  m.forma = f;
  m.operador = balcao ? operador : 'App do sócio';
  salvarDb(db);
  return m;
}

// ---------- Convites ----------
export async function listarConvites(titularId) {
  await esperar(120);
  return lerDb().convites
    .filter((c) => c.associadoId === titularId)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.id.localeCompare(a.id));
}

// Só deve ser chamada DEPOIS da confirmação do pagamento
export async function criarConvite({ titularId, visitante, cpf, dataVisita }) {
  await esperar();
  const db = lerDb();
  const id = novoId(db, 'c');
  const convite = {
    id, associadoId: titularId, visitante: visitante.trim(), cpf, dataVisita,
    valor: VALOR_CONVITE, status: 'PAGO', criadoEm: hojeIso(),
    codigo: `CV-${String(db.seq).padStart(4, '0')}`,
    forma: FORMAS_PAGAMENTO.PIX, operador: 'App do sócio',
  };
  db.convites.push(convite);
  salvarDb(db);
  return convite;
}

// ---------- Caixa diário ----------
// Junta mensalidades pagas, convites e lançamentos avulsos numa lista única de movimentações
function montarMovimentos(db) {
  const porId = Object.fromEntries(db.associados.map((a) => [a.id, a]));

  const mensalidades = db.mensalidades.filter((m) => m.status === 'PAGO' && m.pagoEm).map((m) => {
    const forma = normalizarForma(m.forma || FORMAS_PAGAMENTO.PIX);
    return {
      chave: `m-${m.id}`, data: m.pagoEm, tipo: TIPOS_MOVIMENTO.MENSALIDADE,
      nome: porId[m.associadoId]?.nome ?? '—', matricula: porId[m.associadoId]?.matricula ?? '—',
      ref: formatarCompetencia(m.competencia), forma, valor: m.valor,
      operador: m.operador || (forma === FORMAS_PAGAMENTO.PIX ? 'App do sócio' : 'Secretaria'),
    };
  });

  const convites = db.convites.map((c) => ({
    chave: `c-${c.id}`, data: c.criadoEm, tipo: TIPOS_MOVIMENTO.CONVITE,
    nome: c.visitante, matricula: porId[c.associadoId]?.matricula ?? '—',
    ref: `Convite de ${porId[c.associadoId]?.nome ?? '—'}`,
    forma: normalizarForma(c.forma || FORMAS_PAGAMENTO.PIX), valor: c.valor,
    operador: c.operador || 'App do sócio',
  }));

  const avulsos = db.movimentos.map((x) => ({
    chave: `x-${x.id}`, data: x.data, tipo: x.tipo, nome: x.nome, matricula: x.matricula || '—',
    ref: '', forma: normalizarForma(x.forma), valor: x.valor, operador: x.operador,
  }));

  return [...mensalidades, ...convites, ...avulsos];
}

// Soma do caixa: cortesia não entra (não é dinheiro recebido)
export const totalCaixa = (movs) =>
  movs.filter((m) => m.forma !== FORMAS_PAGAMENTO.CORTESIA).reduce((t, m) => t + m.valor, 0);

// de/ate no formato AAAA-MM-DD (inclusive)
export async function listarMovimentos({ de, ate }) {
  await esperar(120);
  return montarMovimentos(lerDb())
    .filter((m) => m.data >= de && m.data <= ate)
    .sort((a, b) => b.data.localeCompare(a.data) || b.chave.localeCompare(a.chave));
}

export async function obterCaixa(data = hojeIso()) {
  await esperar(80);
  return lerDb().caixas.find((c) => c.data === data) || null;
}

export async function abrirCaixa(operador = 'Secretaria') {
  await esperar();
  const db = lerDb();
  const hoje = hojeIso();
  let c = db.caixas.find((x) => x.data === hoje);
  if (c && c.status === 'ABERTO') throw new Error('O caixa de hoje já está aberto.');
  if (c) {
    // Reabertura do mesmo dia
    c.status = 'ABERTO'; c.fechadoPor = null; c.fechadoEm = null; c.totalFechamento = null;
  } else {
    c = {
      data: hoje, status: 'ABERTO', abertoPor: operador, abertoEm: agoraIso(),
      fechadoPor: null, fechadoEm: null, totalFechamento: null,
    };
    db.caixas.push(c);
  }
  salvarDb(db);
  return c;
}

export async function fecharCaixa(operador = 'Secretaria') {
  await esperar();
  const db = lerDb();
  const hoje = hojeIso();
  const c = db.caixas.find((x) => x.data === hoje);
  if (!c || c.status !== 'ABERTO') throw new Error('O caixa de hoje não está aberto.');
  c.totalFechamento = totalCaixa(montarMovimentos(db).filter((m) => m.data === hoje));
  c.status = 'FECHADO';
  c.fechadoPor = operador;
  c.fechadoEm = agoraIso();
  salvarDb(db);
  return c;
}

// Taxa de emissão (ou segunda via) de carteira cobrada no balcão
export async function registrarEmissaoCarteira({ associadoId, forma, valor }, operador = 'Secretaria') {
  await esperar();
  const db = lerDb();
  exigirCaixaAberto(db);
  const a = db.associados.find((x) => x.id === associadoId);
  if (!a) throw new Error('Selecione o sócio.');
  const v = Number(valor);
  if (!(v > 0)) throw new Error('Informe um valor maior que zero.');
  const mov = {
    id: novoId(db, 'x'), data: hojeIso(), tipo: TIPOS_MOVIMENTO.CARTEIRA,
    associadoId, nome: a.nome, matricula: a.matricula, forma: normalizarForma(forma), valor: v, operador,
  };
  db.movimentos.push(mov);
  salvarDb(db);
  return mov;
}

// ---------- Painel financeiro (mensal) ----------
export async function carregarPainel(competencia) {
  await esperar(150);
  const db = lerDb();
  const doMes = montarMovimentos(db).filter((m) => m.data.startsWith(competencia));
  const porId = Object.fromEntries(db.associados.map((a) => [a.id, a]));

  const pagamentos = [
    ...db.mensalidades.filter((m) => m.competencia === competencia).map((m) => ({
      chave: `m-${m.id}`, tipo: TIPOS_MOVIMENTO.MENSALIDADE,
      nome: porId[m.associadoId]?.nome ?? '—', matricula: porId[m.associadoId]?.matricula ?? '—',
      valor: m.valor, status: m.status, data: m.status === 'PAGO' ? m.pagoEm : m.vencimento,
      forma: m.forma ? normalizarForma(m.forma) : '—',
    })),
    // convites e lançamentos avulsos (emissão de carteira) são sempre pagos
    ...doMes.filter((m) => m.tipo !== TIPOS_MOVIMENTO.MENSALIDADE).map((m) => ({
      chave: m.chave, tipo: m.tipo, nome: m.nome, matricula: m.matricula,
      valor: m.valor, status: 'PAGO', data: m.data, forma: m.forma,
    })),
  ].sort((a, b) => b.data.localeCompare(a.data));

  const soma = (lista) => lista.reduce((t, p) => t + p.valor, 0);
  const recebidos = pagamentos.filter((p) => p.status === 'PAGO' && p.forma !== FORMAS_PAGAMENTO.CORTESIA);
  return {
    pagamentos,
    resumo: {
      arrecadado: soma(recebidos),
      inadimplente: soma(pagamentos.filter((p) => p.status === 'PENDENTE')),
      sociosAtivos: db.associados.filter((a) => a.tipo === 'titular' && a.status === 'ATIVO').length,
      convites: db.convites.filter((c) => c.criadoEm.startsWith(competencia)).length,
    },
  };
}

// ---------- Modelo (arte) da carteira ----------
const MODELO_PADRAO = { frente: null, verso: null, corTexto: 'claro' };

export async function obterModeloCarteira() {
  try {
    const bruto = localStorage.getItem(CHAVE_MODELO_CARTEIRA);
    return bruto ? { ...MODELO_PADRAO, ...JSON.parse(bruto) } : { ...MODELO_PADRAO };
  } catch {
    return { ...MODELO_PADRAO };
  }
}

export async function salvarModeloCarteira(modelo) {
  try {
    localStorage.setItem(CHAVE_MODELO_CARTEIRA, JSON.stringify({ ...MODELO_PADRAO, ...modelo }));
  } catch {
    throw new Error('Não foi possível salvar a arte: o armazenamento do navegador está cheio. Tente uma imagem menor.');
  }
}

// ---------- Pix (SIMULADO) ----------
// Este código NÃO é um BR Code válido. Para cobrar de verdade, é preciso
// um provedor de pagamentos (ex.: Efí, Mercado Pago, Asaas) que gere o
// código e avise o sistema por webhook quando o Pix for pago.
export function gerarPix(valor, referencia) {
  const v = valor.toFixed(2);
  return `00020126580014br.gov.bcb.pix0136clubecmc-mock-${referencia}5204000053039865406${v.padStart(6, '0')}5802BR5909CLUBE CMC6007SALVADOR62070503***6304MOCK`;
}