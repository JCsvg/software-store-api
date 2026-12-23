import { lojas } from "./model.mjs";
const $ = (id) => document.getElementById(id);
const money = (n) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function el(tag, attrs = {}, ...filhos) {
  const node = Object.assign(document.createElement(tag), attrs);
  node.append(...filhos);
  return node;
}
export function montarVitrine({ estado, filial, trocarLoja, comprar }) {
  const sacola = new Map();
  let linha = "f",
    categoria = "Novidades";

  const produtos = () => estado().produtos;
  const pecas = () =>
    Object.values(Object.groupBy(produtos(), (p) => p.foto));

  function cartao(grupo) {
    const p = grupo[0],
      f = filial(),
      total = grupo.reduce((n, x) => n + x.saldo[f], 0),
      ultima = grupo.find((x) => x.saldo[f] === 1);
    const aviso = !total
      ? "esgotado no " + lojas[f]
      : ultima && p.tamanho !== "Único"
        ? "última peça no " + ultima.tamanho
        : total + " un. no " + lojas[f];
    const tamanhos = el(
      "div",
      { className: "tm" },
      ...grupo.map((x) => {
        const falta = x.saldo[f] <= (sacola.get(x.sku) ?? 0);
        const b = el("button", {
          type: "button",
          textContent: x.tamanho,
          disabled: falta,
          onclick: () => adicionar(x.sku),
        });
        b.setAttribute(
          "aria-label",
          `${falta ? "Sem estoque" : "Pôr na sacola"}: ${x.nome} ${x.cor}, tamanho ${x.tamanho}`,
        );
        return b;
      }),
    );
    return el(
      "article",
      {},
      el("img", {
        src: "fotos/" + p.foto + ".jpg",
        alt: p.nome + " " + p.cor,
        width: 500,
        height: 650,
        loading: "lazy",
      }),
      el(
        "p",
        {},
        el("span", { textContent: p.nome + " " + p.cor }),
        el("span", { textContent: money(p.preco) }),
      ),
      el("small", { textContent: aviso }),
      tamanhos,
    );
  }

  function desenhar() {
    const f = filial(),
      tamanho = $("f-tamanho").value,
      cor = $("f-cor").value,
      preco = +$("f-preco").value,
      busca = $("busca").value.trim().toLowerCase(),
      ordem = $("f-ordem").value;
    $("f-loja").value = f;
    const lista = pecas().filter((grupo) => {
      const p = grupo[0];
      return (
        (p.linha === "u" || p.linha === linha) &&
        (categoria === "Novidades" ||
          (categoria === "Outlet" ? p.outlet : p.categoria === categoria)) &&
        (!cor || p.cor === cor) &&
        (!preco || p.preco <= preco) &&
        (!tamanho ||
          grupo.some((x) => x.tamanho === tamanho && x.saldo[f] > 0)) &&
        (p.nome + " " + p.cor + " " + p.categoria)
          .toLowerCase()
          .includes(busca)
      );
    });
    if (ordem === "menor") lista.sort((a, b) => a[0].preco - b[0].preco);
    if (ordem === "maior") lista.sort((a, b) => b[0].preco - a[0].preco);
    $("titulo-vitrine").textContent =
      categoria === "Novidades" ? "Novidades de verão" : categoria;
    $("grade").replaceChildren(
      ...(lista.length
        ? lista.map(cartao)
        : [el("p", { className: "vazio", textContent: "Nenhuma peça com esses filtros." })]),
    );
    for (const b of document.querySelectorAll("[data-linha]"))
      b.setAttribute("aria-pressed", b.dataset.linha === linha);
    for (const b of document.querySelectorAll("[data-categoria]"))
      b.setAttribute("aria-pressed", b.dataset.categoria === categoria);
    desenharSacola();
  }

  function adicionar(sku) {
    sacola.set(sku, (sacola.get(sku) ?? 0) + 1);
    desenhar();
    $("aviso").textContent = "Peça na sacola.";
  }

  function desenharSacola() {
    let total = 0,
      n = 0;
    const linhas = [...sacola].map(([sku, q]) => {
      const p = produtos().find((x) => x.sku === sku);
      total += p.preco * q;
      n += q;
      return el(
        "li",
        {},
        el("img", { src: "fotos/" + p.foto + ".jpg", alt: "", width: 48, height: 62 }),
        el("span", { textContent: `${q} × ${p.nome} ${p.cor} · ${p.tamanho}` }),
        el("b", { textContent: money(p.preco * q) }),
        el("button", {
          type: "button",
          textContent: "Tirar",
          onclick: () => {
            if (q > 1) sacola.set(sku, q - 1);
            else sacola.delete(sku);
            desenhar();
          },
        }),
      );
    });
    $("contagem").textContent = n;
    $("itens").replaceChildren(...linhas);
    $("total").textContent = n
      ? "Total " + money(total) + ". Retirada na loja " + lojas[filial()] + "."
      : "A sacola está vazia.";
    $("finalizar").disabled = !n;
  }

  for (const cor of new Set(produtos().map((p) => p.cor)))
    $("f-cor").append(new Option(cor, cor));
  for (const id of ["f-tamanho", "f-cor", "f-preco", "f-ordem"])
    $(id).onchange = desenhar;
  $("f-loja").onchange = () => trocarLoja(+$("f-loja").value);
  $("busca").oninput = desenhar;
  $("abrir-busca").onclick = () => {
    abrir("vitrine");
    $("busca").hidden = !$("busca").hidden;
    if ($("busca").hidden) $("busca").value = "";
    else $("busca").focus();
    desenhar();
  };
  for (const b of document.querySelectorAll("[data-linha]"))
    b.onclick = () => {
      linha = b.dataset.linha;
      abrir("vitrine");
      desenhar();
    };
  for (const b of document.querySelectorAll("[data-categoria]"))
    b.onclick = () => {
      categoria = b.dataset.categoria;
      abrir("vitrine");
      desenhar();
    };
  function abrir(tela) {
    $("vitrine").hidden = tela !== "vitrine";
    $("painel").hidden = tela !== "painel";
    $("abrir-painel").setAttribute("aria-pressed", tela === "painel");
  }
  $("abrir-painel").onclick = () =>
    abrir($("painel").hidden ? "painel" : "vitrine");
  $("abrir-lojas").onclick = () => $("lojas").showModal();
  for (const b of document.querySelectorAll("[data-loja]"))
    b.onclick = () => {
      trocarLoja(+b.dataset.loja);
      $("lojas").close();
    };
  $("abrir-sacola").onclick = () => {
    $("aviso-sacola").textContent = "";
    $("sacola").showModal();
  };
  $("finalizar").onclick = async () => {
    try {
      await comprar([...sacola], $("pagamento").value);
      sacola.clear();
      desenhar();
      $("aviso-sacola").textContent =
        "Compra registrada. Ela aparece no histórico da área da loja.";
    } catch (e) {
      $("aviso-sacola").textContent = e.message;
    }
  };
  return { desenhar };
}
