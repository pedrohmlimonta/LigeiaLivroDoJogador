/**
 * LIGEIA — CLASSE DOS EFEITOS (Livro do Jogador)
 * ===========================================================================
 * O sistema (29/11) classifica todo efeito em dois eixos de polos opostos —
 * POSITIVO × NEGATIVO e MÁGICO × NATURAL — e é essa classe que as dissipações
 * leem: Cancelar Magia anula os mágicos, Restaurar os negativos, o Rompimento
 * (inanis) os positivos. Um efeito sem classe escapa de todas elas.
 *
 * O compêndio sai classificado do gerador (scripts/enhance_classes.py); aqui
 * está o MESMO critério para o que nasce na mesa: as magias da Criação de
 * Magias e os itens do Encantamento (os dois, mágicos). Um valor já escrito é
 * respeitado — só o vazio é decidido.
 *
 * Este arquivo não depende do Foundry (testes em Node).
 */

import { ehVinculado, aplicavelDe } from "./vinculos.mjs";

/** Condições do sistema que ajudam quem as tem. */
export const COND_POSITIVAS = new Set(["cobertura_parcial", "cobertura_completa", "intangivel", "invisivel",
  "oculto", "vendo_invisivel", "vendo_oculto"]);

export const POLARIDADES = new Set(["none", "positive", "negative"]);
export const NATUREZAS = new Set(["none", "magical", "natural"]);

// Sistema 0.2.0: a visão sempre ajuda, impedir um modo sempre atrapalha; a
// luz depende de quem a recebe e cai na regra do contexto (como no Python).
// Sistema de 29/12: a regeneração ("regen", 1 ponto por rodada) sempre ajuda.
const SEMPRE_POSITIVO = new Set(["rd", "immune", "restore", "autocrit", "reroll1", "reroll6", "emanation", "tempHp",
                                 "vision", "regen"]);
const SEMPRE_NEGATIVO = new Set(["vuln", "fumble", "visionBlock", "pushOut"]);
const PELO_SINAL = new Set(["bonus", "dice", "rollDice", "attr", "stat", "action", "damage", "crit", "set", "size",
                            "adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf"]);

/** +1/-1/0 de um valor ou fórmula ("ceil(@nivel/2)" → +1; "-1" → -1). */
export function sinal(v) {
  const s = String(v ?? "").trim();
  if (!s) return 0;
  const n = Number(s);
  if (Number.isFinite(n)) return Math.sign(n);
  return s.startsWith("-") ? -1 : 1;
}

/** A polaridade de um efeito que a ação aplica (appliesEffects). */
export function polaridadeAplicavel(ap, acao = {}, irmaos = []) {
  const t = ap?.fxType;
  // A condição boa posta à força ("Vigor anula": a Forma Etérea ou a Magia
  // Etérea num alvo involuntário) atrapalha quem recebe, como todo resistido.
  if (t === "condition") return COND_POSITIVAS.has(ap.fxTarget) && !ap.resist ? "positive" : "negative";
  // "X anula": quem recebe quer se livrar dele — atrapalha (o Aumentar num
  // alvo involuntário é negativo para ele).
  if (ap?.resist) return "negative";
  if (sinal(ap.tickAmount) > 0) return "negative";
  if (sinal(ap.tickHealAmount) > 0 || sinal(ap.grantTempHp) > 0) return "positive";
  if (SEMPRE_NEGATIVO.has(t)) return "negative";
  if (SEMPRE_POSITIVO.has(t)) return "positive";
  if (t === "areaFilter") return "none";
  if (t === "size") {
    // Mudar de tamanho acompanha o resto da magia (o Diminuir dá Agilidade).
    const outros = irmaos.filter((x) => x !== ap && x?.fxType !== "size").map((x) => polaridadeAplicavel(x, acao));
    if (outros.includes("positive")) return "positive";
    if (outros.includes("negative")) return "negative";
    return sinal(ap.fxValue) >= 0 ? "positive" : "negative";
  }
  if (PELO_SINAL.has(t)) {
    const s = sinal(ap.fxValue);
    if (s > 0) return "positive";
    if (s < 0) return "negative";
  }
  // Lembrete (valor 0): resistido, ou contra a defesa de alguém, atrapalha;
  // em você ou num aliado, ajuda.
  const contraAlguem = !!acao?.canRoll && !acao?.vsDifficulty
    && !["self", "none"].includes(acao?.targetMode) && acao?.areaFilter !== "allies";
  return ap?.resist || contraAlguem ? "negative" : "positive";
}

/** A polaridade de um efeito de item (system.effects). */
export function polaridadeEfeito(e) {
  const t = e?.type;
  if (t === "condition") return COND_POSITIVAS.has(e.target) ? "positive" : "negative";
  if (SEMPRE_NEGATIVO.has(t)) return "negative";
  if (SEMPRE_POSITIVO.has(t)) return "positive";
  if (t === "areaFilter" || t === "info") return "none";
  return sinal(e?.value) < 0 ? "negative" : "positive";
}

/**
 * CD fixa OU a defesa do alvo, nunca as duas. O sistema rola a defesa sempre
 * que `canRoll` está ligado — e, com a CD também marcada, exigia as duas (o
 * Curar contra CD 10 E a Esquiva de quem recebe). Com a CD, a ação rola sem
 * pedir a defesa (o sistema rola quando há CD, mesmo sem `canRoll`).
 */
