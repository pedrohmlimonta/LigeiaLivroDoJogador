/**
 * LIGEIA — O RAIO EM VOLTA DO ALVO (Livro do Jogador)
 * ===========================================================================
 * Pedido de 29/12, 11:18: "como são os adjacentes, é mais fácil usar um
 * ataque em área usando o mesmo alvo — eu miro em um alvo e ao redor do alvo
 * uma área é criada pra atacar as pessoas ao redor; se for possível de
 * maneira automática, melhor". O Relâmpago ("se o alvo sofrer dano, todas as
 * criaturas adjacentes a ele sofrem 1 ponto de dano bruto de raio") e a Magia
 * Corrente ("1 ponto de dano bruto de raio a todas as criaturas adjacentes ao
 * alvo"), que antes saltavam de criatura em criatura num clique cada.
 *
 * COMO: a ação "↳ …: o raio em volta do alvo" vem em cadeia de quem atinge,
 * só nos atingidos ("hitOnly"), e traz a MACRO deste módulo (o compêndio
 * Macros do Livro do Jogador). O sistema não tem, na cadeia, "uma área em
 * volta de quem foi atingido" — tem a macro da ação, que roda no começo dela,
 * ANTES de os alvos serem decididos, e recebe a lista de alvos que a cadeia
 * passou (quem foi atingido). A macro troca, NESSA MESMA LISTA, quem foi
 * atingido por quem está em volta dele, e a ação segue pelo sistema: o dano
 * (sem rolagem), a animação em cada um, o cartão no chat. Um círculo aparece
 * em volta de cada atingido por alguns segundos (a área "que é criada").
 *
 * EM VOLTA: as casas que encostam no atingido — a mesma régua do sistema
 * (tokensAdjacent, em helpers/dice.mjs): a folga entre as casas que cada
 * token ocupa, nas colunas e nas linhas, de no máximo 1 (o ogro de duas
 * casas encosta em quem está ao lado do corpo dele, não do centro). A Magia
 * Ampliada dobra: 2 casas (a segunda, 3). O tamanho fica no campo ÁREA da
 * ação, em metros (1,5 = 1 casa, CONFIG.LIGEIA.adjacentRange). Numa cena sem
 * grade, a distância de borda a borda.
 *
 * Quem fica de fora: quem foi atingido (já sofreu o golpe). Quem entra: toda
 * criatura em volta — aliados, e você, se estiver colado no alvo ("todas as
 * criaturas adjacentes"). Ninguém em volta: a ação sai sem alvos.
 */

import { doSistema } from "./barreiras.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";

/** O compêndio das macros do módulo e a do raio em volta (o id é fixo: a ação guarda o uuid). */
export const PACK_MACROS = "macros";
export const MACRO_EM_VOLTA_ID = "lvjRaioEmVolta01";
export const MACRO_EM_VOLTA_UUID = `Compendium.${MODULE_ID}.${PACK_MACROS}.Macro.${MACRO_EM_VOLTA_ID}`;
export const MACRO_EM_VOLTA_NOME = "Raio em volta do alvo";

/** 1 casa, em metros (o "adjacente" do sistema). */
export const ENCOSTO = 1.5;

/** O rótulo da ação (o mesmo no gerador do compêndio: scripts/data_magias_1.py → _rotulo_em_volta). */
export const rotuloEmVolta = (origem) =>
  `↳ ${origem}: o raio em volta do alvo — cada criatura adjacente a ele sofre o dano, sem rolagem (automático)`;
/** É a ação do raio em volta? (pelo rótulo: a base do compêndio não guarda marcas nas ações). */
export const RE_EM_VOLTA = /^↳ .+: o raio em volta do alvo/;
export const ehEmVolta = (a) => RE_EM_VOLTA.test(String(a?.label ?? ""));

/** Os campos da macro numa ação do raio em volta. */
export const CAMPOS_DA_MACRO = Object.freeze({ macroUuid: MACRO_EM_VOLTA_UUID, macroName: MACRO_EM_VOLTA_NOME, macroEnabled: true });

