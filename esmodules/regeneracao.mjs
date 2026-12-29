/**
 * LIGEIA — A REGENERAÇÃO DE RECURSO (sistema de 29/12, pedido de 29/12, 17:43)
 * ===========================================================================
 * O sistema ganhou um tipo de efeito próprio para a regeneração, o "regen":
 * no começo de cada turno de quem o carrega, o recurso dele — PV, PM ou PH —
 * volta 1 ponto (sem passar do máximo), e NÃO ACUMULA: duas, três ou dez
 * regenerações de PV dão 1 PV por rodada, como uma; recursos diferentes
 * contam cada um o seu (helpers/effects.mjs → recursosQueRegeneram;
 * helpers/turn-effects.mjs → processResourceRegenAtTurnStart). Não tem
 * valor: é sempre 1. Vale de qualquer lugar — efeito de item ligado (ou
 * passivo), efeito aplicado por uma ação, posto na ficha.
 *
 * Tudo o que o livro chama de regeneração de vida ou de mana usa o efeito
 * novo: a Magia Regeneradora, a peculiaridade do Curar, a da Magia Duradoura
 * numa magia de cura sem duração, as propriedades Regeneração (vitae) e
 * Regeneração Arcana (energio), o Fluxo Arcano, a Manifestação Divina, as
 * Auras e Formas Divinas dos Aspectos e a condição Regeneração das
 * criaturas. Até a 0.60.0 era um efeito de bônus 0 com a "regeneração por
 * rodada" do efeito aplicado (o tickHeal), que soma o valor de cada efeito —
 * duas davam 2 PV por rodada.
 *
 * Este arquivo não depende do Foundry (testes em Node).
 */

import { desvincularEfeitos, vincularEfeitos, juntarSustentados, soEmSiMesmo } from "./vinculos.mjs";
import { desnomearAcoes, nomearAcoes } from "./nomes.mjs";

/** Os recursos que a regeneração recupera (a ordem do aviso do sistema). */
export const RECURSOS_DA_REGENERACAO = Object.freeze(["hp", "mp", "heroic"]);
export const SIGLA_DO_RECURSO = Object.freeze({ hp: "PV", mp: "PM", heroic: "PH" });

const recursoValido = (r) => (RECURSOS_DA_REGENERACAO.includes(r) ? r : "hp");

/** "regeneração (1 PV por rodada, não acumula)". */
export function textoDaRegeneracao(recurso = "hp") {
  return `regeneração (1 ${SIGLA_DO_RECURSO[recursoValido(recurso)]} por rodada, não acumula)`;
}

/** O nome de um efeito de regeneração: "Regeneração (1 PV por rodada, não acumula)". */
export function rotuloDaRegeneracao(recurso = "hp") {
  const t = textoDaRegeneracao(recurso);
  return t[0].toUpperCase() + t.slice(1);
}

/**
 * Os campos de um efeito APLICADO de regeneração (vão por cima do novoApplies
 * da Criação de Magias e do Encantamento). Sem tickHeal: a de antes somaria
 * por cima da nova.
 */
export function camposDaRegeneracao(recurso = "hp") {
  return { fxType: "regen", fxTarget: recursoValido(recurso), fxValue: "1", fxAll: false, tickHealAmount: "0", tickHealResource: "hp" };
}

/**
 * Um efeito de ITEM de regeneração (system.effects: a criatura, o item
 * lendário) — no formato dos efeitos do sistema; a classe vem depois.
 */
export function efeitoDeRegeneracao(recurso = "hp", label = rotuloDaRegeneracao(recurso), extra = {}) {
  return { type: "regen", target: recursoValido(recurso), value: "1", label, enabled: true, level: "all", damageType: "",
    rerollAll: false, vulnPercent: false, enchant: false, ...extra };
}

const vazio = (v) => ["", "0"].includes(String(v ?? "0").trim());

/**
 * A regeneração de ANTES (até a 0.60.0): o bônus 0 que só carregava a
 * regeneração do efeito aplicado (o tickHeal) de 1 por rodada — o único jeito
 * que o módulo a punha. Devolve o recurso dela, ou null. O que alguém fez à
 * mão com outro valor (2 por rodada, uma fórmula) ou junto de outra coisa
 * (um bônus de verdade, dano contínuo) não é ela.
 */
export function regeneracaoAntiga(ap) {
  if (!ap || typeof ap !== "object" || ap.fxType !== "bonus" || ap.fxAll) return null;
  if (!vazio(ap.fxValue)) return null;
  if (String(ap.tickHealAmount ?? "").trim() !== "1") return null;
  if (!vazio(ap.tickAmount)) return null;
  if ((ap.grants ?? []).length) return null;
  return recursoValido(ap.tickHealResource || "hp");
}

/** O efeito aplicado é uma regeneração (a nova ou a de antes)? */
export const ehRegeneracao = (ap) => ap?.fxType === "regen" || regeneracaoAntiga(ap) !== null;

