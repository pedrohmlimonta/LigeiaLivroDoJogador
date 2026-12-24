/**
 * LIGEIA — VENENOS NA MESA (pedido de 23/12; refeito no sistema de 23/12, 12:38)
 * ===========================================================================
 * O veneno da Criação de Venenos é um EFEITO DO SISTEMA (venenos-dados.mjs):
 * a condição Dano Contínuo, o dano contínuo de veneno (o Dano do veneno, no
 * começo de cada turno), a resistência por rodada (Vigor contra a
 * dificuldade, logo depois do dano: passou, o veneno sai com tudo o que
 * causou) e os degraus do escalonamento (o que entra a cada falha). Quem o
 * aplica, o faz agir e o escalona é o sistema. Este arquivo cuida do resto:
 *
 * APLICAR NA ARMA (sistema de 23/12, 21:37) — é uma ação do SISTEMA, em
 * você mesmo: Agilidade contra o manuseio; passou, o sistema pergunta a arma
 * (e em quais ações dela) e o efeito do veneno vai para ela num
 * ENCANTAMENTO — os ataques dela o aplicam em quem ACERTAREM; cada dose é um
 * USO do encantamento, gasto ao acertar, e no zero ele acaba; dura a cena
 * (uma hora no relógio do mundo, que o sistema conta). A falha perde a dose
 * — no de contato, a ação encadeada na falha envenena quem manuseava. Aqui,
 * logo depois de o sistema gravar o encantamento (acertarVenenosDoItem): só
 * nos ataques que aceitam o veneno, as doses do mesmo veneno somadas (até
 * 3), um veneno por arma; e no fim do combate as armas de quem lutou secam.
 *
 * O ACERTO (o Mestre vê o veneno chegar numa ficha) — quem é imune a dano
 * de veneno o perde na hora; e quem foi atingido rola VIGOR contra a
 * dificuldade (+1D com a Resistência Anã ou a dos Pequeninos): passou, nada
 * sofre — o veneno sai (as escolhas da mesa: "Vigor evita tudo"); falhou,
 * fica envenenado, e daí em diante é o sistema.
 *
 * O QUE VAI AO LADO (sistema de 23/12, 13:38) — o que acontece de imediato
 * entra DENTRO do veneno, no degrau 0; o resto, a cada falha. O sistema marca
 * uma condição por efeito (a do veneno: o Dano Contínuo, que a âncora do
 * degrau 0 segura), então a condição de um degrau ganha um efeito ao lado
 * que a marca ("☠ Veneno de Aranha · Lento"); e o dano contínuo de outro
 * tipo (a Lótus Negra: "dano contínuo psíquico" na 2ª falha), um efeito ao
 * lado que fere 1 por turno (os degraus não têm dano por turno). Saem quando
 * o veneno sai (anulado, tirado à mão, dissipado).
 *
 * Quem grava nas fichas dos outros é o Mestre: sem Mestre na mesa, o veneno
 * não age (o sistema também precisa dele para o dano e o Vigor do turno).
 */

import {
  CONTAMINACOES, DOSES_NA_ARMA, ENCANTAMENTO_NA_ARMA, SEPARADOR, VERSAO_DO_VENENO, acertarEstado, ancoraDoVeneno, aoLadoDoVeneno,
  ataquesQueAceitam, chaveDoVeneno, degrausDoVeneno, efeitosDoVeneno, ehAcompanhante, ehAncora, ehEncantamentoDeVeneno, ehMarcaDeVeneno,
  ehRotuloDeVeneno, ehVenenoNoAlvo, itemDoVeneno, lerReceita, principalDe, receitaDoItem, rotuloDoEncantamento, rotuloDoVeneno,
} from "./venenos-dados.mjs";
import { enfileirar, souOMestre, tocarPlano, medidasDoToken, centroAtual } from "./armadilhas-mapa.mjs";
import { migracaoDoMundo } from "./migracoes.mjs";
import { registrarAcertoDeEncantamento, aoAtualizarItem as aoAtualizarItemEncantado } from "./encantamentos-mesa.mjs";
import { doSistema } from "./barreiras.mjs";
import { VISUAIS_DO_VENENO, animarItem, criarVerificador, existeNoSequencer, visualPersistente } from "./animacoes.mjs";
import { somDaAnimacao, sonsLigados, psfxPresente } from "./sons.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** As gravações do próprio veneno: o gancho das animações não mexe nelas. */
const OPCAO = { ligeiaAnimacoes: true, ligeiaVeneno: true };
/**
 * Os tempos: quanto dura uma cena no relógio do mundo (s) e por quanto
 * tempo um veneno recém-chegado ainda é "novo" (ms; folga para o relógio de
 * cada máquina).
 */
export const TEMPOS = { umaCena: 3600, recente: 10 * 60 * 1000 };
export const COR_DO_VENENO = "#3d7a2a";
/** O que dá +1D ao resistir (Vigor). Manusear (Agilidade) é a rolagem do sistema: o +1D de Lidar com Venenos vai na caixa dela. */
export const RESISTENCIAS_A_VENENO = [{ nome: "Resistência Anã" }, { nome: "Resistência dos Pequeninos" }];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const clonar = (x) => JSON.parse(JSON.stringify(x ?? null));
const dados = (doc) => (typeof doc?.toObject === "function" ? doc.toObject() : clonar(doc));
const aviso = (msg, g = globalThis) => { g.ui?.notifications?.warn?.(msg); return null; };
const inteiro = (v) => Math.max(0, Math.floor(Number(String(v ?? "0").replace(",", ".")) || 0));

function novoId(g = globalThis) {
  try { const r = g.foundry?.utils?.randomID?.(16); if (r) return r; } catch (e) { /* abaixo */ }
  const abc = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 16 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
}
const agoraNoMundo = (g = globalThis) => Number(g.game?.time?.worldTime) || 0;

/* ------------------------------------------------------------------ */
/*  As funções do sistema                                              */
/* ------------------------------------------------------------------ */

let SIS = { dice: null, effects: null };
/** Troca as funções do sistema (os testes). */
export function usarSistema(sis) { SIS = { ...SIS, ...(sis ?? {}) }; return SIS; }
export async function carregarSistema() {
  const [dice, effects] = await Promise.all([doSistema("helpers/dice.mjs"), doSistema("helpers/effects.mjs")]);
  return usarSistema({ dice, effects });
}

/** A configuração "Animações automáticas nas magias criadas e nos itens encantados" está ligada? */
function animacoesLigadas(g = globalThis) {
  try { return g.game?.settings?.get?.(MODULE_ID, "animacoesAutomaticas") !== false; } catch (e) { return true; }
}

/* ------------------------------------------------------------------ */
/*  As rolagens                                                        */
/* ------------------------------------------------------------------ */

