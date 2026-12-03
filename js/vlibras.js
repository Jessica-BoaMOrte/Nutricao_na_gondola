/* =========================================================================
   vlibras.js — tradutor de Libras (VLibras, serviço do governo federal)

   Carregado em TODAS as páginas do site. O botão do VLibras fica sempre visível
   na lateral direita; a pessoa clica nele quando quiser a tradução.
   Precisa de internet (https://vlibras.gov.br). Se não carregar, o site continua
   funcionando normalmente.
   ========================================================================= */
(() => {
    'use strict';
    if (document.querySelector('[vw]')) return;                 // já existe nesta página

    function iniciar() {
        const caixa = document.createElement('div');
        caixa.setAttribute('vw', '');
        caixa.className = 'enabled';
        caixa.innerHTML = '<div vw-access-button class="active"></div><div vw-plugin-wrapper><div class="vw-plugin-top-wrapper"></div></div>';
        document.body.appendChild(caixa);

        const s = document.createElement('script');
        s.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
        s.onload = () => { try { new window.VLibras.Widget('https://vlibras.gov.br/app'); } catch (e) { console.warn('VLibras:', e); } };
        s.onerror = () => { caixa.remove(); console.warn('VLibras: não foi possível carregar (sem internet?).'); };
        document.head.appendChild(s);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
})();
