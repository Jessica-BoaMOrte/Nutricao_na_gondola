/* Portal do Time Sonda (no servidor, o perfil interno continua se chamando "supermercado")
   Os dados deste portal (fornecedores e lojas da rede), o perfil e os hortifrútis cadastrados ficam em JSON no servidor (servidor/app.py). */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $id = id => document.getElementById(id);
const AVATAR_PADRAO = '../assets/img/usuarios/avatar-fornecedor.svg';

let usuario = { nome: 'Time Sonda', email: '' };

const horarioVazio = () => ({ semana: { aberto: true, abre: '', fecha: '' }, sabado: { aberto: true, abre: '', fecha: '' }, domingo: { aberto: true, abre: '', fecha: '' } });
const DIAS_HORARIO = [['semana', 'Segunda a sexta', 'Seg–Sex'], ['sabado', 'Sábado', 'Sáb'], ['domingo', 'Domingo e feriados', 'Dom/feriados']];

let appData = {
    fornecedores: [
        { id: 1, nome: "Agrovale Alimentos", cnpj: "12.345.678/0001-95", segmento: "Hortifrúti" },
        { id: 2, nome: "Laticínios Sul-Minas", cnpj: "11.222.333/0001-81", segmento: "Laticínios" }
    ],
    lojas: [],
    promocoes: []
};

// Só na demonstração (GitHub, sem servidor): lojas de exemplo para a página não ficar vazia. Não são dados reais.
const LOJAS_EXEMPLO = [
    { id: 1, nome: 'Loja de exemplo — São Paulo', cep: '05422-001', logradouro: 'Av. Rebouças, 2400', bairro: '', cidade: 'São Paulo', uf: 'SP', pais: 'Brasil',
      horario: { semana: { aberto: true, abre: '07:00', fecha: '22:00' }, sabado: { aberto: true, abre: '07:00', fecha: '22:00' }, domingo: { aberto: true, abre: '08:00', fecha: '20:00' } } },
    { id: 2, nome: 'Loja de exemplo — Campinas', cep: '13060-002', logradouro: 'Rua Regente Feijó, 45', bairro: '', cidade: 'Campinas', uf: 'SP', pais: 'Brasil',
      horario: { semana: { aberto: true, abre: '08:00', fecha: '21:00' }, sabado: { aberto: true, abre: '08:00', fecha: '21:00' }, domingo: { aberto: false, abre: '', fecha: '' } } }
];

// Dados salvos por versões anteriores: "locais" (centros logísticos) viram "lojas"; auditoria de gôndolas e token foram removidos.
function normalizarDados(d) {
    const n = { fornecedores: Array.isArray(d.fornecedores) ? d.fornecedores : [], lojas: Array.isArray(d.lojas) ? d.lojas : [], promocoes: Array.isArray(d.promocoes) ? d.promocoes : [] };
    if (!n.lojas.length && Array.isArray(d.locais)) {
        n.lojas = d.locais.map(l => ({ id: l.id, nome: l.nome || l.hub || 'Loja', cep: l.cep, logradouro: l.logradouro || '', bairro: l.bairro || '',
            cidade: l.cidade || '', uf: l.uf || '', pais: 'Brasil', horario: horarioVazio() }));
    }
    return n;
}

// Grava no servidor (JSON) só quando algo mudou
let ultimoSalvo = null, aguardando = null;
function salvarDados() {
    const atual = JSON.stringify(appData);
    if (atual === ultimoSalvo) return;
    ultimoSalvo = atual;
    clearTimeout(aguardando);
    aguardando = setTimeout(() => NGApi.salvarSupermercado(appData).catch(e => console.warn('Não foi possível salvar no servidor:', e.message)), 300);
}

let currentModalContext = "";
let currentEditingId = null;

function resumoHorario(h) {
    if (!h) return '<span class="perfil-vazio">Não informado</span>';
    return DIAS_HORARIO.map(([chave, , curto]) => {
        const d = h[chave];
        if (!d) return '';
        if (d.aberto === false) return `<div class="horario-resumo"><strong>${curto}:</strong> Fechado</div>`;
        if (!d.abre || !d.fecha) return `<div class="horario-resumo"><strong>${curto}:</strong> <span class="perfil-vazio">não informado</span></div>`;
        return `<div class="horario-resumo"><strong>${curto}:</strong> ${esc(d.abre)} às ${esc(d.fecha)}</div>`;
    }).join('');
}