/** A regeneração de antes como a nova (cópia); o resto — o nome, a duração, a classe, os degraus — fica. */
export function paraRegeneracaoNova(ap) {
  const r = regeneracaoAntiga(ap);
  return r ? { ...ap, ...camposDaRegeneracao(r) } : ap;
}

/**
 * As ações com a regeneração de antes trocada pela nova. Devolve as ações
 * novas (cópias só das que mudaram) e quantos efeitos trocou.
 */
export function regeneracaoNasAcoes(acoes) {
  let n = 0;
  const novas = (acoes ?? []).map((a) => {
    const aps = a?.appliesEffects;
    if (!Array.isArray(aps) || !aps.some((ap) => regeneracaoAntiga(ap) !== null)) return a;
    return { ...a, appliesEffects: aps.map((ap) => { const x = paraRegeneracaoNova(ap); if (x !== ap) n++; return x; }) };
  });
  return { acoes: novas, n };
}

/* ------------------------------------------------------------------ */
/*  A Regeneração Arcana (energio)                                     */
/* ------------------------------------------------------------------ */

/** O lembrete da propriedade até a 0.60.0 (sem automação nenhuma). */
export const REGENERACAO_ARCANA_ANTES = "recupera 1 PM no turno em que não se mover";

/**
 * O que o sistema não sabe: o livro dá o PM só "no turno em que você não se
 * mover", e a regeneração o devolve no começo de todo turno seu.
 */
export const NOTA_DA_REGENERACAO_ARCANA = "só no turno em que você não se mover (se você se mover, desconte o PM que voltou)";

/** A observação da propriedade na descrição do item. */
export const OBS_DA_REGENERACAO_ARCANA = "A regeneração é a do sistema: 1 PM no começo de cada turno seu, sem acumular com outras. "
  + "O “no turno em que você não se mover” fica com a mesa — se você se mover, desconte o PM que voltou.";

/** O aviso das propriedades sem automação, na descrição do item encantado (encantamento.mjs). */
const SEM_AUTOMACAO = " <em>(sem automação: aplique pela descrição)</em>";

/**
 * A descrição do item encantado antes da 0.61.0: a Regeneração Arcana dizia
 * "sem automação". Agora regenera — sai o aviso e entra a observação. null:
 * nada a trocar.
 */
export function regeneracaoArcanaNaDescricao(html) {
  const s = String(html ?? "");
  const i = s.indexOf("<li><b>Regeneração Arcana</b>");
  if (i < 0) return null;
  const fim = s.indexOf("</li>", i);
  if (fim < 0) return null;
  const item = s.slice(i, fim);
  if (!item.includes(SEM_AUTOMACAO)) return null;
  // A observação entra onde o Encantamento a põe: depois do texto do livro, antes da corrupção.
  const sem = item.replace(SEM_AUTOMACAO, "");
  const k = sem.indexOf("<br><em>Corrupção:");
  const obs = `<br><em>${OBS_DA_REGENERACAO_ARCANA}</em>`;
  const novo = k < 0 ? sem + obs : sem.slice(0, k) + obs + sem.slice(k);
  return s.slice(0, i) + novo + s.slice(fim);
}

/** O texto do lembrete de antes, no fim do rótulo ("Faixa…: recupera…", "✦ Regeneração Arcana: recupera…"). */
const ehLembreteArcanoAntigo = (rotulo) => String(rotulo ?? "").trim().endsWith(REGENERACAO_ARCANA_ANTES);

/**
 * O lembrete da Regeneração Arcana como a propriedade é agora: a
 * regeneração de 1 PM e o lembrete do movimento. `ap` é o efeito aplicado de
 * antes (o bônus 0 do lembrete); os dois herdam dele a duração e a classe.
 * O nome da regeneração é o do próprio lembrete sem o texto (o do item, ou o
 * "✦ Regeneração Arcana") — nomear o item o acerta depois.
 */
export function regeneracaoArcanaNova(ap) {
  const rotulo = String(ap?.label ?? "").trim();
  const antes = rotulo.slice(0, rotulo.length - REGENERACAO_ARCANA_ANTES.length).replace(/:\s*$/, "").trim();
  return [
    // A regeneração sempre ajuda (classes.mjs): positiva, seja qual for a classe do lembrete.
    { ...ap, ...camposDaRegeneracao("mp"), fxPolarity: "positive", label: `${antes || "✦ Regeneração Arcana"}: regenera 1 PM por rodada (não acumula)` },
    { ...ap, label: `${antes || "✦ Regeneração Arcana"}: ${NOTA_DA_REGENERACAO_ARCANA}`, escalation: [] },
  ];
}

/** É o lembrete da Regeneração Arcana de antes (o efeito aplicado, um bônus 0)? */
export const ehRegeneracaoArcanaAntiga = (ap) => ap?.fxType === "bonus" && vazio(ap.fxValue) && !ap.fxAll
  && vazio(ap.tickHealAmount) && ehLembreteArcanoAntigo(ap.label);

