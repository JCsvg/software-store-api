export const roles = {
  Vendedor: ["Venda", "Devolução", "Troca"],
  Estoquista: ["Transferência", "Inventário", "Entrada"],
  Gerente: [
    "Venda",
    "Devolução",
    "Troca",
    "Transferência",
    "Inventário",
    "Entrada",
  ],
  Administrador: [
    "Venda",
    "Devolução",
    "Troca",
    "Transferência",
    "Inventário",
    "Entrada",
    "Reiniciar",
  ],
};
export const lojas = ["Centro", "Shopping"];
export const catalogo = [
  // nome, cor, preço, custo, coleção, categoria, linha, foto
  ["Camiseta", "Areia", 79, 39.5, "Essenciais", "Camisetas", "u", "camiseta1"],
  ["Camisa de linho", "Cru", 189, 88, "Verão", "Camisas", "u", "camisa1"],
  ["Conjunto", "Canela", 349, 182, "Urbana", "Alfaiataria", "f", "modelo1"],
  ["Calça", "Índigo", 189, 84, "Urbana", "Calças", "u", "calca3"],
  ["Tricô", "Caramelo", 219, 104, "Essenciais", "Malhas", "u", "malha4"],
  ["Moletom", "Aveia", 229, 112, "Urbana", "Malhas", "m", "modelo4"],
  ["Bolsa", "Castanho", 259, 120, "Urbana", "Bolsas", "f", "bolsa2"],
  ["Blazer", "Areia", 379, 196, "Urbana", "Alfaiataria", "f", "modelo2"],
  ["Vestido", "Coral", 219, 96, "Verão", "Vestidos", "f", "vestido-coral"],
  ["Vestido", "Rosas", 139, 82, "Verão", "Vestidos", "f", "vestido-rosas"],
  ["Shorts jeans", "Claro", 129, 58, "Verão", "Shorts", "f", "shorts-jeans"],
  ["Shorts de sarja", "Sortido", 89, 48, "Verão", "Shorts", "m", "shorts-sarja"],
];
const outlet = ["vestido-rosas", "shorts-sarja"];
export function iniciar() {
  const produtos = [];
  for (const [nome, cor, preco, custo, colecao, categoria, linha, foto] of catalogo) {
    for (const tamanho of categoria === "Bolsas" ? ["Único"] : ["P", "M", "G", "GG"]) {
      const i = produtos.length;
      produtos.push({
        sku: String(410000 + i),
        nome,
        cor,
        preco: preco * 100,
        custo: custo * 100,
        colecao,
        categoria,
        linha,
        foto,
        outlet: outlet.includes(foto),
        tamanho,
        saldo: [(i * 5 + 8) % 12, (i * 2 + 3) % 11],
      });
    }
  }
  let estado = { produtos, historico: [], credito: 0 };
  for (let i = 0; i < 19; i++) {
    const data = Date.now() - (i + 1) * 86400000;
    const sku = produtos[(i * 7) % produtos.length].sku;
    const filial = i % 2;
    if (estado.produtos.find((p) => p.sku === sku).saldo[filial])
      estado = executar(estado, {
        filial,
        sku,
        tipo: "Venda",
        q: 1,
        perfil: "Vendedor",
        nome: "Luiza",
        canal: i % 3 ? "Balcão" : "Online",
        pagamento: "Pix",
        data,
      });
  }
  return estado;
}
export function executar(origem, a) {
  const s = structuredClone(origem);
  const { tipo, perfil, nome, filial, sku, q, canal, pagamento } = a;
  if (!roles[perfil]?.includes(tipo) || !nome.trim())
    throw Error("Operador sem permissão.");
  if (
    ![0, 1].includes(filial) ||
    !Number.isInteger(q) ||
    q < +(tipo !== "Inventário") ||
    q > 9999
  )
    throw Error("Revise filial e quantidade.");
  const p = s.produtos.find((x) => x.sku === sku);
  if (!p) throw Error("Código não cadastrado.");
  const antes = p.saldo[filial];
  const mov = {
    id: s.historico.length + 1,
    data: a.data ?? Date.now(),
    nome,
    perfil,
    filial,
    sku,
    tipo,
    q,
    canal,
    pagamento,
    antes,
    valor: 0,
    custo: 0,
    motivo: a.motivo || "",
  };
  function baixar(prod, n) {
    if (prod.saldo[filial] < n)
      throw Error("Saldo insuficiente em " + lojas[filial] + ".");
    prod.saldo[filial] -= n;
  }
  if (tipo === "Venda") {
    const desconto = a.desconto ?? 0;
    if (
      !Number.isInteger(desconto) ||
      desconto < 0 ||
      desconto > (perfil === "Vendedor" ? 10 : 80)
    )
      throw Error("Limite de desconto excedido.");
    baixar(p, q);
    mov.valor = Math.round((p.preco * q * (100 - desconto)) / 100);
    mov.custo = p.custo * q;
    mov.desconto = desconto;
    if (pagamento === "Crédito da loja") {
      if (s.credito < mov.valor) throw Error("Crédito insuficiente.");
      s.credito -= mov.valor;
    }
  } else if (tipo === "Entrada") p.saldo[filial] += q;
  else if (tipo === "Transferência") {
    baixar(p, q);
    mov.destino = 1 - filial;
    p.saldo[mov.destino] += q;
    mov.saldoDestino = p.saldo[mov.destino];
  } else if (tipo === "Inventário") {
    if (!mov.motivo.trim()) throw Error("Registre o motivo da contagem.");
    p.saldo[filial] = q;
  } else {
    const venda = s.historico.find(
      (x) => x.tipo === "Venda" && x.id === a.venda && x.sku === sku,
    );
    if (!venda || venda.revertida || venda.q !== q)
      throw Error("Selecione uma venda válida e devolva todas as unidades.");
    venda.revertida = true;
    p.saldo[filial] += q;
    mov.venda = venda.id;
    mov.custo = -venda.custo;
    mov.valor = -venda.valor;
    if (tipo === "Troca") {
      const novo = s.produtos.find((x) => x.sku === a.novo && x !== p);
      if (!novo) throw Error("Selecione outro produto.");
      baixar(novo, q);
      mov.novo = novo.sku;
      mov.saldoNovo = novo.saldo[filial];
      mov.valor += novo.preco * q;
      mov.custo += novo.custo * q;
    }
    if (mov.valor < 0) {
      s.credito -= mov.valor;
      mov.pagamento = "Crédito da loja";
    }
  }
  mov.depois = p.saldo[filial];
  s.historico.push(mov);
  return s;
}
export function indicadores(s, filial, agora = Date.now()) {
  const hist = s.historico.filter((x) => x.filial === filial);
  const receita = hist.reduce((a, m) => a + m.valor, 0);
  const lucro = hist.reduce((a, m) => a + m.valor - m.custo, 0);
  const vendas = hist.filter((m) => m.tipo === "Venda");
  const itens = s.produtos
    .map((p) => {
      const v = vendas.filter((m) => m.sku === p.sku && !m.revertida);
      const qtd = v
        .filter((m) => agora - m.data <= 30 * 86400000)
        .reduce((a, m) => a + m.q, 0);
      return {
        ...p,
        vendas: v.reduce((a, m) => a + m.valor, 0),
        parado: !qtd && p.saldo[filial] > 0,
        repor: Math.max(0, Math.ceil((qtd * 14) / 30) + 1 - p.saldo[filial]),
      };
    })
    .sort((a, b) => b.vendas - a.vendas);
  const total = itens.reduce((a, p) => a + p.vendas, 0);
  let soma = 0;
  for (const p of itens) {
    p.abc =
      total && soma < total * 0.8
        ? "A"
        : total && soma < total * 0.95
          ? "B"
          : "C";
    soma += p.vendas;
  }
  return { itens, receita, lucro, ticket: receita / (vendas.length || 1) };
}
