"""Testes dos validadores de CNPJ/CEP (servidor) e do salvamento do portal do fornecedor.
Rodar:  python tests/test_validadores.py
"""
import io, json, os, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'servidor'))
import app as srv


class CNPJ(unittest.TestCase):
    def test_validos(self):
        for c in ('11.222.333/0001-81', '12.345.678/0001-95', '11222333000181',
                  '12.ABC.345/01DE-35',          # exemplo oficial Serpro/Receita
                  '00.000.000/E08G-12'):         # primeiro CNPJ alfanumérico emitido
            self.assertEqual(srv.validar_cnpj(c).replace('.', '').replace('/', '').replace('-', ''), c.replace('.', '').replace('/', '').replace('-', ''))

    def test_formata(self):
        self.assertEqual(srv.validar_cnpj('11222333000181'), '11.222.333/0001-81')

    def test_invalidos(self):
        for c in ('', '123', '12.345.678/0001-90', '98.765.432/0001-10', '11.111.111/1111-11',
                  '00.000.000/0000-00', '11.222.333/0001-82', '12.ABC.345/01DE-36', '12.ABC.345/01DE-3A'):
            with self.assertRaises(srv.Erro, msg=c):
                srv.validar_cnpj(c)


class CEP(unittest.TestCase):
    def test_validos(self):
        self.assertEqual(srv.validar_cep('05422001'), '05422-001')
        self.assertEqual(srv.validar_cep('13060-002', 'SP'), '13060-002')
        self.assertEqual(srv.validar_cep('70040-010', 'DF'), '70040-010')
        self.assertEqual(srv.validar_cep('69301-000', 'RR'), '69301-000')

    def test_invalidos(self):
        for c in ('', '1234', '123456789', '00000-000', '11111-111', 'abcde-fgh', '00100-000'):
            with self.assertRaises(srv.Erro, msg=c):
                srv.validar_cep(c)

    def test_uf_incoerente(self):
        with self.assertRaises(srv.Erro):
            srv.validar_cep('05422-001', 'RJ')


class Telefone(unittest.TestCase):
    def test_validos(self):
        self.assertEqual(srv.validar_telefone('11912345678'), '(11) 91234-5678')
        self.assertEqual(srv.validar_telefone('(11) 2345-6789'), '(11) 2345-6789')
        self.assertEqual(srv.validar_telefone('+55 21 98765-4321'), '(21) 98765-4321')
        self.assertEqual(srv.validar_telefone(''), '')            # opcional

    def test_invalidos(self):
        for v in ('123', '1191234567', '10912345678', '(11) 81234-5678', '(11) 62345-6789', '119123456789'):
            with self.assertRaises(srv.Erro, msg=v):
                srv.validar_telefone(v)


class Horario(unittest.TestCase):
    ok = {'semana': {'aberto': True, 'abre': '07:00', 'fecha': '22:00'}, 'sabado': {'aberto': True, 'abre': '08:00', 'fecha': '21:00'},
          'domingo': {'aberto': False, 'abre': '', 'fecha': ''}}

    def test_valido(self):
        srv.validar_horario(self.ok, 'Loja')
        srv.validar_horario(None, 'Loja')
        srv.validar_horario({'semana': {'aberto': True, 'abre': '', 'fecha': ''}}, 'Loja')      # loja migrada, ainda sem horário

    def test_invalidos(self):
        for h in ({'semana': {'aberto': True, 'abre': '22:00', 'fecha': '07:00'}},
                  {'semana': {'aberto': True, 'abre': '25:00', 'fecha': '26:00'}},
                  {'semana': {'aberto': True, 'abre': '07:00', 'fecha': ''}},
                  {'semana': {'aberto': 'sim'}}, 'abc'):
            with self.assertRaises(srv.Erro, msg=str(h)):
                srv.validar_horario(h, 'Loja')


