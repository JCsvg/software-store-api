# Avesso · controle de estoque

[**Abrir loja de roupas**](https://jcsvg.github.io/software-store-api/) · [Código da demonstração](loja/)

[![Vitrine da loja Avesso](imagens/readme/avesso.png)](https://jcsvg.github.io/software-store-api/)

Os dois canais de venda compartilham saldos entre abas do navegador. A vitrine tem 12 produtos (45 variações de tamanho) em duas filiais, com filtros e sacola. A compra pelo site baixa o mesmo saldo que a área da loja usa, gera um pedido com código de retirada e aparece na aba Retiradas. Cada peça tem página própria com o saldo das duas lojas, e as Análises mostram a receita por dia e a curva ABC. Nomes e preços são inventados. As fotos são do Pexels, com [créditos por foto](loja/fotos/CREDITOS.txt). Os perfis, o crédito e os pagamentos são simulados localmente. A leitura de câmera depende do suporte a BarcodeDetector. Também é possível digitar o código.

Use `python -m http.server 4183 --directory loja` e abra http://localhost:4183. Execute `node --test tests/loja.mjs` com Node 22.

## API original de licenças

Projeto de Banco de Dados I da UEL. O painel permite consultar licenças de software e registrar vendas. A API grava a compra, o pagamento e a baixa de estoque na mesma transação.

| Consulta de estoque | Histórico de vendas |
| :---: | :---: |
| ![Consulta de estoque](imagens/readme/estoque-menu.webp) | ![Histórico de vendas](imagens/readme/estoque-vendas.webp) |

## Ferramentas usadas

| Ferramenta | Uso no projeto |
| --- | --- |
| Python e FastAPI | API de produtos, clientes e compras. |
| MySQL 8.4 e InnoDB | Transações e bloqueio do saldo durante a venda. |
| TypeScript, HTML e CSS | Filtros de produtos e formulário de venda. |
| Docker Compose e pytest | Banco isolado para os testes de integração. |

[Esquema SQL](database/01-schema.sql) · [Testes de integração](tests/test_store.py)

## Executar localmente

Use Python 3.11 ou superior, Node.js 22 e Docker Compose v2. Na raiz do projeto, execute em Bash

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
docker compose up -d --wait
npm ci
npm run build
python demo.py
uvicorn main:app
```

Abra o [painel](http://127.0.0.1:8000/) ou o [Swagger UI](http://127.0.0.1:8000/docs). O comando opcional `python demo.py` popula um banco vazio com 9 produtos, 3 clientes, 2 vendedores e 9 vendas fictícias. Para começar com dados próprios, pule o comando e use o Swagger UI para cadastrar clientes, vendedores e produtos.

O Compose inicializa um volume MySQL na primeira execução. A API usa as variáveis de ambiente `DB_HOST` (127.0.0.1), `DB_PORT` (33306), `DB_USER` (loja), `DB_NAME` (loja) e `DB_PASSWORD` (local). Use `docker compose down` para encerrar o banco e preservar o volume.

## Registrar uma venda

Com a demonstração carregada, execute em outro terminal

```bash
curl -X POST http://127.0.0.1:8000/api/compras \
  -H 'Content-Type: application/json' \
  -d '{"produto_id":1,"cliente_id":1,"vendedor_id":1,"quantidade":2}'
```

A API calcula o total de R$ 338,00 com o preço cadastrado. O saldo passa de 31 para 29. A consulta com `FOR UPDATE` bloqueia a linha até o fim da transação. Se o saldo for insuficiente, a API retorna 409. Para cancelar, envie `DELETE /api/compras/{id}` com o ID da compra. A operação repõe o saldo e remove o pagamento.

## Testar e compilar

- `bash test.sh` executa o pytest em outro MySQL, na porta 33307, e remove o volume de teste ao terminar. Ative o ambiente virtual antes de rodar.
- `npm run build` verifica os tipos e compila `web/app.ts` para JavaScript.