/** O encosto do sistema (1 casa, em metros). */
function encostoDo(g = globalThis) {
  const e = Number(g.CONFIG?.LIGEIA?.adjacentRange);
  return Number.isFinite(e) && e > 0 ? e : ENCOSTO;
}

/** Quantas casas em volta a ação alcança: a área dela em metros, 1 casa = o encosto (1,5m). */
export function casasDaAcao(acao, encosto = ENCOSTO) {
  const m = Number(acao?.area);
  return Number.isFinite(m) && m > 0 ? Math.max(1, Math.round(m / encosto)) : 1;
}

/** A grade da cena: o tamanho da casa em pixels, os metros por casa e se há grade. */
export function gradeDe(canvas, g = globalThis) {
  const grid = canvas?.grid ?? {};
  const size = Number(grid.size) || 0;
  return {
    size,
    distance: Number(grid.distance) || 1,
    semGrade: !size || grid.type === 0 || !!grid.isGridless,
    encosto: encostoDo(g),
  };
}

/** As casas que um token ocupa (colunas c0–c1, linhas l0–l1), como o sistema conta. */
function faixa(tk, gs) {
  const d = tk?.document ?? tk;
  const w = Math.max(1, Math.round(d?.width ?? 1));
  const h = Math.max(1, Math.round(d?.height ?? 1));
  const x = Number.isFinite(d?.x) ? d.x : (tk?.center?.x ?? 0) - (w * gs) / 2;
  const y = Number.isFinite(d?.y) ? d.y : (tk?.center?.y ?? 0) - (h * gs) / 2;
  const c0 = Math.round(x / gs);
  const l0 = Math.round(y / gs);
  return { c0, c1: c0 + w - 1, l0, l1: l0 + h - 1 };
}

/** O centro de um token, em pixels. */
function centro(tk, gs) {
  if (tk?.center && Number.isFinite(tk.center.x)) return tk.center;
  const d = tk?.document ?? tk;
  const w = Math.max(1, Number(d?.width) || 1);
  const h = Math.max(1, Number(d?.height) || 1);
  return { x: (Number(d?.x) || 0) + (w * gs) / 2, y: (Number(d?.y) || 0) + (h * gs) / 2 };
}

/**
 * `b` está a até `casas` casas de `a`? Com grade: a folga entre as casas que
 * cada um ocupa, nas colunas e nas linhas (1 = adjacente, a régua do
 * sistema). Sem grade: a distância de borda a borda contra casas × encosto.
 */
export function emVolta(a, b, casas = 1, { size = 0, distance = 1, semGrade = false, encosto = ENCOSTO } = {}) {
  if (!a || !b || a === b) return false;
  const folga = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
  if (size && !semGrade) {
    const fa = faixa(a, size);
    const fb = faixa(b, size);
    return folga(fa.c0, fa.c1, fb.c0, fb.c1) <= casas && folga(fa.l0, fa.l1, fb.l0, fb.l1) <= casas;
  }
  const escala = size ? distance / size : 1;
  const ca = centro(a, size || 1);
  const cb = centro(b, size || 1);
  const metros = Math.hypot(ca.x - cb.x, ca.y - cb.y) * escala;
  const raio = (tk) => ((Math.max(tk?.document?.width ?? 1, tk?.document?.height ?? 1) - 1) / 2) * distance;
  return metros - raio(a) - raio(b) <= casas * encosto + 0.01;
}

/**
 * Quem está em volta dos atingidos: os atores dos tokens da cena a até
 * `casas` casas de algum token de um atingido — sem os atingidos, sem
 * repetir (um ator com dois tokens conta uma vez).
 * @param {Actor[]} atingidos
 * @param {Token[]} tokens  os da cena (canvas.tokens.placeables)
 * @returns {{ emVolta: Actor[], centrais: Token[] }}
 */