/**
 * As habilidades e os traços da ficha que dão +1D nesta rolagem — a menos
 * que o efeito de dados deles para ela já esteja ligado na ficha.
 */
export function quemAjuda(itens, especs, chave, { ativo = () => false, nivelAlcanca = () => true } = {}) {
  const candidatos = Array.from(itens ?? []).filter((it) => ["habilidade", "traco"].includes(it?.type));
  const out = [];
  for (const e of especs ?? []) {
    const it = candidatos.find((x) => semAcento(x.name) === semAcento(e.nome));
    if (!it) continue;
    if (e.nivel && !nivelAlcanca(it.system?.level, e.nivel)) continue;
    const jaConta = (it.system?.effects ?? []).some((fx) => fx?.type === "rollDice" && [chave, "all"].includes(fx.target) && ativo(it, fx));
    out.push({ nome: it.name, jaConta });
  }
  return out;
}

/** Uma rolagem de atributo contra a dificuldade (como a da ficha), com +1D por ajuda. */
export async function rolarAtributo(actor, chave, cd, especs = [], g = globalThis) {
  const dice = SIS.dice;
  const effects = SIS.effects;
  if (typeof dice?.rollLigeia !== "function" || typeof dice?.resolveAttr !== "function") return null;
  const attr = dice.resolveAttr(actor, chave);
  const rm = actor?.system?.rollMods ?? {};
  const ajudas = quemAjuda(actor?.items ?? [], especs, chave, {
    ativo: (it, fx) => { try { return !!effects?.effectIsActive?.(it, fx); } catch (e) { return false; } },
    nivelAlcanca: (a, r) => (typeof effects?.levelMeets === "function" ? effects.levelMeets(a, r) : true),
  });
  const extra = ajudas.filter((p) => !p.jaConta).length;
  const rr = dice.rerollFor?.(actor, chave) ?? {};
  const cr = dice.critFor?.(actor, chave) ?? {};
  let forceCrit = false;
  try { forceCrit = !!dice.hasAutoCrit?.(actor, chave); } catch (e) { forceCrit = false; }
  const result = await dice.rollLigeia({
    attribute: attr?.value ?? 0,
    improvement: (attr?.dice || 0) + (attr?.rollDice || 0) + (rm.all?.dice || 0) + extra,
    bonus: (rm.all?.bonus || 0) + (attr?.rollBonus || 0),
    difficulty: Number(cd) || 0,
    reroll1: rr.reroll1 ?? 0, reroll6: rr.reroll6 ?? 0,
    critBonus: cr.critBonus ?? 0, failBonus: cr.failBonus ?? 0,
    forceCrit,
  });
  return { result, ajudas, extra, sucesso: result?.outcome === "success" };
}

const comAjuda = (teste) => {
  const n = (teste?.ajudas ?? []).filter((p) => !p.jaConta).map((p) => p.nome);
  return n.length ? ` <span style="opacity:.75">(+${n.length}D: ${esc(n.join(", "))})</span>` : "";
};

/* ------------------------------------------------------------------ */
/*  O chat                                                             */
/* ------------------------------------------------------------------ */

const classeDoChat = (g) => g.ChatMessage ?? g.CONFIG?.ChatMessage?.documentClass ?? null;

/** O cartão do veneno: o título e as linhas. */
export function cartao({ titulo = "", linhas = [] } = {}) {
  return `<div class="ligeia-veneno-cartao" style="border-left:3px solid ${COR_DO_VENENO}; padding:2px 0 2px 6px;">`
    + (titulo ? `<p style="margin:0 0 3px;"><strong>☠ ${esc(titulo)}</strong></p>` : "")
    + linhas.filter(Boolean).map((l) => `<p style="margin:2px 0;">${l}</p>`).join("")
    + "</div>";
}

async function postar(html, { speaker = null } = {}, g = globalThis) {
  const CM = classeDoChat(g);
  if (!CM?.create) return null;
  try { return await CM.create({ content: html, speaker: speaker ?? (CM.getSpeaker?.() ?? {}) }); }
  catch (e) { console.warn(`${MODULE_ID} | cartão do veneno:`, e); return null; }
}

/** Um cartão com a rolagem (o rótulo e o resultado como nas rolagens do sistema). */
async function postarRolagem(actor, teste, rotulo, corpo, g = globalThis) {
  const CM = classeDoChat(g);
  if (!CM?.create) return null;
  let cabeca = `<strong>${esc(rotulo)}</strong>`;
  try { if (typeof SIS.dice?.buildRollFlavor === "function") cabeca = SIS.dice.buildRollFlavor({ label: rotulo, result: teste.result }); }
  catch (e) { /* o rótulo simples */ }
  const data = {
    speaker: CM.getSpeaker?.({ actor }) ?? {}, flavor: cabeca + corpo,
    rolls: teste?.result?.roll ? [teste.result.roll] : [], sound: g.CONFIG?.sounds?.dice,
  };
  try { return await CM.create(data); } catch (e) { console.warn(`${MODULE_ID} | rolagem do veneno:`, e); return null; }
}

/* ------------------------------------------------------------------ */
/*  As animações                                                       */
/* ------------------------------------------------------------------ */

/** O token de um ator na cena (o do próprio token, num ator de token). */
export function tokenDe(actor) {
  if (!actor) return null;
  if (actor.token) return actor.token;
  try {
    const t = actor.getActiveTokens?.(true)?.[0] || actor.getActiveTokens?.()?.[0];
    return t?.document ?? t ?? null;
  } catch (e) { return null; }
}

/** O som que vai com cada momento do veneno. */
const SOM_DO_MOMENTO = { aplicar: "rolha", respingo: "respingoAcido", pegou: "nevoaToxica" };
/** O tamanho (em casas, pelo token) de cada momento. */
const TAMANHO_DO_MOMENTO = { aplicar: 1.2, respingo: 1.3, pegou: 1.5 };

/**
 * Toca um momento do veneno ("aplicar", "respingo", "pegou") no token. Com
 * o token escondido, só os Mestres veem. Desligado nas configurações, nada.
 * @returns {string[]|null} os arquivos tocados (para os testes)
 */
export function tocarVeneno(momento, tokenDoc, g = globalThis) {
  if (!tokenDoc || typeof g.Sequence !== "function" || !animacoesLigadas(g)) return null;
  const db = g.Sequencer?.Database;
  const chave = (VISUAIS_DO_VENENO[momento] ?? []).find((k) => existeNoSequencer(`autoanimations.${k}`, db));
  if (!chave) return null;
  const m = medidasDoToken(tokenDoc, g);
  const passo = { chave, arquivo: `autoanimations.${chave}`, em: centroAtual(tokenDoc, m), casas: (TAMANHO_DO_MOMENTO[momento] ?? 1.2) * Math.max(m.w, m.h, 1) };
  if (sonsLigados(g) && psfxPresente(g)) {
    const s = somDaAnimacao(chave, { som: SOM_DO_MOMENTO[momento] });
    if (s?.arquivo) passo.som = { arquivo: s.arquivo, volume: s.volume, atraso: s.atraso };
  }
  return tocarPlano([passo], { soMestres: !!tokenDoc.hidden }, g);
}