/** O lembrete de antes num degrau vinculado (o "info" dentro de outro efeito, no "✦ Ativar todas"). */
const degrauArcanoAntigo = (d) => d?.type === "info" && ehLembreteArcanoAntigo(d.label);

/**
 * As ações do item com a Regeneração Arcana como ela é agora: em cada ação
 * que tem o lembrete de antes (sozinho, ou vinculado dentro de outro efeito
 * no "✦ Ativar todas"), os efeitos são desvinculados, o lembrete vira a
 * regeneração de 1 PM e o lembrete do movimento, e tudo é vinculado e
 * nomeado de novo — como o Encantamento faz agora. As outras ações não
 * mudam. null: nada a trocar.
 */
export function regeneracaoArcanaNasAcoes(acoes, nome) {
  if (!Array.isArray(acoes)) return null;
  const tem = (a) => (a?.appliesEffects ?? []).some((ap) => ehRegeneracaoArcanaAntiga(ap) || (ap?.escalation ?? []).some(degrauArcanoAntigo));
  if (!acoes.some(tem)) return null;
  const n = String(nome ?? "").trim();
  const novas = JSON.parse(JSON.stringify(acoes));
  const mexidas = [];
  for (const a of novas) {
    if (!tem(a)) continue;
    const aqui = [a];
    if (n) desnomearAcoes(aqui, n);
    const soltos = desvincularEfeitos(a.appliesEffects).flatMap((ap) => (ehRegeneracaoArcanaAntiga(ap) ? regeneracaoArcanaNova(ap) : [ap]));
    a.appliesEffects = a.applyAllEffects === false ? soltos : vincularEfeitos(soltos, { emSi: soEmSiMesmo(a) });
    juntarSustentados(a.appliesEffects);
    for (const ap of a.appliesEffects) delete ap._rotuloDerivado;
    mexidas.push(a);
  }
  if (n) nomearAcoes(mexidas, n);
  return novas;
}

/**
 * Os efeitos de ITEM do lendário (system.effects): o lembrete de antes ("info")
 * vira a regeneração de 1 PM e o lembrete do movimento. null: nada a trocar.
 */
export function regeneracaoArcanaNosEfeitos(efeitos) {
  if (!Array.isArray(efeitos) || !efeitos.some((e) => e?.type === "info" && ehLembreteArcanoAntigo(e.label))) return null;
  return efeitos.flatMap((e) => {
    if (e?.type !== "info" || !ehLembreteArcanoAntigo(e.label)) return [e];
    const antes = String(e.label).trim().slice(0, -REGENERACAO_ARCANA_ANTES.length).replace(/:\s*$/, "").trim() || "✦ Regeneração Arcana";
    return [
      { ...e, type: "regen", target: "mp", value: "1", polarity: "positive", label: `${antes}: regenera 1 PM por rodada (não acumula)` },
      { ...e, label: `${antes}: ${NOTA_DA_REGENERACAO_ARCANA}` },
    ];
  });
}

/* ------------------------------------------------------------------ */
/*  A Regeneração das criaturas                                        */
/* ------------------------------------------------------------------ */

/** Os traços da Criação de Criatura em que a Regeneração é uma das condições. */
export const TRACOS_COM_REGENERACAO = Object.freeze(["condicao-constante", "condicao-circunstancial"]);

/** O efeito da condição Regeneração no traço (a criatura regenera 1 PV por rodada). */
export function regeneracaoDoTraco(nome = "Regeneração") {
  return efeitoDeRegeneracao("hp", `${nome}: ${textoDaRegeneracao("hp")}`, { polarity: "positive", nature: "natural" });
}

const MODULE_ID = "ligeia-livro-do-jogador";
const NOME_DO_TRACO = { "condicao-constante": "Condição Constante", "condicao-circunstancial": "Condição Circunstancial" };

/**
 * O traço das criaturas feitas antes da 0.61.0 com a condição Regeneração
 * ("Condição Constante (Regeneração)", "Condição Circunstancial (Regeneração —
 * …)"), que era só texto: ganha a regeneração de 1 PV; o circunstancial vira
 * ligável (desligado — ligue quando a situação acontecer). null: nada a
 * trocar (outra condição, ou já regenera).
 */
export function regeneracaoNoTraco(dados) {
  if (dados?.type !== "traco") return null;
  const id = dados?.flags?.[MODULE_ID]?.criatura?.traco;
  if (!TRACOS_COM_REGENERACAO.includes(id) || !/\(Regeneração(?:\)| — )/.test(String(dados.name ?? ""))) return null;
  const efeitos = Array.isArray(dados.system?.effects) ? dados.system.effects : [];
  if (efeitos.some((e) => e?.type === "regen")) return null;
  const upd = { "system.effects": [...efeitos, regeneracaoDoTraco(NOME_DO_TRACO[id])] };
  if (id === "condicao-circunstancial" && dados.system?.mode !== "active") Object.assign(upd, { "system.mode": "active", "system.active": false });
  return upd;
}
