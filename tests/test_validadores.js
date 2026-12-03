// Testes do módulo do navegador (js/validadores.js). Rodar:  node tests/test_validadores.js
const fs = require('fs'), path = require('path'), assert = require('assert');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'validadores.js'), 'utf8'));
const V = window.NGValidar;
let n = 0; const t = (nome, fn) => { fn(); n++; console.log('ok -', nome); };

t('CNPJ válidos (numérico e alfanumérico)', () => {
    for (const c of ['11.222.333/0001-81', '12.345.678/0001-95', '11222333000181', '12.ABC.345/01DE-35', '00.000.000/E08G-12', '12.abc.345/01de-35'])
        assert.ok(V.validarCnpj(c).ok, c);
});
t('CNPJ inválidos', () => {
    for (const c of ['', '123', '12.345.678/0001-90', '98.765.432/0001-10', '11.111.111/1111-11', '11.222.333/0001-82', '12.ABC.345/01DE-3A'])
        assert.ok(!V.validarCnpj(c).ok, c);
});
t('máscara do CNPJ', () => { assert.strictEqual(V.formatarCnpj('11222333000181'), '11.222.333/0001-81'); assert.strictEqual(V.formatarCnpj('1122'), '11.22'); });
t('CEP válidos', () => {
    assert.ok(V.validarCep('05422001').ok); assert.ok(V.validarCep('13060-002', 'SP').ok);
    assert.ok(V.validarCep('70040-010', 'DF').ok); assert.ok(V.validarCep('69301-000', 'RR').ok);
});
t('CEP inválidos', () => { for (const c of ['', '1234', '00000-000', '11111-111', '00100-000', 'abcde-fgh']) assert.ok(!V.validarCep(c).ok, c); });
t('CEP x UF', () => { assert.ok(!V.validarCep('05422-001', 'RJ').ok); assert.strictEqual(V.ufDoCep('20040-020'), 'RJ'); });
t('máscara do CEP', () => { assert.strictEqual(V.formatarCep('05422001'), '05422-001'); assert.strictEqual(V.formatarCep('0542'), '0542'); });
t('telefone', () => {
    for (const v of ['', '11912345678', '(11) 2345-6789', '+55 21 98765-4321']) assert.ok(V.validarTelefone(v).ok, v);
    for (const v of ['123', '1191234567', '10912345678', '(11) 81234-5678', '(11) 62345-6789']) assert.ok(!V.validarTelefone(v).ok, v);
    assert.strictEqual(V.validarTelefone('11912345678').formatado, '(11) 91234-5678');
    assert.strictEqual(V.formatarTelefone('1191234'), '(11) 91234'); assert.strictEqual(V.formatarTelefone('11912345678'), '(11) 91234-5678');
});
console.log(`\n${n} grupos de teste passaram.`);