/** O verificador do JB2A da mesa (os visuais persistentes dos efeitos). */
function verificador() {
  try { return criarVerificador(); } catch (e) { return null; }
}

/**
 * O visual persistente de cada efeito do veneno (o veneno borbulhando no
 * envenenado; a condição de cada um ao lado) — o mesmo que o item ganha
 * pelas animações automáticas. Desligadas, nada. Mutação in-place.
 */
export function animarEfeitos(efeitos, receita, { existe = null } = {}, g = globalThis) {
  if (!animacoesLigadas(g)) return efeitos;
  const ex = existe ?? verificador();
  for (const ap of efeitos ?? []) {
    if (ap?.fxAaConfig && Object.keys(ap.fxAaConfig).length) continue;
    const v = visualPersistente(ap, { ...(ex ? { existe: ex } : {}), label: receita?.nome ?? "", semente: `${receita?.id ?? ""}|${ap?.label ?? ""}` });
    if (v) { ap.fxAaConfig = v.fxAaConfig; ap.fxAaName = v.fxAaName; ap.fxAaPersist = true; }
  }
  return efeitos;
}

/* ------------------------------------------------------------------ */
/*  O EFEITO NA FICHA (no formato do sistema)                          */
/* ------------------------------------------------------------------ */

/**
 * O degrau 0 entrando num efeito recém-posto, como o sistema faz no acerto
 * (entrarEscalonados): cada degrau da falha 0 vai para a lista de efeitos,
 * carimbado. Mutação in-place; devolve os nomes.
 */
export function entrarNoDegrauZero(ae) {
  const entra = (ae?.escalation ?? []).filter((d) => d && d.enabled !== false && (parseInt(d.failure, 10) || 0) === 0);
  if (!entra.length) return [];
  if (typeof SIS.effects?.entrarEscalonados === "function") {
    try { return SIS.effects.entrarEscalonados(ae, 0); } catch (e) { /* abaixo, à mão */ }
  }
  ae.effects = [...(ae.effects ?? []), ...entra.map((d) => ({ ...clonar(d), fromEscalation: "0" }))];
  return entra.map((d) => d.label || d.type);
}

/**
 * Um efeito aplicável (o da ação) como o sistema o grava na ficha de quem
 * ele pega — o mesmo que a rolagem do sistema monta no acerto, com o degrau
 * 0 já dentro. É o caminho do que o módulo põe direto numa ficha: o veneno
 * de quem manuseia e falha, o que vai ao lado de um veneno.
 */
export function entradaDoSistema(ap, { fonte = null } = {}, g = globalThis) {
  const cond = ap?.fxType === "condition" ? String(ap.fxTarget ?? "") : "";
  const icone = (cond && g.CONFIG?.LIGEIA?.conditions?.[cond]?.icon) || "icons/svg/aura.svg";
  const ae = {
    granted: { itemIds: [], labels: [] },
    label: ap?.label || "Efeito",
    icon: icone,
    effects: [],
    escalation: clonar(ap?.escalation ?? []),
    failures: 0,
    conditionId: cond,
    polarity: ap?.fxPolarity || "none",
    nature: ap?.fxNature || "none",
    disabled: false,
    duration: { rounds: "0", remaining: 0, mode: ap?.durationMode || "scene", until: null },
    endRoll: {
      enabled: !!ap?.resist, attr: ap?.resistAttr || "vigor", dc: String(ap?.resistVsCast ? 0 : inteiro(ap?.resistDc)),
      vsCast: !!ap?.resistVsCast, reroll: !!ap?.resistReroll, attackerUuid: fonte?.uuid ?? "", attackerAttr: "", attackerMelee: false,
    },
    tickDamage: { amount: String(inteiro(ap?.tickAmount)), type: ap?.tickType || "", resource: ap?.tickResource || "hp" },
    tickHeal: { amount: String(inteiro(ap?.tickHealAmount)), resource: ap?.tickHealResource || "hp" },
    tempHp: 0,
    fxId: novoId(g),
    appliedAt: Date.now(),
    fxFile: ap?.fxFile || "", fxScale: ap?.fxScale || "1",
    fxAaConfig: ap?.fxAaConfig ?? null, fxAaName: ap?.fxAaName || "", fxAaPersist: ap?.fxAaPersist !== false,
    source: fonte?.name ?? "",
  };
  entrarNoDegrauZero(ae);
  return ae;
}

const efeitosDe = (actor) => clonar(dados(actor)?.system?.appliedEffects ?? []) ?? [];

/**
 * As condições da ficha com os efeitos `ficam` (a de um efeito que sai fica
 * se outro ainda a segura). O sistema faz o mesmo ao gravar; aqui vai junto,
 * na mesma gravação.
 */
export function condicoesCom(actor, ficam, saem = []) {
  const atual = new Set(dados(actor)?.system?.conditions ?? []);
  const seguradas = new Set((ficam ?? []).filter((ae) => !ae?.disabled && ae?.conditionId).map((ae) => ae.conditionId));
  for (const ae of saem) if (ae?.conditionId && !seguradas.has(ae.conditionId)) atual.delete(ae.conditionId);
  for (const id of seguradas) atual.add(id);
  return [...atual];
}

/**
 * O veneno direto numa ficha (quem manuseia o de contato e falha): o efeito
 * do veneno e o que vai ao lado, como o acerto da arma os poria.
 */
export async function aplicarNoAlvo(alvo, receita, { fonte = null, rotulo = null } = {}, g = globalThis) {
  const r = lerReceita(receita);
  if (!alvo || !r) return null;
  const aps = animarEfeitos(efeitosDoVeneno(r, { rotulo: rotulo ?? rotuloDoVeneno(r.nome) }), r, {}, g);
  const novos = aps.map((ap) => entradaDoSistema(ap, { fonte }, g));
  const efeitos = [...efeitosDe(alvo), ...novos];
  await alvo.update({ "system.appliedEffects": efeitos, "system.conditions": condicoesCom(alvo, efeitos) }, OPCAO);
  return novos;
}

/**
 * Os acompanhantes que sobram numa lista de efeitos: os "☠ … · …" de um
 * veneno que já não está lá (com dois venenos iguais, os de um deles).
 * @returns {Set<string>} os fxIds que saem
 */