// Dicionário Transacional de Telas (Views)
const views = {
    perfil: () => {
        const foto = usuario.foto ? NGApi.asset(usuario.foto, '../') : AVATAR_PADRAO;
        const desde = usuario.criadoEm ? new Date(usuario.criadoEm).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : '';
        const linha = (icone, rotulo, valor) => `<li><i class="fa-solid ${icone}" aria-hidden="true"></i><span><small>${rotulo}</small>${valor ? esc(valor) : '<em class="perfil-vazio">Não informado</em>'}</span></li>`;
        return `
        <div class="workspace-card perfil-pagina">
            <div class="perfil-capa" aria-hidden="true"></div>
            <div class="perfil-topo">
                <div class="perfil-avatar-box">
                    <img id="perfil_foto" class="perfil-avatar" src="${esc(foto)}" alt="Foto de perfil de ${esc(usuario.nome)}" onerror="this.onerror=null;this.src='${AVATAR_PADRAO}'">
                    <button type="button" class="perfil-foto-btn" onclick="$id('perfil_foto_input').click()" aria-label="Alterar foto de perfil" title="Alterar foto"><i class="fa-solid fa-camera" aria-hidden="true"></i></button>
                    <input type="file" id="perfil_foto_input" accept="image/jpeg,image/png,image/webp" hidden onchange="escolherFotoPerfil(event)">
                </div>
                <div class="perfil-id">
                    <h1 class="welcome-title">${esc(usuario.nome)}</h1>
                    <p class="perfil-cargo">${esc([usuario.cargo, usuario.setor].filter(Boolean).join(' · ') || 'Adicione seu cargo e setor')}</p>
                    <span class="chip">Time Sonda</span>
                </div>
                <div class="perfil-acoes">
                    <button class="btn-prime" onclick="openModal('editPerfil')"><i class="fa-solid fa-pen" aria-hidden="true"></i> Editar perfil</button>
                    <button class="btn-secondary" onclick="openModal('alterarSenha')"><i class="fa-solid fa-key" aria-hidden="true"></i> Alterar senha</button>
                    ${usuario.foto ? '<button class="btn-secondary" onclick="removerFotoPerfil()">Remover foto</button>' : ''}
                </div>
            </div>
            <p class="hf-msg" id="perfil_msg" role="status" aria-live="polite"></p>

            <div class="perfil-stats">
                <div class="perfil-stat"><strong>${appData.fornecedores.length}</strong><span>Fornecedores cadastrados</span></div>
                <div class="perfil-stat"><strong>${appData.lojas.length}</strong><span>Lojas na rede</span></div>
                <div class="perfil-stat"><strong>${itensHF.length}</strong><span>Alimentos cadastrados por você</span></div>
            </div>

            <div class="perfil-grid">
                <section class="form-box-inline">
                    <h3 class="form-box-title"><i class="fa-regular fa-address-card text-green" aria-hidden="true"></i> Sobre</h3>
                    <p class="perfil-sobre">${usuario.sobre ? esc(usuario.sobre) : '<em class="perfil-vazio">Conte um pouco sobre você e seu trabalho no Time Sonda. Clique em “Editar perfil”.</em>'}</p>
                </section>
                <section class="form-box-inline">
                    <h3 class="form-box-title"><i class="fa-solid fa-circle-info text-green" aria-hidden="true"></i> Informações</h3>
                    <ul class="perfil-lista">
                        ${linha('fa-envelope', 'E-mail (seu login)', usuario.email)}
                        ${linha('fa-phone', 'Telefone', usuario.telefone)}
                        ${linha('fa-briefcase', 'Cargo', usuario.cargo)}
                        ${linha('fa-store', 'Setor / loja', usuario.setor)}
                        ${linha('fa-calendar-days', 'No Time Sonda desde', desde)}
                    </ul>
                </section>
            </div>
        </div>
    `;
    },
    fornecedor: () => `
        <div class="workspace-card">
            <h1 class="welcome-title">Fornecedores</h1>
            <p class="welcome-subtitle">Compilado dos fornecedores do mercado, para consulta e controle da equipe Sonda.</p>
            <div class="barra-acoes"><button class="btn-prime" onclick="openModal('addFornecedor')"><i class="fa-solid fa-plus" aria-hidden="true"></i> Adicionar fornecedor</button></div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Empresa Parceira</th>
                        <th>CNPJ</th>
                        <th>Segmento</th>
                        <th class="ta-right">Ações de Edição</th>
                    </tr>
                </thead>
                <tbody>
                    ${appData.fornecedores.map(f => `
                        <tr>
                            <td><strong>${esc(f.nome)}</strong></td>
                            <td>${esc(f.cnpj)}</td>
                            <td>${esc(f.segmento)}</td>
                            <td class="ta-right">
                                <button class="btn-table-action btn-edit" onclick="openModal('editFornecedor', ${f.id})"><i class="fa-solid fa-pen-to-square"></i> Editar</button>
                                <button class="btn-table-action btn-delete" onclick="deleteItem('fornecedores', ${f.id}, 'fornecedor')" aria-label="Excluir fornecedor"><i class="fa-solid fa-trash"></i></button>
                            </td>
                        </tr>
                    `).join('') || '<tr><td colspan="4"><span class="perfil-vazio">Nenhum fornecedor cadastrado ainda. Clique em “Adicionar fornecedor”.</span></td></tr>'}
                </tbody>
            </table>
        </div>
    `,
    rede: () => {
        const cidades = new Set(appData.lojas.filter(l => l.cidade && l.uf).map(l => l.cidade + '/' + l.uf)).size;
        return `
        <div class="workspace-card">
            <h1 class="welcome-title">Rede Sonda</h1>
            <p class="welcome-subtitle">Lojas da rede Sonda Supermercados, com localização e horário de funcionamento.</p>

            <div class="geo-grid">
                <div class="geo-summary">
                    <h4 class="geo-summary-title"><i class="fa-solid fa-map-pin text-green"></i> Resumo da rede</h4>
                    <p class="geo-summary-text">A rede tem <strong>${appData.lojas.length} ${appData.lojas.length === 1 ? 'loja cadastrada' : 'lojas cadastradas'}</strong>${cidades ? ` em <strong>${cidades} ${cidades === 1 ? 'cidade' : 'cidades'}</strong>` : ''}.</p>
                    <button class="btn-prime geo-btn" onclick="openModal('addLoja')"><i class="fa-solid fa-plus" aria-hidden="true"></i> Adicionar loja</button>
                </div>

                <div>
                    <table class="data-table mt-0">
                        <thead>
                            <tr>
                                <th>Loja</th>
                                <th>Endereço</th>
                                <th>Horário de funcionamento</th>
                                <th class="ta-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${appData.lojas.map(l => `
                                <tr>
                                    <td><strong>${esc(l.nome)}</strong></td>
                                    <td>${esc(l.logradouro)}${l.bairro ? ' — ' + esc(l.bairro) : ''}<br><small class="text-muted-sm">${l.cidade ? esc(l.cidade) + ' / ' + esc(l.uf) + ' · ' : ''}<code class="code-chip-sm">${esc(l.cep)}</code></small></td>
                                    <td>${resumoHorario(l.horario)}</td>
                                    <td class="ta-right">
                                        <button class="btn-table-action btn-edit" onclick="openModal('editLoja', ${l.id})"><i class="fa-solid fa-pen-to-square"></i> Editar</button>
                                        <button class="btn-table-action btn-delete" onclick="deleteItem('lojas', ${l.id}, 'rede')" aria-label="Excluir loja"><i class="fa-solid fa-trash"></i></button>
                                    </td>
                                </tr>
                            `).join('') || '<tr><td colspan="4"><span class="perfil-vazio">Nenhuma loja cadastrada ainda. Clique em “Adicionar loja”.</span></td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    },
    relatorios: () => `
        <div class="workspace-card">
            <h1 class="welcome-title">Área do painel de Relatórios & Analytics</h1>
            <p class="welcome-subtitle">Exportação de relatórios consolidados em formato PDF e planilhas BI.</p>
            
            <div class="upload-zone">
                <i class="fa-solid fa-cloud-arrow-up upload-icon"></i>
                <h3 class="upload-title">Enviar base de dados para consolidação</h3>
                <p class="upload-desc">Arraste planilhas .xlsx ou clique no botão abaixo para selecionar arquivos corporativos.</p>
                <input type="file" id="file_upload" onchange="simulateUpload()" hidden>
                <button class="btn-prime" onclick="document.getElementById('file_upload').click()"><i class="fa-solid fa-file-import"></i> Enviar Arquivos</button>
            </div>
        </div>
    `
};

// --- MANIPULAÇÃO DA NAVEGAÇÃO SPA ---
function switchView(viewKey) {
    salvarDados();
    document.querySelectorAll('.menu-item-btn').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById(`menu-${viewKey}`);
    if (activeBtn) activeBtn.classList.add('active');
    
    document.getElementById('mainViewport').innerHTML = views[viewKey]();
}

// --- FORMULÁRIOS DOS MODAIS ---
function blocoHorario(chave, rotulo, h) {
    h = h || { aberto: true, abre: '', fecha: '' };
    return `<fieldset class="horario-linha">
        <legend>${rotulo}</legend>
        <label class="horario-aberto"><input type="checkbox" id="h_${chave}_aberto" ${h.aberto === false ? '' : 'checked'}> Aberto</label>
        <label>Abre<input type="time" id="h_${chave}_abre" class="input-field" value="${esc(h.abre)}" ${h.aberto === false ? 'disabled' : 'required'}></label>
        <label>Fecha<input type="time" id="h_${chave}_fecha" class="input-field" value="${esc(h.fecha)}" ${h.aberto === false ? 'disabled' : 'required'}></label>
    </fieldset>`;
}

function formLoja(l) {
    l = l || {};
    return `<div class="hf-form">
        <div class="input-group hf-wide"><label class="input-label" for="l_nome">Nome da loja</label><input type="text" id="l_nome" class="input-field" required maxlength="80" placeholder="Ex: Sonda Pinheiros" value="${esc(l.nome)}"></div>
        <div class="input-group"><label class="input-label" for="l_cep">CEP</label><input type="text" id="l_cep" class="input-field" required placeholder="00000-000" inputmode="numeric" autocomplete="postal-code" maxlength="9" aria-describedby="l_cep_msg" value="${esc(l.cep)}"></div>
        <div class="input-group"><label class="input-label" for="l_uf">Estado (UF)</label><select id="l_uf" class="input-field" required><option value="">Selecione</option>${NGValidar.UFS.map(u => `<option value="${u}" ${l.uf === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
        <div class="input-group hf-wide"><small id="l_cep_msg" class="campo-msg" role="status" aria-live="polite">Digite o CEP para preencher o endereço automaticamente.</small></div>
        <div class="input-group hf-wide"><label class="input-label" for="l_logradouro">Logradouro / Número</label><input type="text" id="l_logradouro" class="input-field" required maxlength="120" placeholder="Ex: Av. dos Estados, 4500" value="${esc(l.logradouro)}"></div>
        <div class="input-group"><label class="input-label" for="l_bairro">Bairro</label><input type="text" id="l_bairro" class="input-field" maxlength="80" value="${esc(l.bairro)}"></div>
        <div class="input-group"><label class="input-label" for="l_cidade">Cidade</label><input type="text" id="l_cidade" class="input-field" required maxlength="80" value="${esc(l.cidade)}"></div>
        <div class="input-group hf-wide"><label class="input-label" for="l_pais">País</label><input type="text" id="l_pais" class="input-field" value="Brasil" readonly aria-describedby="l_pais_msg"><small id="l_pais_msg" class="campo-msg">Nesta fase, só endereços do Brasil são aceitos.</small></div>
    </div>
    <h4 class="modal-secao">Horário de funcionamento</h4>
    ${DIAS_HORARIO.map(([chave, rotulo]) => blocoHorario(chave, rotulo, (l.horario || {})[chave])).join('')}`;
}

// --- SISTEMA INTERATIVO DE CAIXAS FLUTUANTES (MODAL) ---
function openModal(action, id = null, extra = null) {
    const modal = document.getElementById('globalModal');
    const title = document.getElementById('modalTitle');
    const body = document.getElementById('modalBody');
    currentModalContext = action;
    currentEditingId = id;
    const leitura = action === 'verAlimento';
    const box = modal.querySelector('.modal-box');
    box.classList.toggle('larga', ['addLoja', 'editLoja', 'verAlimento', 'addPromocao', 'editPromocao'].includes(action));
    box.classList.toggle('leitura', leitura);
    modal.querySelector('.modal-footer .btn-secondary').textContent = leitura ? 'Fechar' : 'Cancelar';
    const erroModal = '<p class="hf-msg erro" id="modal_msg" role="alert"></p>';

    if (action === 'addFornecedor') {
        title.innerText = "Inserir Dados do Fornecedor";
        body.innerHTML = `
            <div class="input-group"><label class="input-label">Nome da Empresa</label><input type="text" id="f_nome" class="input-field" required placeholder="Ex: Distribuidora Central"></div>
            <div class="input-group"><label class="input-label">CNPJ</label><input type="text" id="f_cnpj" class="input-field" required placeholder="00.000.000/0001-00" inputmode="text" autocomplete="off" maxlength="18" aria-describedby="f_cnpj_msg"><small id="f_cnpj_msg" class="campo-msg" role="status" aria-live="polite"></small></div>
            <div class="input-group"><label class="input-label">Segmento</label><input type="text" id="f_seg" class="input-field" required placeholder="Ex: Hortifrúti"></div>`;
    } else if (action === 'editFornecedor') {
        title.innerText = "Editar Empresa Parceira";
        const item = appData.fornecedores.find(f => f.id === id);
        body.innerHTML = `
            <div class="input-group"><label class="input-label">Nome da Empresa</label><input type="text" id="f_nome" class="input-field" value="${esc(item.nome)}" required></div>
            <div class="input-group"><label class="input-label">CNPJ</label><input type="text" id="f_cnpj" class="input-field" value="${esc(item.cnpj)}" required inputmode="text" autocomplete="off" maxlength="18" aria-describedby="f_cnpj_msg"><small id="f_cnpj_msg" class="campo-msg" role="status" aria-live="polite"></small></div>
            <div class="input-group"><label class="input-label">Segmento</label><input type="text" id="f_seg" class="input-field" value="${esc(item.segmento)}" required></div>`;
    } else if (action === 'addLoja') {
        title.innerText = "Adicionar Loja da Rede";
        body.innerHTML = formLoja();
    } else if (action === 'editLoja') {
        title.innerText = "Editar Loja da Rede";
        body.innerHTML = formLoja(appData.lojas.find(l => l.id === id));
    } else if (action === 'verAlimento') {
        const alimento = catalogoTodos.find(x => x.id === id);
        title.innerText = alimento ? alimento.nome : 'Alimento';
        body.innerHTML = alimento ? detalheAlimento(alimento) : '<p class="perfil-vazio">Alimento não encontrado.</p>';
    } else if (action === 'addPromocao' || action === 'editPromocao') {
        title.innerText = action === 'addPromocao' ? 'Nova promoção' : 'Editar promoção';
        body.innerHTML = formPromocao(action === 'editPromocao' ? appData.promocoes.find(x => x.id === id) : { alimentoId: extra || '' });
    } else if (action === 'editPerfil') {
        title.innerText = "Editar perfil";
        body.innerHTML = `
            <div class="input-group"><label class="input-label" for="p_nome">Nome completo</label><input type="text" id="p_nome" class="input-field" required minlength="3" maxlength="80" autocomplete="name" value="${esc(usuario.nome)}"></div>
            <div class="input-group"><label class="input-label" for="p_cargo">Cargo</label><input type="text" id="p_cargo" class="input-field" maxlength="60" placeholder="Ex: Comprador(a) de hortifrúti" value="${esc(usuario.cargo)}"></div>
            <div class="input-group"><label class="input-label" for="p_setor">Setor / loja</label><input type="text" id="p_setor" class="input-field" maxlength="60" placeholder="Ex: Compras" value="${esc(usuario.setor)}"></div>
            <div class="input-group"><label class="input-label" for="p_telefone">Telefone</label><input type="text" id="p_telefone" class="input-field" inputmode="tel" autocomplete="tel" maxlength="15" placeholder="(11) 91234-5678" aria-describedby="p_telefone_msg" value="${esc(usuario.telefone)}"><small id="p_telefone_msg" class="campo-msg" role="status" aria-live="polite"></small></div>
            <div class="input-group"><label class="input-label" for="p_sobre">Sobre você</label><textarea id="p_sobre" class="input-field" rows="4" maxlength="300" placeholder="Conte um pouco sobre seu trabalho no Time Sonda">${esc(usuario.sobre)}</textarea></div>
            <div class="input-group"><label class="input-label" for="p_email">E-mail</label><input type="email" id="p_email" class="input-field" value="${esc(usuario.email)}" readonly aria-describedby="p_email_msg"><small id="p_email_msg" class="campo-msg">O e-mail é o seu login e não pode ser alterado aqui.</small></div>
            ${erroModal}`;
    } else if (action === 'alterarSenha') {
        title.innerText = "Alterar senha";
        body.innerHTML = `
            <div class="input-group"><label class="input-label" for="s_atual">Senha atual</label><input type="password" id="s_atual" class="input-field" required autocomplete="current-password"></div>
            <div class="input-group"><label class="input-label" for="s_nova">Nova senha</label><input type="password" id="s_nova" class="input-field" required minlength="8" maxlength="200" autocomplete="new-password" aria-describedby="s_nova_msg"><small id="s_nova_msg" class="campo-msg">Use pelo menos 8 caracteres.</small></div>
            <div class="input-group"><label class="input-label" for="s_nova2">Repita a nova senha</label><input type="password" id="s_nova2" class="input-field" required autocomplete="new-password"></div>
            ${erroModal}`;
    }

    ligarValidacoes();
    modal.classList.add('active');
    setTimeout(() => { const alvo = body.querySelector('.input-field') || modal.querySelector('.modal-close'); if (alvo) alvo.focus(); }, 50);
}

function closeModal() {
    document.getElementById('globalModal').classList.remove('active');
}

// --- VALIDAÇÃO DE CNPJ, CEP, TELEFONE E HORÁRIOS (regras em js/validadores.js; o servidor confere de novo) ---
function mostrarMsg(id, texto, erro) {
    const m = document.getElementById(id);
    if (!m) return;
    m.textContent = texto;
    m.classList.toggle('erro', !!erro);
}

function validarCampoCnpj(input) {
    const r = NGValidar.validarCnpj(input.value);
    input.setCustomValidity(r.ok ? '' : r.msg);
    input.setAttribute('aria-invalid', String(!r.ok));
    mostrarMsg('f_cnpj_msg', r.ok ? 'CNPJ com dígitos verificadores corretos.' : (input.value ? r.msg : ''), !r.ok && !!input.value);
    return r;
}

function validarCampoTelefone(input) {
    const r = NGValidar.validarTelefone(input.value);
    input.setCustomValidity(r.ok ? '' : r.msg);
    input.setAttribute('aria-invalid', String(!r.ok));
    mostrarMsg('p_telefone_msg', r.ok ? '' : r.msg, !r.ok);
    return r;
}

function validarHorario(chave) {
    const aberto = $id(`h_${chave}_aberto`).checked, abre = $id(`h_${chave}_abre`), fecha = $id(`h_${chave}_fecha`);
    abre.disabled = fecha.disabled = !aberto;
    abre.required = fecha.required = aberto;
    fecha.setCustomValidity(aberto && abre.value && fecha.value && fecha.value <= abre.value ? 'O horário de fechamento deve ser depois do horário de abertura.' : '');
}

// Estado da consulta de CEP: 'ok' (confirmado), 'inexistente', 'offline' (sem rede: só formato/UF conferidos) ou 'pendente'
let cepEstado = { cep: '', status: 'pendente', promessa: null };

function validarCampoCep() {
    const input = document.getElementById('l_cep');
    const uf = document.getElementById('l_uf').value || null;
    const r = NGValidar.validarCep(input.value, uf);
    let msg = r.ok ? '' : r.msg;
    if (r.ok && cepEstado.cep === r.valor && cepEstado.status === 'inexistente') msg = 'CEP não encontrado. Confira os números.';
    input.setCustomValidity(msg);
    input.setAttribute('aria-invalid', String(!!msg));
    if (msg) mostrarMsg('l_cep_msg', input.value ? msg : 'Digite o CEP para preencher o endereço automaticamente.', !!input.value);
    return { ...r, ok: r.ok && !msg };
}

function consultarCepDoCampo() {
    const input = document.getElementById('l_cep');
    const r = NGValidar.validarCep(input.value);
    if (!r.ok) return Promise.resolve();
    if (cepEstado.cep === r.valor && cepEstado.promessa) return cepEstado.promessa;
    cepEstado = { cep: r.valor, status: 'pendente', promessa: null };
    mostrarMsg('l_cep_msg', 'Consultando CEP...', false);
    const atual = r.valor;
    cepEstado.promessa = NGValidar.buscarCEP(atual).then(d => {
        if (cepEstado.cep !== atual) return;
        if (!d) {
            cepEstado.status = 'inexistente';
        } else {
            cepEstado.status = 'ok';
            const preencher = (id, valor, sobrescrever) => { const el = document.getElementById(id); if (el && valor && (sobrescrever || !el.value)) el.value = valor; };
            preencher('l_logradouro', d.logradouro ? d.logradouro + ', ' : '', false);
            preencher('l_bairro', d.bairro, true);
            preencher('l_cidade', d.cidade, true);
            preencher('l_uf', d.uf, true);
            mostrarMsg('l_cep_msg', `CEP encontrado: ${d.cidade} / ${d.uf}.${d.logradouro ? ' Complete o número no logradouro.' : ''}`, false);
        }
        validarCampoCep();
    }).catch(() => {
        if (cepEstado.cep !== atual) return;
        cepEstado.status = 'offline';
        mostrarMsg('l_cep_msg', 'Não foi possível consultar o CEP agora. Formato e estado foram conferidos; preencha o endereço manualmente.', false);
        validarCampoCep();
    });
    return cepEstado.promessa;
}

function ligarValidacoes() {
    cepEstado = { cep: '', status: 'pendente', promessa: null };
    const cnpj = $id('f_cnpj');
    if (cnpj) {
        cnpj.addEventListener('input', () => { cnpj.value = NGValidar.formatarCnpj(cnpj.value); validarCampoCnpj(cnpj); });
        cnpj.addEventListener('blur', () => validarCampoCnpj(cnpj));
        if (cnpj.value) { cnpj.value = NGValidar.formatarCnpj(cnpj.value); validarCampoCnpj(cnpj); }
    }
    const cep = $id('l_cep');
    if (cep) {
        cep.addEventListener('input', () => {
            cep.value = NGValidar.formatarCep(cep.value);
            validarCampoCep();
            if (NGValidar.validarCep(cep.value).ok) consultarCepDoCampo();     // o preenchimento também acerta a UF
        });
        cep.addEventListener('blur', () => { validarCampoCep(); });
        $id('l_uf').addEventListener('change', validarCampoCep);
        if (cep.value) validarCampoCep();
        DIAS_HORARIO.forEach(([chave]) => {
            ['aberto', 'abre', 'fecha'].forEach(c => $id(`h_${chave}_${c}`).addEventListener(c === 'aberto' ? 'change' : 'input', () => validarHorario(chave)));
            validarHorario(chave);
        });
    }
    if ($id('pr_tipo')) {
        ['pr_tipo', 'pr_de', 'pr_por', 'pr_inicio', 'pr_fim', 'pr_todas'].forEach(i => $id(i).addEventListener(i === 'pr_todas' || i === 'pr_tipo' ? 'change' : 'input', validarFormPromocao));
        validarFormPromocao();
    }
    const tel = $id('p_telefone');
    if (tel) {
        tel.addEventListener('input', () => { tel.value = NGValidar.formatarTelefone(tel.value); validarCampoTelefone(tel); });
        tel.addEventListener('blur', () => validarCampoTelefone(tel));
    }
    const nova = $id('s_nova'), nova2 = $id('s_nova2');
    if (nova && nova2) {
        const conferir = () => nova2.setCustomValidity(nova2.value && nova2.value !== nova.value ? 'As senhas não são iguais.' : '');
        nova.addEventListener('input', conferir); nova2.addEventListener('input', conferir);
    }
}

function msgModal(texto) {
    const m = $id('modal_msg');
    if (m) m.textContent = texto || '';
}

async function handleModalSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const botao = form.querySelector('[type=submit]');
    msgModal('');

    // 1) CNPJ (cadastro e edição de fornecedor)
    const campoCnpj = $id('f_cnpj');
    if (campoCnpj) {
        const r = validarCampoCnpj(campoCnpj);
        if (!r.ok) { form.reportValidity(); return; }
        campoCnpj.value = r.formatado;
    }

    // 2) CEP, endereço (só Brasil) e horários (loja da rede)
    if (currentModalContext === 'addLoja' || currentModalContext === 'editLoja') {
        let r = validarCampoCep();
        if (!r.ok) { form.reportValidity(); return; }
        if (cepEstado.promessa) await cepEstado.promessa;      // espera a consulta em andamento (sem iniciar outra, para não apagar o que a pessoa editou)
        r = validarCampoCep();
        if (!r.ok) { form.reportValidity(); return; }
        $id('l_cep').value = r.formatado;
        DIAS_HORARIO.forEach(([chave]) => validarHorario(chave));
    }

    // 3) telefone do perfil
    const campoTel = $id('p_telefone');
    if (campoTel) {
        const r = validarCampoTelefone(campoTel);
        if (!r.ok) { form.reportValidity(); return; }
        campoTel.value = r.formatado;
    }
    // 4) promoção: período, preços e lojas
    if (currentModalContext === 'addPromocao' || currentModalContext === 'editPromocao') {
        validarFormPromocao();
        if (!$id('pr_todas').checked && !document.querySelector('.pr-loja:checked')) { msgModal('Selecione ao menos uma loja ou marque “Todas as lojas da rede”.'); return; }
    }
    if (!form.reportValidity()) return;

    if (currentModalContext === 'addFornecedor') {
        appData.fornecedores.push({ id: Date.now(), nome: $id('f_nome').value.trim(), cnpj: $id('f_cnpj').value, segmento: $id('f_seg').value.trim() });
        switchView('fornecedor');
    } else if (currentModalContext === 'editFornecedor') {
        let f = appData.fornecedores.find(item => item.id === currentEditingId);
        f.nome = $id('f_nome').value.trim(); f.cnpj = $id('f_cnpj').value; f.segmento = $id('f_seg').value.trim();
        switchView('fornecedor');
    } else if (currentModalContext === 'addLoja' || currentModalContext === 'editLoja') {
        const dados = {
            nome: $id('l_nome').value.trim(), cep: $id('l_cep').value, logradouro: $id('l_logradouro').value.trim(), bairro: $id('l_bairro').value.trim(),
            cidade: $id('l_cidade').value.trim(), uf: $id('l_uf').value, pais: 'Brasil',
            horario: Object.fromEntries(DIAS_HORARIO.map(([chave]) => {
                const aberto = $id(`h_${chave}_aberto`).checked;
                return [chave, { aberto, abre: aberto ? $id(`h_${chave}_abre`).value : '', fecha: aberto ? $id(`h_${chave}_fecha`).value : '' }];
            }))
        };
        if (currentModalContext === 'addLoja') appData.lojas.push({ id: Date.now(), ...dados });
        else Object.assign(appData.lojas.find(l => l.id === currentEditingId), dados);
        switchView('rede');
    } else if (currentModalContext === 'addPromocao' || currentModalContext === 'editPromocao') {
        const tipo = $id('pr_tipo').value, promo = tipo === 'promocao';
        const alimento = catalogoTodos.find(x => x.id === $id('pr_alimento').value);
        const num = i => { const v = parseFloat($id(i).value); return Number.isFinite(v) ? Math.round(v * 100) / 100 : null; };
        const todas = $id('pr_todas').checked;
        const dados = {
            alimentoId: $id('pr_alimento').value, alimentoNome: alimento ? alimento.nome : ($id('pr_alimento').selectedOptions[0].textContent.replace(' (fora do catálogo)', '')),
            tipo, precoDe: promo ? num('pr_de') : null, precoPor: promo ? num('pr_por') : null, unidade: promo ? $id('pr_un').value : '',
            inicio: $id('pr_inicio').value, fim: $id('pr_fim').value, todasLojas: todas,
            lojas: todas ? [] : [...document.querySelectorAll('.pr-loja:checked')].map(c => Number(c.value)), observacao: $id('pr_obs').value.trim()
        };
        if (currentModalContext === 'addPromocao') appData.promocoes.push({ id: Date.now(), ...dados });
        else Object.assign(appData.promocoes.find(x => x.id === currentEditingId), dados);
        switchView('promocoes');
    } else if (currentModalContext === 'editPerfil') {
        botao.disabled = true;
        try {
            usuario = await NGApi.perfilEditar({ nome: $id('p_nome').value, cargo: $id('p_cargo').value, setor: $id('p_setor').value, telefone: $id('p_telefone').value, sobre: $id('p_sobre').value });
            atualizarCabecalho();
            closeModal();
            switchView('perfil');
            avisoPerfil('Perfil atualizado.');
        } catch (err) { msgModal(err.message || 'Não foi possível salvar o perfil.'); }
        botao.disabled = false;
        return;
    } else if (currentModalContext === 'alterarSenha') {
        botao.disabled = true;
        try {
            await NGApi.perfilSenha($id('s_atual').value, $id('s_nova').value);
            closeModal();
            avisoPerfil('Senha alterada com sucesso.');
        } catch (err) { msgModal(err.message || 'Não foi possível alterar a senha.'); }
        botao.disabled = false;
        return;
    }

    closeModal();
}

// --- AÇÕES LOGICAMENTE MAPEADAS ---
function deleteItem(dataKey, id, redirectView) {
    if(confirm("Deseja prosseguir com a exclusão definitiva deste registro?")) {
        appData[dataKey] = appData[dataKey].filter(item => item.id !== id);
        switchView(redirectView);
    }
}

function simulateUpload() {
    alert("Arquivos enviados com sucesso para as rotas BI da Sonda Supermercados.");
}

// --- PERFIL: foto, cabeçalho e avisos ---
function atualizarCabecalho() {
    document.querySelectorAll('[data-usuario-nome]').forEach(el => { el.textContent = usuario.nome; });
    const img = document.querySelector('.profile-image');
    if (img) img.src = usuario.foto ? NGApi.asset(usuario.foto, '../') : AVATAR_PADRAO;
}

function avisoPerfil(texto, erro = false) {
    const el = $id('perfil_msg');
    if (!el) return;
    el.textContent = texto;
    el.classList.toggle('erro', erro);
}

async function escolherFotoPerfil(ev) {
    const arq = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!arq) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arq.type)) return avisoPerfil('Escolha uma imagem JPG, PNG ou WebP.', true);
    avisoPerfil('Enviando foto...');
    try {
        usuario = await NGApi.perfilFoto(await NGApi.reduzirImagem(arq, 400));
        atualizarCabecalho();
        switchView('perfil');
        avisoPerfil('Foto atualizada.');
    } catch (e) { avisoPerfil(e.message || 'Não foi possível enviar a foto.', true); }
}

