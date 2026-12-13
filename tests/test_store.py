import os
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from main import app

api = TestClient(app)


@pytest.fixture
def sale():
    if os.getenv("DB_PORT") != "33307" or not os.getenv(
        "COMPOSE_PROJECT_NAME", ""
    ).startswith("storetests"):
        pytest.fail("Execute bash test.sh para usar um banco isolado.")
    customer = api.post(
        "/api/clientes", json={"nome": "Ana", "telefone": "43999998888"}
    ).json()
    seller = api.post("/api/vendedores", json={"nome": "José"}).json()
    product = api.post(
        "/api/produtos",
        json={
            "nome": "Editor",
            "preco_real": 10,
            "preco_venda": "19.90",
            "quantidade": 2,
        },
    ).json()
    return {
        "cliente_id": customer["cliente_id"],
        "vendedor_id": seller["vendedor_id"],
        "produto_id": product["produto_id"],
        "quantidade": 2,
        "data_pagamento": "2026-10-03",
    }


def stock(sale):
    return api.get(f"/api/produtos/{sale['produto_id']}").json()["quantidade"]


def test_sale_and_cancel(sale):
    response = api.post("/api/compras", json=sale)
    assert response.status_code == 201, response.text
    row = response.json()
    assert row["valor_pago"] == 39.8
    assert stock(sale) == 0
    assert api.delete(f"/api/clientes/{sale['cliente_id']}").status_code == 409
    assert api.get(
        "/api/compras",
        params={"vendedor_id": sale["vendedor_id"], "inicio": "2026-10-03"},
    ).json() == [row]
    assert api.get("/api/compras?fim=2026-10-02").json() == []
    path = f"/api/compras/{row['compra_id']}"
    assert api.delete(path).status_code == 204
    assert api.delete(path).status_code == 404
    assert stock(sale) == 2
    assert all(
        p["compra_id"] != row["compra_id"] for p in api.get("/api/pagamentos").json()
    )


@pytest.mark.parametrize(
    "changes,status",
    [
        ({"cliente_id": 999999}, 409),
        ({"quantidade": 3}, 409),
        ({"quantidade": 0}, 422),
        ({"valor_pago": 1}, 422),
    ],
)
def test_rejection(sale, changes, status):
    assert api.post("/api/compras", json=sale | changes).status_code == status
    assert stock(sale) == 2


def test_concurrent_sales(sale):
    with ThreadPoolExecutor(2) as pool:
        results = list(
            pool.map(
                lambda _: api.post("/api/compras", json=sale).status_code, range(2)
            )
        )
    assert sorted(results) == [201, 409]
    assert stock(sale) == 0


def test_catalog(sale):
    code = sale["produto_id"]
    path = f"/api/produtos/{code}"
    assert (
        api.put(f"/api/estoque/{code}", json={"quantidade": 10}).json()["quantidade"]
        == 10
    )
    assert (
        api.put(
            path, json={"nome": "Atlas", "preco_real": 5, "preco_venda": 9}
        ).status_code
        == 200
    )
    assert api.get("/api/produtos?nome=tlas").json()[0]["quantidade"] == 10
    assert api.delete(path).status_code == 204
    assert api.get(path).status_code == 404
