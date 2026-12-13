type Product = {
  produto_id: number;
  nome: string;
  quantidade: number;
  preco_real: number;
  preco_venda: number;
};
type Sale = {
  produto: string;
  cliente: string;
  vendedor: string;
  data_pagamento: string;
  quantidade: number;
  valor_pago: number;
};
type Customer = { cliente_id: number; nome: string };
type Seller = { vendedor_id: number; nome: string };

const el = (id: string) => document.getElementById(id)!;
const query = el("query") as HTMLInputElement;
const filter = el("filter") as HTMLSelectElement;
const modal = document.querySelector("dialog")!;
const form = document.querySelector("form")!;
const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
let products: Product[] = [];
let sales: Sale[] = [];
let inventory = true;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch("/api/" + path, options);
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Confira os dados da venda.",
    );
  return data;
}

function addRow(parent: HTMLTableSectionElement, values: (string | number)[]) {
  const row = parent.insertRow();
  for (const value of values) row.insertCell().textContent = String(value);
  return row;
}

function render() {
  const head = document.querySelector("thead")!;
  const body = document.querySelector("tbody")!;
  head.replaceChildren();
  body.replaceChildren();
  el("title").textContent = inventory
    ? "Estoque de licenças"
    : "Histórico de vendas";
  el("stock").classList.toggle("active", inventory);
  el("sales").classList.toggle("active", !inventory);
  filter.hidden = !inventory;
  const matches = (name: string) =>
    name.toLowerCase().includes(query.value.trim().toLowerCase());
  if (inventory) {
    addRow(head, [
      "Produto",
      "Custo",
      "Preço de venda",
      "Licenças",
      "Situação",
    ]);
    for (const p of products) {
      const status =
        p.quantidade === 0
          ? "Esgotado"
          : p.quantidade <= 5
            ? "Saldo baixo"
            : "Disponível";
      if (!matches(p.nome) || (filter.value && filter.value !== status))
        continue;
      const row = addRow(body, [
        p.nome,
        money.format(p.preco_real),
        money.format(p.preco_venda),
        p.quantidade,
        "",
      ]);
      const badge = document.createElement("span");
      badge.textContent = status;
      badge.className = p.quantidade > 5 ? "ok" : p.quantidade ? "low" : "out";
      row.cells[4].append(badge);
      const icon = document.createElement("em");
      icon.textContent = p.nome[0];
      icon.style.background = [
        "#644ad2",
        "#2977d4",
        "#146875",
        "#c84e78",
        "#33384a",
        "#bc5626",
      ][p.produto_id % 6];
      row.cells[0].prepend(icon);
    }
  } else {
    addRow(head, [
      "Produto",
      "Cliente",
      "Vendedor",
      "Data",
      "Licenças",
      "Total",
    ]);
    for (const s of sales.filter((s) => matches(s.produto)))
      addRow(body, [
        s.produto,
        s.cliente,
        s.vendedor,
        s.data_pagamento.split("-").reverse().join("/"),
        s.quantidade,
        money.format(s.valor_pago),
      ]);
  }
  el("empty").hidden = body.rows.length > 0;
}

async function refresh() {
  try {
    const [catalog, history] = await Promise.all([
      request<Product[]>("produtos"),
      request<Sale[]>("compras"),
    ]);
    products = catalog;
    sales = history;
    el("count").textContent = String(
      products.reduce((sum, p) => sum + p.quantidade, 0),
    );
    el("value").textContent = money.format(
      products.reduce((sum, p) => sum + p.quantidade * p.preco_real, 0),
    );
    el("low").textContent = String(
      products.filter((p) => p.quantidade <= 5).length,
    );
    el("total").textContent = String(sales.length);
    el("error").textContent = "";
    render();
  } catch {
    el("error").textContent =
      "Falha ao carregar os dados. Recarregue a página.";
  }
}

function choices(name: string, options: HTMLOptionElement[]) {
  const select = form.elements.namedItem(name) as HTMLSelectElement;
  select.replaceChildren(new Option("Selecione", ""), ...options);
}

el("new").onclick = async () => {
  try {
    const [customers, sellers] = await Promise.all([
      request<Customer[]>("clientes"),
      request<Seller[]>("vendedores"),
    ]);
    form.reset();
    choices(
      "cliente_id",
      customers.map((c) => new Option(c.nome, String(c.cliente_id))),
    );
    choices(
      "vendedor_id",
      sellers.map((s) => new Option(s.nome, String(s.vendedor_id))),
    );
    choices(
      "produto_id",
      products
        .filter((p) => p.quantidade)
        .map(
          (p) =>
            new Option(
              p.nome + " (" + p.quantidade + ")",
              String(p.produto_id),
            ),
        ),
    );
    el("message").textContent = "";
    modal.showModal();
  } catch {
    el("error").textContent = "Erro ao consultar cadastros.";
  }
};
form.onsubmit = async (event) => {
  event.preventDefault();
  const submit = el("submit") as HTMLButtonElement;
  submit.disabled = true;
  try {
    const data: Record<string, number> = {};
    new FormData(form).forEach((value, key) => (data[key] = Number(value)));
    await request("compras", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    modal.close();
    await refresh();
  } catch (error) {
    el("message").textContent = String(error);
  } finally {
    submit.disabled = false;
  }
};
el("close").onclick = () => modal.close();
el("stock").onclick = () => {
  inventory = true;
  render();
};
el("sales").onclick = () => {
  inventory = false;
  render();
};
query.oninput = filter.onchange = render;
refresh();
