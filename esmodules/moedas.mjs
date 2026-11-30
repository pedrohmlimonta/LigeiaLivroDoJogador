/**
 * LIGEIA — MOEDAS (Livro do Jogador)
 * ===========================================================================
 * Sistema build 37: o equipamento tem um CUSTO nas quatro peças do sistema —
 * platina, ouro, prata e cobre, cada uma valendo dez da seguinte (1 platina =
 * 10 ouro = 100 prata = 1000 cobre) — e é ele que a ficha cobra ao arrastar o
 * item, com troco. A bolsa do personagem tem as mesmas quatro peças.
 *
 * O livro escreve Vp (platina), Vo (ouro), Va (prata) e Vc (cobre), e ainda
 * o Vn (níquel), que vale 5 de cobre e não existe no sistema: vira cobre. O
 * preço em texto livre de antes (`price`) só vale num item que ainda não tem
 * custo.
 *
 * A conta é sempre em COBRE, a menor peça, como no `coins.mjs` do sistema; as
 * moedas voltam a ser moedas só para mostrar e gravar.
 *
 * Sem Foundry: tudo aqui é testável em Node.
 */

export const MOEDAS = ["platina", "ouro", "prata", "cobre"];
export const VALOR_DA_MOEDA = { platina: 1000, ouro: 100, prata: 10, cobre: 1 };
/** A abreviação de cada peça na ficha do sistema. */
export const SIGLA_DA_MOEDA = { platina: "PL", ouro: "PO", prata: "PP", cobre: "PC" };
const MOEDA_DO_LIVRO = { vp: "platina", vo: "ouro", va: "prata", vc: "cobre" };

export const moedasZeradas = () => ({ platina: 0, ouro: 0, prata: 0, cobre: 0 });

/** As quatro peças de um custo (inteiras, nunca negativas). */
export function normalizarCusto(c) {
  const out = moedasZeradas();
  for (const k of MOEDAS) out[k] = Math.max(0, Math.floor(Number(c?.[k]) || 0));
  return out;
}

/** Quanto um punhado de moedas vale em cobre. */
export function emCobre(c) {
  const n = normalizarCusto(c);
  return MOEDAS.reduce((t, k) => t + n[k] * VALOR_DA_MOEDA[k], 0);
}

/** O caminho de volta, como o sistema dá o troco: 1234 de cobre → 1 PL, 2 PO, 3 PP, 4 PC. */
export function emMoedas(cobre) {
  let resto = Math.max(0, Math.floor(Number(cobre) || 0));
  const out = moedasZeradas();
  for (const k of MOEDAS) {
    out[k] = Math.floor(resto / VALOR_DA_MOEDA[k]);
    resto -= out[k] * VALOR_DA_MOEDA[k];
  }
  return out;
}

/** "24 Vo" → 24 de ouro; "1.000 Vo" → 1000; "3 Vn" → 15 de cobre; "—" ou sem moeda → zero. */
export function custoDoTexto(texto) {
  const c = moedasZeradas();
  const m = String(texto ?? "").trim().match(/^(\d[\d.]*)\s*(V[pocan])\b/i);
  if (!m) return c;
  const n = Number(m[1].replace(/\./g, ""));
  const k = m[2].toLowerCase();
  if (k === "vn") c.cobre = 5 * n;
  else c[MOEDA_DO_LIVRO[k]] = n;
  return c;
}

/** O custo de um item: o `cost` dele — ou, num item de antes das moedas, sem custo, o preço em texto. */
export function custoDoItem(sys) {
  const c = normalizarCusto(sys?.cost);
  return emCobre(c) > 0 ? c : custoDoTexto(sys?.price);
}

/** Soma peça por peça: o ouro das propriedades no ouro, a platina da magia guardada na platina. */
export function somarCusto(a, b) {
  const x = normalizarCusto(a);
  const y = normalizarCusto(b);
  return Object.fromEntries(MOEDAS.map((k) => [k, x[k] + y[k]]));
}

/** As moedas em palavras, da maior para a menor, só as que existem: "2 PO, 5 PP". */
export function rotuloDasMoedas(c, { zero = "—" } = {}) {
  const n = normalizarCusto(c);
  const partes = MOEDAS.filter((k) => n[k] > 0).map((k) => `${n[k].toLocaleString("pt-BR")} ${SIGLA_DA_MOEDA[k]}`);
  return partes.length ? partes.join(", ") : zero;
}

/** O mesmo, a partir de um valor em cobre (com o troco, como a bolsa do sistema mostra). */
export const rotuloEmCobre = (cobre, opts = {}) => rotuloDasMoedas(emMoedas(cobre), opts);

/**
 * Um valor em cobre em peças de OURO, prata e cobre — sem platina: é como o
 * livro conta o dinheiro do personagem novo ("100 valares de ouro"), e como a
 * Criação Rápida mostra e grava a bolsa (58 PO, e não 5 PL e 8 PO).
 */
export function emOuro(cobre) {
  const c = Math.max(0, Math.floor(Number(cobre) || 0));
  return { platina: 0, ouro: Math.floor(c / 100), prata: Math.floor((c % 100) / 10), cobre: c % 10 };
}

/** O mesmo, em palavras: 7480 → "74 PO, 8 PP". */
export const rotuloEmOuro = (cobre, opts = {}) => rotuloDasMoedas(emOuro(cobre), opts);
