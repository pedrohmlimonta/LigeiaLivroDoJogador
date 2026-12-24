/**
 * LIGEIA — O ENCANTAMENTO NA MESA (pedidos de 23/12, 21:37, 22:10 e 23:33)
 * ===========================================================================
 * O sistema de 23/12 grava num item o que o ENCANTA: os modificadores da
 * rolagem e do dano (o +1 da Encantar Objeto), os efeitos que VIAJAM — as
 * ações do item passam a aplicá-los em quem acertarem (21:37) — e, desde as
 * 23:33, o DANO DO ENCANTAMENTO: parcelas com tipo que as ações do item que
 * causam dano passam a causar ("+3 de Fogo" na espada de corte; o efeito que
 * encanta leva `fxEnchantDamage`, o encantamento, `extraDamage`). Logo depois
 * de ele gravar, a mesa acerta o encantamento, numa gravação só, no cliente
 * de quem gravou (o dono do item, ou o Mestre que grava pelos outros):
 *
 *  - o VENENO (venenos-mesa.mjs, registrado aqui): só nos ataques que o
 *    aceitam, as doses do mesmo veneno somadas, um veneno por arma;
 *
 *  - o DANO NO ITEM DA 0.41.0: antes de o sistema levar dano com tipo, a
 *    Criação de Magias punha uma MARCA entre os efeitos que viajam (o texto
 *    "ligeia:dano-no-item|<tipo>|<dano>|<recurso>" em `fxTargetAction`), e a
 *    mesa a trocava por uma parcela de dano extra nas ações do item enquanto
 *    o encantamento durasse (anotada em flags.<módulo>.danoNoItem). Agora o
 *    dano é do encantamento: a marca que ainda chegar (uma magia da 0.41 que
 *    a migração não alcançou) vira o dano do encantamento, e as parcelas que
 *    a mesa tinha posto saem das ações e vão para o encantamento delas. As
 *    magias da 0.41 passam ao dano do encantamento ao abrir o mundo
 *    (acertarMarcasNasAcoes, na migração dos itens).
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

import { registrarMigracaoDeItem } from "./migracoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** A gravação da própria mesa (não volta a passar por aqui). */
export const OPCAO_DO_ENCANTO = Object.freeze({ ligeiaEncanto: true });

