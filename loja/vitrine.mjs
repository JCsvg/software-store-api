import { lojas, filtrar, lerSacola, situacao } from "./model.mjs";
const $ = (id) => document.getElementById(id);
const money = (n) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function el(tag, attrs = {}, ...filhos) {
  const node = Object.assign(document.createElement(tag), attrs);
  node.append(...filhos);
  return node;
}
const chaveSacola = "avesso.sacola";
export function montarVitrine({ estado, filial, trocarLoja, comprar }) {
  const produtos = () => estado().produtos;
  const sacola = new Map(
    lerSacola(produtos(), localStorage.getItem(chaveSacola)),
  );
  const guardar = () =>
    localStorage.setItem(chaveSacola, JSON.stringify([...sacola]));
  let linha = "f",
    categoria = "Novidades";
  const pecas = () => Object.values(Object.groupBy(produtos(), (p) => p.foto));
  const grupoDa = (foto) => produtos().filter((p) => p.foto === foto);

  function botoes(grupo) {
    const f = filial();
    return grupo.map((x) => {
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
    });
  }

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
    const tamanhos = el("div", { className: "tm" }, ...botoes(grupo));
    return el(
      "article",
      {},
      el(
        "a",
        { href: "#peca/" + p.foto },
        el("img", {
          src: "fotos/" + p.foto + ".jpg",
          alt: p.nome + " " + p.cor,
          width: 500,
          height: 650,
          loading: "lazy",
        }),
      ),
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
      busca = $("busca").value.trim(),
      ordem = $("f-ordem").value;
    $("f-loja").value = f;
    const lista = filtrar(produtos(), f, {
      linha,
      categoria,
      busca,
      tamanho: $("f-tamanho").value,
      cor: $("f-cor").value,
      preco: +$("f-preco").value,
    });
    if (ordem === "menor") lista.sort((a, b) => a[0].preco - b[0].preco);
    if (ordem === "maior") lista.sort((a, b) => b[0].preco - a[0].preco);
    $("titulo-vitrine").textContent = busca
      ? "Busca na loja toda"
      : categoria === "Novidades"
        ? "Novidades de verão"
        : categoria;
    $("grade").replaceChildren(
      ...(lista.length
        ? lista.map(cartao)
        : [
            el(
              "p",
              { className: "vazio" },
              "Nenhuma peça com esses filtros. ",
              el("button", {
                type: "button",
                textContent: "Limpar filtros",
                onclick: limpar,
              }),
            ),
          ]),
    );
    for (const b of document.querySelectorAll("[data-linha]"))
      b.setAttribute("aria-pressed", b.dataset.linha === linha);
    for (const b of document.querySelectorAll("[data-categoria]")) {
      const nome = b.dataset.categoria;
      b.hidden = !tem(nome);
      b.setAttribute("aria-pressed", !busca && nome === categoria);
    }
    desenharPeca();
    desenharSacola();
  }

  const tem = (nome) =>
    nome === "Novidades" ||
    filtrar(produtos(), filial(), { linha, categoria: nome }).length > 0;

  function limpar() {
    for (const id of ["f-tamanho", "f-cor", "busca"]) $(id).value = "";
    $("f-preco").value = "0";
    desenhar();
  }

  // página da peça, com endereço próprio (#peca/foto)
  const aberta = () => decodeURIComponent(location.hash).split("peca/")[1];

  function desenharPeca() {
    const grupo = grupoDa(aberta());
    if (!grupo.length) return;
    const p = grupo[0],
      f = filial();
    const src = "fotos/" + p.foto + ".jpg";
    if ($("peca-foto").getAttribute("src") !== src) $("peca-foto").src = src;
    $("peca-foto").alt = p.nome + " " + p.cor;
    $("peca-nome").textContent = p.nome + " " + p.cor;
    $("peca-preco").textContent = money(p.preco);
    $("peca-info").textContent = `Coleção ${p.colecao} · ${p.categoria}`;
    $("peca-tamanhos").replaceChildren(...botoes(grupo));
    $("peca-loja").value = f;
    const linhas = grupo.map((x) =>
      el(
        "tr",
        {},
        el("th", { scope: "row", textContent: x.tamanho }),
        ...x.saldo.map((n) => el("td", { textContent: n || "esgotado" })),
      ),
    );
    $("peca-saldo").replaceChildren(
      el(
        "tr",
        {},
        ...["Tamanho", ...lojas].map((t) => el("th", { textContent: t })),
      ),
      ...linhas,
    );
  }

  function adicionar(sku) {
    sacola.set(sku, (sacola.get(sku) ?? 0) + 1);
    guardar();
    desenhar();
    $("aviso").textContent = $("peca-aviso").textContent = "Peça na sacola.";
  }

  function desenharSacola() {
    let total = 0,
      n = 0;
    const linhas = [...sacola].map(([sku, q]) => {
      const p = produtos().find((x) => x.sku === sku);
      total += p.preco * q;
      n += q;
      const tem = p.saldo[filial()];
      const falta = tem < q ? ` (só ${tem} na loja ${lojas[filial()]})` : "";
      return el(
        "li",
        {},
        el("img", {
          src: "fotos/" + p.foto + ".jpg",
          alt: "",
          width: 48,
          height: 62,
        }),
        el("span", {
          textContent: `${q} × ${p.nome} ${p.cor} · ${p.tamanho}${falta}`,
        }),
        el("b", { textContent: money(p.preco * q) }),
        el("button", {
          type: "button",
          textContent: "Tirar",
          onclick: () => {
            if (q > 1) sacola.set(sku, q - 1);
            else sacola.delete(sku);
            guardar();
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
    const pedidos = (estado().pedidos ?? []).slice(-5).reverse();
    $("meus-pedidos").hidden = !pedidos.length;
    $("pedidos").replaceChildren(
      ...pedidos.map((p) =>
        el("li", {
          textContent: `Pedido ${p.numero} · código ${p.codigo} · loja ${lojas[p.filial]} · ${situacao(estado(), p)}`,
        }),
      ),
    );
  }

  for (const cor of new Set(produtos().map((p) => p.cor)))
    $("f-cor").append(new Option(cor, cor));
  for (const id of ["f-tamanho", "f-cor", "f-preco", "f-ordem"])
    $(id).onchange = desenhar;
  $("f-loja").onchange = () => trocarLoja(+$("f-loja").value);
  $("busca").oninput = () => {
    if (!$("vitrine").hidden) return desenhar();
    abrir("vitrine");
    desenhar();
  };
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
      $("busca").value = "";
      if (!tem(categoria)) categoria = "Novidades";
      abrir("vitrine");
      desenhar();
    };
  for (const b of document.querySelectorAll("[data-categoria]"))
    b.onclick = () => {
      categoria = b.dataset.categoria;
      $("busca").value = "";
      abrir("vitrine");
      desenhar();
    };
  function mostrar(tela) {
    $("vitrine").hidden = tela !== "vitrine";
    $("painel").hidden = tela !== "painel";
    $("peca").hidden = tela !== "peca";
    $("abrir-painel").setAttribute("aria-pressed", tela === "painel");
  }
  // sair da página da peça por um menu também tira o endereço dela
  function abrir(tela) {
    if (aberta())
      history.pushState(null, "", location.pathname + location.search);
    mostrar(tela);
  }
  let rolagem = 0,
    visitas = 0;
  function rota() {
    if (grupoDa(aberta()).length) {
      $("peca-aviso").textContent = "";
      mostrar("peca");
      desenharPeca();
      scrollTo(0, 0);
    } else if (!$("peca").hidden) {
      mostrar("vitrine");
      scrollTo(0, rolagem);
    }
  }
  window.addEventListener("click", (e) => {
    if (!e.target.closest?.('a[href^="#peca/"]')) return;
    rolagem = scrollY;
    visitas++;
  });
  window.addEventListener("hashchange", rota);
  $("voltar").onclick = () => {
    if (visitas) {
      visitas--;
      history.back();
    } else {
      abrir("vitrine");
      desenhar();
    }
  };
  $("peca-loja").onchange = () => trocarLoja(+$("peca-loja").value);
  $("abrir-painel").onclick = () =>
    abrir($("painel").hidden ? "painel" : "vitrine");
  $("abrir-lojas").onclick = () => $("lojas").showModal();
  for (const b of document.querySelectorAll("[data-loja]"))
    b.onclick = () => {
      trocarLoja(+b.dataset.loja);
      $("lojas").close();
    };
  const verSacola = () => {
    $("aviso-sacola").textContent = "";
    desenharSacola();
    $("sacola").showModal();
  };
  $("abrir-sacola").onclick = verSacola;
  $("peca-sacola").onclick = verSacola;
  $("finalizar").onclick = async () => {
    try {
      const pedido = await comprar([...sacola], $("pagamento").value);
      sacola.clear();
      guardar();
      desenhar();
      $("aviso-sacola").textContent =
        `Pedido ${pedido.numero} feito. Retire na loja ${lojas[pedido.filial]} com o código ${pedido.codigo}.`;
    } catch (e) {
      $("aviso-sacola").textContent = e.message;
    }
  };
  queueMicrotask(rota);
  return { desenhar };
}