async function removerFotoPerfil() {
    if (!confirm('Remover sua foto de perfil?')) return;
    try {
        usuario = await NGApi.perfilRemoverFoto();
        atualizarCabecalho();
        switchView('perfil');
        avisoPerfil('Foto removida.');
    } catch (e) { avisoPerfil(e.message || 'Não foi possível remover a foto.', true); }
}

// =============================================================================================
// CATÁLOGO (consulta de tudo o que já foi cadastrado) e PROMOÇÕES (ofertas, destaques e safra)
// =============================================================================================
let catalogoTodos = [];                                        // todos os alimentos do catálogo (preenchido em carregarHF)
let catFiltro = { busca: '', categoria: '', situacao: '' };
let promoFiltro = { situacao: '', tipo: '' };
const semAcento = NGCatalogo.semAcento;

const temNutri = p => !!(p.nutrientes && Object.keys(p.nutrientes).length);
const temReceita = p => Array.isArray(p.receitas) && p.receitas.length > 0;
const STATUS_ROTULO = { aguardando_validacao: 'Aguardando validação', demonstracao_pendente_revisao: 'Demonstração, pendente de revisão' };
const rotuloStatus = s => STATUS_ROTULO[s] || (s ? String(s).replace(/_/g, ' ') : 'Cadastrado pela equipe');

