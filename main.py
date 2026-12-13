import os
from datetime import date
from decimal import Decimal
from typing import Annotated

import pymysql
from fastapi import Depends, FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, PositiveInt

app = FastAPI(title="Software Store API", version="1.0.0")


def connect():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "33306")),
        user=os.getenv("DB_USER", "loja"),
        password=os.getenv("DB_PASSWORD", "local"),
        database=os.getenv("DB_NAME", "loja"),
        cursorclass=pymysql.cursors.DictCursor,
        charset="utf8mb4",
    )


def transaction():
    with connect() as connection:
        try:
            with connection.cursor() as cursor:
                yield cursor
            connection.commit()
        except pymysql.IntegrityError as error:
            connection.rollback()
            raise HTTPException(
                409, "Registro vinculado ou referência inválida."
            ) from error
        except Exception:
            connection.rollback()
            raise


DB = Annotated[pymysql.cursors.DictCursor, Depends(transaction, scope="function")]


def one(db, sql, params):
    db.execute(sql, params)
    row = db.fetchone()
    if row is None:
        raise HTTPException(404, "Registro não encontrado.")
    return row


class Entrada(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Vendedor(Entrada):
    nome: str = Field(min_length=1, max_length=100)


class Cliente(Vendedor):
    telefone: str = Field(min_length=1, max_length=25)


class Produto(Entrada):
    nome: str = Field(min_length=1, max_length=100)
    preco_real: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    preco_venda: Decimal = Field(gt=0, max_digits=10, decimal_places=2)


class Estoque(Entrada):
    quantidade: int = Field(ge=0, le=2147483647)


class NovoProduto(Produto, Estoque):
    pass


class Compra(Entrada):
    cliente_id: PositiveInt
    vendedor_id: PositiveInt
    produto_id: PositiveInt
    quantidade: int = Field(gt=0, le=999999)
    data_pagamento: date = Field(default_factory=date.today)


def remove(db, sql, codigo):
    if not db.execute(sql, (codigo,)):
        raise HTTPException(404, "Registro não encontrado.")


@app.get("/api/clientes")
def listar_clientes(db: DB, nome: str = ""):
    db.execute(
        "SELECT * FROM CLIENTE WHERE LOCATE(%s, nome) > 0 ORDER BY nome, cliente_id",
        (nome,),
    )
    return db.fetchall()


@app.get("/api/clientes/{codigo}")
def obter_cliente(codigo: int, db: DB):
    return one(db, "SELECT * FROM CLIENTE WHERE CLIENTE.cliente_id=%s", (codigo,))


@app.post("/api/clientes", status_code=201)
def criar_cliente(dados: Cliente, db: DB):
    db.execute(
        "INSERT INTO CLIENTE (nome, telefone) VALUES (%s, %s)",
        (
            dados.nome,
            dados.telefone,
        ),
    )
    codigo = db.lastrowid
    return obter_cliente(codigo, db)


@app.put("/api/clientes/{codigo}")
def editar_cliente(codigo: int, dados: Cliente, db: DB):
    db.execute(
        "UPDATE CLIENTE SET nome=%s, telefone=%s WHERE cliente_id=%s",
        (dados.nome, dados.telefone, codigo),
    )
    return obter_cliente(codigo, db)


@app.delete("/api/clientes/{codigo}", status_code=204)
def excluir_cliente(codigo: int, db: DB):
    remove(db, "DELETE FROM CLIENTE WHERE cliente_id=%s", codigo)


@app.get("/api/vendedores")
def listar_vendedores(db: DB, nome: str = ""):
    db.execute(
        "SELECT * FROM VENDEDOR WHERE LOCATE(%s, nome) > 0 ORDER BY nome, vendedor_id",
        (nome,),
    )
    return db.fetchall()


@app.get("/api/vendedores/{codigo}")
def obter_vendedor(codigo: int, db: DB):
    return one(db, "SELECT * FROM VENDEDOR WHERE VENDEDOR.vendedor_id=%s", (codigo,))


@app.post("/api/vendedores", status_code=201)
def criar_vendedor(dados: Vendedor, db: DB):
    db.execute("INSERT INTO VENDEDOR (nome) VALUES (%s)", (dados.nome,))
    codigo = db.lastrowid
    return obter_vendedor(codigo, db)


@app.put("/api/vendedores/{codigo}")
def editar_vendedor(codigo: int, dados: Vendedor, db: DB):
    db.execute("UPDATE VENDEDOR SET nome=%s WHERE vendedor_id=%s", (dados.nome, codigo))
    return obter_vendedor(codigo, db)


@app.delete("/api/vendedores/{codigo}", status_code=204)
def excluir_vendedor(codigo: int, db: DB):
    remove(db, "DELETE FROM VENDEDOR WHERE vendedor_id=%s", codigo)


@app.get("/api/produtos")
def listar_produtos(db: DB, nome: str = ""):
    db.execute(
        "SELECT PRODUTO.*, quantidade FROM PRODUTO JOIN ESTOQUE USING (produto_id) WHERE LOCATE(%s, nome) > 0 ORDER BY nome, produto_id",
        (nome,),
    )
    return db.fetchall()


@app.get("/api/produtos/{codigo}")
def obter_produto(codigo: int, db: DB):
    return one(
        db,
        "SELECT PRODUTO.*, quantidade FROM PRODUTO JOIN ESTOQUE USING (produto_id) WHERE PRODUTO.produto_id=%s",
        (codigo,),
    )


@app.post("/api/produtos", status_code=201)
def criar_produto(dados: NovoProduto, db: DB):
    db.execute(
        "INSERT INTO PRODUTO (nome, preco_real, preco_venda) VALUES (%s, %s, %s)",
        (
            dados.nome,
            dados.preco_real,
            dados.preco_venda,
        ),
    )
    codigo = db.lastrowid
    db.execute(
        "INSERT INTO ESTOQUE (produto_id, quantidade) VALUES (%s, %s)",
        (codigo, dados.quantidade),
    )
    return obter_produto(codigo, db)


@app.put("/api/produtos/{codigo}")
def editar_produto(codigo: int, dados: Produto, db: DB):
    db.execute(
        "UPDATE PRODUTO SET nome=%s, preco_real=%s, preco_venda=%s WHERE produto_id=%s",
        (dados.nome, dados.preco_real, dados.preco_venda, codigo),
    )
    return obter_produto(codigo, db)


@app.delete("/api/produtos/{codigo}", status_code=204)
def excluir_produto(codigo: int, db: DB):
    remove(db, "DELETE FROM PRODUTO WHERE produto_id=%s", codigo)


@app.get("/api/estoque")
def listar_estoque(db: DB):
    db.execute("SELECT * FROM ESTOQUE ORDER BY produto_id")
    return db.fetchall()


@app.put("/api/estoque/{produto_id}")
def ajustar_estoque(produto_id: int, dados: Estoque, db: DB):
    db.execute(
        "UPDATE ESTOQUE SET quantidade=%s WHERE produto_id=%s",
        (dados.quantidade, produto_id),
    )
    return obter_produto(produto_id, db)


VENDAS = """
    SELECT c.*, p.nome AS produto, v.nome AS vendedor, a.nome AS cliente,
           pg.data_pagamento, pg.pagamento_id
    FROM COMPRA c
    JOIN PRODUTO p USING (produto_id)
    JOIN VENDEDOR v USING (vendedor_id)
    JOIN CLIENTE a USING (cliente_id)
    JOIN PAGAMENTO pg USING (compra_id)
"""


@app.get("/api/compras")
def compras(
    db: DB,
    cliente_id: int | None = None,
    vendedor_id: int | None = None,
    produto_id: int | None = None,
    inicio: date | None = None,
    fim: date | None = None,
):
    if inicio and fim and inicio > fim:
        raise HTTPException(422, "Intervalo inválido.")
    filtros = []
    valores = []
    for campo, valor in [
        ("c.cliente_id =", cliente_id),
        ("c.vendedor_id =", vendedor_id),
        ("c.produto_id =", produto_id),
        ("pg.data_pagamento >=", inicio),
        ("pg.data_pagamento <=", fim),
    ]:
        if valor is not None:
            filtros.append(campo + " %s")
            valores.append(valor)
    where = " WHERE " + " AND ".join(filtros) if filtros else ""
    db.execute(
        VENDAS + where + " ORDER BY pg.data_pagamento DESC, c.compra_id DESC", valores
    )
    return db.fetchall()


@app.get("/api/compras/{codigo}")
def obter_compra(codigo: int, db: DB):
    return one(db, VENDAS + " WHERE c.compra_id=%s", (codigo,))


@app.post("/api/compras", status_code=201)
def vender(dados: Compra, db: DB):
    produto = one(
        db,
        "SELECT preco_venda, quantidade FROM PRODUTO JOIN ESTOQUE USING (produto_id) WHERE produto_id=%s FOR UPDATE",
        (dados.produto_id,),
    )
    if produto["quantidade"] < dados.quantidade:
        raise HTTPException(409, "Estoque insuficiente.")
    total = produto["preco_venda"] * dados.quantidade
    db.execute(
        "UPDATE ESTOQUE SET quantidade=quantidade-%s WHERE produto_id=%s",
        (dados.quantidade, dados.produto_id),
    )
    db.execute(
        """INSERT INTO COMPRA (cliente_id, vendedor_id, produto_id, quantidade, valor_pago)
                VALUES (%s, %s, %s, %s, %s)""",
        (
            dados.cliente_id,
            dados.vendedor_id,
            dados.produto_id,
            dados.quantidade,
            total,
        ),
    )
    codigo = db.lastrowid
    db.execute(
        "INSERT INTO PAGAMENTO (compra_id, valor_pago, data_pagamento) VALUES (%s, %s, %s)",
        (codigo, total, dados.data_pagamento),
    )
    return obter_compra(codigo, db)


@app.delete("/api/compras/{codigo}", status_code=204)
def cancelar(codigo: int, db: DB):
    compra = one(
        db,
        "SELECT produto_id, quantidade FROM COMPRA WHERE compra_id=%s FOR UPDATE",
        (codigo,),
    )
    db.execute(
        "UPDATE ESTOQUE SET quantidade=quantidade+%s WHERE produto_id=%s",
        (compra["quantidade"], compra["produto_id"]),
    )
    remove(db, "DELETE FROM COMPRA WHERE compra_id=%s", codigo)


@app.get("/api/pagamentos")
def pagamentos(db: DB):
    db.execute("SELECT * FROM PAGAMENTO ORDER BY pagamento_id DESC")
    return db.fetchall()


app.mount("/", StaticFiles(directory="web", html=True), name="web")
