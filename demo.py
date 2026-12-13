from datetime import date, timedelta

from main import (
    Cliente,
    Compra,
    NovoProduto,
    Vendedor,
    criar_cliente,
    criar_produto,
    criar_vendedor,
    transaction,
    vender,
)
from contextlib import contextmanager

catalogo = [
    ("Affinity Designer", 169, 32),
    ("Bitwarden Teams", 210, 6),
    ("DaVinci Resolve Studio", 1499, 8),
    ("Figma Professional", 990, 24),
    ("JetBrains All Products", 1990, 12),
    ("Microsoft 365", 359, 42),
    ("Notion Plus", 480, 5),
    ("Sketch", 549, 19),
    ("Windows 11 Pro", 899, 28),
]

with contextmanager(transaction)() as db:
    for table in ("CLIENTE", "VENDEDOR", "PRODUTO"):
        if db.execute(f"SELECT 1 FROM {table} LIMIT 1"):
            raise SystemExit("A demonstração exige um banco vazio.")
    clientes = [
        criar_cliente(Cliente(nome=nome, telefone="4300000000"), db)["cliente_id"]
        for nome in ("Ana Prado", "Rui Alves", "Rosa Lima")
    ]
    equipe = [
        criar_vendedor(Vendedor(nome=nome), db)["vendedor_id"]
        for nome in ("Joana Silva", "Pedro Reis")
    ]
    for i, (nome, preco, saldo) in enumerate(catalogo):
        item = criar_produto(
            NovoProduto(
                nome=nome,
                preco_real=preco * 7 // 10,
                preco_venda=preco,
                quantidade=saldo,
            ),
            db,
        )
        vender(
            Compra(
                produto_id=item["produto_id"],
                cliente_id=clientes[i % 3],
                vendedor_id=equipe[i % 2],
                quantidade=i % 4 + 1,
                data_pagamento=date.today() - timedelta(days=i),
            ),
            db,
        )
