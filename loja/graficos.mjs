// Gráficos das Análises em SVG, na tinta do tema (uma série cada, sem legenda).
const NS = "http://www.w3.org/2000/svg";
const ALTO = 180,
  CIMA = 10,
  BAIXO = 22;

function no(tag, attrs, pai) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  pai?.append(n);
  return n;
}
function texto(pai, x, y, ancora, valor) {
  no("text", { x, y, "text-anchor": ancora }, pai).textContent = valor;
}
const dia = (t) =>
  new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

/** Passo redondo (1, 2 ou 5 vezes uma potência de 10) para as linhas de grade. */
export function passo(faixa, partes = 3) {
  const bruto = faixa / partes || 1;
  const base = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 5, 10].map((m) => m * base).find((p) => p >= bruto);
}

function figura(titulo, nota) {
  const fig = document.createElement("figure");
  const legenda = document.createElement("figcaption");
  const small = document.createElement("small");
  small.textContent = nota;
  legenda.append(titulo, small);
  fig.append(legenda);
  return fig;
}

// desenha de novo sempre que a largura muda (inclusive ao sair de escondido)
function responsivo(fig, desenhar) {
  const area = document.createElement("div");
  fig.append(area);
  let largura = 0;
  new ResizeObserver(() => {
    const nova = Math.round(area.clientWidth);
    if (!nova || nova === largura) return;
    largura = nova;
    area.replaceChildren(desenhar(nova));
  }).observe(area);
}

// dica ao passar o mouse, tocar ou usar as setas
function interagir(svg, fig, total, posicao, escolher) {
  const dica = document.createElement("div");
  dica.className = "dica";
  dica.hidden = true;
  dica.setAttribute("role", "status");
  fig.querySelector(".dica")?.remove();
  fig.append(dica);
  let atual = total - 1;
  function mostrar(i) {
    atual = Math.max(0, Math.min(total - 1, i));
    const { x, y, frase } = escolher(atual);
    dica.textContent = frase;
    dica.hidden = false;
    const topo =
      svg.getBoundingClientRect().top - fig.getBoundingClientRect().top;
    const meio = dica.offsetWidth / 2;
    dica.style.left =
      Math.max(0, Math.min(fig.clientWidth - 2 * meio, x - meio)) + "px";
    dica.style.top = topo + y - dica.offsetHeight - 8 + "px";
  }
  function sair() {
    dica.hidden = true;
    escolher(-1);
  }
  svg.onpointermove = svg.onpointerdown = (e) =>
    mostrar(posicao(e.clientX - svg.getBoundingClientRect().left));
  svg.onpointerleave = svg.onblur = sair;
  svg.onfocus = () => mostrar(atual);
  svg.onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    mostrar(atual + d);
  };
}