export function quemEstaEmVolta(atingidos, tokens, casas, grade) {
  const fora = new Set(atingidos.filter(Boolean));
  const centrais = tokens.filter((tk) => tk?.actor && fora.has(tk.actor));
  const achados = [];
  for (const tk of tokens) {
    const ator = tk?.actor;
    if (!ator || fora.has(ator) || centrais.includes(tk) || achados.includes(ator)) continue;
    if (centrais.some((c) => emVolta(c, tk, casas, grade))) achados.push(ator);
  }
  return { emVolta: achados, centrais };
}

/** O círculo em volta de um token: do centro, meia largura dele + as casas. */
export function raioDoCirculo(tk, casas, grade) {
  const d = tk?.document ?? tk;
  const meia = Math.max(Number(d?.width) || 1, Number(d?.height) || 1) / 2;
  return grade.semGrade ? meia * grade.distance + casas * grade.encosto : (meia + casas) * grade.distance;
}

/** Desenha, por alguns segundos, o círculo em volta de cada atingido (pelo sistema). */
async function desenharCirculos(centrais, casas, grade, { g = globalThis, item = null, action = null } = {}) {
  if (!centrais.length) return 0;
  const cena = g.canvas?.scene;
  const [areas, molde] = await Promise.all([doSistema("helpers/areas.mjs"), doSistema("helpers/template.mjs")]);
  if (!cena || typeof areas?.criarAreas !== "function") return 0;
  const cor = g.game?.user?.color?.css ?? g.game?.user?.color ?? "#5ab0ff";
  const dados = centrais.map((tk) => {
    const c = centro(tk, grade.size || 1);
    return {
      t: "circle", user: g.game?.user?.id, distance: raioDoCirculo(tk, casas, grade), direction: 0, x: c.x, y: c.y,
      fillColor: String(cor),
      flags: { "ligeia-rpg": { transient: true },
        [MODULE_ID]: { emVolta: { item: item?.uuid ?? null, acao: String(action?.label ?? "") } } },
    };
  });
  try {
    const criadas = await areas.criarAreas(cena, dados);
    for (const a of criadas ?? []) if (a?.id) molde?.scheduleTransientCleanup?.(a.id, cena);
    return criadas?.length ?? 0;
  } catch (e) {
    console.warn(`${MODULE_ID} | o círculo do raio em volta:`, e);
    return 0;
  }
}

/**
 * A MACRO DA AÇÃO "o raio em volta do alvo" (o compêndio Macros do Livro do
 * Jogador chama isto). `targets` é a lista que o sistema passou à macro — a
 * mesma que ele usa, logo depois, para decidir os alvos da ação: quem foi
 * atingido sai dela e entra quem está em volta. Sem cena, ninguém (melhor
 * nada que o raio cair de novo em quem já foi atingido).
 * @returns {Promise<Actor[]>} quem está em volta (o que ficou na lista)
 */
export async function emVoltaDoAlvo({ item = null, action = null, targets = null } = {}, { g = globalThis, desenhar = true } = {}) {
  const lista = Array.isArray(targets) ? targets : null;
  const atingidos = (lista ?? []).filter(Boolean);
  let achados = [];
  let centrais = [];
  try {
    const canvas = g.canvas;
    const grade = gradeDe(canvas, g);
    const casas = casasDaAcao(action, grade.encosto);
    const tokens = Array.from(canvas?.tokens?.placeables ?? []);
    ({ emVolta: achados, centrais } = quemEstaEmVolta(atingidos, tokens, casas, grade));
    if (lista) lista.splice(0, lista.length, ...achados);
    if (desenhar) await desenharCirculos(centrais, casas, grade, { g, item, action });
  } catch (e) {
    console.warn(`${MODULE_ID} | o raio em volta do alvo:`, e);
    if (lista) lista.splice(0, lista.length, ...achados);
  }
  if (atingidos.length && !achados.length) {
    g.ui?.notifications?.info?.(`${item?.name ?? "O raio"}: ninguém em volta de quem foi atingido.`);
  }
  return achados;
}

globalThis.Hooks?.once?.("init", () => {
  const mod = globalThis.game?.modules?.get?.(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { emVoltaDoAlvo });
});