export function acompanhantesQueSobram(efeitos) {
  const venenos = new Map();
  for (const ae of efeitos ?? []) if (ehRotuloDeVeneno(ae?.label) && !ehAcompanhante(ae)) venenos.set(ae.label, (venenos.get(ae.label) ?? 0) + 1);
  const grupos = new Map();
  for (const ae of efeitos ?? []) {
    if (!ehAcompanhante(ae) || !ae?.fxId) continue;
    const k = ae.label;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(ae);
  }
  const sai = new Set();
  for (const [label, lista] of grupos) {
    const cabem = venenos.get(principalDe(label)) ?? 0;
    // Os mais antigos saem primeiro (o veneno anulado é o mais antigo).
    const ordem = [...lista].sort((a, b) => (Number(a.appliedAt) || 0) - (Number(b.appliedAt) || 0));
    for (const ae of ordem.slice(0, Math.max(0, ordem.length - cabem))) sai.add(ae.fxId);
  }
  return sai;
}

/** Tira efeitos de uma ficha (pelos fxIds), com o que sobrar ao lado deles. @returns {number} quantos saíram */
export async function tirarEfeitos(actor, fxIds) {
  const todos = efeitosDe(actor);
  const sai = new Set(fxIds ?? []);
  const primeiro = todos.filter((ae) => !sai.has(ae?.fxId));
  for (const id of acompanhantesQueSobram(primeiro)) sai.add(id);
  const ficam = todos.filter((ae) => !sai.has(ae?.fxId));
  if (ficam.length === todos.length) return 0;
  await actor.update({
    "system.appliedEffects": ficam,
    "system.conditions": condicoesCom(actor, ficam, todos.filter((ae) => sai.has(ae?.fxId))),
  }, OPCAO);
  return todos.length - ficam.length;
}

/* ------------------------------------------------------------------ */
/*  O QUE VAI AO LADO (as condições dos degraus, o dano de outro tipo) */
/* ------------------------------------------------------------------ */

/**
 * A âncora num veneno da ficha: o Dano Contínuo como a primeira condição da
 * lista dele, para que a condição de um degrau não tome o lugar dele. O
 * veneno da 0.36 (sem âncora) a ganha aqui — na lista dos degraus e na dos
 * efeitos, como se tivesse entrado no acerto. Mutação in-place.
 * @returns {boolean} mudou
 */
export function ancorarNoAlvo(ae) {
  if (!ehVenenoNoAlvo(ae)) return false;
  const esc = Array.isArray(ae.escalation) ? ae.escalation : [];
  const conds = (ae.effects ?? []).filter((e) => e?.type === "condition");
  if (!esc.some((d) => d?.type === "condition") && !conds.length) return false;
  let mudou = false;
  if (!esc.some(ehAncora)) { ae.escalation = [ancoraDoVeneno(), ...esc]; mudou = true; }
  if (conds[0]?.target !== "dano_continuo") {
    ae.effects = [{ ...ancoraDoVeneno(), fromEscalation: "0" }, ...(ae.effects ?? [])];
    mudou = true;
  }
  if (ae.conditionId !== "dano_continuo") { ae.conditionId = "dano_continuo"; mudou = true; }
  return mudou;
}

/**
 * O que falta ao lado dos venenos de uma lista de efeitos: pelo rótulo, quantos
 * de cada (dois venenos iguais, dois de cada). Os venenos em `pular` (os que
 * acabaram de chegar e ainda vão rolar o Vigor) e os desligados ficam fora; a
 * condição a que o alvo é imune também.
 * @returns {Array<object>} os efeitos aplicáveis que faltam (um por entrada)
 */
export function oQueFaltaAoLado(efeitos, { pular = new Set(), imune = () => false } = {}) {
  const querem = new Map();
  for (const ae of efeitos ?? []) {
    if (!ehVenenoNoAlvo(ae) || ae.disabled || pular.has(ae.fxId)) continue;
    const vistas = new Set();
    for (const ap of aoLadoDoVeneno(ae)) {
      // A mesma condição duas vezes no mesmo veneno marca uma vez só.
      if (ap.fxTarget !== "dano_continuo") {
        if (vistas.has(ap.label)) continue;
        vistas.add(ap.label);
      }
      const q = querem.get(ap.label) ?? { n: 0, ap };
      q.n++;
      querem.set(ap.label, q);
    }
  }
  const tem = new Map();
  for (const ae of efeitos ?? []) if (ehAcompanhante(ae)) tem.set(ae.label, (tem.get(ae.label) ?? 0) + 1);
  const out = [];
  for (const [label, { n, ap }] of querem) {
    if (ap.fxTarget !== "dano_continuo" && imune(ap.fxTarget)) continue;
    for (let i = tem.get(label) ?? 0; i < n; i++) out.push(clonar(ap));
  }
  return out;
}

/** Os venenos que acabaram de chegar e ainda vão rolar o Vigor (o que vai ao lado espera). */
const PENDENTES = new Set();

/** A imunidade a uma condição, pelo sistema (sem ele, ninguém é imune). */
const imuneA = (actor) => (cond) => {
  try { return !!SIS.effects?.immuneToCondition?.(actor, cond); } catch (e) { return false; }
};

/**
 * Põe ao lado de cada veneno da ficha o que falta (a condição de um degrau, o
 * dano contínuo de outro tipo) e a âncora no veneno que não a tem. Uma
 * gravação só. @returns {Promise<number>} quantos efeitos entraram ao lado
 */
export async function porAoLado(actor, g = globalThis) {
  const todos = efeitosDe(actor);
  let ancorou = false;
  for (const ae of todos) if (!PENDENTES.has(ae?.fxId) && ancorarNoAlvo(ae)) ancorou = true;
  const faltam = oQueFaltaAoLado(todos, { pular: PENDENTES, imune: imuneA(actor) });
  if (!ancorou && !faltam.length) return 0;
  const novos = faltam.map((ap) => entradaDoSistema(
    animarEfeitos([ap], { id: ap.label, nome: principalDe(ap.label) }, {}, g)[0], {}, g));
  const efeitos = [...todos, ...novos];
  await actor.update({ "system.appliedEffects": efeitos, "system.conditions": condicoesCom(actor, efeitos) }, OPCAO);
  return novos.length;
}

/* ------------------------------------------------------------------ */
/*  O VENENO NA ARMA: o encantamento do sistema (23/12, 21:37)         */
/* ------------------------------------------------------------------ */

/**
 * O veneno na arma é um ENCANTAMENTO do sistema: a ação "Aplicar na arma" do
 * frasco (em você mesmo, Agilidade contra o manuseio) encanta a arma que
 * você escolhe, e os ataques dela aplicam o veneno em quem acertarem; cada
 * dose é um uso, gasto quando o ataque acerta; no zero, o sistema tira o
 * encantamento. O que o sistema não faz, a mesa faz logo depois de ele
 * gravar (acertarVenenosDoItem): o encantamento só nos ATAQUES que aceitam o
 * veneno; as doses do mesmo veneno somadas (até 3); um veneno por arma.
 */

