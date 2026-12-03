/* =========================================================================
   validadores.js — validação de CNPJ e CEP (endereços somente do Brasil)

   CNPJ: aceita o formato numérico e o alfanumérico (Receita Federal, desde julho/2026).
         Confere tamanho, formato e os dois dígitos verificadores (módulo 11).
         Não consulta a Receita: um CNPJ matematicamente válido pode não existir.
   CEP:  confere 8 dígitos, faixa de CEPs do Brasil e, opcionalmente, a coerência com a UF.
         NGValidar.buscarCEP() consulta o ViaCEP para confirmar que o CEP existe e preencher o endereço.

   Telefone: opcional; DDD válido + celular (9 dígitos, começa com 9) ou fixo (8 dígitos, começa com 2 a 5).

   O servidor (servidor/app.py) repete as mesmas regras: nunca confie só no navegador.
   ========================================================================= */
(() => {
    'use strict';

    const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
        'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

    /* ---------------- CNPJ ---------------- */
    const limparCnpj = v => String(v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');

    function digitoCnpj(base) {
        const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        let soma = 0;
        for (let i = 0; i < base.length; i++) soma += (base.charCodeAt(i) - 48) * pesos[i];   // ASCII - 48: '0'..'9' = 0..9, 'A' = 17...
        const resto = soma % 11;
        return String(resto < 2 ? 0 : 11 - resto);
    }

    function formatarCnpj(v) {
        const c = limparCnpj(v).slice(0, 14);
        let s = c.slice(0, 2);
        if (c.length > 2) s += '.' + c.slice(2, 5);
        if (c.length > 5) s += '.' + c.slice(5, 8);
        if (c.length > 8) s += '/' + c.slice(8, 12);
        if (c.length > 12) s += '-' + c.slice(12, 14);
        return s;
    }

    function validarCnpj(valor) {
        const c = limparCnpj(valor);
        if (!c) return { ok: false, msg: 'Informe o CNPJ.' };
        if (c.length !== 14) return { ok: false, msg: 'O CNPJ deve ter 14 caracteres (formato 00.000.000/0000-00).' };
        if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c)) return { ok: false, msg: 'Use só números e letras A–Z nos 12 primeiros caracteres; os 2 últimos (dígitos verificadores) são numéricos.' };
        if (/^(\d)\1{13}$/.test(c)) return { ok: false, msg: 'CNPJ inválido: todos os dígitos são iguais.' };
        const dv1 = digitoCnpj(c.slice(0, 12));
        const dv2 = digitoCnpj(c.slice(0, 12) + dv1);
        if (c.slice(12) !== dv1 + dv2) return { ok: false, msg: 'CNPJ inválido: os dígitos verificadores não conferem. Revise o número.' };
        return { ok: true, valor: c, formatado: formatarCnpj(c) };
    }

    /* ---------------- CEP ---------------- */
    const limparCep = v => String(v ?? '').replace(/\D/g, '');

    function formatarCep(v) {
        const c = limparCep(v).slice(0, 8);
        return c.length > 5 ? c.slice(0, 5) + '-' + c.slice(5) : c;
    }

    // Faixas de CEP por estado (Correios). Serve para barrar CEP que não é do Brasil ou não é do estado informado.
    const FAIXAS_UF = [
        ['SP', 1000000, 19999999], ['RJ', 20000000, 28999999], ['ES', 29000000, 29999999], ['MG', 30000000, 39999999],
        ['BA', 40000000, 48999999], ['SE', 49000000, 49999999], ['PE', 50000000, 56999999], ['AL', 57000000, 57999999],
        ['PB', 58000000, 58999999], ['RN', 59000000, 59999999], ['CE', 60000000, 63999999], ['PI', 64000000, 64999999],
        ['MA', 65000000, 65999999], ['PA', 66000000, 68899999], ['AP', 68900000, 68999999], ['AM', 69000000, 69299999],
        ['RR', 69300000, 69399999], ['AM', 69400000, 69899999], ['AC', 69900000, 69999999], ['DF', 70000000, 72799999],
        ['GO', 72800000, 72999999], ['DF', 73000000, 73699999], ['GO', 73700000, 76799999], ['RO', 76800000, 76999999],
        ['TO', 77000000, 77999999], ['MT', 78000000, 78899999], ['MS', 79000000, 79999999], ['PR', 80000000, 87999999],
        ['SC', 88000000, 89999999], ['RS', 90000000, 99999999]
    ];

    function ufDoCep(cep) {
        const n = parseInt(limparCep(cep), 10);
        const f = FAIXAS_UF.find(([, de, ate]) => n >= de && n <= ate);
        return f ? f[0] : null;
    }

    function validarCep(valor, ufEsperada) {
        const c = limparCep(valor);
        if (!c) return { ok: false, msg: 'Informe o CEP.' };
        if (c.length !== 8) return { ok: false, msg: 'O CEP deve ter 8 números (formato 00000-000).' };
        if (/^(\d)\1{7}$/.test(c)) return { ok: false, msg: 'CEP inválido: todos os dígitos são iguais.' };
        const uf = ufDoCep(c);
        if (!uf) return { ok: false, msg: 'CEP fora da faixa de CEPs do Brasil.' };
        if (ufEsperada && uf !== ufEsperada) return { ok: false, msg: `Este CEP pertence a ${uf}, mas o estado selecionado é ${ufEsperada}.` };
        return { ok: true, valor: c, formatado: formatarCep(c), uf };
    }

    // Consulta o ViaCEP. Devolve {logradouro, bairro, cidade, uf}; null se o CEP não existe; lança erro se ficar sem rede.
    const cacheCep = new Map();
    async function buscarCEP(valor) {
        const c = limparCep(valor);
        if (cacheCep.has(c)) return cacheCep.get(c);
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 6000);
        try {
            const r = await fetch(`https://viacep.com.br/ws/${c}/json/`, { signal: ctl.signal });
            if (r.status === 400) { cacheCep.set(c, null); return null; }
            if (!r.ok) throw new Error('Serviço de CEP indisponível.');
            const d = await r.json();
            const res = d.erro ? null : { logradouro: d.logradouro || '', bairro: d.bairro || '', cidade: d.localidade || '', uf: d.uf || '' };
            cacheCep.set(c, res);
            return res;
        } finally { clearTimeout(t); }
    }

    /* ---------------- Telefone (Brasil) ---------------- */
    const DDDS = new Set([11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47,
        48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87,
        88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99]);

    function formatarTelefone(v) {
        const d = String(v ?? '').replace(/\D/g, '').slice(0, 11);
        if (d.length <= 2) return d.length ? '(' + d : '';
        const meio = (d.length > 10 || d[2] === '9') ? 7 : 6;   // celular começa com 9: (11) 91234-5678; fixo: (11) 2345-6789
        return `(${d.slice(0, 2)}) ${d.slice(2, meio)}` + (d.length > meio ? '-' + d.slice(meio) : '');
    }

    function validarTelefone(valor) {
        let d = String(valor ?? '').replace(/\D/g, '');
        if (!d) return { ok: true, vazio: true, formatado: '' };
        if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
        if (d.length < 10 || d.length > 11) return { ok: false, msg: 'Informe o DDD e o número, por exemplo (11) 91234-5678.' };
        if (!DDDS.has(Number(d.slice(0, 2)))) return { ok: false, msg: 'DDD inválido.' };
        const num = d.slice(2);
        if (num.length === 9 && num[0] !== '9') return { ok: false, msg: 'Celular com 9 dígitos deve começar com 9.' };
        if (num.length === 8 && !'2345'.includes(num[0])) return { ok: false, msg: 'Telefone fixo deve começar com 2, 3, 4 ou 5.' };
        return { ok: true, formatado: formatarTelefone(d) };
    }

    window.NGValidar = { UFS, limparCnpj, formatarCnpj, validarCnpj, limparCep, formatarCep, validarCep, ufDoCep, buscarCEP, formatarTelefone, validarTelefone };
})();
