// ============================================================
// Dados iniciais e constantes do sistema (modo demonstração).
// Quando houver banco real, este arquivo deixa de ser usado.
// ============================================================

export const CHAVE_DB = 'clubecmc_db_v1';
export const CHAVE_MODELO_CARTEIRA = 'clubecmc_modelo_carteira_v1';
export const VALOR_MENSALIDADE = 120;
export const VALOR_CONVITE = 35;
export const VALOR_EMISSAO_CARTEIRA = 20; // valor sugerido (a secretaria pode alterar no lançamento)
export const DIA_VENCIMENTO = 10;

// true  = pagamentos de balcão (baixa manual, emissão de carteira) só com o caixa do dia ABERTO
// false = não exige caixa aberto
export const EXIGIR_CAIXA_ABERTO = true;

// Troque pelo WhatsApp real da secretaria (formato: 55 + DDD + número)
export const SUPORTE_WHATSAPP = '5571900000000';

// Acesso de demonstração (REMOVER quando houver autenticação real)
export const SECRETARIA = { id: 'sec1', nome: 'Secretaria CMC', usuario: 'secretaria', senha: 'admin123' };
export const SENHA_PADRAO_ASSOCIADO = '1234';

export const CATEGORIAS = [
  'Militar da Ativa',
  'Militar da Reserva',
  'Dependente',
  'Marinha / Aeronáutica',
  'Polícia Militar / Bombeiros',
  'Sócio Conveniado',
];

// Sugestões para o campo Posto/Graduação (o campo aceita qualquer texto)
export const POSTOS = [
  'General', 'Coronel', 'Tenente-Coronel', 'Major', 'Capitão', '1º Tenente', '2º Tenente',
  'Aspirante a Oficial', 'Subtenente', '1º Sargento', '2º Sargento', '3º Sargento',
  'Cabo', 'Soldado', 'Capitão de Mar e Guerra', 'Capitão de Fragata', 'Capitão de Corveta',
  'Capitão-Tenente', 'Major PM', 'Capitão PM', 'Tenente PM', 'Sargento PM', 'Soldado PM', 'Civil',
];

export const CARREIRAS = ['Carreira', 'Temporário'];
export const ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Separado(a)', 'Viúvo(a)'];
export const TIPOS_SANGUINEOS = ['A', 'B', 'AB', 'O'];
export const FATORES_RH = ['+', '-'];
export const PARENTESCOS = ['Cônjuge', 'Filho(a)', 'Pai', 'Mãe', 'Outro'];

export const STATUS_SOCIO = ['ATIVO', 'AFASTADO', 'TRANSFERIDO', 'INATIVO'];
export const ROTULO_STATUS = { ATIVO: 'Ativo', AFASTADO: 'Afastado', TRANSFERIDO: 'Transferido', INATIVO: 'Inativo' };
export const CLASSE_STATUS = {
  ATIVO: 'badge-ok', AFASTADO: 'badge-pendente', TRANSFERIDO: 'badge-neutro', INATIVO: 'badge-neutro',
};

export const FORMAS_PAGAMENTO = {
  PIX: 'Pix App',
  DINHEIRO: 'Dinheiro Balcão',
  CARTAO: 'Cartão Maquininha',
  CORTESIA: 'Cortesia',
};
// Nomes antigos gravados antes desta versão (convertidos automaticamente)
export const FORMAS_LEGADAS = { Pix: 'Pix App', Dinheiro: 'Dinheiro Balcão', Maquininha: 'Cartão Maquininha' };

export const TIPOS_MOVIMENTO = {
  MENSALIDADE: 'Mensalidade / Taxa de Manutenção',
  CONVITE: 'Convite',
  CARTEIRA: 'Emissão de Carteira',
};

// Campos da ficha do associado (valores iniciais)
export const fichaVazia = () => ({
  cpf: '', matricula: '',
  foto: '', postoGraduacao: '', carreira: '', om: '', rg: '', orgaoExpedidor: '',
  dataNascimento: '', naturalidade: '', estadoCivil: '', tipoSanguineo: '', fatorRh: '',
  cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '', telefone: '', email: '',
  status: 'ATIVO', statusMotivo: '', statusData: '', historico: [],
});

// Competência no formato "AAAA-MM", com deslocamento em meses (0 = mês atual)
export function competenciaAtual(deslocamento = 0) {
  const d = new Date();
  const ref = new Date(d.getFullYear(), d.getMonth() + deslocamento, 1);
  return `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, '0')}`;
}

// Validade da carteira no formato "MM/AAAA"
export function validadePadrao(meses = 12) {
  const d = new Date();
  const ref = new Date(d.getFullYear(), d.getMonth() + meses, 1);
  return `${String(ref.getMonth() + 1).padStart(2, '0')}/${ref.getFullYear()}`;
}

