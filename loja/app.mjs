import { roles, lojas, iniciar, executar, indicadores } from "./model.mjs";
const $ = (id) => document.getElementById(id),
  val = (id) => $(id).value;
const money = (n) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const chave = "avesso.v1";
function ler() {
  return JSON.parse(localStorage.getItem(chave)) || iniciar();
}
let s = ler(),
  aba = "Estoque";
const label = (p) => p.nome + " " + p.cor + " · " + p.tamanho;
const filial = () => $("shop").selectedIndex;
const prod = (id) => s.produtos.find((x) => x.sku === val(id));
const tipo = () => val("action");
function options(id, items) {
  const old = val(id);
  $(id).replaceChildren(...items.map(([k, v]) => new Option(v, k)));
  if (items.some(([k]) => String(k) === old)) $(id).value = old;
}
function table(cols, rows) {
  const table = document.createElement("table");
  const head = table.createTHead().insertRow();
  for (const h of cols) {
    const th = document.createElement("th");
    th.textContent = h;
    head.append(th);
  }
  for (const data of rows) {
    const tr = table.insertRow();
    for (const v of data) {
      const td = tr.insertCell();
      if (v instanceof Node) td.append(v);
      else td.textContent = v;
    }
  }
  $("list").replaceChildren(table);
}
// molde de cada peça, na cor do tecido
const moldes = {
  Camiseta: "M13 4 4 9l3 9 5-2v20h24V16l5 2 3-9-9-5h-6c-1 6-9 6-10 0z",
  Vestido: "M17 3l-2 11 4 6-9 17h28l-9-17 4-6-2-11-3 1c-1 6-7 6-8 0z",
  Blazer: "M16 3 6 8l-2 29h7l1-17v18h24V20l1 17h7l-2-29-10-5-8 17z",
  Calça: "M14 3h20l3 34H27l-3-24-3 24H11z",
  Shorts: "M12 9h24l4 23H27l-3-11-3 11H8z",
};
function desenho(p) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 48 40");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", moldes[p.nome] ?? moldes.Camiseta);
  path.setAttribute("fill", p.hex);
  svg.append(path);
  return svg;
}
function button(label, click, low = false) {
  const el = document.createElement("button");
  el.textContent = label;
  el.onclick = click;
  if (low) el.className = "low";
  return el;
}
function receipt(m) {
  const p = s.produtos.find((x) => x.sku === m.sku);
  $("ticket").textContent = [
    "#" + m.id + " · " + m.tipo,
    new Date(m.data).toLocaleString("pt-BR"),
    lojas[m.filial] + " · " + m.nome,
    m.q + " × " + label(p),
    m.novo ? "Novo item " + m.novo : "",
    m.canal + " · " + m.pagamento,
    "Total " + money(m.valor),
    "Saldo " + m.antes + " → " + m.depois,
    m.motivo,
  ].join("\n");
  $("receipt").showModal();
}
function refresh() {
  const f = filial(),
    { receita, lucro, ticket, itens } = indicadores(s, f);
  $("title").textContent = aba + " da loja " + lojas[f];
  const metrics =
    val("role") === "Gerente" || val("role") === "Administrador"
      ? [
          ["Receita líquida", money(receita)],
          [
            "Margem bruta",
            receita ? ((100 * lucro) / receita).toFixed(1) + "%" : "0%",
          ],
          ["Lucro bruto", money(lucro)],
          ["Ticket médio", money(ticket)],
        ]
      : [
          ["Peças", itens.reduce((n, p) => n + p.saldo[f], 0)],
          ["Repor", itens.filter((p) => p.repor).length],
        ];
  $("metrics").replaceChildren(
    ...metrics.map(([k, v]) => {
      const el = document.createElement("div"),
        b = document.createElement("b");
      el.textContent = k;
      b.textContent = v;
      el.append(b);
      return el;
    }),
  );
  for (const b of document.querySelectorAll("[data-tab]")) {
    b.classList.toggle("active", b.dataset.tab === aba);
    b.hidden = metrics.length < 4 && b.dataset.tab !== "Estoque";
  }
  $("searchbar").hidden = aba !== "Estoque";
  $("list").dataset.aba = aba;
  if (aba === "Estoque") {
    const rows = [];
    for (let i = 0; i < s.produtos.length; i += 4) {
      const grupo = s.produtos.slice(i, i + 4),
        p = grupo[0];
      if (
        !grupo.some((x) =>
          (label(x) + " " + x.sku + " " + x.colecao)
            .toLowerCase()
            .includes(val("filter").toLowerCase()),
        )
      )
        continue;
      const span = document.createElement("span");
      span.className = "peca";
      span.append(desenho(p), p.nome + " " + p.cor);
      rows.push([
        span,
        p.colecao,
        ...grupo.map((x) =>
          button(
            x.saldo[f],
            () => {
              $("sku").value = x.sku;
              update();
              $("sku").focus();
            },
            x.saldo[f] < 2,
          ),
        ),
        money(p.preco),
      ]);
    }
    table(["Produto", "Coleção", "P", "M", "G", "GG", "Preço"], rows);
  } else if (aba === "Análises")
    table(
      ["Curva", "Item", "Vendas", "Repor · 14 dias", "Sem venda · 30 dias"],
      itens.map((p) => [
        p.abc,
        label(p),
        money(p.vendas),
        p.repor,
        p.parado ? "Sim" : "",
      ]),
    );
  else
    table(
      ["Data", "Responsável", "Operação", "Código", "Saldo", "Detalhe"],
      s.historico
        .toReversed()
        .map((m) => [
          new Date(m.data).toLocaleDateString("pt-BR"),
          m.nome,
          m.tipo,
          m.sku,
          m.antes + " → " + m.depois,
          button("#" + m.id, () => receipt(m)),
        ]),
    );
  const op = roles[val("role")];
  options(
    "action",
    op.filter((x) => x !== "Reiniciar").map((x) => [x, x]),
  );
  $("reset").hidden = !op.includes("Reiniciar");
  for (const id of ["sku", "other"])
    options(
      id,
      s.produtos.map((x) => [x.sku, label(x) + " · " + x.sku]),
    );
  options(
    "sale",
    s.historico
      .filter((x) => x.tipo === "Venda" && !x.revertida)
      .toReversed()
      .map((x) => [x.id, "#" + x.id + " · " + x.sku + " · " + money(x.valor)]),
  );
  update();
}
function update() {
  const t = tipo(),
    exchange = t === "Troca" || t === "Devolução";
  $("original").hidden = !exchange;
  $("replacement").hidden = t !== "Troca";
  $("checkout").hidden = t !== "Venda";
  $("qty").disabled = $("sku").disabled = exchange;
  const sale = s.historico.find((x) => x.id === +val("sale"));
  if (exchange && sale) {
    $("sku").value = sale.sku;
    $("qty").value = sale.q;
  }
  const p = prod("sku");
  $("balance").textContent =
    lojas.map((l, i) => l + " " + p.saldo[i]).join(" · ") +
    " · Crédito " +
    money(s.credito);
  $("units").firstChild.textContent =
    t === "Inventário" ? "Contagem física" : "Quantidade";
  $("amount").textContent =
    t === "Venda"
      ? money(
          Math.round((p.preco * (100 - val("discount")) * val("qty")) / 100),
        )
      : t === "Transferência"
        ? "Destino · " + lojas[1 - filial()]
        : exchange && sale
          ? "Diferença " +
            money(
              (t === "Troca" ? prod("other").preco * sale.q : 0) - sale.valor,
            )
          : "";
}
async function change(reset) {
  try {
    const dados = {
      q: +val("qty"),
      sku: val("sku"),
      filial: filial(),
      nome: val("operator"),
      tipo: tipo(),
      perfil: val("role"),
      desconto: +val("discount"),
      pagamento: val("method"),
      canal: val("channel"),
      venda: +val("sale"),
      novo: val("other"),
      motivo: val("reason"),
    };
    await navigator.locks.request(chave, () => {
      s = reset ? iniciar() : executar(ler(), dados);
      localStorage.setItem(chave, JSON.stringify(s));
    });
    $("message").textContent = reset
      ? "Dados iniciais restaurados."
      : "Movimentação salva.";
    if (!reset) receipt(s.historico.at(-1));
    refresh();
  } catch (e) {
    $("message").textContent = e.message;
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  change(false);
};
$("reset").onclick = () => {
  if (
    val("role") === "Administrador" &&
    confirm("Substituir a simulação pelos dados iniciais?")
  )
    change(true);
};
for (const b of document.querySelectorAll("[data-tab]"))
  b.onclick = () => {
    aba = b.dataset.tab;
    refresh();
  };
$("form").oninput = update;
$("filter").oninput = () => {
  if (s.produtos.some((p) => p.sku === val("filter")))
    $("sku").value = val("filter");
  refresh();
};
$("role").onchange = () => {
  aba = "Estoque";
  refresh();
};
$("shop").onchange = refresh;
window.onstorage = (e) => {
  if (e.key === chave) {
    s = ler();
    refresh();
  }
};
const video = $("video");
function stop() {
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  video.hidden = true;
  $("scan").textContent = "▥ Ler código";
}
window.addEventListener("pagehide", stop);
$("scan").onclick = async () => {
  if (video.srcObject) {
    stop();
    return;
  }
  try {
    if (!window.BarcodeDetector)
      throw Error(
        "Leitor indisponível. Digite o código de seis dígitos na busca.",
      );
    const detector = new BarcodeDetector();
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    video.hidden = false;
    $("scan").textContent = "Parar câmera";
    await video.play();
    while (video.srcObject) {
      const [hit] = await detector.detect(video);
      if (hit) {
        $("filter").value = hit.rawValue;
        $("filter").oninput();
        stop();
        break;
      }
      await new Promise((r) => setTimeout(r, 220));
    }
  } catch (e) {
    stop();
    $("message").textContent = e.message;
    $("filter").focus();
  }
};
refresh();
