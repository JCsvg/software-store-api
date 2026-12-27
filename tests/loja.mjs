import { test } from "node:test";
import assert from "node:assert/strict";
import {
  iniciar,
  executar,
  indicadores,
  pedir,
  retirar,
  situacao,
  porDia,
  filtrar,
  lerSacola,
} from "../loja/model.mjs";
const base = {
  nome: "Bia",
  perfil: "Gerente",
  filial: 0,
  sku: "410000",
  q: 1,
  tipo: "Venda",
  pagamento: "Pix",
};
test("balcão e internet compartilham o saldo", () => {
  const s = iniciar();
  s.produtos[0].saldo[0] = 1;
  const v = executar(s, base);
  assert.throws(() => executar(v, { ...base, canal: "Online" }));
  assert.equal(s.produtos[0].saldo[0], 1);
});
test("transferência preserva total e inventário exige justificativa", () => {
  const s = iniciar(),
    p = executar(s, { ...base, tipo: "Transferência" }).produtos[0];
  assert.equal(
    p.saldo[0] + p.saldo[1],
    s.produtos[0].saldo[0] + s.produtos[0].saldo[1],
  );
  assert.throws(() => executar(s, { ...base, tipo: "Inventário" }));
  assert.throws(() =>
    executar(s, { ...base, tipo: "Transferência", perfil: "Vendedor" }),
  );
});
test("devolução única, margem e crédito", () => {
  const s = iniciar(),
    v = executar(s, base);
  const dev = { ...base, tipo: "Devolução", venda: v.historico.at(-1).id };
  const d = executar(v, dev);
  assert.equal(d.credito, 7900);
  assert.equal(indicadores(s, 0).lucro, indicadores(d, 0).lucro);
  assert.throws(() => executar(d, dev));
});
test("troca sem saldo deixa venda intacta", () => {
  const v = executar(iniciar(), base);
  v.produtos[1].saldo[0] = 0;
  assert.throws(() =>
    executar(v, {
      ...base,
      tipo: "Troca",
      venda: v.historico.at(-1).id,
      novo: "410001",
    }),
  );
  assert.ok(!v.historico.at(-1).revertida);
});
test("devolução só na loja que vendeu", () => {
  const v = executar(iniciar(), base);
  const dev = { ...base, tipo: "Devolução", venda: v.historico.at(-1).id };
  assert.throws(() => executar(v, { ...dev, filial: 1 }), /loja Centro/);
  assert.ok(!v.historico.at(-1).revertida);
});
test("peça levada na troca volta e conta na curva ABC", () => {
  const s = iniciar();
  s.produtos[1].saldo[0] = 3;
  const v = executar(s, base);
  const t = executar(v, {
    ...base,
    tipo: "Troca",
    venda: v.historico.at(-1).id,
    novo: "410001",
  });
  const item = (e) => indicadores(e, 0).itens.find((p) => p.sku === "410001");
  const antes = indicadores(v, 0).itens.find((p) => p.sku === "410001");
  assert.equal(item(t).vendas - antes.vendas, 7900);
  const d = executar(t, {
    ...base,
    sku: "410001",
    tipo: "Devolução",
    venda: t.historico.at(-1).id,
  });
  assert.equal(d.credito, 7900);
  assert.equal(d.produtos[1].saldo[0], 3);
  assert.equal(item(d).vendas, antes.vendas);
});
test("histórico inicial cresce no tempo", () => {
  const datas = iniciar().historico.map((m) => m.data);
  assert.deepEqual(
    datas,
    datas.toSorted((a, b) => a - b),
  );
});
test("erro de saldo diz a peça e a loja", () => {
  const s = iniciar();
  s.produtos[0].saldo[1] = 0;
  assert.throws(
    () => executar(s, { ...base, filial: 1 }),
    /Camiseta Areia P na loja Shopping/,
  );
});
test("só a venda guarda canal e pagamento", () => {
  const s = iniciar();
  s.produtos[0].saldo[0] = 2;
  const t = executar(s, { ...base, tipo: "Transferência", canal: "Balcão" });
  assert.equal(t.historico.at(-1).canal, undefined);
  assert.equal(t.historico.at(-1).pagamento, undefined);
});
test("busca vale para a loja toda, fora dela vale a aba", () => {
  const { produtos } = iniciar();
  const nomes = (f) => filtrar(produtos, 0, f).map((g) => g[0].nome);
  assert.deepEqual(
    nomes({ linha: "m", categoria: "Camisetas", busca: "blazer" }),
    ["Blazer"],
  );
  assert.deepEqual(nomes({ linha: "m", categoria: "Vestidos" }), []);
});
test("sacola guardada ignora o que não existe", () => {
  const { produtos } = iniciar();
  const texto = JSON.stringify([
    ["410000", 2],
    ["999", 1],
    ["410001", 0],
  ]);
  assert.deepEqual(lerSacola(produtos, texto), [["410000", 2]]);
  assert.deepEqual(lerSacola(produtos, "{"), []);
  assert.deepEqual(lerSacola(produtos, null), []);
});
test("pedido do site tem número, código e retirada", () => {
  const s = iniciar();
  s.produtos[0].saldo[0] = 2;
  delete s.pedidos;
  const p = pedir(s, {
    filial: 0,
    itens: [["410000", 2]],
    pagamento: "Pix",
    sorteio: () => 0,
  });
  assert.deepEqual(
    [p.pedidos[0].numero, p.pedidos[0].codigo, p.pedidos[0].total],
    [1, "1000", 15800],
  );
  assert.equal(p.produtos[0].saldo[0], 0);
  assert.equal(situacao(p, p.pedidos[0]), "Aguardando retirada");
  assert.throws(() => retirar(p, { numero: 1, perfil: "Estoquista" }));
  const r = retirar(p, { numero: 1, perfil: "Vendedor" });
  assert.equal(situacao(r, r.pedidos[0]), "Retirado");
  assert.throws(() => retirar(r, { numero: 1, perfil: "Vendedor" }));
});
test("receita por dia soma vendas e devoluções do dia", () => {
  const agora = new Date(2026, 4, 10, 15).getTime();
  const s = iniciar();
  s.historico = [];
  s.produtos[0].saldo[0] = 2;
  let v = executar(s, { ...base, data: agora - 86400000 });
  v = executar(v, { ...base, data: agora });
  v = executar(v, { ...base, tipo: "Devolução", venda: 2, data: agora });
  assert.deepEqual(
    porDia(v, 0, 3, agora).map((d) => d.valor),
    [0, 7900, 0],
  );
});