export function criarDadosIniciais() {
  const validade = validadePadrao(12);

  const titular = (id, nome, cpf, matricula, categoria, extra = {}) => ({
    ...fichaVazia(), id, nome, cpf, matricula, categoria,
    tipo: 'titular', titularId: null, parentesco: null, validade, ...extra,
  });
  const dependente = (id, nome, cpf, titularId, matricula, parentesco, extra = {}) => ({
    ...fichaVazia(), id, nome, cpf, matricula, categoria: 'Dependente',
    tipo: 'dependente', titularId, parentesco, validade, ...extra,
  });

  const associados = [
    titular('a1', 'Sgt Carlos Eduardo Lima', '111.222.333-44', '0142', 'Militar da Ativa', {
      postoGraduacao: '2º Sargento', carreira: 'Carreira', om: 'Quartel de Amaralina',
      rg: '12.345.678-9', orgaoExpedidor: 'Exército', dataNascimento: '1985-04-12',
      naturalidade: 'Salvador/BA', estadoCivil: 'Casado(a)', tipoSanguineo: 'O', fatorRh: '+',
      cidade: 'Salvador', uf: 'BA', telefone: '(71) 99999-0001',
    }),
    titular('a2', 'Cap Mariana Souza Andrade', '222.333.444-55', '0143', 'Militar da Ativa', {
      postoGraduacao: 'Capitão', carreira: 'Carreira', tipoSanguineo: 'A', fatorRh: '+',
    }),
    titular('a3', 'Cel Roberto Alves Pereira', '333.444.555-66', '0087', 'Militar da Reserva', {
      postoGraduacao: 'Coronel', carreira: 'Carreira', tipoSanguineo: 'B', fatorRh: '-',
    }),
    titular('a4', 'ST Antônio Carlos Ribeiro', '444.555.666-77', '0201', 'Militar da Reserva', {
      postoGraduacao: 'Subtenente', carreira: 'Carreira', tipoSanguineo: 'AB', fatorRh: '+',
    }),
    titular('a5', 'CC Fernanda Oliveira Santos', '555.666.777-88', '0310', 'Marinha / Aeronáutica', {
      postoGraduacao: 'Capitão de Corveta', carreira: 'Carreira', tipoSanguineo: 'O', fatorRh: '-',
    }),
    titular('a6', 'Maj PM Ricardo Nunes Barbosa', '666.777.888-99', '0412', 'Polícia Militar / Bombeiros', {
      postoGraduacao: 'Major PM', carreira: 'Carreira',
    }),
    titular('a7', 'João Paulo Menezes', '777.888.999-00', '0555', 'Sócio Conveniado', { postoGraduacao: 'Civil' }),
    titular('a8', 'Ten Bruno Carvalho Dias', '888.999.000-11', '0150', 'Militar da Ativa', {
      postoGraduacao: '1º Tenente', carreira: 'Temporário',
    }),
    dependente('a9', 'Helena Lima', '999.000.111-22', 'a1', '0142-01', 'Cônjuge', { tipoSanguineo: 'A', fatorRh: '+' }),
    dependente('a10', 'Pedro Lima', '000.111.222-33', 'a1', '0142-02', 'Filho(a)', { tipoSanguineo: 'O', fatorRh: '+' }),
    dependente('a11', 'Marta Pereira', '121.212.121-21', 'a3', '0087-01', 'Cônjuge'),
    dependente('a12', 'Lucas Santos', '131.313.131-31', 'a5', '0310-01', 'Filho(a)'),
  ];

  // Últimos 3 meses pagos + mês atual (pendente para alguns titulares)
  const mensalidades = [];
  let n = 0;
  associados.filter((a) => a.tipo === 'titular').forEach((t) => {
    for (let desloc = -3; desloc <= 0; desloc++) {
      const comp = competenciaAtual(desloc);
      const pendente = desloc === 0 && ['a1', 'a4', 'a6', 'a7'].includes(t.id);
      n += 1;
      const balcao = n % 3 === 0;
      mensalidades.push({
        id: `m${n}`, associadoId: t.id, competencia: comp, valor: VALOR_MENSALIDADE,
        vencimento: `${comp}-${String(DIA_VENCIMENTO).padStart(2, '0')}`,
        status: pendente ? 'PENDENTE' : 'PAGO',
        pagoEm: pendente ? null : `${comp}-05`,
        forma: pendente ? null : balcao ? FORMAS_PAGAMENTO.DINHEIRO : FORMAS_PAGAMENTO.PIX,
        operador: pendente ? null : balcao ? 'Secretaria CMC' : 'App do sócio',
      });
    }
  });

  const hoje = competenciaAtual(0);
  const ant = competenciaAtual(-1);
  const convite = (id, assoc, visitante, cpf, comp, codigo) => ({
    id, associadoId: assoc, visitante, cpf, dataVisita: `${comp}-28`,
    valor: VALOR_CONVITE, status: 'PAGO', criadoEm: `${comp}-02`, codigo,
    forma: FORMAS_PAGAMENTO.PIX, operador: 'App do sócio',
  });
  const convites = [
    convite('c1', 'a1', 'Marcos Vinícius Teixeira', '212.323.434-45', hoje, 'CV-0001'),
    convite('c2', 'a2', 'Patrícia Gomes Rocha', '313.424.535-56', hoje, 'CV-0002'),
    convite('c3', 'a3', 'Eduardo Faria Lopes', '414.525.636-67', ant, 'CV-0003'),
  ];

  // seq começa em 100 para os ids novos nunca colidirem com os do seed
  return { associados, mensalidades, convites, movimentos: [], caixas: [], seq: 100 };
}