const clonar = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const dados = (doc) => (typeof doc?.toObject === "function" ? doc.toObject() : clonar(doc));
/** O rótulo de uma ação como o sistema o guarda em "em quais ações" (normalizeKey). */
export const chaveDaAcao = (label) => String(label || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

/* ------------------------------------------------------------------ */
/*  O dano no item: o do encantamento, e a marca da 0.41.0             */
/* ------------------------------------------------------------------ */

/** O começo da marca da 0.41.0, em `fxTargetAction` do efeito que viajava. */
export const MARCA_DANO_NO_ITEM = "ligeia:dano-no-item";

/** Os tipos de dano (o rótulo no chat e na descrição). */
export const TIPOS_DE_DANO = Object.freeze({
  acido: "Ácido", concussao: "Concussão", corte: "Corte", energia: "Energia", fogo: "Fogo", frio: "Frio",
  necrotico: "Necrótico", perfuracao: "Perfuração", psiquico: "Psíquico", radiante: "Radiante", raio: "Raio",
  sonico: "Sônico", veneno: "Veneno", final: "Final",
});
export const RECURSOS_DO_DANO = Object.freeze(["hp", "mp", "heroic"]);

/** O texto da marca: "ligeia:dano-no-item|fogo|2|hp". */
export function textoDaMarca({ type = "", formula = "1", resource = "hp" } = {}) {
  return [MARCA_DANO_NO_ITEM, String(type ?? ""), String(formula ?? "1").trim() || "1", RECURSOS_DO_DANO.includes(resource) ? resource : "hp"].join("|");
}

/**
 * É a marca do dano no item? Pelo texto: o sistema tira as marcas de encantar
 * (fxEnchant, fxViaEnchant) do que viaja ao levá-lo para o encantamento.
 */
export const ehMarcaDeDanoNoItem = (ap) => String(ap?.fxTargetAction ?? "").startsWith(`${MARCA_DANO_NO_ITEM}|`);

/** O dano anotado na marca: { type, formula, resource } (ou null). */
export function lerMarcaDeDanoNoItem(ap) {
  const t = String(ap?.fxTargetAction ?? "");
  if (!t.startsWith(`${MARCA_DANO_NO_ITEM}|`)) return null;
  const [, type = "", formula = "", resource = "hp"] = t.split("|");
  if (!String(formula).trim()) return null;
  return { type: String(type), formula: String(formula).trim(), resource: RECURSOS_DO_DANO.includes(resource) ? resource : "hp" };
}

/** "+2 de dano de Fogo", "+1 de dano final", "4 PM perdidos". */
export function parcelaLegivel({ type = "", formula = "", resource = "hp" } = {}, g = globalThis) {
  const n = String(formula ?? "").trim();
  if (resource === "mp") return `${n} PM perdidos`;
  if (resource === "heroic") return `${n} PH perdidos`;
  if (type === "final") return `+${n} de dano final (ignora a Proteção)`;
  const rot = g?.CONFIG?.LIGEIA?.damageTypes?.[type];
  const nome = (typeof rot === "string" ? rot : rot?.label) || TIPOS_DE_DANO[type] || type || "dano";
  return `+${n} de dano de ${nome}`;
}

/** A parcela de dano extra do sistema (a mesma forma do schema da ação). */
const parcelaDoSistema = (p) => ({ formula: String(p.formula), type: String(p.type ?? ""), resource: p.resource ?? "hp", scaling: false });
const mesmaParcela = (x, p) => String(x?.formula ?? "").trim() === String(p.formula).trim() && String(x?.type ?? "") === String(p.type ?? "")
  && String(x?.resource ?? "hp") === String(p.resource ?? "hp") && !x?.scaling;

/** As parcelas do dano do encantamento de um efeito que encanta (`fxEnchantDamage`, só as com fórmula). */
export const parcelasDoEncantamento = (ae) => (Array.isArray(ae?.fxEnchantDamage) ? ae.fxEnchantDamage : [])
  .filter((x) => String(x?.formula ?? "").trim());

/**
 * O dano no item da 0.41.0, passado ao DANO DO ENCANTAMENTO do sistema: a
 * marca que chegar num encantamento sai dele e vira uma parcela do dano dele
 * (`extraDamage`); as parcelas que a mesa tinha posto nas ações (anotadas em
 * flags.<módulo>.danoNoItem) saem delas e vão para o encantamento delas — ou,
 * se ele já acabou, só saem. A anotação sai.
 * @returns {{enchantments?: object[], actions?: object[], flags?: object}|null} null = nada a mudar
 */
export function acertarDanoNoItem(dadosDoItem) {
  const sys = dadosDoItem?.system;
  if (!sys) return null;
  const encs = Array.isArray(sys.enchantments) ? sys.enchantments : [];
  const registros = Array.isArray(dadosDoItem?.flags?.[MODULE_ID]?.danoNoItem) ? dadosDoItem.flags[MODULE_ID].danoNoItem : [];
  if (!registros.length && !encs.some((e) => (e?.appliesEffects ?? []).some(ehMarcaDeDanoNoItem))) return null;
  const somar = (lista, p) => {
    const nova = parcelaDoSistema(p);
    if (!lista.some((x) => mesmaParcela(x, nova))) lista.push(nova);
  };
  let encMudou = false;
  // 1) A marca que chegou num encantamento vira o dano dele.
  const novasEncs = encs.map((e) => {
    const marcas = (e?.appliesEffects ?? []).filter(ehMarcaDeDanoNoItem);
    if (!marcas.length) return e;
    encMudou = true;
    const extra = clonar(Array.isArray(e.extraDamage) ? e.extraDamage : []);
    for (const p of marcas.map(lerMarcaDeDanoNoItem).filter(Boolean)) somar(extra, p);
    return { ...e, appliesEffects: (e.appliesEffects ?? []).filter((x) => !ehMarcaDeDanoNoItem(x)), extraDamage: extra };
  });
  // 2) As parcelas que a mesa tinha posto saem das ações e vão para o encantamento delas.
  let acoes = null;
  if (registros.length) {
    acoes = clonar(sys.actions ?? []);
    for (const r of registros) {
      for (const p of r?.aplicadas ?? []) {
        let i = p.acao;
        if (!acoes[i] || (p.chave && chaveDaAcao(acoes[i].label) !== p.chave)) {
          const k = acoes.findIndex((a) => chaveDaAcao(a?.label) === p.chave);
          if (k >= 0) i = k;
        }
        const lista = acoes[i]?.extraDamage;
        if (!Array.isArray(lista)) continue;
        for (let j = lista.length - 1; j >= 0; j--) {
          if (mesmaParcela(lista[j], p)) { lista.splice(j, 1); break; }
        }
      }
      const k = novasEncs.findIndex((e) => e?.id && String(e.id) === String(r?.id));
      if (k < 0 || !(r?.parcelas ?? []).length) continue;
      const e = { ...novasEncs[k], extraDamage: clonar(Array.isArray(novasEncs[k].extraDamage) ? novasEncs[k].extraDamage : []) };
      for (const p of r.parcelas) somar(e.extraDamage, p);
      novasEncs[k] = e;
      encMudou = true;
    }
  }
  const out = {};
  if (encMudou) out.enchantments = novasEncs;
  if (acoes) out.actions = acoes;
  if (registros.length) out.flags = { [`flags.${MODULE_ID}.danoNoItem`]: [] };
  return Object.keys(out).length ? out : null;
}

/**
 * Uma magia (ou um item) da 0.41.0 com a marca do dano no item nas ações: a
 * marca sai e o dano vai no efeito que encanta da mesma ação, como o dano do
 * encantamento (`fxEnchantDamage`). Null = nada a mudar.
 */
export function acertarMarcasNasAcoes(dadosDoItem) {
  const acoes = dadosDoItem?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.some((a) => (a?.appliesEffects ?? []).some(ehMarcaDeDanoNoItem))) return null;
  let mudou = false;
  const novas = clonar(acoes).map((a) => {
    const aps = Array.isArray(a?.appliesEffects) ? a.appliesEffects : [];
    const marcas = aps.filter(ehMarcaDeDanoNoItem);
    const encantam = aps.filter((e) => e?.fxEnchant && !e.fxViaEnchant && !ehMarcaDeDanoNoItem(e));
    if (!marcas.length || !encantam.length) return a;
    mudou = true;
    const parcelas = marcas.map(lerMarcaDeDanoNoItem).filter(Boolean).map(parcelaDoSistema);
    for (const enc of encantam) {
      enc.fxEnchantDamage = Array.isArray(enc.fxEnchantDamage) ? enc.fxEnchantDamage : [];
      for (const p of parcelas) if (!enc.fxEnchantDamage.some((x) => mesmaParcela(x, p))) enc.fxEnchantDamage.push({ ...p });
    }
    return { ...a, appliesEffects: aps.filter((e) => !ehMarcaDeDanoNoItem(e)) };
  });
  return mudou ? { "system.actions": novas } : null;
}