// Foto do alimento: a mesma regra do site (foto enviada ou ilustração local). Nunca deixa imagem quebrada.
const srcAlimento = p => p.imagem ? NGApi.asset(p.imagem, '../') : (p.imagemLocal ? '../' + p.imagemLocal : '');
function imgAlimento(p, classe, vazio) {
    const src = srcAlimento(p);
    if (!src) return `<span class="${vazio}" role="img" aria-label="Foto ainda não cadastrada">Foto em atualização</span>`;
    return `<img class="${classe}" loading="lazy" src="${esc(src)}" data-local="${esc(p.imagemLocal ? '../' + p.imagemLocal : '')}" data-vazio="${vazio}" alt="Imagem ilustrativa de ${esc(p.nome)}">`;
}
document.addEventListener('error', e => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !('vazio' in img.dataset)) return;
    if (img.dataset.local && !img.dataset.tentou) { img.dataset.tentou = '1'; img.src = img.dataset.local; return; }
    const v = document.createElement('span');
    v.className = img.dataset.vazio; v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'Imagem indisponível'); v.textContent = 'Foto em atualização';
    img.replaceWith(v);
}, true);

const pad2 = n => String(n).padStart(2, '0');
const isoLocal = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const hojeISO = () => isoLocal(new Date());
const dataBR = iso => String(iso || '').split('-').reverse().join('/');
const brl = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// ---------- Promoções: regras de apoio ----------
const TIPOS_PROMO = { promocao: 'Promoção', destaque: 'Destaque da semana', safra: 'Na safra' };
const UNIDADES_PROMO = ['kg', 'unidade', 'maço', 'bandeja'];
const SITUACAO_PROMO = { ativa: 'Ativa', agendada: 'Agendada', encerrada: 'Encerrada' };
const situacaoPromo = (p, hoje = hojeISO()) => hoje < p.inicio ? 'agendada' : hoje > p.fim ? 'encerrada' : 'ativa';
const promocoesAtivas = alimentoId => appData.promocoes.filter(p => p.alimentoId === alimentoId && situacaoPromo(p) === 'ativa');

