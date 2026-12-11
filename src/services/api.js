// ============================================================
// Camada de dados do Clube CMC.
// TODA leitura/gravação passa por aqui (async/await), então
// trocar localStorage por Supabase ou Node/Express é só
// reescrever o corpo destas funções; as telas não mudam.
// ============================================================
import {
  CHAVE_DB, DIA_VENCIMENTO, SECRETARIA, SENHA_PADRAO_ASSOCIADO,
  VALOR_CONVITE, VALOR_MENSALIDADE, competenciaAtual, criarDadosIniciais, validadePadrao,
} from './mockData';

// ---------- Formatadores ----------
export const formatarMoeda = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarData(iso) {
  if (!iso) return '—';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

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

export function hojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Persistência (localStorage) ----------
const esperar = (ms = 250) => new Promise((r) => setTimeout(r, ms)); // simula latência de rede

function salvarDb(db) {
  try { localStorage.setItem(CHAVE_DB, JSON.stringify(db)); } catch { /* armazenamento cheio/bloqueado */ }
}

function lerDb() {
  try {
    const bruto = localStorage.getItem(CHAVE_DB);
    if (bruto) return JSON.parse(bruto);
  } catch { /* dados corrompidos: recria abaixo */ }
  const db = criarDadosIniciais();
  salvarDb(db);
  return db;
}

const novoId = (db, prefixo) => { db.seq += 1; return `${prefixo}${db.seq}`; };
const soDigitos = (v) => (v || '').replace(/\D/g, '');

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

export async function cadastrarAssociado({ nome, cpf, categoria, matricula, titularId, parentesco }) {
  await esperar();
  const db = lerDb();
  if (nome.trim().split(/\s+/).length < 2) throw new Error('Informe o nome completo.');
  if (soDigitos(cpf).length !== 11) throw new Error('Informe um CPF com 11 dígitos.');
  if (db.associados.some((a) => soDigitos(a.cpf) === soDigitos(cpf))) throw new Error('Já existe um sócio com este CPF.');

  let novo;
  if (categoria === 'Dependente') {
    const titular = db.associados.find((a) => a.id === titularId && a.tipo === 'titular');
    if (!titular) throw new Error('Selecione o titular do dependente.');
    const seqDep = db.associados.filter((a) => a.titularId === titularId).length + 1;
    novo = {
      id: novoId(db, 'a'), nome: nome.trim(), cpf, categoria, tipo: 'dependente', titularId, parentesco,
      matricula: `${titular.matricula}-${String(seqDep).padStart(2, '0')}`,
      status: 'ATIVO', validade: titular.validade,
    };
    db.associados.push(novo);
  } else {
    const titulares = db.associados.filter((a) => a.tipo === 'titular');
    const proxima = Math.max(0, ...titulares.map((a) => parseInt(a.matricula, 10) || 0)) + 1;
    const mat = matricula.trim() || String(proxima).padStart(4, '0');
    if (titulares.some((a) => a.matricula === mat)) throw new Error(`A matrícula ${mat} já está em uso.`);
    novo = {
      id: novoId(db, 'a'), nome: nome.trim(), cpf, matricula: mat, categoria, tipo: 'titular',
      titularId: null, parentesco: null, status: 'ATIVO', validade: validadePadrao(12),
    };
    db.associados.push(novo);
    // Todo titular novo já nasce com a mensalidade do mês pendente
    const comp = competenciaAtual(0);
    db.mensalidades.push({
      id: novoId(db, 'm'), associadoId: novo.id, competencia: comp, valor: VALOR_MENSALIDADE,
      vencimento: `${comp}-${String(DIA_VENCIMENTO).padStart(2, '0')}`,
      status: 'PENDENTE', pagoEm: null, forma: null,
    });
  }
  salvarDb(db);
  return novo;
}

// ---------- Mensalidades ----------
export async function listarMensalidades({ titularId, competencia } = {}) {
  await esperar(120);
  return lerDb().mensalidades
    .filter((m) => (!titularId || m.associadoId === titularId) && (!competencia || m.competencia === competencia))
    .sort((a, b) => b.competencia.localeCompare(a.competencia));
}

// Usada pelo Pix (forma = 'Pix') e pela baixa manual (Dinheiro / Maquininha)
export async function registrarPagamentoMensalidade(id, forma = 'Pix') {
  await esperar();
  const db = lerDb();
  const m = db.mensalidades.find((x) => x.id === id);
  if (!m) throw new Error('Mensalidade não encontrada.');
  if (m.status === 'PAGO') throw new Error('Esta mensalidade já está paga.');
  m.status = 'PAGO';
  m.pagoEm = hojeIso();
  m.forma = forma;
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
  };
  db.convites.push(convite);
  salvarDb(db);
  return convite;
}

// ---------- Painel financeiro ----------
export async function carregarPainel(competencia) {
  await esperar(150);
  const db = lerDb();
  const porId = Object.fromEntries(db.associados.map((a) => [a.id, a]));

  const doMes = db.convites.filter((c) => c.criadoEm.startsWith(competencia));
  const pagamentos = [
    ...db.mensalidades.filter((m) => m.competencia === competencia).map((m) => ({
      chave: `m-${m.id}`, tipo: 'Mensalidade',
      nome: porId[m.associadoId]?.nome ?? '—', matricula: porId[m.associadoId]?.matricula ?? '—',
      valor: m.valor, status: m.status, data: m.status === 'PAGO' ? m.pagoEm : m.vencimento, forma: m.forma || '—',
    })),
    ...doMes.map((c) => ({
      chave: `c-${c.id}`, tipo: 'Convite', nome: c.visitante,
      matricula: porId[c.associadoId]?.matricula ?? '—',
      valor: c.valor, status: c.status, data: c.criadoEm, forma: 'Pix',
    })),
  ].sort((a, b) => b.data.localeCompare(a.data));

  const soma = (lista) => lista.reduce((t, p) => t + p.valor, 0);
  return {
    pagamentos,
    resumo: {
      arrecadado: soma(pagamentos.filter((p) => p.status === 'PAGO')),
      inadimplente: soma(pagamentos.filter((p) => p.status === 'PENDENTE')),
      sociosAtivos: db.associados.filter((a) => a.tipo === 'titular' && a.status === 'ATIVO').length,
      convites: doMes.length,
    },
  };
}

// ---------- Pix (SIMULADO) ----------
// Este código NÃO é um BR Code válido. Para cobrar de verdade, é preciso
// um provedor de pagamentos (ex.: Efí, Mercado Pago, Asaas) que gere o
// código e avise o sistema por webhook quando o Pix for pago.
export function gerarPix(valor, referencia) {
  const v = valor.toFixed(2);
  return `00020126580014br.gov.bcb.pix0136clubecmc-mock-${referencia}5204000053039865406${v.padStart(6, '0')}5802BR5909CLUBE CMC6007SALVADOR62070503***6304MOCK`;
}