class Promocoes(unittest.TestCase):
    ok = {'alimentoId': 'alimento-001', 'alimentoNome': 'Banana', 'tipo': 'promocao', 'precoDe': 7.99, 'precoPor': 5.99, 'unidade': 'kg',
          'inicio': '2026-12-01', 'fim': '2026-12-07', 'todasLojas': True, 'lojas': []}

    def test_valida(self):
        srv.validar_promocao(self.ok)
        srv.validar_promocao({**self.ok, 'tipo': 'safra', 'precoPor': None, 'precoDe': None, 'unidade': ''})        # safra/destaque não têm preço
        srv.validar_promocao({**self.ok, 'precoDe': None})
        srv.validar_promocao({**self.ok, 'todasLojas': False, 'lojas': [1700000000000]})

    def test_invalidas(self):
        for k, v in (('precoPor', 0), ('precoPor', '5'), ('precoPor', True), ('precoPor', float('nan')), ('precoDe', 5.0), ('fim', '2026-11-30'),
                     ('inicio', '2026-13-01'), ('inicio', ''), ('tipo', 'liquidacao'), ('unidade', 'litro'), ('alimentoId', ''),
                     ('todasLojas', False), ('observacao', 'x' * 201)):
            with self.assertRaises(srv.Erro, msg=f'{k}={v}'):
                srv.validar_promocao({**self.ok, k: v})
        with self.assertRaises(srv.Erro):
            srv.validar_promocao({**self.ok, 'todasLojas': False, 'lojas': ['a']})