export function rolagemUnica(a) {
  if (a?.vsDifficulty && a.canRoll && !exigeCdEDefesa(a)) a.canRoll = false;
  return a;
}

/**
 * O ATAQUE que também precisa da CD (sistema de 07/12): a ação que causa dano
 * e é contra CD — o objeto da Criar, criado E arremessado, tem de existir (10
 * + Dureza) e de acertar (a Esquiva). O sistema exige as duas, e aqui é o que
 * o livro quer.
 */
export const exigeCdEDefesa = (a) => !!String(a?.damage ?? "").trim();

/** A ação rola alguma coisa (contra a defesa do alvo ou contra uma CD)? */
export const rola = (a) => !!(a?.canRoll || a?.vsDifficulty);

/**
 * A rolagem de quem conjura sem rolar contra os alvos (Sessão 11: "Para
 * conjurar uma magia você deve rolar Conjuração contra um alvo 10 ou oposta a
 * uma rolagem específica dos alvos (descrita na magia)"). Sem passar, a magia
 * não sai: o sistema não aplica os efeitos, não move, não acende.
 */
export const CONJURACAO_CONTRA_10 = Object.freeze({
  vsDifficulty: true, fixedDifficulty: "10", difficultyAttr: "nenhum", rollAttr: "conjuracao",
});

/**
 * A ação CONJURA a magia? As que gastam a mana dela ou a ação de conjurar. O
 * que vem junto da conjuração ("↳ ...", sem custo) é a mesma magia e não rola
 * de novo; o que só mexe no que ela deixou de pé ("Remoldar ...", com o
 * movimento e sem PM) não é uma conjuração.
 */
export function conjura(a) {
  const rotulo = String(a?.label ?? "");
  if (!a || /^↳/.test(rotulo) || /^Remoldar /.test(rotulo)) return false;
  const pm = String(a.costMp ?? "0").trim();
  return (pm !== "" && pm !== "0") || !["none", "free", "", undefined, null].includes(a.actionCost);
}

/**
 * Toda magia se conjura com uma rolagem: a ação que conjura e não rola nada
 * — nem contra a defesa de quem ela atinge, nem a CD que o texto descreve —
 * passa a rolar a Conjuração contra 10 (mutação in-place). `internas`: os
 * índices das ações que outra ação dispara (fazem parte da mesma conjuração).
 * O mesmo critério do gerador (scripts/enhance_acoes.py).
 * @returns {number} quantas ações passaram a rolar
 */
export function conjuracaoContra10(acoes, internas = new Set()) {
  let n = 0;
  (acoes ?? []).forEach((a, i) => {
    if (!a || internas.has(i) || rola(a) || !conjura(a)) return;
    Object.assign(a, CONJURACAO_CONTRA_10);
    n++;
  });
  return n;
}

/**
 * Classifica os efeitos das ações (e os efeitos do item) e completa os campos
 * novos das ações e das regras de anular (mutação in-place). Acerta também a
 * rolagem única (CD fixa ou defesa).
 * @param {object} sys       system do item
 * @param {string} natureza  "magical" ou "natural"
 */
export function classificarItem(sys, natureza = "magical") {
  for (const a of sys?.actions ?? []) {
    rolagemUnica(a);
    a.applyAllEffects ??= true;
    a.transforms ??= [];
    a.transformRounds ??= "0";
    a.transformKeepHp ??= false;
    // Build 35: o modo da duração da área persistente, da transformação e de
    // cada criatura conjurada (rodadas é o de antes).
    a.persistDurationMode ??= "rounds";
    a.transformDurationMode ??= "rounds";
    for (const x of a.summons ?? []) x.durationMode ??= "rounds";
    const aps = a.appliesEffects ?? [];
    // Os irmãos de cada um incluem os que estão vinculados no degrau 0
    // (vinculos.mjs): o tamanho do Diminuir acompanha o 1D de Agilidade que
    // entra junto com ele, vinculado ou não.
    const irmaos = [...aps, ...aps.flatMap((ap) => (ap?.escalation ?? []).filter(ehVinculado).map((d) => aplicavelDe(d, ap)))];
    for (const ap of aps) {
      if (!POLARIDADES.has(ap.fxPolarity)) ap.fxPolarity = polaridadeAplicavel(ap, a, irmaos);
      if (!NATUREZAS.has(ap.fxNature)) ap.fxNature = natureza;
    }
    for (const r of a.removesEffects ?? []) {
      r.polarity ??= "any";
      r.nature ??= "any";
      r.ask ??= false;
    }
  }
  for (const e of sys?.effects ?? []) {
    if (!POLARIDADES.has(e.polarity)) e.polarity = polaridadeEfeito(e);
    if (!NATUREZAS.has(e.nature)) e.nature = natureza;
  }
  return sys;
}

/** Uma regra de anular efeitos no formato do sistema (removesEffects). */
export function regraDeAnular({ mode = "all", value = "", count = "", polarity = "any", nature = "any", ask = false } = {}) {
  return { mode, value: String(value), count: String(count), polarity, nature, ask: !!ask, enabled: true };
}

/** A circunstância de um efeito condicional / da ativação automática. */
export function circunstancia({ kind = "resource", target = "hp", op = "lte", value = "0", percent = false, who = "self" } = {}) {
  return { enabled: true, kind, target, op, value: String(value), percent: !!percent, who };
}