registrarMigracaoDeItem({
  acertar: acertarMarcasNasAcoes,
  aviso: (n) => `Livro do Jogador: ${n} magia(s) criada(s) na 0.41 com dano no item encantado passaram a usar o dano do encantamento do sistema (as ações do item causam o dano com o tipo dele).`,
});

/* ------------------------------------------------------------------ */
/*  O acerto, numa gravação só                                         */
/* ------------------------------------------------------------------ */

/** Os acertos registrados (o veneno, o dano no item), na ordem. */
const ACERTOS = [];

/**
 * Registra um acerto de encantamento: `fn(dadosDoItem, g, { item })` devolve
 * null ou { enchantments?, actions?, flags?: {caminho: valor}, depois?: async
 * (item) => {} }. Cada um recebe os dados com o que os anteriores mudaram;
 * `item` é o documento (o dono dele, a ficha de quem encantou).
 */
export function registrarAcertoDeEncantamento(nome, fn) {
  const i = ACERTOS.findIndex((x) => x.nome === nome);
  if (i >= 0) ACERTOS.splice(i, 1, { nome, fn });
  else ACERTOS.push({ nome, fn });
}

// O dano no item da 0.41.0 passa ao dano do encantamento (um acerto como o do veneno).
registrarAcertoDeEncantamento("dano-no-item", (d) => acertarDanoNoItem(d));

/**
 * Os acertos de todos, sobre os dados do item, numa atualização só.
 * @returns {{up: object, depois: Function[]}|null}
 */
export function acertarEncantamentosDoItem(dadosDoItem, g = globalThis, { item = null } = {}) {
  const atual = clonar(dadosDoItem);
  if (!atual?.system) return null;
  const up = {};
  const depois = [];
  for (const { nome, fn } of ACERTOS) {
    let r = null;
    try { r = fn(atual, g, { item }); } catch (e) { console.warn(`${MODULE_ID} | encantamento (${nome}):`, e); r = null; }
    if (!r) continue;
    if (Array.isArray(r.enchantments)) { atual.system.enchantments = r.enchantments; up["system.enchantments"] = r.enchantments; }
    if (Array.isArray(r.actions)) { atual.system.actions = r.actions; up["system.actions"] = r.actions; }
    for (const [k, v] of Object.entries(r.flags ?? {})) {
      up[k] = v;
      // Os acertos seguintes leem a anotação como ficou.
      const partes = k.split(".");
      let o = atual;
      for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
      o[partes.at(-1)] = clonar(v);
    }
    if (typeof r.depois === "function") depois.push(r.depois);
  }
  return Object.keys(up).length ? { up, depois } : null;
}

const mudou = (changes, caminho) => {
  if (!changes) return false;
  if (Object.prototype.hasOwnProperty.call(changes, caminho)) return true;
  let o = changes;
  for (const p of caminho.split(".")) { if (!o || typeof o !== "object" || !(p in o)) return false; o = o[p]; }
  return true;
};

/**
 * updateItem (quem gravou): os encantamentos do item mudaram — o sistema pôs
 * um, gastou os usos, o tempo acabou, alguém o tirou ou o desligou. A mesa
 * acerta o que é dela, numa gravação só, e conta no chat.
 * @returns {boolean} se há o que acertar
 */
export function aoAtualizarItem(item, changes, options, userId, g = globalThis) {
  try {
    if (options?.ligeiaEncanto || options?.ligeiaVeneno || userId !== g.game?.user?.id || !mudou(changes, "system.enchantments")) return false;
    const r = acertarEncantamentosDoItem(dados(item), g, { item });
    if (!r) return false;
    (async () => {
      await item.update(r.up, { ...OPCAO_DO_ENCANTO });
      for (const f of r.depois) await f(item);
    })().catch((e) => console.warn(`${MODULE_ID} | o encantamento na mesa:`, e));
    return true;
  } catch (e) {
    console.warn(`${MODULE_ID} | encantamento:`, e);
    return false;
  }
}

globalThis.Hooks?.on?.("updateItem", (item, changes, options, userId) => aoAtualizarItem(item, changes, options, userId));
