import { test } from "node:test";
import assert from "node:assert/strict";
import { iniciar, executar, indicadores } from "../loja/model.mjs";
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
