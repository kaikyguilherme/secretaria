import { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload, UserPlus, X } from 'lucide-react';
import {
  formatarData, hojeIso, listarFamilia, mascararCep, mascararCpf, mascararTelefone, obterAssociado,
  processarImagem, reativarAssociado, removerDependente, salvarAssociado, validadeDeInput, validadeParaInput,
} from '../../../services/api';
import {
  CARREIRAS, CATEGORIAS, CLASSE_STATUS, ESTADOS_CIVIS, FATORES_RH, PARENTESCOS, POSTOS,
  ROTULO_STATUS, STATUS_SOCIO, TIPOS_SANGUINEOS, fichaVazia,
} from '../../../services/mockData';

const DEP_VAZIO = { nome: '', parentesco: PARENTESCOS[0], dataNascimento: '', tipoSanguineo: '', fatorRh: '', validade: '', foto: '' };

/**
 * Ficha completa do associado, em abas.
 *  id: id do sócio (null = novo)   socios: lista (para escolher o titular de um dependente)
 */
export default function FichaAssociado({ id, socios, operador, onFechar, onAtualizado }) {
  const titulares = socios.filter((s) => s.tipo === 'titular');
  const [aba, setAba] = useState('identificacao');
  const [form, setForm] = useState(null);
  const [salvo, setSalvo] = useState(null); // última versão gravada (para comparar a situação)
  const [deps, setDeps] = useState([]);
  const [novoDep, setNovoDep] = useState(DEP_VAZIO);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const carregarDeps = useCallback(async (titularId) => {
    const familia = await listarFamilia(titularId);
    setDeps(familia.slice(1));
  }, []);

  useEffect(() => {
    let ativo = true;
    (async () => {
      if (id) {
        const a = await obterAssociado(id);
        if (!ativo || !a) return;
        setForm({ ...a });
        setSalvo(a);
        if (a.tipo === 'titular') carregarDeps(a.id);
      } else {
        setForm({ ...fichaVazia(), categoria: CATEGORIAS[0], nome: '', titularId: '', parentesco: PARENTESCOS[0], validade: '' });
      }
    })();
    return () => { ativo = false; };
  }, [id, carregarDeps]);

  if (!form) {
    return (
      <div className="overlay"><div className="modal-box ficha-box"><p className="vazio">Carregando…</p></div></div>
    );
  }

  const existe = Boolean(form.id);
  const ehDep = form.categoria === 'Dependente';
  const set = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  // ----- Ajudantes de campo (devolvem JSX; não são componentes) -----
  const texto = (campo, rotulo, { mascara, input } = {}) => (
    <div className="campo">
      <label htmlFor={`f-${campo}`}>{rotulo}</label>
      <input
        id={`f-${campo}`}
        value={form[campo] || ''}
        onChange={(e) => set(campo, mascara ? mascara(e.target.value) : e.target.value)}
        {...input}
      />
    </div>
  );
  const selecao = (campo, rotulo, opcoes, desabilitado = false) => (
    <div className="campo">
      <label htmlFor={`f-${campo}`}>{rotulo}</label>
      <select id={`f-${campo}`} value={form[campo] || ''} onChange={(e) => set(campo, e.target.value)} disabled={desabilitado}>
        <option value="">Selecione…</option>
        {opcoes.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );

  async function escolherFoto(e, destino) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    try {
      destino(await processarImagem(arquivo, { largura: 240, altura: 320, qualidade: 0.8 })); // recorte 3x4
    } catch (err) {
      setErro(err.message);
    }
  }

  // Preenche o endereço a partir do CEP (precisa de internet; se falhar, digite manualmente)
  async function buscarCep() {
    const d = (form.cep || '').replace(/\D/g, '');
    if (d.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = await r.json();
      if (j.erro) return;
      setForm((f) => ({
        ...f, logradouro: f.logradouro || j.logradouro, bairro: f.bairro || j.bairro,
        cidade: f.cidade || j.localidade, uf: f.uf || j.uf,
      }));
    } catch { /* sem internet: ignora */ }
  }

  async function salvar(e) {
    e.preventDefault();
    setErro(''); setAviso(''); setOcupado(true);
    try {
      const criando = !form.id;
      const r = await salvarAssociado(form, operador);
      setForm({ ...r });
      setSalvo(r);
      if (r.tipo === 'titular') await carregarDeps(r.id);
      setAviso(criando ? `Cadastro criado com a matrícula #${r.matricula}. Agora as abas Situação e Dependentes estão liberadas.` : 'Ficha atualizada.');
      onAtualizado();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  // ----- Aba Situação -----
  function mudarStatus(v) {
    setForm((f) => (v === salvo.status
      ? { ...f, status: v, statusMotivo: salvo.statusMotivo, statusData: salvo.statusData }
      : { ...f, status: v, statusMotivo: '', statusData: hojeIso() }));
  }

  async function reativar() {
    setErro(''); setAviso(''); setOcupado(true);
    try {
      const r = await reativarAssociado(form.id, operador);
      setSalvo(r);
      setForm((f) => ({ ...f, status: r.status, statusMotivo: r.statusMotivo, statusData: r.statusData, historico: r.historico }));
      setAviso('Associado reativado.');
      onAtualizado();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  // ----- Aba Dependentes -----
  async function adicionarDep(e) {
    e.preventDefault();
    setErro(''); setAviso(''); setOcupado(true);
    try {
      await salvarAssociado({
        categoria: 'Dependente', titularId: form.id, nome: novoDep.nome, parentesco: novoDep.parentesco,
        dataNascimento: novoDep.dataNascimento, tipoSanguineo: novoDep.tipoSanguineo, fatorRh: novoDep.fatorRh,
        validade: validadeDeInput(novoDep.validade), foto: novoDep.foto,
      }, operador);
      setNovoDep(DEP_VAZIO);
      await carregarDeps(form.id);
      setAviso('Dependente adicionado.');
      onAtualizado();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function removerDep(dep) {
    if (!window.confirm(`Remover o dependente ${dep.nome}?`)) return;
    setErro(''); setAviso('');
    try {
      await removerDependente(dep.id);
      await carregarDeps(form.id);
      onAtualizado();
    } catch (err) {
      setErro(err.message);
    }
  }

  const opcoesCategoria = !existe ? CATEGORIAS : ehDep ? ['Dependente'] : CATEGORIAS.filter((c) => c !== 'Dependente');
  const abas = [
    { id: 'identificacao', rotulo: 'Identificação' },
    { id: 'contato', rotulo: 'Endereço e contato' },
    { id: 'situacao', rotulo: 'Situação e histórico', bloqueada: !existe },
    ...(ehDep ? [] : [{ id: 'dependentes', rotulo: 'Dependentes', bloqueada: !existe }]),
  ];
  const statusAlterado = salvo && form.status !== salvo.status;

  return (
    <div className="overlay" onClick={() => !ocupado && onFechar()}>
      <form className="modal-box ficha-box" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
        <div className="ficha-cab">
          <div>
            <h2>{existe ? form.nome : 'Novo associado'}</h2>
            {existe && <p className="suave">#{form.matricula} · {form.categoria}</p>}
          </div>
          <button type="button" className="ficha-fechar" onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </div>

        <div className="ficha-abas" role="tablist">
          {abas.map((a) => (
            <button
              key={a.id} type="button" role="tab" disabled={a.bloqueada}
              className={`ficha-aba${aba === a.id ? ' ativa' : ''}`} onClick={() => setAba(a.id)}
            >
              {a.rotulo}
            </button>
          ))}
        </div>

        {/* ===== Aba 1: Identificação ===== */}
        {aba === 'identificacao' && (
          <>
            <div className="ficha-topo">
              <div className="ficha-foto">{form.foto ? <img src={form.foto} alt="Foto 3x4" /> : <span>3x4</span>}</div>
              <div className="ficha-foto-acoes">
                <label className="btn btn-secundario btn-pequeno">
                  <Upload size={14} /> Enviar foto
                  <input type="file" accept="image/*" hidden onChange={(e) => escolherFoto(e, (u) => set('foto', u))} />
                </label>
                {form.foto && (
                  <button type="button" className="btn btn-secundario btn-pequeno" onClick={() => set('foto', '')}>
                    <Trash2 size={14} /> Remover
                  </button>
                )}
                <small className="suave">A foto é recortada no formato 3x4.</small>
              </div>
            </div>

            <div className="ficha-grid">
              {existe && ehDep
                ? (
                  <div className="campo"><label>Matrícula</label><input value={form.matricula} disabled /></div>
                )
                : texto('matricula', 'Matrícula (vazio = automática)', { input: { placeholder: 'Automática' } })}
              {texto('nome', 'Nome completo')}
              {selecao('categoria', 'Categoria / Vínculo', opcoesCategoria, existe && ehDep)}

              {ehDep && (
                <>
                  <div className="campo">
                    <label htmlFor="f-titular">Titular responsável</label>
                    <select id="f-titular" value={form.titularId || ''} onChange={(e) => set('titularId', e.target.value)}>
                      <option value="">Selecione…</option>
                      {titulares.map((t) => <option key={t.id} value={t.id}>{t.nome} (#{t.matricula})</option>)}
                    </select>
                  </div>
                  {selecao('parentesco', 'Parentesco', PARENTESCOS)}
                </>
              )}

              {!ehDep && (
                <>
                  <div className="campo">
                    <label htmlFor="f-posto">Posto / Graduação</label>
                    <input id="f-posto" list="lista-postos" value={form.postoGraduacao || ''} onChange={(e) => set('postoGraduacao', e.target.value)} placeholder="Ex.: Subtenente, Civil" />
                    <datalist id="lista-postos">{POSTOS.map((p) => <option key={p} value={p} />)}</datalist>
                  </div>
                  {selecao('carreira', 'Carreira ou Temporário', CARREIRAS)}
                  {texto('om', 'OM / Local de trabalho')}
                </>
              )}

              {texto('cpf', ehDep ? 'CPF (opcional)' : 'CPF', { mascara: mascararCpf, input: { inputMode: 'numeric', placeholder: '000.000.000-00' } })}
              {texto('rg', 'RG')}
              {texto('orgaoExpedidor', 'Órgão expedidor')}
              {texto('dataNascimento', 'Data de nascimento', { input: { type: 'date' } })}
              {texto('naturalidade', 'Naturalidade')}
              {selecao('estadoCivil', 'Estado civil', ESTADOS_CIVIS)}
              {selecao('tipoSanguineo', 'Tipo sanguíneo', TIPOS_SANGUINEOS)}
              {selecao('fatorRh', 'Fator RH', FATORES_RH)}
              <div className="campo">
                <label htmlFor="f-validade">Validade da carteira</label>
                <input id="f-validade" type="month" value={validadeParaInput(form.validade)} onChange={(e) => set('validade', validadeDeInput(e.target.value))} />
              </div>
            </div>
          </>
        )}

        {/* ===== Aba 2: Endereço e contato ===== */}
        {aba === 'contato' && (
          <div className="ficha-grid">
            {texto('cep', 'CEP', { mascara: mascararCep, input: { inputMode: 'numeric', placeholder: '00000-000', onBlur: buscarCep } })}
            {texto('logradouro', 'Logradouro')}
            {texto('numero', 'Número')}
            {texto('bairro', 'Bairro')}
            {texto('cidade', 'Cidade')}
            {texto('uf', 'UF', { mascara: (v) => v.toUpperCase().slice(0, 2), input: { maxLength: 2 } })}
            {texto('telefone', 'Telefone / WhatsApp', { mascara: mascararTelefone, input: { inputMode: 'tel', placeholder: '(71) 99999-9999' } })}
            {texto('email', 'E-mail', { input: { type: 'email' } })}
          </div>
        )}

        {/* ===== Aba 3: Situação e histórico ===== */}
        {aba === 'situacao' && salvo && (
          <>
            <div className="ficha-status">
              <span className={`badge ${CLASSE_STATUS[salvo.status]}`}>{ROTULO_STATUS[salvo.status].toUpperCase()}</span>
              <span className="suave">
                {salvo.statusData ? `desde ${formatarData(salvo.statusData)}` : 'situação inicial'}
                {salvo.statusMotivo ? ` · ${salvo.statusMotivo}` : ''}
              </span>
            </div>

            <div className="ficha-grid">
              <div className="campo">
                <label htmlFor="f-status">Situação</label>
                <select id="f-status" value={form.status} onChange={(e) => mudarStatus(e.target.value)}>
                  {STATUS_SOCIO.map((s) => <option key={s} value={s}>{ROTULO_STATUS[s]}</option>)}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="f-motivo">Motivo{statusAlterado && form.status !== 'ATIVO' ? ' (obrigatório)' : ''}</label>
                <input id="f-motivo" value={form.statusMotivo || ''} onChange={(e) => set('statusMotivo', e.target.value)} disabled={!statusAlterado} />
              </div>
              <div className="campo">
                <label htmlFor="f-data">Data da alteração</label>
                <input id="f-data" type="date" value={form.statusData || ''} onChange={(e) => set('statusData', e.target.value)} disabled={!statusAlterado} />
              </div>
            </div>
            {statusAlterado && <p className="suave" style={{ marginBottom: 12 }}>Clique em “Salvar ficha” para gravar a mudança de situação.</p>}

            {['AFASTADO', 'TRANSFERIDO'].includes(salvo.status) && (
              <button type="button" className="btn btn-destaque" onClick={reativar} disabled={ocupado}>Reativar Associado</button>
            )}

            <h3 className="ficha-sub">Histórico de situação</h3>
            {(salvo.historico || []).length === 0 && <p className="vazio">Nenhuma alteração registrada.</p>}
            <ul className="ficha-historico">
              {(salvo.historico || []).map((h, i) => (
                <li key={`${h.data}-${i}`}>
                  <strong>{formatarData(h.data)}</strong> · {ROTULO_STATUS[h.de] || h.de} → {ROTULO_STATUS[h.para] || h.para}
                  <div className="suave">{h.motivo} · por {h.operador}</div>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* ===== Aba 4: Dependentes vinculados ===== */}
        {aba === 'dependentes' && existe && !ehDep && (
          <>
            <h3 className="ficha-sub" style={{ marginTop: 0 }}>Dependentes de {form.nome}</h3>
            {deps.length === 0 && <p className="vazio">Nenhum dependente cadastrado.</p>}
            <ul className="ficha-lista">
              {deps.map((d) => (
                <li key={d.id}>
                  <span className="ficha-mini-foto">{d.foto ? <img src={d.foto} alt="" /> : d.nome.charAt(0)}</span>
                  <div className="ficha-lista-info">
                    <strong>{d.nome}</strong>
                    <small>{d.parentesco} · #{d.matricula} · validade {d.validade}{d.tipoSanguineo ? ` · ${d.tipoSanguineo}${d.fatorRh || ''}` : ''}</small>
                  </div>
                  <button type="button" className="btn btn-secundario btn-pequeno" onClick={() => removerDep(d)}>
                    <Trash2 size={14} /> Remover
                  </button>
                </li>
              ))}
            </ul>

            <h3 className="ficha-sub">Adicionar dependente</h3>
            <div className="ficha-grid">
              <div className="campo">
                <label htmlFor="d-nome">Nome completo</label>
                <input id="d-nome" value={novoDep.nome} onChange={(e) => setNovoDep((d) => ({ ...d, nome: e.target.value }))} />
              </div>
              <div className="campo">
                <label htmlFor="d-par">Parentesco</label>
                <select id="d-par" value={novoDep.parentesco} onChange={(e) => setNovoDep((d) => ({ ...d, parentesco: e.target.value }))}>
                  {PARENTESCOS.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="d-nasc">Data de nascimento</label>
                <input id="d-nasc" type="date" value={novoDep.dataNascimento} onChange={(e) => setNovoDep((d) => ({ ...d, dataNascimento: e.target.value }))} />
              </div>
              <div className="campo">
                <label htmlFor="d-tipo">Tipo sanguíneo</label>
                <select id="d-tipo" value={novoDep.tipoSanguineo} onChange={(e) => setNovoDep((d) => ({ ...d, tipoSanguineo: e.target.value }))}>
                  <option value="">—</option>
                  {TIPOS_SANGUINEOS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="d-rh">Fator RH</label>
                <select id="d-rh" value={novoDep.fatorRh} onChange={(e) => setNovoDep((d) => ({ ...d, fatorRh: e.target.value }))}>
                  <option value="">—</option>
                  {FATORES_RH.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="d-val">Validade (vazio = mesma do titular)</label>
                <input id="d-val" type="month" value={novoDep.validade} onChange={(e) => setNovoDep((d) => ({ ...d, validade: e.target.value }))} />
              </div>
            </div>
            <div className="ficha-foto-acoes" style={{ marginBottom: 14 }}>
              {novoDep.foto && <span className="ficha-mini-foto"><img src={novoDep.foto} alt="" /></span>}
              <label className="btn btn-secundario btn-pequeno">
                <Upload size={14} /> {novoDep.foto ? 'Trocar foto' : 'Foto 3x4'}
                <input type="file" accept="image/*" hidden onChange={(e) => escolherFoto(e, (u) => setNovoDep((d) => ({ ...d, foto: u })))} />
              </label>
            </div>
            <button type="button" className="btn btn-primario" onClick={adicionarDep} disabled={ocupado}>
              <UserPlus size={18} /> Adicionar dependente
            </button>
          </>
        )}

        {erro && <div className="msg-erro" style={{ marginTop: 14 }}>{erro}</div>}
        {aviso && <div className="msg-ok" style={{ marginTop: 14 }}>{aviso}</div>}

        <div className="ficha-rodape">
          <button type="button" className="btn btn-secundario" onClick={onFechar} disabled={ocupado}>Fechar</button>
          <button className="btn btn-primario" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar ficha'}</button>
        </div>
      </form>
    </div>
  );
}