class Salvamento(unittest.TestCase):
    """Chama a rota do portal do fornecedor como o navegador faria (WSGI, sem rede)."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        srv.DB = base; srv.ARQ_USUARIOS = base / 'usuarios.json'; srv.ARQ_MERCADO = base / 'supermercado.json'
        srv.ARQ_CONFIG = base / 'config.json'; srv._config = None
        srv.ITERACOES = 1000

    def tearDown(self):
        self.tmp.cleanup()

    def chamar(self, metodo, caminho, corpo=None, token=None):
        raw = json.dumps(corpo).encode() if corpo is not None else b''
        env = {'REQUEST_METHOD': metodo, 'PATH_INFO': caminho, 'CONTENT_LENGTH': str(len(raw)), 'wsgi.input': io.BytesIO(raw), 'REMOTE_ADDR': '1.2.3.4'}
        if token:
            env['HTTP_AUTHORIZATION'] = 'Bearer ' + token
        status = []
        out = srv.application(env, lambda st, h: status.append(int(st.split()[0])))
        return status[0], json.loads(b''.join(out))

    def test_fluxo(self):
        st, r = self.chamar('POST', '/api/cadastro', {'nome': 'Forn Teste', 'email': 'f@x.com', 'senha': '12345678', 'perfil': 'supermercado'})
        self.assertEqual(st, 201)
        t = r['token']
        ok = {'fornecedores': [{'id': 1, 'nome': 'A', 'cnpj': '11222333000181', 'segmento': 'H'}],
              'locais': [{'id': 1, 'cep': '05422001', 'logradouro': 'x', 'uf': 'SP', 'pais': 'Brasil', 'hub': 'h'}]}
        st, _ = self.chamar('PUT', '/api/supermercado', {'dados': ok}, t)
        self.assertEqual(st, 200)
        st, r = self.chamar('GET', '/api/supermercado', None, t)
        self.assertEqual(r['dados']['fornecedores'][0]['cnpj'], '11.222.333/0001-81')     # normalizado
        self.assertEqual(r['dados']['locais'][0]['cep'], '05422-001')

        loja = {'id': 1, 'nome': 'Sonda Pinheiros', 'cep': '05422001', 'logradouro': 'x', 'uf': 'SP', 'pais': 'Brasil', 'horario': Horario.ok}
        st, _ = self.chamar('PUT', '/api/supermercado', {'dados': {'fornecedores': [], 'lojas': [loja]}}, t)
        self.assertEqual(st, 200)
        st, r = self.chamar('GET', '/api/supermercado', None, t)
        self.assertEqual(r['dados']['lojas'][0]['cep'], '05422-001')

        promo = {**Promocoes.ok}
        st, _ = self.chamar('PUT', '/api/supermercado', {'dados': {'promocoes': [promo]}}, t)
        self.assertEqual(st, 200)
        st, r = self.chamar('GET', '/api/supermercado', None, t)
        self.assertEqual(r['dados']['promocoes'][0]['precoPor'], 5.99)

        casos = [
            {'promocoes': [{**promo, 'precoPor': -1}]},
            {'promocoes': [{**promo, 'fim': '2020-01-01'}]},
            {'promocoes': ['x']},
            {'lojas': [{**loja, 'cep': '00000-000'}]},
            {'lojas': [{**loja, 'uf': 'RJ'}]},
            {'lojas': [{**loja, 'pais': 'Argentina'}]},
            {'lojas': [{**loja, 'horario': {'semana': {'aberto': True, 'abre': '22:00', 'fecha': '07:00'}}}]},
            {'fornecedores': [{'cnpj': '11.222.333/0001-82'}]},                                  # DV errado
            {'locais': [{'cep': '00000-000'}]},                                                  # CEP inválido
            {'locais': [{'cep': '05422-001', 'uf': 'RJ'}]},                                      # UF não bate
            {'locais': [{'cep': '05422-001', 'uf': 'SP', 'pais': 'Portugal'}]},                  # fora do Brasil
            {'locais': [{'cep': '05422-001', 'uf': 'XX'}]},                                      # UF inexistente
        ]
        for dados in casos:
            st, r = self.chamar('PUT', '/api/supermercado', {'dados': dados}, t)
            self.assertEqual(st, 400, dados)
            self.assertIn('erro', r)


class Perfil(Salvamento):
    """Nome, dados de contato, foto e senha do Time Sonda."""
    PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

    def setUp(self):
        super().setUp()
        base = Path(self.tmp.name)
        srv.RAIZ = base; srv.PASTA_PERFIS = base / 'assets' / 'img' / 'perfis'

    def test_perfil(self):
        st, r = self.chamar('POST', '/api/cadastro', {'nome': 'Maria Souza', 'email': 'maria@x.com', 'senha': 'senha-antiga', 'perfil': 'supermercado'})
        t = r['token']
        # editar dados
        st, r = self.chamar('PUT', '/api/perfil', {'nome': 'Maria S. Souza', 'cargo': 'Compradora', 'setor': 'Compras', 'telefone': '11912345678', 'sobre': 'Oi!'}, t)
        self.assertEqual(st, 200)
        self.assertEqual(r['usuario']['telefone'], '(11) 91234-5678')
        st, r = self.chamar('GET', '/api/eu', None, t)
        self.assertEqual((r['usuario']['nome'], r['usuario']['cargo'], r['usuario']['email']), ('Maria S. Souza', 'Compradora', 'maria@x.com'))
        for ruim in ({'nome': 'Ma'}, {'nome': 'Maria Souza', 'telefone': '123'}, {'nome': 'Maria Souza', 'sobre': 'x' * 301}):
            st, _ = self.chamar('PUT', '/api/perfil', ruim, t)
            self.assertEqual(st, 400, ruim)
        st, _ = self.chamar('PUT', '/api/perfil', {'nome': 'Sem login'})
        self.assertEqual(st, 401)
        # foto: salva, troca (apaga a antiga) e remove
        st, r = self.chamar('PUT', '/api/perfil/foto', {'imagem': self.PNG}, t)
        self.assertEqual(st, 200)
        f1 = Path(srv.RAIZ) / r['usuario']['foto']
        self.assertTrue(f1.is_file())
        st, r = self.chamar('PUT', '/api/perfil/foto', {'imagem': self.PNG}, t)
        f2 = Path(srv.RAIZ) / r['usuario']['foto']
        self.assertTrue(f2.is_file() and not f1.exists() and f1 != f2)
        st, _ = self.chamar('PUT', '/api/perfil/foto', {'imagem': 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='}, t)
        self.assertEqual(st, 400)
        st, r = self.chamar('DELETE', '/api/perfil/foto', None, t)
        self.assertIsNone(r['usuario']['foto'])
        self.assertFalse(f2.exists())
        # senha
        for corpo, esperado in (({'atual': 'errada!!!', 'nova': 'nova-senha-1'}, 403), ({'atual': 'senha-antiga', 'nova': 'curta'}, 400),
                                ({'atual': 'senha-antiga', 'nova': 'senha-antiga'}, 400)):
            st, _ = self.chamar('POST', '/api/perfil/senha', corpo, t)
            self.assertEqual(st, esperado, corpo)
        st, _ = self.chamar('POST', '/api/perfil/senha', {'atual': 'senha-antiga', 'nova': 'nova-senha-1'}, t)
        self.assertEqual(st, 200)
        self.assertEqual(self.chamar('POST', '/api/login', {'email': 'maria@x.com', 'senha': 'senha-antiga'})[0], 401)
        self.assertEqual(self.chamar('POST', '/api/login', {'email': 'maria@x.com', 'senha': 'nova-senha-1'})[0], 200)

    def test_fluxo(self):      # herdado de Salvamento: não repetir
        pass


if __name__ == '__main__':
    unittest.main(verbosity=2)
