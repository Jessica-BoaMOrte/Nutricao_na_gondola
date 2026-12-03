/* =========================================================================
   acessibilidade.js — botão opcional de acessibilidade

   Para usar em qualquer página, basta incluir (nesta ordem):
     <link rel="stylesheet" href="css/acessibilidade-widget.css">
     <script src="js/acessibilidade.js" defer></script>
   (em páginas dentro de subpastas, ajuste o caminho: ../css/... e ../js/...)

   O tradutor de Libras (VLibras) não faz parte deste painel: ele é carregado em
   todas as páginas por js/vlibras.js.

   - Nada é aplicado até a pessoa escolher: o site continua como está por padrão.
   - As escolhas ficam salvas só neste navegador (localStorage) e valem nas
     páginas que carregarem este script.
   - O painel é um diálogo não-modal: abre com o botão, fecha com Esc ou "Fechar"
     e devolve o foco ao botão.
   ========================================================================= */
(() => {
    'use strict';

    const CHAVE = 'ng-acessibilidade-v1';
    const TAMANHOS = [100, 115, 130, 150];                 // % de aumento do conteúdo
    const PADRAO = { tamanho: 0, contraste: 'padrao', espaco: false, imagens: false };

    /* ---------- Preferências salvas (com tolerância a navegador sem storage) ---------- */
    function ler() {
        try {
            const salvo = JSON.parse(localStorage.getItem(CHAVE) || '{}');
            const p = { ...PADRAO };
            for (const k of Object.keys(PADRAO)) if (typeof salvo[k] === typeof PADRAO[k]) p[k] = salvo[k];
            if (!['padrao', 'escuro', 'claro'].includes(p.contraste)) p.contraste = 'padrao';
            if (!(p.tamanho >= 0 && p.tamanho < TAMANHOS.length)) p.tamanho = 0;
            return p;
        } catch { return { ...PADRAO }; }
    }
    function gravar(p) { try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem storage: vale só nesta visita */ } }

    let prefs = ler();

    /* ---------- Aplicação das preferências na página ---------- */
    const raiz = document.documentElement;
    const alterna = (attr, ligado) => ligado ? raiz.setAttribute(attr, '') : raiz.removeAttribute(attr);

    function aplicar() {
        if (prefs.tamanho > 0) {
            raiz.setAttribute('data-ng-tamanho', '');
            raiz.style.setProperty('--ng-zoom', String(TAMANHOS[prefs.tamanho] / 100));
        } else {
            raiz.removeAttribute('data-ng-tamanho');
            raiz.style.removeProperty('--ng-zoom');
        }
        if (prefs.contraste === 'padrao') raiz.removeAttribute('data-ng-contraste');
        else raiz.setAttribute('data-ng-contraste', prefs.contraste);
        alterna('data-ng-espaco', prefs.espaco);
        alterna('data-ng-imagens', prefs.imagens);
        atualizarPainel();
    }

    /* ---------- Painel ---------- */
    const OPCOES = [
        { chave: 'espaco', rotulo: 'Espaçamento do texto', dica: 'Mais espaço entre linhas, palavras e letras' },
        { chave: 'imagens', rotulo: 'Ocultar imagens', dica: 'Menos distração visual' }
    ];
    const CONTRASTES = [['padrao', 'Padrão'], ['escuro', 'Escuro'], ['claro', 'Claro']];

    let botao, painel, status, aviso_el;

    function aviso(texto) { if (aviso_el) aviso_el.textContent = texto; }

    function montar() {
        const raizUi = document.createElement('div');
        raizUi.className = 'ng-a11y';
        raizUi.setAttribute('role', 'region');
        raizUi.setAttribute('aria-label', 'Opções de acessibilidade');
        raizUi.innerHTML = `
            <button type="button" class="ng-a11y-toggle" aria-expanded="false" aria-controls="ng-a11y-painel">
                <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="6.6" r="1.7" fill="currentColor"/><path d="M6.2 9.6c3.8 1.1 7.8 1.1 11.6 0M12 9.8v4.2m0 0-2.6 5m2.6-5 2.6 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
                <span>Acessibilidade</span>
            </button>
            <div id="ng-a11y-painel" class="ng-a11y-painel" role="dialog" aria-modal="false" aria-labelledby="ng-a11y-titulo" tabindex="-1" hidden>
                <div class="ng-a11y-topo">
                    <h2 id="ng-a11y-titulo">Acessibilidade</h2>
                    <button type="button" class="ng-a11y-fechar" data-ng-fechar>Fechar</button>
                </div>
                <p class="ng-a11y-intro">Escolha o que ajuda você. As opções ficam salvas neste navegador.</p>

                <div class="ng-a11y-grupo" role="group" aria-labelledby="ng-a11y-g-tamanho">
                    <span class="ng-a11y-rotulo" id="ng-a11y-g-tamanho">Tamanho do texto</span>
                    <div class="ng-a11y-tamanho">
                        <button type="button" data-ng-tamanho="-1" aria-label="Diminuir o texto">A−</button>
                        <output class="ng-a11y-valor" data-ng-valor></output>
                        <button type="button" data-ng-tamanho="1" aria-label="Aumentar o texto">A+</button>
                    </div>
                </div>

                <div class="ng-a11y-grupo" role="group" aria-labelledby="ng-a11y-g-contraste">
                    <span class="ng-a11y-rotulo" id="ng-a11y-g-contraste">Contraste</span>
                    <div class="ng-a11y-segmentos">
                        ${CONTRASTES.map(([v, t]) => `<button type="button" class="ng-a11y-seg ng-a11y-seg-${v}" data-ng-contraste="${v}" aria-pressed="false">${t}</button>`).join('')}
                    </div>
                </div>

                <ul class="ng-a11y-lista">
                    ${OPCOES.map(o => `<li><button type="button" role="switch" aria-checked="false" data-ng-opcao="${o.chave}" aria-describedby="ng-a11y-d-${o.chave}"><span class="ng-a11y-chave" aria-hidden="true"></span><span class="ng-a11y-texto"><strong>${o.rotulo}</strong><small id="ng-a11y-d-${o.chave}">${o.dica}</small></span></button></li>`).join('')}
                </ul>

                <button type="button" class="ng-a11y-reset" data-ng-reset>Restaurar padrão</button>
                <p class="ng-a11y-aviso" role="status" aria-live="polite"></p>
            </div>`;
        document.body.appendChild(raizUi);

        botao = raizUi.querySelector('.ng-a11y-toggle');
        painel = raizUi.querySelector('.ng-a11y-painel');
        status = raizUi.querySelector('[data-ng-valor]');
        aviso_el = raizUi.querySelector('.ng-a11y-aviso');

        botao.addEventListener('click', () => (painel.hidden ? abrir() : fechar(true)));
        painel.addEventListener('click', ev => {
            const alvo = ev.target.closest('button');
            if (!alvo) return;
            if (alvo.hasAttribute('data-ng-fechar')) return fechar(true);
            if (alvo.hasAttribute('data-ng-reset')) { prefs = { ...PADRAO }; gravar(prefs); aplicar(); aviso('Configurações restauradas ao padrão.'); return; }
            if (alvo.dataset.ngTamanho) {
                const novo = Math.min(TAMANHOS.length - 1, Math.max(0, prefs.tamanho + Number(alvo.dataset.ngTamanho)));
                prefs.tamanho = novo; gravar(prefs); aplicar();
                aviso(`Tamanho do texto: ${TAMANHOS[novo]}%.`);
                return;
            }
            if (alvo.dataset.ngContraste) {
                prefs.contraste = alvo.dataset.ngContraste; gravar(prefs); aplicar();
                aviso('Contraste: ' + CONTRASTES.find(c => c[0] === prefs.contraste)[1] + '.');
                return;
            }
            if (alvo.dataset.ngOpcao) {
                const k = alvo.dataset.ngOpcao;
                prefs[k] = !prefs[k]; gravar(prefs); aplicar();
                aviso(`${OPCOES.find(o => o.chave === k).rotulo}: ${prefs[k] ? 'ligado' : 'desligado'}.`);
            }
        });
        document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !painel.hidden) { ev.preventDefault(); fechar(true); } });
    }

    function abrir() {
        painel.hidden = false;
        botao.setAttribute('aria-expanded', 'true');
        painel.focus();
    }
    function fechar(devolverFoco) {
        painel.hidden = true;
        botao.setAttribute('aria-expanded', 'false');
        if (devolverFoco) botao.focus();
    }

    function atualizarPainel() {
        if (!painel) return;
        status.textContent = TAMANHOS[prefs.tamanho] + '%';
        painel.querySelector('[data-ng-tamanho="-1"]').disabled = prefs.tamanho === 0;
        painel.querySelector('[data-ng-tamanho="1"]').disabled = prefs.tamanho === TAMANHOS.length - 1;
        painel.querySelectorAll('[data-ng-contraste]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ngContraste === prefs.contraste)));
        painel.querySelectorAll('[data-ng-opcao]').forEach(b => b.setAttribute('aria-checked', String(!!prefs[b.dataset.ngOpcao])));
    }

    /* ---------- Início ---------- */
    function iniciar() { montar(); aplicar(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
})();