/** O id do encantamento do veneno depois de acertado: um por veneno (é por ele que as doses se juntam). */
export const idDoEncantamento = (rotulo) => `lv-veneno-${chaveDoVeneno(nomeDoRotulo(rotulo))}`;
const ehAcertado = (ench) => String(ench?.id ?? "").startsWith("lv-veneno-");
/** O nome do veneno pelo rótulo ("☠ Veneno: Lótus Negra" → "Lótus Negra"). */
export const nomeDoRotulo = (rotulo) => principalDe(rotulo).replace(/^☠ (Veneno: )?/, "").trim() || "Veneno";
/** O rótulo de uma ação como o sistema o guarda em "em quais ações" (normalizeKey). */
export const chaveDaAcao = (label) => String(label || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const doses = (n) => `${n} ${n === 1 ? "dose" : "doses"}`;

/**
 * Os encantamentos de veneno de um item, acertados depois que o sistema
 * grava um novo (o de id que não é da mesa):
 *  - só nos ATAQUES que aceitam o veneno — o de ferimento, só os de corte ou
 *    perfuração: das ações escolhidas na caixa, as que são esses ataques; sem
 *    nenhuma, todos eles (o Mirar e a Guarda não aplicam o veneno nem gastam
 *    dose);
 *  - o mesmo veneno soma as doses, até 3 (a duração vai até a mais longa);
 *  - outro veneno toma o lugar do que havia (um veneno por arma);
 *  - o item sem ataque que o aceite perde o encantamento (a dose se perdeu).
 * @param {object} dadosDoItem
 * @param {(rotulo: string) => object|null} [receitaDe] a receita pelo rótulo (a contaminação)
 * @returns {{enchantments: object[], linhas: string[], veneno: string}|null} null = nada a mudar
 */
export function acertarVenenosDoItem(dadosDoItem, receitaDe = () => null) {
  const lista = dadosDoItem?.system?.enchantments ?? [];
  const novos = lista.filter((e) => ehEncantamentoDeVeneno(e) && !ehAcertado(e));
  if (!novos.length) return null;
  const arma = dadosDoItem?.name || "A arma";
  const acoes = dadosDoItem?.system?.actions ?? [];
  let out = lista.filter((e) => !novos.includes(e));
  const linhas = [];
  let veneno = "";
  for (const n of novos) {
    const rotulo = rotuloDoEncantamento(n);
    veneno = nomeDoRotulo(rotulo);
    const receita = lerReceita(receitaDe(rotulo));
    const contaminacao = CONTAMINACOES[receita?.contaminacao]?.arma ? receita.contaminacao : "contato";
    const aceitam = ataquesQueAceitam(acoes, contaminacao).map((i) => chaveDaAcao(acoes[i]?.label));
    if (!aceitam.length) {
      linhas.push(`<b>${esc(arma)}</b> não tem ataque em que ${esc(veneno)} pegue${contaminacao === "ferimento" ? " (o veneno de ferimento só age em armas de corte ou perfuração)" : ""}: a dose se perdeu.`);
      continue;
    }
    const id = idDoEncantamento(rotulo);
    const outro = out.find((e) => ehEncantamentoDeVeneno(e) && e.id !== id);
    if (outro) {
      out = out.filter((e) => e !== outro);
      linhas.push(`${esc(nomeDoRotulo(rotuloDoEncantamento(outro)))} saiu de <b>${esc(arma)}</b>: ${esc(veneno)} tomou o lugar dele (um veneno por arma).`);
    }
    const usos = Math.max(1, Number(n.uses) || 1);
    const mesmo = out.find((e) => e.id === id);
    let total;
    if (mesmo) {
      const soma = (Number(mesmo.uses) || 0) + usos;
      total = Math.min(DOSES_NA_ARMA, soma);
      if (soma > total) linhas.push(`<b>${esc(arma)}</b> já tinha ${doses(DOSES_NA_ARMA)} de ${esc(veneno)}: a nova se perdeu.`);
      const ate = [mesmo.until, n.until].filter((x) => x != null).map(Number);
      out = out.map((e) => (e === mesmo ? { ...mesmo, uses: total, usesMax: total, until: ate.length ? Math.max(...ate) : (mesmo.until ?? null) } : e));
    } else {
      total = Math.min(DOSES_NA_ARMA, usos);
      const escolhidas = (n.actions ?? []).filter((k) => aceitam.includes(k));
      out.push({ ...n, id, label: rotulo, actions: escolhidas.length ? escolhidas : aceitam, uses: total, usesMax: total, spendOn: "hit" });
    }
    linhas.unshift(`<b>${esc(arma)}</b> está com ${doses(total)} de ${esc(veneno)} até o fim da cena: cada acerto gasta uma.`);
  }
  return { enchantments: out, linhas, veneno };
}

/** A receita de um veneno pelo rótulo: a do frasco na ficha de quem o aplicou (ou um do mundo). */
export function receitaPeloRotulo(actor, rotulo, g = globalThis) {
  const achar = (itens) => Array.from(itens ?? []).find((it) => {
    const v = it?.flags?.[MODULE_ID]?.veneno;
    return v && rotuloDoVeneno(v.nome || it.name) === principalDe(rotulo);
  });
  const it = achar(actor?.items) ?? achar(g.game?.items);
  return it ? receitaDoItem(it) : null;
}

/** As armas de um ator com veneno (um encantamento de veneno). */
const armasEnvenenadas = (actor) => Array.from(actor?.items ?? []).filter((it) => (it?.system?.enchantments ?? []).some(ehEncantamentoDeVeneno));

/* ------------------------------------------------------------------ */
/*  O VENENO CHEGOU: a dose, a imunidade, o Vigor do acerto            */
/* ------------------------------------------------------------------ */

/** Os venenos já vistos (pelo fxId) e quantas falhas cada um tinha. */
const VISTOS = new Set();
const FALHAS_VISTAS = new Map();
/** Esquece o que viu (os testes). */
export function esquecerVistos() { VISTOS.clear(); FALHAS_VISTAS.clear(); }

const mudou = (changes, caminho) => {
  if (!changes) return false;
  if (Object.prototype.hasOwnProperty.call(changes, caminho)) return true;
  let o = changes;
  for (const p of caminho.split(".")) { if (!o || typeof o !== "object" || !(p in o)) return false; o = o[p]; }
  return true;
};
/** Chegou agora (o sistema carimba a chegada; sem o carimbo, é de antes). */
const recente = (ae) => Number(ae?.appliedAt) > 0 && Math.abs(Date.now() - Number(ae.appliedAt)) <= TEMPOS.recente;

/** Marca como vistos os venenos que já estão numa ficha (o que chegou antes de o Mestre abrir o mundo). */
export function jaVistos(actor) {
  for (const ae of efeitosDe(actor)) {
    if (!ehVenenoNoAlvo(ae) || !ae.fxId) continue;
    VISTOS.add(ae.fxId);
    FALHAS_VISTAS.set(ae.fxId, Number(ae.failures) || 0);
  }
}

/**
 * updateActor (o Mestre): um veneno chegou (o acerto da arma, o frasco, a
 * comida, quem manuseou), um escalonou, ou um saiu deixando o que ia ao lado
 * dele. Cada um entra na fila do Mestre.
 * @returns {{novos: number, escalaram: number, sobras: number}}
 */
export function aoAtualizarAtor(actor, changes, options, userId, g = globalThis) {
  const out = { novos: 0, escalaram: 0, sobras: 0, aoLado: 0 };
  try {
    if (!souOMestre(g) || !mudou(changes, "system.appliedEffects")) return out;
    const efeitos = efeitosDe(actor);
    for (const ae of efeitos) {
      if (!ehVenenoNoAlvo(ae) || !ae.fxId) continue;
      const falhas = Number(ae.failures) || 0;
      if (!VISTOS.has(ae.fxId)) {
        VISTOS.add(ae.fxId);
        FALHAS_VISTAS.set(ae.fxId, falhas);
        if (!recente(ae) || falhas > 0) continue;
        out.novos++;
        const fxId = ae.fxId;
        // O que vai ao lado dele espera o Vigor do acerto.
        PENDENTES.add(fxId);
        enfileirar(() => venenoChegou(actor, fxId, g));
        continue;
      }
      const antes = FALHAS_VISTAS.get(ae.fxId) ?? 0;
      if (falhas > antes) {
        FALHAS_VISTAS.set(ae.fxId, falhas);
        out.escalaram++;
        const fxId = ae.fxId;
        enfileirar(() => venenoEscalonou(actor, fxId, antes, falhas, g));
      }
    }
    if (acompanhantesQueSobram(efeitos).size) {
      out.sobras++;
      enfileirar(() => tirarEfeitos(actor, []));
    } else if (!out.escalaram && (oQueFaltaAoLado(efeitos, { pular: PENDENTES, imune: imuneA(actor) }).length
      || efeitos.some((ae) => !PENDENTES.has(ae?.fxId) && ancorarNoAlvo(clonar(ae))))) {
      // Um degrau posto à mão na ficha, o veneno da 0.36 sem a âncora...
      out.aoLado++;
      enfileirar(() => porAoLado(actor, g));
    }
  } catch (e) {
    console.warn(`${MODULE_ID} | veneno:`, e);
  }
  return out;
}

/** O ator de um uuid (o de um token também). */
async function atorDe(uuid, g = globalThis) {
  if (!uuid) return null;
  let d = null;
  try { d = await g.fromUuid?.(uuid); } catch (e) { d = null; }
  return d?.actor && d.documentName !== "Actor" ? d.actor : d;
}

/**
 * O veneno chegou numa ficha (a dose da arma o sistema já gastou: é o uso do
 * encantamento): quem é imune a dano de veneno o perde; e o atingido rola
 * Vigor contra a dificuldade — passou, ele sai (com o que veio dentro dele);
 * falhou, fica envenenado, e a condição do que entrou de imediato ganha o
 * efeito ao lado que a marca.
 * @returns {Promise<string|null>} "imune" | "resistiu" | "pegou" (null = já não estava lá)
 */
export async function venenoChegou(actor, fxId, g = globalThis) {
  try {
    const r = await oVigorDoAcerto(actor, fxId, g);
    PENDENTES.delete(fxId);
    if (r === "pegou") await porAoLado(actor, g);
    return r;
  } finally {
    PENDENTES.delete(fxId);
  }
}

async function oVigorDoAcerto(actor, fxId, g = globalThis) {
  const ae = efeitosDe(actor).find((x) => x?.fxId === fxId);
  if (!ae) return null;
  // O nome do veneno (o rótulo da arma de antes da 0.40 tinha o nome dela: "☠ … (Adaga)").
  const nome = nomeDoRotulo(ae.label).replace(/\s*\([^()]*\)$/, "");
  const speaker = classeDoChat(g)?.getSpeaker?.({ actor });
  if (SIS.effects?.immuneToDamage?.(actor, "veneno")) {
    await tirarEfeitos(actor, [fxId]);
    await postar(cartao({ titulo: nome, linhas: [`<b>${esc(actor.name)}</b> é imune a veneno: nada sofre.`] }), { speaker }, g);
    return "imune";
  }
  const cd = inteiro(ae.endRoll?.dc);
  const teste = await rolarAtributo(actor, "vigor", cd, RESISTENCIAS_A_VENENO, g);
  if (teste?.sucesso) {
    await tirarEfeitos(actor, [fxId]);
    await postarRolagem(actor, teste, `Vigor contra ${nome} (${cd})`,
      cartao({ linhas: [`Resistiu: o veneno não pega.${comAjuda(teste)}`] }), g);
    return "resistiu";
  }
  const dano = inteiro(ae.tickDamage?.amount);
  const linhas = [
    `${teste ? "Falhou: " : ""}<b>${esc(actor.name)}</b> está envenenado — ${dano} de dano de veneno no começo de cada turno; logo depois, Vigor contra ${cd} (um sucesso anula o veneno e tudo o que ele causou).${comAjuda(teste)}`,
  ];
  if (teste) await postarRolagem(actor, teste, `Vigor contra ${nome} (${cd})`, cartao({ linhas }), g);
  else await postar(cartao({ titulo: nome, linhas }), { speaker }, g);
  tocarVeneno("pegou", tokenDe(actor), g);
  return "pegou";
}

/**
 * O veneno escalonou (o sistema pôs o degrau da falha): a animação de novo
 * e, ao lado dele, o que o degrau pede — a condição (o sistema marca uma por
 * efeito) e o dano contínuo de outro tipo, que fere 1 por turno. Saem junto
 * com o veneno.
 * @returns {Promise<number>} quantos efeitos entraram ao lado
 */
export async function venenoEscalonou(actor, fxId, antes, depois, g = globalThis) {
  const ae = efeitosDe(actor).find((x) => x?.fxId === fxId);
  if (!ae) return 0;
  const entraram = (ae.effects ?? []).filter((e) => {
    const f = Number(e?.fromEscalation);
    return f > antes && f <= depois;
  });
  if (entraram.length) tocarVeneno("pegou", tokenDe(actor), g);
  return porAoLado(actor, g);
}

/* ------------------------------------------------------------------ */
/*  O tempo: o fim da cena                                             */
/* ------------------------------------------------------------------ */

/**
 * Tira o veneno das armas que ele não alcança mais (o fim da cena), com o
 * cartão. A hora no relógio do mundo o sistema conta sozinho (a duração do
 * encantamento).
 */
async function secar(armas, motivo, g = globalThis) {
  for (const arma of armas) {
    const lista = dados(arma)?.system?.enchantments ?? [];
    const saem = lista.filter(ehEncantamentoDeVeneno);
    if (!saem.length) continue;
    await arma.update({ "system.enchantments": lista.filter((e) => !ehEncantamentoDeVeneno(e)) }, OPCAO);
    const nome = nomeDoRotulo(rotuloDoEncantamento(saem[0]));
    await postar(cartao({ titulo: nome, linhas: [`O veneno de <b>${esc(arma.name)}</b> secou (${esc(motivo)}).`] }),
      { speaker: classeDoChat(g)?.getSpeaker?.({ actor: arma.parent ?? arma.actor }) }, g);
  }
  return armas.length;
}

/** deleteCombat (o Mestre): acabou a cena — as armas de quem lutou perdem o veneno. */
export function aoApagarCombate(combat, options, userId, g = globalThis) {
  if (!souOMestre(g)) return 0;
  const armas = [];
  for (const c of combat?.combatants ?? []) armas.push(...armasEnvenenadas(c?.actor));
  if (armas.length) enfileirar(() => secar(armas, "fim da cena", g));
  return armas.length;
}

/**
 * O acerto do veneno na arma, no acerto dos encantamentos (encantamentos-mesa.mjs,
 * que roda no updateItem de quem gravou — o dono da arma, ou o Mestre que
 * grava pelos outros): o sistema pôs um encantamento de veneno numa arma — a
 * mesa o acerta (os ataques que o aceitam, as doses somadas, um veneno por
 * arma) e conta no chat. Na mesma gravação do resto que a mesa acerta nele.
 */
registrarAcertoDeEncantamento("veneno", (d, g, { item = null } = {}) => {
  const r = acertarVenenosDoItem(d, (rotulo) => receitaPeloRotulo(item?.parent ?? item?.actor, rotulo, g));
  if (!r) return null;
  return {
    enchantments: r.enchantments,
    depois: (doc) => postar(cartao({ titulo: `${r.veneno} na arma`, linhas: r.linhas }),
      { speaker: classeDoChat(g)?.getSpeaker?.({ actor: doc?.parent ?? doc?.actor }) }, g),
  };
});

/** updateItem: o acerto dos encantamentos (o veneno e o resto, numa gravação só). */
export const aoAtualizarItem = aoAtualizarItemEncantado;

/* ------------------------------------------------------------------ */
/*  A 0.34.0 → 0.36.0 → 0.37.0 → 0.40.0                                */
/* ------------------------------------------------------------------ */

/**
 * O equipamento de veneno de antes (a marca da 0.34; o veneno com o de
 * imediato ao lado, da 0.36; o "Aplicar na arma" da mesa, até a 0.39): as
 * ações e a ficha refeitas pela receita — um efeito só, com o de imediato no
 * degrau 0, e "Aplicar na arma" pelo encantamento do sistema. O nome, as
 * doses, a imagem e o preço ficam. Null = nada a mudar.
 */
export function acertarItemDeVeneno(dadosDoItem, g = globalThis) {
  const v = dadosDoItem?.flags?.[MODULE_ID]?.veneno;
  if (!v || Number(v.versao) >= VERSAO_DO_VENENO) return null;
  const novo = itemDoVeneno({ ...acertarEstado(v), nome: v.nome || dadosDoItem.name || "Veneno" },
    { id: dadosDoItem._id ?? dadosDoItem.id ?? "", nomeDoItem: dadosDoItem.name ?? "" });
  try { if (animacoesLigadas(g)) animarItem(novo); } catch (e) { /* sem animação */ }
  return {
    "system.actions": novo.system.actions,
    "system.description": novo.system.description,
    "system.notes": novo.system.notes,
    "system.noEnchant": true,
    [`flags.${MODULE_ID}.veneno`]: novo.flags[MODULE_ID].veneno,
  };
}

/** O veneno que a mesa punha na arma até a 0.39 (a nota): { id, receita, doses, rotulo, desde, ... } (ou null). */
export function venenoDaArma(item) {
  const v = item?.flags?.[MODULE_ID]?.venenoNaArma;
  return v && v.receita ? v : null;
}

/** O efeito do veneno da arma de antes, nos ataques (o principal, um ao lado, a marca da 0.34). */
const ehDoVenenoDaArma = (ap, rotulo) => ehMarcaDeVeneno(ap)
  || (!!rotulo && ehRotuloDeVeneno(ap?.label) && principalDe(ap.label) === rotulo);

/** As ações da arma sem o veneno que a mesa pôs nelas até a 0.39. */
export function acoesSemVeneno(acoes, rotulo = null) {
  return (acoes ?? []).map((a) => {
    if (!(a?.appliesEffects ?? []).some((ap) => ehDoVenenoDaArma(ap, rotulo))) return a;
    return { ...a, appliesEffects: a.appliesEffects.filter((ap) => !ehDoVenenoDaArma(ap, rotulo)) };
  });
}

/**
 * A arma envenenada de antes (até a 0.39, a mesa punha o veneno nos ataques,
 * com uma nota e um encantamento que só marcava): os ataques sem ele, e as
 * doses que sobravam num encantamento do sistema — os ataques que o aceitam,
 * um uso por dose, gasto ao acertar, até a hora que faltava. Null = nada a
 * mudar.
 */
export function acertarArmaEnvenenada(dadosDaArma, g = globalThis) {
  const v = venenoDaArma(dadosDaArma);
  if (!v) return null;
  const receita = lerReceita(v.receita);
  const acoes = acoesSemVeneno(dadosDaArma.system?.actions ?? [], v.rotulo ?? null);
  const enc = (dadosDaArma.system?.enchantments ?? []).filter((e) => !String(e?.id ?? "").startsWith("lv-veneno-"));
  const n = Math.min(DOSES_NA_ARMA, inteiro(v.doses));
  const ate = (Number(v.desde) || agoraNoMundo(g)) + TEMPOS.umaCena;
  if (receita && n > 0 && ate > agoraNoMundo(g)) {
    const aceitam = ataquesQueAceitam(acoes, receita.contaminacao).map((i) => chaveDaAcao(acoes[i]?.label));
    const rotulo = rotuloDoVeneno(receita.nome);
    if (aceitam.length) {
      enc.push({
        id: idDoEncantamento(rotulo), label: rotulo, effects: [], rounds: ENCANTAMENTO_NA_ARMA.durRounds, remaining: 0,
        durMode: ENCANTAMENTO_NA_ARMA.durMode, until: ate, source: v.por ?? "", disabled: false,
        appliesEffects: animarEfeitos(efeitosDoVeneno(receita, { rotulo }), receita, {}, g),
        actions: aceitam, uses: n, usesMax: n, spendOn: ENCANTAMENTO_NA_ARMA.spendOn,
      });
    }
  }
  return { "system.actions": acoes, "system.enchantments": enc, [`flags.${MODULE_ID}.-=venenoNaArma`]: null };
}

/**
 * Quem estava envenenado na 0.34.0 (o efeito "☠ <veneno> — Vigor N no fim do
 * turno", o que ele causou e a nota do módulo) passa a ter o efeito do
 * sistema: o dano contínuo, a resistência por rodada e os degraus, com as
 * falhas que já teve; o que ele já causou fica ao lado dele. A nota sai.
 * @returns {object|null} a atualização da ficha
 */
export function acertarEnvenenado(dadosDoAtor, g = globalThis) {
  const estados = dadosDoAtor?.flags?.[MODULE_ID]?.venenos;
  if (!estados || typeof estados !== "object" || !Object.keys(estados).length) return null;
  const efeitos = clonar(dadosDoAtor?.system?.appliedEffects ?? []);
  const up = {};
  for (const [id, e] of Object.entries(estados)) {
    up[`flags.${MODULE_ID}.venenos.-=${id}`] = null;
    const receita = lerReceita(e?.receita);
    const ae = efeitos.find((x) => x?.fxId === id);
    if (!receita || !ae) continue;
    const rotulo = rotuloDoVeneno(receita.nome);
    Object.assign(ae, {
      label: rotulo,
      icon: g.CONFIG?.LIGEIA?.conditions?.dano_continuo?.icon ?? ae.icon ?? "icons/svg/blood.svg",
      conditionId: "dano_continuo",
      // O de imediato já está ao lado dele (a 0.34 o pôs à parte).
      escalation: degrausDoVeneno(receita, { imediato: false }),
      failures: Math.max(0, Number(e.falhas) || 0),
      endRoll: { ...(ae.endRoll ?? {}), enabled: true, attr: "vigor", dc: String(inteiro(e.cd) || receita.cd), vsCast: false, reroll: false },
      tickDamage: { amount: String(receita.dano), type: "veneno", resource: "hp" },
      duration: { rounds: "0", remaining: 0, mode: "permanent", until: null },
    });
    ancorarNoAlvo(ae);
    for (const outro of efeitos) {
      if (!(e.fxIds ?? []).includes(outro?.fxId)) continue;
      const parte = String(outro.label ?? "").split(": ").slice(1).join(": ") || "efeito";
      outro.label = `${rotulo}${SEPARADOR}${parte}`;
    }
  }
  const atual = new Set(dadosDoAtor?.system?.conditions ?? []);
  for (const ae of efeitos) if (!ae?.disabled && ae?.conditionId) atual.add(ae.conditionId);
  return { ...up, "system.appliedEffects": efeitos, "system.conditions": [...atual] };
}

/** Os atores do mundo e os dos tokens sem vínculo, em todas as cenas. */
function todosOsAtores(g = globalThis) {
  const out = new Set(Array.from(g.game?.actors ?? []));
  for (const cena of Array.from(g.game?.scenes ?? [])) {
    for (const t of Array.from(cena?.tokens ?? [])) if (t?.actor && !t.actorLink) out.add(t.actor);
  }
  return [...out];
}

/**
 * A migração (o Mestre, ao abrir o mundo): os equipamentos de veneno, as
 * armas envenenadas e os envenenados de antes passam para o efeito do
 * sistema — um só, com o de imediato no degrau 0 (0.37.0) —, também nos
 * tokens sem vínculo. Uma vez só por coisa (a versão fica gravada; o
 * envenenado perde a nota). E quem já estava envenenado na 0.36 ganha a
 * âncora no veneno e, ao lado, a condição de um degrau que tinha tomado o
 * lugar do Dano Contínuo.
 * @returns {Promise<{itens: number, armas: number, envenenados: number, aoLado: number}>}
 */
export async function migrarVenenos(g = globalThis) {
  const out = { itens: 0, armas: 0, envenenados: 0, aoLado: 0 };
  if (!souOMestre(g)) return out;
  const itens = [...Array.from(g.game?.items ?? [])];
  const atores = todosOsAtores(g);
  for (const a of atores) itens.push(...Array.from(a?.items ?? []));
  for (const it of itens) {
    try {
      const d = dados(it);
      const up = acertarItemDeVeneno(d, g) ?? acertarArmaEnvenenada(d, g);
      if (!up) continue;
      await it.update(up, OPCAO);
      if (d?.flags?.[MODULE_ID]?.veneno) out.itens++;
      else out.armas++;
    } catch (e) { console.warn(`${MODULE_ID} | migração do veneno (${it?.name}):`, e); }
  }
  for (const a of atores) {
    try {
      const up = acertarEnvenenado(dados(a), g);
      if (up) {
        await a.update(up, OPCAO);
        out.envenenados++;
      }
      if (efeitosDe(a).some((ae) => ehVenenoNoAlvo(ae))) out.aoLado += await porAoLado(a, g);
    } catch (e) { console.warn(`${MODULE_ID} | migração do veneno (${a?.name}):`, e); }
  }
  const total = out.itens + out.armas + out.envenenados;
  if (total) {
    g.ui?.notifications?.info?.(`Livro do Jogador: o veneno agora é um efeito só do sistema — ${out.itens} veneno(s), ${out.armas} arma(s) envenenada(s) e ${out.envenenados} envenenado(s) passaram para ele (o dano contínuo de veneno, o Vigor no começo do turno, o de imediato no degrau 0 e o escalonamento).`);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Os ganchos                                                         */
/* ------------------------------------------------------------------ */

globalThis.Hooks?.on?.("updateActor", (actor, changes, options, userId) => aoAtualizarAtor(actor, changes, options, userId));
globalThis.Hooks?.on?.("deleteCombat", (combat, options, userId) => aoApagarCombate(combat, options, userId));
globalThis.Hooks?.once?.("ready", async () => {
  await carregarSistema();
  // O que já estava nas fichas antes de o Mestre abrir o mundo não "chega" de novo.
  for (const a of todosOsAtores()) jaVistos(a);
  const mod = globalThis.game?.modules?.get?.(MODULE_ID);
  if (mod) {
    mod.api = Object.assign(mod.api ?? {}, {
      envenenar: (alvo, receita, opcoes = {}) => aplicarNoAlvo(alvo, receita, opcoes),
    });
  }
  // Depois da migração do mundo: ela grava as ações dos mesmos itens (os
  // vínculos, os nomes), e as duas ao mesmo tempo se desfariam.
  try { await migracaoDoMundo(); } catch (e) { /* segue */ }
  migrarVenenos().catch((e) => console.error(`${MODULE_ID} | migração dos venenos:`, e));
});
