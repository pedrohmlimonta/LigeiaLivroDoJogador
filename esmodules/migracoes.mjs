/**
 * LIGEIA — MIGRAÇÕES DO MUNDO (Livro do Jogador)
 * ===========================================================================
 * Ao abrir o mundo, o Mestre ativo acerta os itens que vieram deste módulo —
 * do compêndio, da Criação de Magias ou do Encantamento de Itens — e ficaram
 * como uma versão anterior os deixou. Item que já está em dia não muda, e
 * item que não é do módulo nunca é tocado.
 *
 *   0.9.1 — CD FIXA OU DEFESA. Uma ação contra dificuldade fixa não rola
 *           também a defesa do alvo: o sistema rola a defesa sempre que
 *           `canRoll` está ligado e, com a CD marcada junto, exigia as duas
 *           (o Curar contra CD 10 E a Esquiva de quem recebe a cura). Fica a
 *           CD — o sistema rola quando há CD, mesmo sem `canRoll`.
 *
 * Este arquivo não depende do Foundry nas funções exportadas (testes em Node).
 */

const MODULE_ID = "ligeia-livro-do-jogador";
const ORIGEM = `Compendium.${MODULE_ID}.`;

/**
 * O item veio deste módulo? Pela origem no compêndio (o Foundry guarda de
 * onde o item foi arrastado), pela marca do módulo (magias criadas, itens
 * encantados) ou pelo nome e tipo de um item do compêndio (`nomes`, como
 * "magia|Curar" — o que o sistema cria a partir dos traços embutidos).
 */
export function doModulo(item, nomes = null) {
  const fonte = item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId ?? "";
  if (String(fonte).startsWith(ORIGEM)) return true;
  if (item?.flags?.[MODULE_ID]) return true;
  return !!nomes?.has?.(`${item?.type}|${item?.name}`);
}

/**
 * A atualização que tira a defesa das ações contra CD fixa (ou null, se não
 * há o que mudar).
 * @param {object} dados  item.toObject()
 */
export function corrigirRolagemDupla(dados) {
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.some((a) => a?.vsDifficulty && a?.canRoll)) return null;
  return { "system.actions": acoes.map((a) => (a?.vsDifficulty && a.canRoll ? { ...a, canRoll: false } : a)) };
}

/** "tipo|nome" de todos os itens dos compêndios deste módulo. */
async function nomesDoCompendio(g) {
  const nomes = new Set();
  for (const pack of g?.packs ?? []) {
    const dono = pack?.metadata?.packageName ?? pack?.metadata?.package;
    if (dono !== MODULE_ID || pack?.documentName !== "Item") continue;
    try {
      for (const e of await pack.getIndex({ fields: ["type"] })) nomes.add(`${e.type}|${e.name}`);
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler o índice de ${pack?.collection}:`, e);
    }
  }
  return nomes;
}

/**
 * Passa as migrações pelos itens do mundo e das fichas (só o Mestre ativo).
 * @returns {Promise<number>} quantos itens mudaram
 */
export async function migrarMundo(g = globalThis.game) {
  const gm = g?.users?.activeGM;
  if (!g?.user?.isGM || (gm && gm.id !== g.user.id)) return 0;
  const itens = [];
  for (const actor of g.actors ?? []) for (const it of actor.items ?? []) itens.push(it);
  for (const it of g.items ?? []) itens.push(it);
  const nomes = await nomesDoCompendio(g);
  let n = 0;
  for (const it of itens) {
    if (!doModulo(it, nomes)) continue;
    const upd = corrigirRolagemDupla(typeof it.toObject === "function" ? it.toObject() : it);
    if (!upd) continue;
    try {
      await it.update(upd);
      n++;
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui acertar ${it.name}:`, e);
    }
  }
  if (n) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${n} item(ns) com ação contra CD fixa deixaram de rolar também a defesa do alvo (Curar, Medicina...).`);
  }
  return n;
}

globalThis.Hooks?.once?.("ready", () => {
  migrarMundo().catch((e) => console.error("Ligeia — Livro do Jogador | migração do mundo:", e));
});