function promosExemplo() {      // só na demonstração: períodos relativos a hoje, para sempre aparecerem como "Ativa"
    const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoLocal(d); };
    return [
        { id: 1, alimentoId: 'alimento-001', alimentoNome: 'Banana', tipo: 'promocao', precoDe: 7.99, precoPor: 5.99, unidade: 'kg', inicio: dia(-1), fim: dia(5), todasLojas: true, lojas: [], observacao: 'Exemplo da demonstração.' },
        { id: 2, alimentoId: 'alimento-008', alimentoNome: 'Abóbora', tipo: 'safra', precoDe: null, precoPor: null, unidade: '', inicio: dia(0), fim: dia(30), todasLojas: true, lojas: [], observacao: 'Exemplo da demonstração.' }
    ];
}

// =============================== CATÁLOGO ===============================
function situacaoFiltra(p, s) {
    if (s === 'completo') return temNutri(p) && temReceita(p);
    if (s === 'sem_nutri') return !temNutri(p);
    if (s === 'sem_receita') return !temReceita(p);
    if (s === 'sem_revisao') return !p.revisadoPorNutricionista;
    return true;
}

function filtrarCatalogo() {
    const termo = semAcento(catFiltro.busca);
    return catalogoTodos
        .filter(p => (!termo || semAcento(p.nome).includes(termo)) && (!catFiltro.categoria || p.categoria === catFiltro.categoria) && situacaoFiltra(p, catFiltro.situacao))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function cartaoAlimento(p) {
    const completo = temNutri(p) && temReceita(p);
    const faltas = [!temNutri(p) && 'informações nutricionais', !temReceita(p) && 'receitas'].filter(Boolean);
    const promos = promocoesAtivas(p.id);
    return `<article class="cat-card">
        <button type="button" class="cat-foto" onclick="openModal('verAlimento', '${esc(p.id)}')" aria-label="Ver detalhes de ${esc(p.nome)}" tabindex="-1">${imgAlimento(p, 'food-img', 'cat-vazio')}</button>
        <div class="cat-corpo">
            <span class="pill-cat">${esc(p.categoria)}</span>
            <h3>${esc(p.nome)}</h3>
            <p>${esc(p.descricao)}</p>
            <div class="cat-selos">
                <span class="selo ${completo ? 'selo-ok' : 'selo-alerta'}"${faltas.length ? ` title="Faltam: ${esc(faltas.join(' e '))}"` : ''}>${completo ? 'Completo' : 'Faltam dados'}</span>
                ${p.revisadoPorNutricionista ? '<span class="selo selo-ok">Revisado</span>' : ''}
                ${promos.map(x => `<span class="selo selo-promo">${esc(TIPOS_PROMO[x.tipo])}</span>`).join('')}
            </div>
            <button type="button" class="cat-link" onclick="openModal('verAlimento', '${esc(p.id)}')">Ver detalhes →</button>
        </div>
    </article>`;
}

function listaCatalogoHtml() {
    const lista = filtrarCatalogo();
    return lista.map(cartaoAlimento).join('') || '<p class="perfil-vazio cat-vazio-msg">Nenhum alimento encontrado. Tente outro termo ou limpe os filtros.</p>';
}

function atualizarCatalogo() {
    const lista = $id('cat_lista');
    if (!lista) return;
    lista.innerHTML = listaCatalogoHtml();
    $id('cat_contagem').textContent = `${filtrarCatalogo().length} de ${catalogoTodos.length} alimentos`;
    document.querySelectorAll('.chip-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === catFiltro.categoria)));
}

function filtrarCategoria(cat) {          // chips da visão geral: clicar de novo remove o filtro
    catFiltro.categoria = catFiltro.categoria === cat ? '' : cat;
    $id('cat_categoria').value = catFiltro.categoria;
    atualizarCatalogo();
}

views.catalogo = () => {
    const total = catalogoTodos.length;
    const comNutri = catalogoTodos.filter(temNutri).length, comReceita = catalogoTodos.filter(temReceita).length;
    const revisados = catalogoTodos.filter(p => p.revisadoPorNutricionista).length;
    const cats = [...new Set([...CATEGORIAS_HF, ...catalogoTodos.map(p => p.categoria)])];
    const pct = n => total ? Math.round(n * 100 / total) + '%' : '0%';
    const contaCat = c => catalogoTodos.filter(p => p.categoria === c).length;
    return `
        <div class="workspace-card">
            <h1 class="welcome-title">Catálogo</h1>
            <p class="welcome-subtitle">Consulte tudo o que já foi cadastrado: informações nutricionais, receitas, conservação e a situação de cada alimento.</p>

            <h3 class="form-box-title"><i class="fa-solid fa-chart-pie text-green" aria-hidden="true"></i> Visão geral</h3>
            <div class="visao-geral">
                <div class="perfil-stat"><strong>${total}</strong><span>Alimentos no catálogo</span></div>
                <div class="perfil-stat"><strong>${comNutri}</strong><span>Com informações nutricionais (${pct(comNutri)})</span></div>
                <div class="perfil-stat"><strong>${comReceita}</strong><span>Com receitas (${pct(comReceita)})</span></div>
                <div class="perfil-stat"><strong>${revisados}</strong><span>Revisados por nutricionista (${pct(revisados)})</span></div>
            </div>
            <div class="visao-cats" role="group" aria-label="Alimentos por categoria">
                ${cats.map(c => `<button type="button" class="chip-btn" data-cat="${esc(c)}" aria-pressed="${catFiltro.categoria === c}" onclick="filtrarCategoria(this.dataset.cat)">${esc(c)} · ${contaCat(c)}</button>`).join('')}
            </div>

            <h2 class="cat-titulo">Explore os alimentos</h2>
            <p class="text-muted-sm">O mesmo catálogo que os clientes veem no site, com os detalhes internos de cada item.</p>
            <div class="cat-filtros">
                <input id="cat_busca" type="search" class="input-field" aria-label="Buscar alimento" placeholder="Buscar banana, cenoura, couve..." value="${esc(catFiltro.busca)}" oninput="catFiltro.busca = this.value; atualizarCatalogo()">
                <select id="cat_categoria" class="input-field" aria-label="Filtrar por categoria" onchange="catFiltro.categoria = this.value; atualizarCatalogo()">
                    <option value="">Todas as categorias</option>
                    ${cats.map(c => `<option ${catFiltro.categoria === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
                <select id="cat_situacao" class="input-field" aria-label="Filtrar por situação" onchange="catFiltro.situacao = this.value; atualizarCatalogo()">
                    <option value="">Todas as situações</option>
                    ${[['completo', 'Completos (nutrição e receita)'], ['sem_nutri', 'Sem informações nutricionais'], ['sem_receita', 'Sem receitas'], ['sem_revisao', 'Aguardando revisão de nutricionista']]
                        .map(([v, r]) => `<option value="${v}" ${catFiltro.situacao === v ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
            </div>
            <p id="cat_contagem" class="text-muted-sm" aria-live="polite">${filtrarCatalogo().length} de ${total} alimentos</p>
            <div id="cat_lista" class="cat-grid">${listaCatalogoHtml()}</div>
            <p class="text-muted-sm cat-rodape"><a class="text-link" href="../index.html#alimentos" target="_blank" rel="noopener">Ver como o cliente vê no site →</a></p>
        </div>`;
};

function detalheAlimento(p) {
    const nutri = temNutri(p)
        ? `<dl class="nutri-grid">${Object.entries(p.nutrientes).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
           ${p.vitaminas ? `<p class="alim-linha"><strong>Vitaminas:</strong> ${esc(p.vitaminas)}</p>` : ''}
           ${p.minerais ? `<p class="alim-linha"><strong>Minerais:</strong> ${esc(p.minerais)}</p>` : ''}
           <p class="text-muted-sm">${esc(p.fonteNutricional || 'Fonte pendente de verificação.')}</p>`
        : '<p class="perfil-vazio">Ainda não cadastradas. Valores por 100 g serão publicados após a revisão da equipe responsável.</p>';
    const receitas = temReceita(p)
        ? p.receitas.map(r => `<div class="receita-box"><strong>${esc(r.nome)}</strong>
            <p class="text-muted-sm">${[r.tempo, r.rendimento, r.origem === 'aluno' ? 'Enviada por aluno(a) e aprovada' : r.status].filter(Boolean).map(esc).join(' · ')}</p>
            <h5>Ingredientes</h5><ul>${(r.ingredientes || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <h5>Modo de preparo</h5><ol>${(r.preparo || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`).join('')
        : '<p class="perfil-vazio">Nenhuma receita cadastrada ainda.</p>';
    const promos = promocoesAtivas(p.id);
    return `
        <div class="alim-detalhe">
            <div class="alim-foto">${imgAlimento(p, 'food-img', 'cat-vazio')}</div>
            <div>
                <span class="pill-cat">${esc(p.categoria)}</span>
                <p class="alim-descricao">${esc(p.descricao)}</p>
                <div class="cat-selos">
                    <span class="selo ${temNutri(p) && temReceita(p) ? 'selo-ok' : 'selo-alerta'}">${temNutri(p) && temReceita(p) ? 'Completo' : 'Faltam dados'}</span>
                    <span class="selo ${p.revisadoPorNutricionista ? 'selo-ok' : ''}">${p.revisadoPorNutricionista ? 'Revisado por nutricionista' : 'Aguardando revisão'}</span>
                    ${promos.map(x => `<span class="selo selo-promo">${esc(TIPOS_PROMO[x.tipo])} ativa</span>`).join('')}
                </div>
            </div>
        </div>
        <h4 class="modal-secao">Informações nutricionais</h4>${nutri}
        <h4 class="modal-secao">Receitas</h4>${receitas}
        <h4 class="modal-secao">Conservação</h4><p class="alim-linha">${esc(p.conservacao || 'Não informada.')}</p>
        <h4 class="modal-secao">Ficha do cadastro</h4>
        <dl class="ficha">
            <dt>Situação de publicação</dt><dd>${esc(rotuloStatus(p.statusPublicacao))}</dd>
            <dt>Revisão de nutricionista</dt><dd>${p.revisadoPorNutricionista ? 'Sim' : 'Ainda não'}</dd>
            <dt>Crédito da imagem</dt><dd>${esc(p.imagemCredito || 'Não informado')}</dd>
            ${p.criadoPor ? `<dt>Cadastrado por</dt><dd>${esc(p.criadoPor)}${p.criadoEm ? ' em ' + esc(dataBR(String(p.criadoEm).slice(0, 10))) : ''}</dd>` : ''}
            <dt>Código</dt><dd><code class="code-chip-sm">${esc(p.id)}</code></dd>
        </dl>
        <div class="alim-acoes">
            <a class="btn-secondary" href="../produto.html?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Abrir página pública</a>
            <button type="button" class="btn-prime" onclick="openModal('addPromocao', null, '${esc(p.id)}')"><i class="fa-solid fa-tag" aria-hidden="true"></i> Criar promoção</button>
        </div>`;
}

// =============================== PROMOÇÕES ===============================
function textoLojas(p) {
    if (p.todasLojas !== false) return 'Todas as lojas';
    const nomes = (p.lojas || []).map(id => (appData.lojas.find(l => l.id === id) || {}).nome).filter(Boolean);
    if (!nomes.length) return '<span class="perfil-vazio">Lojas removidas</span>';
    return esc(nomes.slice(0, 2).join(', ')) + (nomes.length > 2 ? ` +${nomes.length - 2}` : '');
}

function ofertaPromo(p) {
    const chip = `<span class="chip ${p.tipo === 'promocao' ? 'chip-verde' : p.tipo === 'safra' ? 'chip-laranja' : ''}">${esc(TIPOS_PROMO[p.tipo])}</span>`;
    if (p.tipo !== 'promocao') return chip;
    const desconto = p.precoDe && p.precoDe > p.precoPor ? Math.round((1 - p.precoPor / p.precoDe) * 100) : 0;
    return `${chip}<div class="promo-preco"><strong>${brl(p.precoPor)}</strong> / ${esc(p.unidade)}${p.precoDe ? ` <s>${brl(p.precoDe)}</s>` : ''}${desconto ? ` <span class="selo selo-ok">−${desconto}%</span>` : ''}</div>`;
}

views.promocoes = () => {
    const hoje = hojeISO();
    const lista = appData.promocoes.map(p => ({ ...p, situacao: situacaoPromo(p, hoje) }));
    const conta = s => lista.filter(p => p.situacao === s).length;
    const ordem = { ativa: 0, agendada: 1, encerrada: 2 };
    const filtradas = lista.filter(p => (!promoFiltro.situacao || p.situacao === promoFiltro.situacao) && (!promoFiltro.tipo || p.tipo === promoFiltro.tipo))
        .sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.fim.localeCompare(b.fim));
    const linhas = filtradas.map(p => {
        const prod = catalogoTodos.find(x => x.id === p.alimentoId);
        return `<tr>
            <td><div class="promo-alimento">${prod ? imgAlimento(prod, 'hf-thumb', 'hf-thumb hf-thumb-vazia') : '<span class="hf-thumb hf-thumb-vazia" aria-hidden="true"><i class="fa-solid fa-image"></i></span>'}<span><strong>${esc(p.alimentoNome)}</strong>${p.observacao ? `<br><small class="text-muted-sm">${esc(p.observacao)}</small>` : ''}</span></div></td>
            <td>${ofertaPromo(p)}</td>
            <td>${esc(dataBR(p.inicio))} a ${esc(dataBR(p.fim))}</td>
            <td>${textoLojas(p)}</td>
            <td><span class="chip ${p.situacao === 'ativa' ? 'chip-verde' : p.situacao === 'agendada' ? 'chip-laranja' : ''}">${SITUACAO_PROMO[p.situacao]}</span></td>
            <td class="ta-right">
                <button class="btn-table-action btn-edit" onclick="openModal('editPromocao', ${p.id})"><i class="fa-solid fa-pen-to-square"></i> Editar</button>
                <button class="btn-table-action btn-delete" onclick="deleteItem('promocoes', ${p.id}, 'promocoes')" aria-label="Excluir promoção"><i class="fa-solid fa-trash"></i></button>
            </td></tr>`;
    }).join('');
    const semLista = appData.promocoes.length ? 'Nenhuma promoção com esses filtros.' : 'Nenhuma promoção cadastrada ainda. Clique em “Nova promoção”.';
    return `
        <div class="workspace-card">
            <h1 class="welcome-title">Promoções</h1>
            <p class="welcome-subtitle">Ofertas, destaques da semana e alimentos da safra, ligados ao catálogo e às lojas da rede.</p>
            <div class="visao-geral visao-3">
                <div class="perfil-stat"><strong>${conta('ativa')}</strong><span>Ativas agora</span></div>
                <div class="perfil-stat"><strong>${conta('agendada')}</strong><span>Agendadas</span></div>
                <div class="perfil-stat"><strong>${conta('encerrada')}</strong><span>Encerradas</span></div>
            </div>
            <div class="barra-filtros">
                <select class="input-field" aria-label="Filtrar por situação" onchange="promoFiltro.situacao = this.value; switchView('promocoes')">
                    <option value="">Todas as situações</option>${Object.entries(SITUACAO_PROMO).map(([k, v]) => `<option value="${k}" ${promoFiltro.situacao === k ? 'selected' : ''}>${v}</option>`).join('')}
                </select>
                <select class="input-field" aria-label="Filtrar por tipo" onchange="promoFiltro.tipo = this.value; switchView('promocoes')">
                    <option value="">Todos os tipos</option>${Object.entries(TIPOS_PROMO).map(([k, v]) => `<option value="${k}" ${promoFiltro.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}
                </select>
                <button class="btn-prime" onclick="openModal('addPromocao')"><i class="fa-solid fa-plus" aria-hidden="true"></i> Nova promoção</button>
            </div>
            <table class="data-table">
                <thead><tr><th>Alimento</th><th>Oferta</th><th>Período</th><th>Lojas</th><th>Situação</th><th class="ta-right">Ações</th></tr></thead>
                <tbody>${linhas || `<tr><td colspan="6"><span class="perfil-vazio">${semLista}</span></td></tr>`}</tbody>
            </table>
        </div>`;
};

function formPromocao(p) {
    p = p || {};
    const tipo = p.tipo || 'promocao', todas = p.todasLojas !== false;
    const opcoes = [...catalogoTodos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const fora = p.alimentoId && !opcoes.some(x => x.id === p.alimentoId);
    return `<div class="hf-form">
        <div class="input-group hf-wide"><label class="input-label" for="pr_alimento">Alimento do catálogo</label>
            <select id="pr_alimento" class="input-field" required><option value="">Selecione</option>
                ${fora ? `<option value="${esc(p.alimentoId)}" selected>${esc(p.alimentoNome)} (fora do catálogo)</option>` : ''}
                ${opcoes.map(x => `<option value="${esc(x.id)}" ${x.id === p.alimentoId ? 'selected' : ''}>${esc(x.nome)} — ${esc(x.categoria)}</option>`).join('')}</select></div>
        <div class="input-group hf-wide"><label class="input-label" for="pr_tipo">Tipo</label>
            <select id="pr_tipo" class="input-field">${Object.entries(TIPOS_PROMO).map(([k, v]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div id="pr_precos" class="hf-wide promo-precos" ${tipo === 'promocao' ? '' : 'hidden'}>
            <div class="input-group"><label class="input-label" for="pr_de">Preço normal (opcional)</label><input type="number" id="pr_de" class="input-field" step="0.01" min="0.01" max="100000" placeholder="R$" value="${p.precoDe ?? ''}"></div>
            <div class="input-group"><label class="input-label" for="pr_por">Preço promocional</label><input type="number" id="pr_por" class="input-field" step="0.01" min="0.01" max="100000" placeholder="R$" value="${p.precoPor ?? ''}"></div>
            <div class="input-group"><label class="input-label" for="pr_un">Unidade</label><select id="pr_un" class="input-field">${UNIDADES_PROMO.map(u => `<option ${p.unidade === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
        </div>
        <div class="input-group"><label class="input-label" for="pr_inicio">Início</label><input type="date" id="pr_inicio" class="input-field" required value="${esc(p.inicio || hojeISO())}"></div>
        <div class="input-group"><label class="input-label" for="pr_fim">Fim</label><input type="date" id="pr_fim" class="input-field" required value="${esc(p.fim || '')}"></div>
        <fieldset class="hf-wide lojas-box"><legend>Em quais lojas?</legend>
            <label class="check-linha"><input type="checkbox" id="pr_todas" ${todas ? 'checked' : ''}> Todas as lojas da rede</label>
            ${appData.lojas.map(l => `<label class="check-linha"><input type="checkbox" class="pr-loja" value="${l.id}" ${!todas && (p.lojas || []).includes(l.id) ? 'checked' : ''}> ${esc(l.nome)}${l.cidade ? ` <small class="text-muted-sm">(${esc(l.cidade)}/${esc(l.uf)})</small>` : ''}</label>`).join('')
                || '<small class="campo-msg">Cadastre lojas na aba Rede para escolher lojas específicas.</small>'}
        </fieldset>
        <div class="input-group hf-wide"><label class="input-label" for="pr_obs">Observação (opcional)</label><input type="text" id="pr_obs" class="input-field" maxlength="200" placeholder="Ex: Destaque na entrada da loja" value="${esc(p.observacao)}"></div>
    </div>
    <p class="hf-msg erro" id="modal_msg" role="alert"></p>`;
}

function validarFormPromocao() {
    const promo = $id('pr_tipo').value === 'promocao';
    $id('pr_precos').hidden = !promo;
    ['pr_de', 'pr_por', 'pr_un'].forEach(i => { $id(i).disabled = !promo; });
    $id('pr_por').required = promo;
    const de = parseFloat($id('pr_de').value), por = parseFloat($id('pr_por').value);
    $id('pr_de').setCustomValidity(promo && Number.isFinite(de) && Number.isFinite(por) && de <= por ? 'O preço normal deve ser maior que o promocional.' : '');
    const ini = $id('pr_inicio').value, fim = $id('pr_fim').value;
    $id('pr_fim').setCustomValidity(ini && fim && fim < ini ? 'A data final deve ser igual ou posterior à inicial.' : '');
    document.querySelectorAll('.pr-loja').forEach(c => { c.disabled = $id('pr_todas').checked; });
}

// --- HORTIFRÚTI: itens novos do catálogo público ---------------------------------
// Cada item é gravado em data/produtos.json (e a foto em assets/img/alimentos/) pelo servidor,
// então aparece para todos no catálogo e ganha QR Code. O fornecedor edita só o que ele cadastrou.
const CATEGORIAS_HF = ['Frutas', 'Verduras', 'Legumes e hortaliças'];
let itensHF = [];
let editandoHF = null;
let fotoHF = null;          // foto nova escolhida (dataURL já reduzida)
let mensagemHF = { texto: '', erro: false };

const campoHF = id => document.getElementById(id).value.trim();
const fotoItemHF = caminho => NGApi.asset(caminho, '../');
async function carregarHF() {
    const todos = await NGCatalogo.carregar();          // servidor ou, se offline, data/produtos.json
    catalogoTodos = todos;
    itensHF = todos.filter(p => p.criadoPor === usuario.email);
}
function avisoHF(texto, erro = false) {
    mensagemHF = { texto, erro };
    const el = document.getElementById('hf_msg');
    if (el) { el.textContent = texto; el.classList.toggle('erro', erro); }
}

views.hortifruti = () => {
    const ed = itensHF.find(i => i.id === editandoHF);
    const previa = fotoHF || (ed && ed.imagem ? fotoItemHF(ed.imagem) : '');
    const linhas = itensHF.map(i => `
        <tr>
            <td>${i.imagem ? `<img class="hf-thumb" src="${esc(fotoItemHF(i.imagem))}" alt="Foto de ${esc(i.nome)}">` : '<span class="hf-thumb hf-thumb-vazia" aria-hidden="true"><i class="fa-solid fa-image"></i></span>'}</td>
            <td><strong>${esc(i.nome)}</strong></td>
            <td><span class="chip">${esc(i.categoria)}</span></td>
            <td class="ta-right">
                <a class="btn-table-action btn-edit" href="../produto.html?id=${encodeURIComponent(i.id)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> Ver</a>
                <button class="btn-table-action btn-edit" onclick="editarHF('${esc(i.id)}')"><i class="fa-solid fa-pen-to-square"></i> Editar</button>
                <button class="btn-table-action btn-delete" onclick="excluirHF('${esc(i.id)}')" aria-label="Excluir ${esc(i.nome)}"><i class="fa-solid fa-trash"></i></button>
            </td>
        </tr>`).join('');

    return `
        <div class="workspace-card">
            <h1 class="welcome-title">Hortifrúti</h1>
            <p class="welcome-subtitle">Cadastre as frutas, verduras e legumes. Cada item novo aparece no catálogo do site e ganha o seu próprio QR Code.</p>

            <div class="form-box-inline">
                <h3 class="form-box-title"><i class="fa-solid fa-circle-plus text-green"></i> ${ed ? 'Editar item' : 'Adicionar novo item'}</h3>
                <div class="hf-form">
                    <div class="input-group"><label class="input-label" for="hf_nome">Nome</label><input type="text" id="hf_nome" class="input-field" maxlength="60" placeholder="Ex: Pitaya" value="${esc(ed ? ed.nome : '')}"></div>
                    <div class="input-group"><label class="input-label" for="hf_categoria">Categoria</label>
                        <select id="hf_categoria" class="input-field">${CATEGORIAS_HF.map(c => `<option ${ed && ed.categoria === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
                    <div class="input-group hf-wide"><label class="input-label" for="hf_descricao">Descrição</label><textarea id="hf_descricao" class="input-field" rows="3" maxlength="1000" placeholder="Fale um pouco sobre o alimento">${esc(ed ? ed.descricao : '')}</textarea></div>
                    <div class="input-group hf-wide"><label class="input-label" for="hf_conservacao">Conservação</label><input type="text" id="hf_conservacao" class="input-field" maxlength="400" placeholder="Ex: Manter na geladeira por até 5 dias" value="${esc(ed ? ed.conservacao : '')}"></div>
                    <div class="input-group hf-wide"><label class="input-label" for="hf_foto">Foto do alimento</label>
                        <input type="file" id="hf_foto" class="input-field" accept="image/*" onchange="escolherFotoHF(event)">
                        <div id="hf_preview" class="hf-preview">${previa ? `<img src="${esc(previa)}" alt="Pré-visualização">` : ''}</div></div>
                </div>
                <div class="inline-form-row">
                    <button class="btn-prime" id="hf_salvar" onclick="salvarHF()">${ed ? 'Salvar alterações' : 'Adicionar hortifrúti'}</button>
                    ${ed ? '<button class="btn-secondary" onclick="cancelarEdicaoHF()">Cancelar</button>' : ''}
                </div>
                <p id="hf_msg" class="hf-msg ${mensagemHF.erro ? 'erro' : ''}" role="status">${esc(mensagemHF.texto)}</p>
            </div>

            ${itensHF.length ? `<table class="data-table">
                <thead><tr><th>Foto</th><th>Nome</th><th>Categoria</th><th class="ta-right">Ações</th></tr></thead>
                <tbody>${linhas}</tbody>
            </table>` : '<p class="text-muted">Você ainda não cadastrou itens novos. Os 40 alimentos originais já estão no catálogo.</p>'}

            <div class="geo-summary hf-export">
                <h3 class="geo-summary-title"><i class="fa-solid fa-database text-green"></i> Onde ficam os dados</h3>
                <p class="geo-summary-text">Os itens são gravados no arquivo <code>data/produtos.json</code> do servidor e as fotos em <code>assets/img/alimentos/</code>. Não é preciso baixar nem enviar nada: o que você cadastra aparece no catálogo na hora.</p>
            </div>
        </div>`;
};

async function escolherFotoHF(ev) {
    const arq = ev.target.files[0];
    const caixa = document.getElementById('hf_preview');
    if (!arq) return;
    if (!arq.type.startsWith('image/')) { avisoHF('Escolha um arquivo de imagem (JPG, PNG ou WebP).', true); ev.target.value = ''; return; }
    try {
        fotoHF = await NGApi.reduzirImagem(arq);
        caixa.innerHTML = `<img src="${fotoHF}" alt="Pré-visualização">`;
        avisoHF('');
    } catch { avisoHF('Não foi possível ler essa imagem. Tente outro arquivo.', true); }
}

async function salvarHF() {
    const nome = campoHF('hf_nome');
    if (!nome) return avisoHF('Informe o nome do alimento.', true);
    const dados = { nome, categoria: campoHF('hf_categoria'), descricao: campoHF('hf_descricao'), conservacao: campoHF('hf_conservacao'), imagem: fotoHF || undefined };
    const botao = document.getElementById('hf_salvar');
    botao.disabled = true;
    avisoHF('Salvando...');
    try {
        const editando = editandoHF;
        if (editando) await NGApi.editarProduto(editando, dados); else await NGApi.criarProduto(dados);
        await carregarHF();
        editandoHF = null; fotoHF = null;
        mensagemHF = { texto: `"${nome}" foi ${editando ? 'atualizado' : 'adicionado'} no catálogo.`, erro: false };
        switchView('hortifruti');
    } catch (e) {
        botao.disabled = false;
        avisoHF(e.message, true);
    }
}

function editarHF(id) {
    if (!itensHF.some(x => x.id === id)) return;
    editandoHF = id; fotoHF = null; mensagemHF = { texto: '', erro: false };
    switchView('hortifruti');
    document.getElementById('hf_nome').focus();
}
function cancelarEdicaoHF() { editandoHF = null; fotoHF = null; mensagemHF = { texto: '', erro: false }; switchView('hortifruti'); }
async function excluirHF(id) {
    const it = itensHF.find(x => x.id === id);
    if (!it || !confirm(`Excluir "${it.nome}" do catálogo? Essa ação não pode ser desfeita.`)) return;
    try {
        await NGApi.excluirProduto(id);
        await carregarHF();
        if (editandoHF === id) { editandoHF = null; fotoHF = null; }
        mensagemHF = { texto: `"${it.nome}" foi excluído.`, erro: false };
    } catch (e) { mensagemHF = { texto: e.message, erro: true }; }
    switchView('hortifruti');
}

// Inicialização automática
document.addEventListener("DOMContentLoaded", async () => {
    try {
        usuario = await NGApi.exigir('supermercado', '../login.html');
    } catch (e) {
        document.getElementById('mainViewport').innerHTML = `<div class="workspace-card"><p class="hf-msg erro">${esc(e.message)}</p></div>`;
        return;
    }
    atualizarCabecalho();
    const sair = document.querySelector('[data-sair]');
    if (sair) sair.addEventListener('click', () => NGApi.sair());
    try {
        const r = await NGApi.supermercado();
        if (r.dados) {
            ultimoSalvo = JSON.stringify(r.dados);          // se vier no formato antigo, a versão migrada é gravada na primeira navegação
            appData = normalizarDados(r.dados);
        } else {
            ultimoSalvo = JSON.stringify(appData);
        }
        if (NGApi.demo()) { appData.lojas = LOJAS_EXEMPLO; appData.promocoes = promosExemplo(); ultimoSalvo = JSON.stringify(appData); }
        await carregarHF();
    } catch (e) { console.warn('Não foi possível carregar os dados do servidor:', e.message); }
    switchView('perfil');
});