export function graficoReceita(dados, money) {
  const total = dados.reduce((n, d) => n + d.valor, 0);
  const fig = figura(
    "Receita líquida por dia",
    `Últimos ${dados.length} dias, total ${money(total)}`,
  );
  const inteiro = (v) => "R$ " + Math.round(v / 100).toLocaleString("pt-BR");
  responsivo(fig, (W) => {
    const esq = 52,
      larg = W - esq - 4,
      alto = ALTO - CIMA - BAIXO;
    const maior = Math.max(0, ...dados.map((d) => d.valor)),
      menor = Math.min(0, ...dados.map((d) => d.valor));
    const p = passo(Math.max(maior - menor, 10000));
    const fim = Math.ceil(maior / p) * p || p,
      ini = Math.floor(menor / p) * p;
    const y = (v) => CIMA + ((fim - v) / (fim - ini)) * alto;
    const svg = no("svg", {
      viewBox: `0 0 ${W} ${ALTO}`,
      height: ALTO,
      tabindex: 0,
      role: "img",
      "aria-label": `Receita líquida por dia, total ${money(total)}. Use as setas para ler cada dia.`,
    });
    for (let v = ini; v <= fim; v += p) {
      const classe = v ? "grade-g" : "base-g";
      no(
        "line",
        { x1: esq, x2: W - 4, y1: y(v), y2: y(v), class: classe },
        svg,
      );
      texto(svg, esq - 6, y(v) + 4, "end", inteiro(v));
    }
    const vaga = larg / dados.length,
      grossa = Math.max(2, Math.min(24, vaga - 2));
    const barras = dados.map((d, i) => {
      const x = esq + i * vaga + (vaga - grossa) / 2,
        zero = y(0),
        ponta = y(d.valor);
      // 4px arredondados só na ponta do dado, reto na linha de base
      const r = Math.min(4, grossa / 2, Math.abs(zero - ponta));
      const s = d.valor < 0 ? -1 : 1;
      return no(
        "path",
        {
          class: "barra-g",
          d: d.valor
            ? `M${x} ${zero}V${ponta + s * r}Q${x} ${ponta} ${x + r} ${ponta}H${x + grossa - r}Q${x + grossa} ${ponta} ${x + grossa} ${ponta + s * r}V${zero}Z`
            : "",
        },
        svg,
      );
    });
    for (const [i, ancora] of [
      [0, "start"],
      [Math.floor(dados.length / 2), "middle"],
      [dados.length - 1, "end"],
    ]) {
      const x =
        esq + i * vaga + { start: 0, middle: vaga / 2, end: vaga }[ancora];
      texto(svg, x, ALTO - 6, ancora, dia(dados[i].dia));
    }
    interagir(
      svg,
      fig,
      dados.length,
      (x) => Math.floor((x - esq) / vaga),
      (i) => {
        barras.forEach((b, j) => b.classList.toggle("ativa", i === j));
        if (i < 0) return;
        const d = dados[i];
        return {
          x: esq + (i + 0.5) * vaga,
          y: y(Math.max(0, d.valor)),
          frase: `${dia(d.dia)} · ${money(d.valor)}`,
        };
      },
    );
    return svg;
  });
  const detalhe = document.createElement("details"),
    resumo = document.createElement("summary"),
    tabela = document.createElement("table");
  resumo.textContent = "Ver valores por dia";
  for (const d of dados.filter((d) => d.valor)) {
    const tr = tabela.insertRow();
    tr.insertCell().textContent = dia(d.dia);
    tr.insertCell().textContent = money(d.valor);
  }
  detalhe.append(resumo, tabela);
  fig.append(detalhe);
  return fig;
}

export function graficoAbc(itens, nome) {
  const total = itens.reduce((n, p) => n + p.vendas, 0);
  const conta = (c) => itens.filter((p) => p.abc === c).length;
  const fig = figura(
    "Curva ABC",
    total
      ? `Parte acumulada da receita, do item que mais vende ao que menos vende. A: ${conta("A")} itens, B: ${conta("B")}, C: ${conta("C")}.`
      : "Sem vendas nesta loja.",
  );
  if (!total) return fig;
  let soma = 0;
  const partes = itens.map((p) => (soma += p.vendas) / total);
  responsivo(fig, (W) => {
    const esq = 52,
      larg = W - esq - 6,
      alto = ALTO - CIMA - BAIXO;
    const x = (i) => esq + (i / Math.max(1, itens.length - 1)) * larg,
      y = (v) => CIMA + (1 - v) * alto;
    const svg = no("svg", {
      viewBox: `0 0 ${W} ${ALTO}`,
      height: ALTO,
      tabindex: 0,
      role: "img",
      "aria-label": `Curva ABC com ${itens.length} itens. Use as setas para ler cada item.`,
    });
    for (const [v, rotulo] of [
      [0, "0%"],
      [0.8, "80% (A)"],
      [0.95, "95% (B)"],
    ]) {
      const classe = v ? "grade-g" : "base-g";
      no(
        "line",
        { x1: esq, x2: W - 6, y1: y(v), y2: y(v), class: classe },
        svg,
      );
      texto(svg, esq - 6, y(v) + (v > 0.9 ? 0 : v ? 8 : 4), "end", rotulo);
    }
    no(
      "path",
      {
        class: "linha-g",
        d: "M" + partes.map((v, i) => `${x(i)} ${y(v)}`).join("L"),
      },
      svg,
    );
    texto(svg, esq, ALTO - 6, "start", "1º item");
    texto(svg, W - 6, ALTO - 6, "end", itens.length + "º item");
    const ponto = no(
      "circle",
      { r: 4, class: "ponto-g", visibility: "hidden" },
      svg,
    );
    interagir(
      svg,
      fig,
      itens.length,
      (px) => Math.round(((px - esq) / larg) * (itens.length - 1)),
      (i) => {
        ponto.setAttribute("visibility", i < 0 ? "hidden" : "visible");
        if (i < 0) return;
        ponto.setAttribute("cx", x(i));
        ponto.setAttribute("cy", y(partes[i]));
        return {
          x: x(i),
          y: y(partes[i]),
          frase: `${i + 1}º ${nome(itens[i])} · ${Math.round(partes[i] * 100)}% · curva ${itens[i].abc}`,
        };
      },
    );
    return svg;
  });
  return fig;
}
