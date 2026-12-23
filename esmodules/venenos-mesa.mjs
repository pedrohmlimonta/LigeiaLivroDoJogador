/**
 * LIGEIA — VENENOS NA MESA (pedido de 23/12)
 * ===========================================================================
 * O que faz o veneno da Criação de Venenos agir (as regras ficam em
 * venenos-dados.mjs):
 *
 * APLICAR NA ARMA — a ação do equipamento de veneno (o de contato e o de
 * ferimento) pergunta a arma e quantas doses; cada dose pede AGILIDADE
 * contra o manuseio (+1D com Lidar com Venenos); a falha perde a dose — e,
 * no veneno de contato, quem manuseia rola Vigor contra ele. As doses que
 * pegaram ficam na arma como um ENCANTAMENTO do sistema (a lista
 * "Encantamentos recebidos" da ficha da arma, com o ✕ para tirar): até 3
 * doses, um veneno por arma, até o fim da cena — o fim do próximo combate
 * de quem a carrega (ou do combate em que foi aplicado), ou uma hora no
 * relógio do mundo. Cada acerto da arma gasta uma dose.
 *
 * COMO O GOLPE LEVA O VENENO — os ataques da arma envenenada ganham uma
 * MARCA (venenos-dados.mjs), um efeito inofensivo que o sistema só aplica em
 * quem o ataque ACERTA. O Mestre (o cliente dele) vê a marca chegar, tira-a
 * e faz o veneno agir no atingido. O uso direto — o frasco arremessado, a
 * nuvem, a comida, a ferida — leva a mesma marca, com a receita dentro.
 *
 * NO ALVO (as escolhas da mesa) — Vigor contra a dificuldade do efeito (+1D
 * com a Resistência Anã ou a dos Pequeninos): passou, nada acontece;
 * falhou, sofre o dano de veneno (com a imunidade, a RD e a vulnerabilidade
 * a veneno da ficha) e, se ele feriu, o efeito começa: o que acontece de
 * imediato e um efeito "☠ <veneno>" que fica na ficha até ser anulado. No
 * fim de cada turno dele (no combate; fora dele, o botão do cartão), Vigor
 * de novo: um sucesso ANULA o veneno (tudo o que ele causou sai junto);
 * cada falha o faz avançar (a 1ª, a 2ª, a 3ª falha da receita). Nova dose
 * do mesmo veneno em quem já está envenenado: o Vigor de novo, o dano de
 * novo e, se a receita diz, +2 na dificuldade. Tirar o efeito "☠ <veneno>"
 * da ficha (à mão, ou uma dissipação que alcance "veneno") tira tudo.
 *
 * As condições e o dano contínuo que o veneno causa são efeitos do sistema
 * (o dano contínuo, o sistema aplica no começo do turno), com os visuais do
 * módulo; o envenenado tem o visual do veneno no token enquanto ele age.
 *
 * Quem grava nas fichas dos outros é o Mestre: sem Mestre na mesa, o veneno
 * não age.
 */

import {
  ACUMULO_POR_DOSE, CONTAMINACOES, DOSES_NA_ARMA, ataquesQueAceitam, efeitoEmPalavras, ehAcaoDeAplicar, lerMarca,
  lerReceita, manuseioDoItem, marcaDoVeneno, nomeDoEfeito, receitaDoItem, rotuloDaMarca,
} from "./venenos-dados.mjs";
import { CANAL, enfileirar, souOMestre, tocarPlano, medidasDoToken, centroAtual } from "./armadilhas-mapa.mjs";
import { doSistema } from "./barreiras.mjs";
import {
  VISUAIS_DO_VENENO, criarVerificador, existeNoSequencer, visualDoEnvenenado, visualPersistente,
} from "./animacoes.mjs";
import { somDaAnimacao, sonsLigados, psfxPresente } from "./sons.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** As gravações do próprio veneno: o gancho das animações e o daqui não mexem nelas. */
const OPCAO = { ligeiaAnimacoes: true, ligeiaVeneno: true };
/** Os tempos: a espera para a marca (o ataque termina de gravar) e quanto dura uma cena no relógio do mundo (s). */
export const TEMPOS = { marca: 400, umaCena: 3600 };
export const COR_DO_VENENO = "#3d7a2a";
/** O que dá +1D: manusear (Agilidade) e resistir (Vigor). */
export const HABILIDADES_DE_MANUSEIO = [{ nome: "Lidar com Venenos" }];
export const RESISTENCIAS_A_VENENO = [{ nome: "Resistência Anã" }, { nome: "Resistência dos Pequeninos" }];
const ORDINAL = ["1ª", "2ª", "3ª", "4ª", "5ª"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const clonar = (x) => JSON.parse(JSON.stringify(x ?? null));
const lista = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}`);
const dados = (doc) => (typeof doc?.toObject === "function" ? doc.toObject() : clonar(doc));
const aviso = (msg, g = globalThis) => { g.ui?.notifications?.warn?.(msg); return null; };

function novoId(g = globalThis) {
  try { const r = g.foundry?.utils?.randomID?.(16); if (r) return r; } catch (e) { /* abaixo */ }
  const abc = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 16 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
}
const agoraNoMundo = (g = globalThis) => Number(g.game?.time?.worldTime) || 0;

/* ------------------------------------------------------------------ */
/*  As funções do sistema                                              */
/* ------------------------------------------------------------------ */

let SIS = { dice: null, effects: null, conds: null };
/** Troca as funções do sistema (os testes). */
export function usarSistema(sis) { SIS = { ...SIS, ...(sis ?? {}) }; return SIS; }
export async function carregarSistema() {
  const [dice, effects, conds] = await Promise.all([
    doSistema("helpers/dice.mjs"), doSistema("helpers/effects.mjs"), doSistema("helpers/conditions.mjs"),
  ]);
  return usarSistema({ dice, effects, conds });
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

/** Um botão do cartão (o módulo o escuta em renderChatMessageHTML). */
export function botao(acao, rotulo, dadosDoBotao = {}) {
  const attrs = Object.entries(dadosDoBotao).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
  return `<button type="button" data-ligeia-veneno="${esc(acao)}"${attrs} style="flex:1 1 auto; line-height:1.7; margin:0;">${esc(rotulo)}</button>`;
}

/** O cartão do veneno: o título, as linhas e os botões. */
export function cartao({ titulo = "", linhas = [], botoes = [] } = {}) {
  return `<div class="ligeia-veneno-cartao" style="border-left:3px solid ${COR_DO_VENENO}; padding:2px 0 2px 6px;">`
    + (titulo ? `<p style="margin:0 0 3px;"><strong>☠ ${esc(titulo)}</strong></p>` : "")
    + linhas.filter(Boolean).map((l) => `<p style="margin:2px 0;">${l}</p>`).join("")
    + (botoes.length ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">${botoes.join("")}</div>` : "")
    + "</div>";
}

async function postar(html, { speaker = null, para = null } = {}, g = globalThis) {
  const CM = classeDoChat(g);
  if (!CM?.create) return null;
  const data = { content: html, speaker: speaker ?? (CM.getSpeaker?.() ?? {}) };
  if (para?.length) data.whisper = [...new Set(para)];
  try { return await CM.create(data); } catch (e) { console.warn(`${MODULE_ID} | cartão do veneno:`, e); return null; }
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

/* ------------------------------------------------------------------ */
/*  O VENENO NA ARMA                                                   */
/* ------------------------------------------------------------------ */

/** O veneno numa arma: { id, receita, doses, desde, combate, por } (ou null). */
export function venenoDaArma(item) {
  const v = item?.flags?.[MODULE_ID]?.venenoNaArma;
  return v && v.id && v.receita ? v : null;
}
/** O id do encantamento do veneno na arma (o ✕ da ficha o tira). */
export const idDoEncantamento = (id) => `lv-veneno-${id}`;
const ehEncantamentoDeVeneno = (e) => String(e?.id ?? "").startsWith("lv-veneno-");
/** O rótulo do veneno na lista de encantamentos da arma. */
export const rotuloNaArma = (receita, doses) => `☠ ${receita?.nome ?? "Veneno"} — ${doses} ${doses === 1 ? "dose" : "doses"}, até o fim da cena`;

/** É uma marca de veneno de ARMA (na ação da arma)? */
const ehMarcaDeArma = (ap) => String(ap?.fxTarget ?? "").startsWith("item:☠veneno|arma|");

/** As ações da arma sem as marcas de veneno. */
export function acoesSemMarca(acoes) {
  return (acoes ?? []).map((a) => {
    if (!(a?.appliesEffects ?? []).some(ehMarcaDeArma)) return a;
    return { ...a, appliesEffects: a.appliesEffects.filter((ap) => !ehMarcaDeArma(ap)) };
  });
}

/** As ações da arma com a marca deste veneno nos ataques que o aceitam. */
export function acoesComMarca(acoes, receita, instancia) {
  const limpas = acoesSemMarca(acoes);
  const aceitam = new Set(ataquesQueAceitam(limpas, receita.contaminacao));
  return limpas.map((a, i) => (aceitam.has(i)
    ? { ...a, appliesEffects: [...(a.appliesEffects ?? []), marcaDoVeneno(receita, "arma", instancia, { comReceita: false })] }
    : a));
}

/**
 * As armas da ficha que aceitam este veneno (algum ataque delas), com o que
 * já têm: { item, acoes, veneno, doses, outro }.
 */
export function armasQueAceitam(actor, receita) {
  return Array.from(actor?.items ?? [])
    .filter((it) => it?.type === "equipamento" && !it.flags?.[MODULE_ID]?.veneno)
    .map((it) => {
      const veneno = venenoDaArma(it);
      return {
        item: it, acoes: ataquesQueAceitam(dados(it)?.system?.actions ?? [], receita.contaminacao), veneno,
        doses: veneno && veneno.receita?.id === receita.id ? Number(veneno.doses) || 0 : 0,
        outro: !!veneno && veneno.receita?.id !== receita.id,
      };
    })
    .filter((x) => x.acoes.length);
}

/** Grava o veneno na arma: a marca nos ataques, o encantamento e a nota (as doses, desde quando). */
export async function gravarVenenoNaArma(arma, { receita, doses, instancia, por = "" }, g = globalThis) {
  const d = dados(arma);
  const acoes = acoesComMarca(d?.system?.actions ?? [], receita, instancia);
  const enc = (d?.system?.enchantments ?? []).filter((e) => !ehEncantamentoDeVeneno(e));
  enc.push({ id: idDoEncantamento(instancia), label: rotuloNaArma(receita, doses), effects: [], rounds: "0", remaining: 0,
    durMode: "scene", until: null, source: por, disabled: false });
  const antes = venenoDaArma(arma);
  const nota = {
    id: instancia, receita, doses,
    desde: antes?.id === instancia ? (antes.desde ?? agoraNoMundo(g)) : agoraNoMundo(g),
    combate: antes?.id === instancia ? (antes.combate ?? null) : (g.game?.combat?.started ? g.game.combat.id : null),
    por,
  };
  await arma.update({ "system.actions": acoes, "system.enchantments": enc, [`flags.${MODULE_ID}.venenoNaArma`]: nota }, OPCAO);
  return nota;
}

/** Tira o veneno da arma: as marcas, o encantamento e a nota. */
export async function tirarVenenoDaArma(arma) {
  const d = dados(arma);
  if (!d) return false;
  await arma.update({
    "system.actions": acoesSemMarca(d.system?.actions ?? []),
    "system.enchantments": (d.system?.enchantments ?? []).filter((e) => !ehEncantamentoDeVeneno(e)),
    [`flags.${MODULE_ID}.-=venenoNaArma`]: null,
  }, OPCAO);
  return true;
}

/** Um acerto gasta uma dose da arma. @returns {Promise<number|null>} quantas sobraram (null = não tinha) */
export async function gastarDoseDaArma(arma, instancia) {
  const v = venenoDaArma(arma);
  if (!v || v.id !== instancia || !(Number(v.doses) > 0)) return null;
  const resta = Number(v.doses) - 1;
  if (resta <= 0) {
    await tirarVenenoDaArma(arma);
    return 0;
  }
  const enc = (dados(arma)?.system?.enchantments ?? []).map((e) => (e?.id === idDoEncantamento(v.id) ? { ...e, label: rotuloNaArma(v.receita, resta) } : e));
  await arma.update({ "system.enchantments": enc, [`flags.${MODULE_ID}.venenoNaArma.doses`]: resta }, OPCAO);
  return resta;
}

/** Tira doses do frasco; a última o tira da ficha (como os consumíveis). @returns {Promise<number>} quantas sobraram */
export async function gastarDoses(item, n) {
  const qtd = Math.max(0, Number(item?.system?.qty ?? 1) || 0);
  const resta = qtd - Math.max(0, n);
  if (resta > 0) {
    await item.update({ "system.qty": resta });
    return resta;
  }
  await item.delete();
  return 0;
}

/**
 * Pergunta a arma e quantas doses (uma caixa do Foundry).
 * @returns {Promise<{armaId: string, doses: number}|null>}
 */
export async function escolherArmaEDoses(actor, item, receita, opcoes, g = globalThis) {
  const DialogV2 = g.foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.wait) return null;
  const qtd = Math.max(0, Number(item?.system?.qty ?? 1) || 0);
  const linhas = opcoes.map((o) => {
    const cheia = o.doses >= DOSES_NA_ARMA;
    const nota = o.outro ? ` — já tem ${o.veneno.receita.nome} (tire-o antes, no ✕ dos encantamentos)`
      : cheia ? ` — já tem ${DOSES_NA_ARMA} doses` : o.doses ? ` — já tem ${o.doses} ${o.doses === 1 ? "dose" : "doses"}` : "";
    return `<option value="${esc(o.item.id)}" ${o.outro || cheia ? "disabled" : ""}>${esc(o.item.name)}${esc(nota)}</option>`;
  }).join("");
  const livre = opcoes.find((o) => !o.outro && o.doses < DOSES_NA_ARMA);
  const padrao = Math.max(1, Math.min(qtd, DOSES_NA_ARMA - (livre?.doses ?? 0)));
  const r = await DialogV2.wait({
    window: { title: `${item.name} — aplicar na arma` },
    content: `<p class="lig-hint">Aplicar exige uma cena. Cada dose pede Agilidade contra ${manuseioDoItem(item)}; a falha perde a dose${receita.contaminacao === "contato" ? " — e quem manuseia rola Vigor contra o veneno" : ""}. Até ${DOSES_NA_ARMA} doses por arma; o veneno fica até o fim da cena, e cada acerto gasta uma.</p>
      <label>Arma <select name="arma" style="width:100%">${linhas}</select></label>
      <label>Doses (tem ${qtd}) <input type="number" name="doses" min="1" max="${Math.min(qtd, DOSES_NA_ARMA)}" value="${padrao}"></label>`,
    buttons: [
      { action: "ok", label: "Aplicar", default: true, callback: (ev, btn) => ({ armaId: btn.form.elements.arma.value, doses: Number(btn.form.elements.doses.value) || 1 }) },
      { action: "cancel", label: "Cancelar" },
    ],
    rejectClose: false,
  });
  return r && r !== "cancel" && typeof r === "object" ? r : null;
}

/**
 * APLICAR NA ARMA: a arma e as doses; Agilidade contra o manuseio por dose;
 * as que pegam vão para a arma, as que falham se perdem (e, no de contato,
 * expõem quem manuseia). As doses usadas saem do frasco.
 * @returns {Promise<{aplicadas: number, perdidas: number, doses: number, arma: object}|null>}
 */
export async function aplicarNaArma(actor, item, { escolha = null, g = globalThis } = {}) {
  const receita = receitaDoItem(item);
  if (!receita) return aviso("Este equipamento não é um veneno da Criação de Venenos.", g);
  const c = CONTAMINACOES[receita.contaminacao];
  if (!c.arma) return aviso(`${item.name} é de ${c.nome.toLowerCase()}: não vai em armas.`, g);
  const qtd = Math.max(0, Number(item.system?.qty ?? 1) || 0);
  if (qtd < 1) return aviso(`${item.name}: não há doses.`, g);
  const opcoes = armasQueAceitam(actor, receita);
  if (!opcoes.length) {
    return aviso(c.arma === "todas" ? `${actor.name} não tem arma com ataque para envenenar.`
      : `${actor.name} não tem arma de corte ou perfuração para envenenar (o veneno de ferimento só age nelas).`, g);
  }
  if (!SIS.dice) await carregarSistema();
  const sel = escolha ?? await escolherArmaEDoses(actor, item, receita, opcoes, g);
  if (!sel) return null;
  const opcao = opcoes.find((o) => o.item.id === sel.armaId);
  if (!opcao) return aviso("Essa arma não aceita este veneno.", g);
  if (opcao.outro) return aviso(`${opcao.item.name} já tem ${opcao.veneno.receita.nome}: tire-o antes (o ✕ nos encantamentos da arma).`, g);
  const cabem = DOSES_NA_ARMA - opcao.doses;
  if (cabem < 1) return aviso(`${opcao.item.name} já tem ${DOSES_NA_ARMA} doses.`, g);
  const n = Math.max(1, Math.min(Number(sel.doses) || 1, cabem, qtd));
  const manuseio = manuseioDoItem(item);
  let aplicadas = 0;
  let perdidas = 0;
  for (let i = 1; i <= n; i++) {
    const teste = await rolarAtributo(actor, "agilidade", manuseio, HABILIDADES_DE_MANUSEIO, g);
    if (!teste) break;
    if (teste.sucesso) aplicadas++;
    else perdidas++;
    const fim = teste.sucesso ? `Uma dose em ${esc(opcao.item.name)}.`
      : `A dose se perdeu${receita.contaminacao === "contato" ? " — e o veneno tocou a pele de quem o manuseava" : ""}.`;
    await postarRolagem(actor, teste, `Agilidade — aplicar ${receita.nome} (dose ${i}${n > 1 ? ` de ${n}` : ""}; manuseio ${manuseio})`,
      cartao({ linhas: [`${fim}${comAjuda(teste)}`] }), g);
  }
  const usadas = aplicadas + perdidas;
  if (!usadas) return null;
  const sobra = await gastarDoses(item, usadas);
  const arma = opcao.item;
  let total = opcao.doses;
  if (aplicadas) {
    const instancia = opcao.veneno?.id ?? novoId(g);
    total = opcao.doses + aplicadas;
    await gravarVenenoNaArma(arma, { receita, doses: total, instancia, por: actor.name ?? "" }, g);
    tocarVeneno("aplicar", tokenDe(actor), g);
  }
  const linhas = [
    aplicadas ? `<b>${esc(arma.name)}</b> está com <b>${total}</b> ${total === 1 ? "dose" : "doses"} de ${esc(receita.nome)} até o fim da cena: cada acerto gasta uma.`
      : `Nenhuma dose pegou em <b>${esc(arma.name)}</b>.`,
    perdidas ? `${perdidas} ${perdidas === 1 ? "dose se perdeu" : "doses se perderam"} no manuseio.` : "",
    `${esc(item.name)}: ${sobra ? `sobram ${sobra}` : "acabou (saiu da ficha)"}.`,
  ];
  await postar(cartao({ titulo: `${receita.nome} na arma`, linhas }), { speaker: classeDoChat(g)?.getSpeaker?.({ actor }) }, g);
  // O de contato tocou quem o manuseava: o Mestre faz o veneno agir nele (uma vez por dose perdida).
  if (perdidas && receita.contaminacao === "contato") {
    for (let i = 0; i < perdidas; i++) {
      await pedirAoMestre({ tipo: "veneno-expor", alvo: actor.uuid, fonte: actor.uuid, receita }, g);
    }
  }
  return { aplicadas, perdidas, doses: total, arma };
}

/* ------------------------------------------------------------------ */
/*  O ENVENENADO                                                       */
/* ------------------------------------------------------------------ */

/** Os venenos que agem num ator: { [fxId do efeito "☠ <veneno>"]: { receita, cd, falhas, fxIds, fonte, travado } }. */
export function estadosDe(actor) {
  const v = actor?.flags?.[MODULE_ID]?.venenos;
  return v && typeof v === "object" ? v : {};
}
const efeitosDe = (actor) => clonar(dados(actor)?.system?.appliedEffects ?? []) ?? [];
const temEfeito = (actor, fxId) => efeitosDe(actor).some((ae) => ae?.fxId === fxId);

/** O rótulo do efeito que segura o veneno na ficha do envenenado. */
export function rotuloDoEstado(receita, cd, travado = false) {
  return travado && receita?.cura ? `☠ ${receita.nome} — só sai com ${receita.cura}`
    : `☠ ${receita?.nome ?? "Veneno"} — Vigor ${cd} no fim do turno`;
}

/** O mesmo veneno já agindo neste ator (pela chave do veneno). @returns {[string, object]|null} */
export function estadoDoMesmo(actor, receitaId) {
  for (const [id, e] of Object.entries(estadosDe(actor))) {
    if (e?.receita?.id === receitaId && temEfeito(actor, id)) return [id, e];
  }
  return null;
}

/** Um efeito aplicado, no formato do sistema (permanente, sem rolagem de fim: quem rola é o módulo). */
export function entradaAplicada({ label, icon = "icons/svg/poison.svg", conditionId = "", tick = "", fonte = null, visual = null }, g = globalThis) {
  return {
    label, icon, effects: [], conditionId, polarity: "negative", nature: "natural", disabled: false,
    duration: { rounds: "0", remaining: 0, mode: "permanent", until: null },
    endRoll: { enabled: false, attr: "vigor", dc: "", vsCast: false, reroll: false, attackerUuid: fonte?.uuid ?? "", attackerAttr: "", attackerMelee: false },
    tickDamage: { amount: tick ? "1" : "", type: tick || "", resource: "hp" },
    tickHeal: { amount: "", resource: "hp" },
    tempHp: 0, fxId: novoId(g), appliedAt: Date.now(),
    fxFile: "", fxScale: "1", fxAaConfig: visual?.fxAaConfig ?? null, fxAaName: visual?.fxAaName ?? "", fxAaPersist: true,
    source: fonte?.name ?? "",
    granted: { itemIds: [], labels: [] },
  };
}

/** O efeito aplicado de um efeito do veneno (a condição, o dano contínuo, o texto). */
export function entradaDoEfeito(receita, e, fonte, { existe = null, animar = true } = {}, g = globalThis) {
  const nome = receita?.nome ?? "Veneno";
  const label = `☠ ${nome}: ${nomeDoEfeito(e)}`;
  const comVisual = (fx) => (animar ? visualPersistente(fx, { ...(existe ? { existe } : {}), label: nome, semente: `${nome}|${label}` }) : null);
  if (e.tipo === "condicao") {
    return entradaAplicada({ label, conditionId: e.id, icon: g.CONFIG?.LIGEIA?.conditions?.[e.id]?.icon ?? "icons/svg/poison.svg", fonte,
      visual: comVisual({ fxType: "condition", fxTarget: e.id }) }, g);
  }
  if (e.tipo === "continuo") {
    return entradaAplicada({ label, conditionId: "dano_continuo", tick: e.dano, icon: g.CONFIG?.LIGEIA?.conditions?.dano_continuo?.icon ?? "icons/svg/blood.svg",
      fonte, visual: comVisual({ fxType: "condition", fxTarget: "dano_continuo", tickType: e.dano }) }, g);
  }
  return entradaAplicada({ label, fonte }, g);
}

/** As condições da ficha depois de entrar `novas` e sair `saem` (a condição que outro efeito ainda segura fica). */
export function condicoesDepois(actor, efeitosQueFicam, novas = [], saem = []) {
  const atual = new Set(dados(actor)?.system?.conditions ?? []);
  for (const e of novas) if (e?.conditionId) atual.add(e.conditionId);
  const seguradas = new Set(efeitosQueFicam.filter((ae) => !ae?.disabled && ae?.conditionId).map((ae) => ae.conditionId));
  for (const e of saem) if (e?.conditionId && !seguradas.has(e.conditionId)) atual.delete(e.conditionId);
  return [...atual];
}

/** O verificador do JB2A da mesa (os visuais dos efeitos). */
function verificador() {
  try { return criarVerificador(); } catch (e) { return null; }
}

/** O veneno começa: o efeito "☠ <veneno>" (com o visual do veneno) e o que acontece de imediato. */
export async function criarEstado(alvo, receita, { fonte = null, cd = receita.cd } = {}, g = globalThis) {
  const animar = animacoesLigadas(g);
  const existe = animar ? verificador() : null;
  const estado = entradaAplicada({
    label: rotuloDoEstado(receita, cd), fonte,
    visual: animar ? visualDoEnvenenado({ ...(existe ? { existe } : {}), label: receita.nome, semente: receita.id }) : null,
  }, g);
  const imediatas = receita.imediato.map((e) => entradaDoEfeito(receita, e, fonte, { existe, animar }, g));
  const efeitos = [...efeitosDe(alvo), estado, ...imediatas];
  await alvo.update({
    "system.appliedEffects": efeitos,
    "system.conditions": condicoesDepois(alvo, efeitos, imediatas),
    [`flags.${MODULE_ID}.venenos.${estado.fxId}`]: {
      receita, cd, falhas: 0, fxIds: imediatas.map((x) => x.fxId), travado: false,
      fonte: { uuid: fonte?.uuid ?? "", nome: fonte?.name ?? "" }, desde: agoraNoMundo(g),
    },
  }, OPCAO);
  return { id: estado.fxId, imediatas };
}

/** Tira o veneno da ficha: o efeito dele e tudo o que ele causou. */
export async function anularVeneno(alvo, estadoId) {
  const e = estadosDe(alvo)[estadoId];
  const sai = new Set([estadoId, ...(e?.fxIds ?? [])]);
  const todos = efeitosDe(alvo);
  const saem = todos.filter((ae) => sai.has(ae?.fxId));
  const ficam = todos.filter((ae) => !sai.has(ae?.fxId));
  await alvo.update({
    "system.appliedEffects": ficam,
    "system.conditions": condicoesDepois(alvo, ficam, [], saem),
    [`flags.${MODULE_ID}.venenos.-=${estadoId}`]: null,
  }, OPCAO);
  return saem.length;
}

/** Os venenos cujo efeito "☠ <veneno>" saiu da ficha (à mão, por uma dissipação). */
export function estadosOrfaos(actor) {
  const ids = new Set(efeitosDe(actor).map((ae) => ae?.fxId));
  return Object.keys(estadosDe(actor)).filter((id) => !ids.has(id));
}

/** O dano de veneno com a RD, a vulnerabilidade e o Intangível do alvo. */
export function danoNoAlvo(alvo, n) {
  const rd = Number(SIS.dice?.damageReductionFor?.(alvo, "veneno")) || 0;
  const vuln = SIS.dice?.damageVulnerabilityFor?.(alvo, "veneno") ?? { flat: 0, mult: 1 };
  const meio = Number(SIS.conds?.conditionModifiers?.(alvo)?.damageTakenMult ?? 1) || 1;
  const valor = Math.max(0, Math.floor(((Number(n) || 0) - rd + (Number(vuln.flat) || 0)) * (Number(vuln.mult) || 1) * meio));
  return { valor, rd, meio: meio !== 1 };
}

const VIA = { arma: "o golpe", frasco: "o frasco", nuvem: "a nuvem", comida: "a comida", ferida: "a ferida", manuseio: "o manuseio" };

/**
 * O VENENO NO ALVO: Vigor contra a dificuldade (a do veneno, ou a que ele já
 * tem, se for nova dose); falhou, o dano de veneno e o efeito.
 * @returns {Promise<"imune"|"resistiu"|"sem-dano"|"pegou"|"nova-dose"|null>}
 */
export async function entregarVeneno(alvo, receita, { fonte = null, origem = "arma", arma = null } = {}, g = globalThis) {
  receita = lerReceita(receita);
  if (!alvo || !receita) return null;
  if (!SIS.dice) await carregarSistema();
  const nome = receita.nome;
  const tokenDoc = tokenDe(alvo);
  if (origem === "frasco") tocarVeneno("respingo", tokenDoc, g);
  const via = origem === "arma" && arma?.name ? `o golpe de ${arma.name}` : (VIA[origem] ?? "o veneno");
  const speaker = classeDoChat(g)?.getSpeaker?.({ actor: alvo });
  if (SIS.effects?.immuneToDamage?.(alvo, "veneno")) {
    await postar(cartao({ titulo: nome, linhas: [`<b>${esc(alvo.name)}</b> é imune a veneno: ${esc(via)} não faz nada.`] }), { speaker }, g);
    return "imune";
  }
  const motivo = SIS.effects?.immunityReasonFor?.(alvo, { label: rotuloDaMarca(nome) });
  if (motivo) {
    await postar(cartao({ titulo: nome, linhas: [`<b>${esc(alvo.name)}</b>: sem efeito (${esc(motivo)}).`] }), { speaker }, g);
    return "imune";
  }
  const mesmo = estadoDoMesmo(alvo, receita.id);
  const cd = mesmo ? Number(mesmo[1].cd) || receita.cd : receita.cd;
  const teste = await rolarAtributo(alvo, "vigor", cd, RESISTENCIAS_A_VENENO, g);
  if (!teste) return null;
  const rotulo = `Vigor contra ${nome} (${cd})${mesmo ? " — nova dose" : ""}`;
  if (teste.sucesso) {
    await postarRolagem(alvo, teste, rotulo, cartao({ linhas: [`Resistiu: ${esc(via)} não o envenena.${comAjuda(teste)}`] }), g);
    return "resistiu";
  }
  const dano = danoNoAlvo(alvo, receita.dano);
  if (dano.valor <= 0) {
    await postarRolagem(alvo, teste, rotulo, cartao({ linhas: [`Falhou, mas o veneno não o feriu${dano.rd ? ` (RD ${dano.rd} contra veneno)` : ""}: sem efeito.`] }), g);
    return "sem-dano";
  }
  await SIS.dice?.applyDamageToActor?.(alvo, dano.valor, "hp");
  tocarVeneno("pegou", tokenDoc, g);
  const linhas = [`Sofre <b>${dano.valor}</b> de dano de veneno${dano.rd ? ` (RD ${dano.rd})` : ""}${dano.meio ? " (metade: Intangível)" : ""}.${comAjuda(teste)}`];
  let estadoId;
  if (mesmo) {
    estadoId = mesmo[0];
    const nova = receita.acumula ? cd + ACUMULO_POR_DOSE : cd;
    if (nova !== cd) await atualizarEstado(alvo, estadoId, { cd: nova });
    linhas.push(receita.acumula ? `Nova dose: a dificuldade do veneno sobe para <b>${nova}</b>.` : "Nova dose: o veneno continua agindo.");
  } else {
    const r = await criarEstado(alvo, receita, { fonte, cd }, g);
    estadoId = r.id;
    const imediato = receita.imediato.map(efeitoEmPalavras).filter(Boolean);
    if (imediato.length) linhas.push(`De imediato, ${esc(lista(imediato))}.`);
    linhas.push(receita.falhas.length
      ? `No fim de cada turno, Vigor contra ${cd}: um sucesso anula o veneno; a cada falha, ele avança.`
      : `No fim de cada turno, Vigor contra ${cd}: um sucesso anula o veneno.`);
  }
  await postarRolagem(alvo, teste, rotulo, cartao({ linhas, botoes: [botaoDeFimDoTurno(alvo, estadoId)] }), g);
  return mesmo ? "nova-dose" : "pegou";
}

const botaoDeFimDoTurno = (alvo, estadoId) => botao("fim-do-turno", "Vigor contra o veneno (fim do turno)", { ator: alvo?.uuid ?? "", estado: estadoId });

/** Muda o que se sabe de um veneno agindo (a dificuldade, as falhas, a trava) — e o rótulo do efeito. */
export async function atualizarEstado(alvo, estadoId, mudanca) {
  const e = { ...estadosDe(alvo)[estadoId], ...mudanca };
  const efeitos = efeitosDe(alvo).map((ae) => (ae?.fxId === estadoId ? { ...ae, label: rotuloDoEstado(e.receita, e.cd, e.travado) } : ae));
  await alvo.update({ "system.appliedEffects": efeitos, [`flags.${MODULE_ID}.venenos.${estadoId}`]: e }, OPCAO);
  return e;
}

/**
 * O FIM DO TURNO de quem está envenenado: Vigor contra a dificuldade; um
 * sucesso anula o veneno; uma falha o faz avançar (o que a receita diz para
 * aquela falha). Depois da última falha, com a trava, o Vigor não anula mais.
 * @returns {Promise<"anulou"|"falhou"|"travado"|null>}
 */
export async function fimDoTurno(alvo, estadoId, g = globalThis) {
  const estado = estadosDe(alvo)[estadoId];
  if (!estado) return null;
  if (!temEfeito(alvo, estadoId)) { await anularVeneno(alvo, estadoId); return null; }
  if (estado.travado) return "travado";
  const receita = lerReceita(estado.receita);
  if (!receita) return null;
  if (!SIS.dice) await carregarSistema();
  const cd = Number(estado.cd) || receita.cd;
  const teste = await rolarAtributo(alvo, "vigor", cd, RESISTENCIAS_A_VENENO, g);
  if (!teste) return null;
  const rotulo = `Vigor contra ${receita.nome} (${cd}) — fim do turno`;
  if (teste.sucesso) {
    await anularVeneno(alvo, estadoId);
    await postarRolagem(alvo, teste, rotulo, cartao({ linhas: [`Anulou o veneno: ${esc(receita.nome)} e o que ele causava saem.${comAjuda(teste)}`] }), g);
    return "anulou";
  }
  const falhas = (Number(estado.falhas) || 0) + 1;
  const etapa = receita.falhas[falhas - 1] ?? [];
  const animar = animacoesLigadas(g);
  const existe = animar && etapa.length ? verificador() : null;
  const fonte = estado.fonte?.uuid || estado.fonte?.nome ? { uuid: estado.fonte.uuid, name: estado.fonte.nome } : null;
  const novas = etapa.map((e) => entradaDoEfeito(receita, e, fonte, { existe, animar }, g));
  const travado = !!(receita.trava && falhas >= receita.falhas.length);
  const e = { ...estado, cd, falhas, fxIds: [...(estado.fxIds ?? []), ...novas.map((x) => x.fxId)], travado };
  const efeitos = [...efeitosDe(alvo).map((ae) => (ae?.fxId === estadoId ? { ...ae, label: rotuloDoEstado(receita, cd, travado) } : ae)), ...novas];
  await alvo.update({
    "system.appliedEffects": efeitos,
    "system.conditions": condicoesDepois(alvo, efeitos, novas),
    [`flags.${MODULE_ID}.venenos.${estadoId}`]: e,
  }, OPCAO);
  if (novas.length) tocarVeneno("pegou", tokenDe(alvo), g);
  const oque = etapa.map(efeitoEmPalavras).filter(Boolean);
  const linhas = [oque.length ? `${ORDINAL[falhas - 1] ?? `${falhas}ª`} falha: ${esc(lista(oque))}.` : "Falhou: o veneno continua agindo."];
  if (travado) linhas.push(`A partir daqui, o efeito só sai com ${esc(receita.cura)}.`);
  await postarRolagem(alvo, teste, rotulo, cartao({ linhas, botoes: travado ? [] : [botaoDeFimDoTurno(alvo, estadoId)] }), g);
  return travado ? "travado" : "falhou";
}

/* ------------------------------------------------------------------ */
/*  A marca chegando (o Mestre)                                        */
/* ------------------------------------------------------------------ */

/** As marcas de veneno nos efeitos de um ator: { ae, marca }. */
export function marcasEm(actor) {
  return efeitosDe(actor).map((ae) => ({ ae, marca: lerMarca(ae?.effects?.[0]?.target) })).filter((x) => x.marca && x.ae?.fxId);
}

const VISTAS = new Set();
const mudou = (changes, caminho) => {
  if (!changes) return false;
  if (Object.prototype.hasOwnProperty.call(changes, caminho)) return true;
  let o = changes;
  for (const p of caminho.split(".")) { if (!o || typeof o !== "object" || !(p in o)) return false; o = o[p]; }
  return true;
};

/**
 * updateActor (o Mestre): a marca chegou — o ataque acertou alguém com
 * veneno. Espera o ataque terminar de gravar e faz o veneno agir. E o
 * envenenado cujo efeito "☠ <veneno>" alguém tirou perde o resto dele.
 * @returns {number} quantas marcas ficaram para depois (os testes)
 */
export function aoAtualizarAtor(actor, changes, options, userId, g = globalThis) {
  try {
    if (!souOMestre(g) || !mudou(changes, "system.appliedEffects")) return 0;
    let n = 0;
    for (const { ae } of marcasEm(actor)) {
      if (VISTAS.has(ae.fxId)) continue;
      VISTAS.add(ae.fxId);
      n++;
      const fxId = ae.fxId;
      setTimeout(() => enfileirar(() => processarMarca(actor, fxId, g)), TEMPOS.marca);
    }
    if (!options?.ligeiaVeneno) {
      for (const id of estadosOrfaos(actor)) enfileirar(() => anularVeneno(actor, id));
    }
    return n;
  } catch (e) {
    console.warn(`${MODULE_ID} | veneno (marca):`, e);
    return 0;
  }
}

/** O ator de um uuid (o de um token também). */
async function atorDe(uuid, g = globalThis) {
  if (!uuid) return null;
  let d = null;
  try { d = await g.fromUuid?.(uuid); } catch (e) { d = null; }
  return d?.actor && d.documentName !== "Actor" ? d.actor : d;
}

/**
 * A marca no alvo: tira-a e faz o veneno agir — o da arma (gastando a dose
 * dela) ou o que a marca traz (o frasco, a nuvem, a comida, a ferida).
 */
export async function processarMarca(actor, fxId, g = globalThis) {
  const efeitos = efeitosDe(actor);
  const ae = efeitos.find((x) => x?.fxId === fxId);
  if (!ae) return null;
  const marca = lerMarca(ae.effects?.[0]?.target);
  if (!marca) return null;
  await actor.update({ "system.appliedEffects": efeitos.filter((x) => x?.fxId !== fxId) }, OPCAO);
  const fonte = await atorDe(ae.endRoll?.attackerUuid, g);
  let receita = marca.receita;
  let arma = null;
  if (marca.origem === "arma") {
    arma = Array.from(fonte?.items ?? []).find((it) => venenoDaArma(it)?.id === marca.instancia) ?? null;
    const v = venenoDaArma(arma);
    if (!v || !(Number(v.doses) > 0)) return null;
    receita = lerReceita(v.receita);
    const resta = await gastarDoseDaArma(arma, marca.instancia);
    if (resta === 0) {
      await postar(cartao({ titulo: receita?.nome ?? "Veneno", linhas: [`O veneno de <b>${esc(arma.name)}</b> acabou.`] }),
        { speaker: classeDoChat(g)?.getSpeaker?.({ actor: fonte }) }, g);
    }
  }
  if (!receita) return null;
  return entregarVeneno(actor, receita, { fonte, origem: marca.origem, arma }, g);
}

/* ------------------------------------------------------------------ */
/*  O tempo: o fim do turno, o fim da cena                             */
/* ------------------------------------------------------------------ */

const ULTIMO = new Map();

/** updateCombat (o Mestre): acabou o turno de alguém — os venenos dele rolam o Vigor. */
export function aoMudarTurno(combat, changed, options, userId, g = globalThis) {
  try {
    if (!souOMestre(g) || !changed || (!("turn" in changed) && !("round" in changed))) return 0;
    const porToken = (tokenId) => (tokenId ? Array.from(combat?.combatants ?? []).find((c) => c?.tokenId === tokenId)?.id : null);
    const anterior = combat?.previous?.combatantId ?? porToken(combat?.previous?.tokenId) ?? ULTIMO.get(combat?.id) ?? null;
    ULTIMO.set(combat?.id, combat?.combatant?.id ?? null);
    const c = anterior ? (combat?.combatants?.get?.(anterior) ?? null) : null;
    const actor = c?.actor;
    if (!actor) return 0;
    let n = 0;
    for (const id of Object.keys(estadosDe(actor))) {
      enfileirar(() => fimDoTurno(actor, id, g));
      n++;
    }
    return n;
  } catch (e) {
    console.warn(`${MODULE_ID} | veneno (turno):`, e);
    return 0;
  }
}

/** Tira o veneno das armas que ele não alcança mais (o fim da cena), com o cartão. */
async function secar(armas, motivo, g = globalThis) {
  for (const arma of armas) {
    const v = venenoDaArma(arma);
    if (!v) continue;
    await tirarVenenoDaArma(arma);
    await postar(cartao({ titulo: v.receita?.nome ?? "Veneno", linhas: [`O veneno de <b>${esc(arma.name)}</b> secou (${esc(motivo)}).`] }),
      { speaker: classeDoChat(g)?.getSpeaker?.({ actor: arma.parent ?? arma.actor }) }, g);
  }
  return armas.length;
}

const armasEnvenenadas = (actor) => Array.from(actor?.items ?? []).filter((it) => venenoDaArma(it));

/** deleteCombat (o Mestre): acabou a cena — as armas de quem lutou perdem o veneno. */
export function aoApagarCombate(combat, options, userId, g = globalThis) {
  if (!souOMestre(g)) return 0;
  const armas = [];
  for (const c of combat?.combatants ?? []) armas.push(...armasEnvenenadas(c?.actor));
  if (armas.length) enfileirar(() => secar(armas, "fim da cena", g));
  return armas.length;
}

/** updateWorldTime (o Mestre): passou uma hora desde que o veneno foi posto — ele seca. */
export function aoPassarOTempo(worldTime, delta, g = globalThis) {
  if (!souOMestre(g)) return 0;
  const agora = Number(worldTime) || agoraNoMundo(g);
  const atores = new Set(Array.from(g.game?.actors ?? []));
  for (const t of Array.from(g.canvas?.scene?.tokens ?? [])) if (t?.actor && !t.actorLink) atores.add(t.actor);
  const armas = [];
  for (const a of atores) {
    for (const it of armasEnvenenadas(a)) {
      if (agora - (Number(venenoDaArma(it).desde) || 0) >= TEMPOS.umaCena) armas.push(it);
    }
  }
  if (armas.length) enfileirar(() => secar(armas, "passou a cena", g));
  return armas.length;
}

/**
 * updateItem (quem gravou): o ✕ do encantamento na ficha da arma — o veneno
 * sai junto (as marcas dos ataques e a nota).
 */
export function aoAtualizarItem(item, changes, options, userId, g = globalThis) {
  try {
    if (options?.ligeiaVeneno || userId !== g.game?.user?.id) return false;
    const v = venenoDaArma(item);
    if (!v || !mudou(changes, "system.enchantments")) return false;
    const ainda = (dados(item)?.system?.enchantments ?? []).some((e) => e?.id === idDoEncantamento(v.id));
    if (ainda) return false;
    tirarVenenoDaArma(item).catch((e) => console.warn(`${MODULE_ID} | tirar o veneno da arma:`, e));
    return true;
  } catch (e) {
    console.warn(`${MODULE_ID} | veneno (arma):`, e);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/*  O socket e os botões                                               */
/* ------------------------------------------------------------------ */

/** Pede ao Mestre (ou faz aqui, se este cliente é o dele). */
export async function pedirAoMestre(pedido, g = globalThis) {
  const gm = g.game?.users?.activeGM;
  if (!gm) return aviso("O veneno precisa do Mestre na mesa.", g);
  const msg = { ...pedido, para: gm.id, de: g.game.user.id };
  if (gm.id === g.game.user.id) return enfileirar(() => atender(msg, g));
  g.game.socket?.emit?.(CANAL, msg);
  return true;
}

/** O que chega pelo socket: só o Mestre a quem foi mandado atende (e só os pedidos do veneno). */
export function receber(msg, g = globalThis) {
  if (!msg || msg.para !== g.game?.user?.id || !String(msg.tipo ?? "").startsWith("veneno-")) return null;
  return enfileirar(() => atender(msg, g));
}

export async function atender(msg, g = globalThis) {
  if (msg?.tipo === "veneno-expor") {
    const alvo = await atorDe(msg.alvo, g);
    const fonte = await atorDe(msg.fonte, g);
    return entregarVeneno(alvo, msg.receita, { fonte, origem: "manuseio" }, g);
  }
  if (msg?.tipo === "veneno-fim-do-turno") {
    const alvo = await atorDe(msg.ator, g);
    return alvo ? fimDoTurno(alvo, msg.estado, g) : null;
  }
  return null;
}

/** O botão "Vigor contra o veneno (fim do turno)": quem é dono do envenenado (ou o Mestre). */
export async function aoClicarNoBotao(btn, g = globalThis) {
  const d = btn?.dataset ?? {};
  if (d.ligeiaVeneno !== "fim-do-turno") return null;
  const alvo = await atorDe(d.ator, g);
  if (!alvo) return aviso("Esse envenenado não está mais aqui.", g);
  if (!g.game?.user?.isGM && !alvo.isOwner) return aviso("Só o Mestre ou quem controla o envenenado rola isto.", g);
  if (!estadosDe(alvo)[d.estado]) return aviso("Esse veneno não age mais.", g);
  return pedirAoMestre({ tipo: "veneno-fim-do-turno", ator: d.ator, estado: d.estado }, g);
}

/** Liga os botões de um cartão do chat (renderChatMessageHTML). */
export function ligarCartao(message, html, g = globalThis) {
  const el = html?.querySelectorAll ? html : (html?.[0] ?? null);
  if (!el?.querySelectorAll) return;
  for (const b of el.querySelectorAll("[data-ligeia-veneno]")) {
    if (b.dataset?.ligado) continue;
    if (b.dataset) b.dataset.ligado = "1";
    b.addEventListener("click", (ev) => {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      aoClicarNoBotao(b, g).catch?.((e) => console.warn(`${MODULE_ID} | botão do veneno:`, e));
    });
  }
}

/* ------------------------------------------------------------------ */
/*  A ficha: o clique em "Aplicar na arma"                             */
/* ------------------------------------------------------------------ */

/** Na ficha: o clique em "Aplicar na arma" de um veneno passa por aqui antes de chegar ao sistema. */
export function ligarNaFicha(app, html, g = globalThis) {
  const El = g.HTMLElement;
  const el = El && app?.element instanceof El ? app.element : (html?.[0] ?? html ?? app?.element);
  if (!el?.addEventListener || el.dataset?.ligeiaVenenoNaArma) return;
  if (el.dataset) el.dataset.ligeiaVenenoNaArma = "1";
  el.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.('[data-action="itemRoll"]');
    if (!btn) return;
    const actor = app?.document ?? app?.actor;
    const item = actor?.items?.get?.(btn.closest?.("[data-item-id]")?.dataset?.itemId);
    const acao = item?.system?.actions?.[Number(btn.dataset?.actionIndex ?? 0)];
    if (!item?.flags?.[MODULE_ID]?.veneno || !ehAcaoDeAplicar(acao)) return;
    ev.preventDefault();
    ev.stopPropagation();
    aplicarNaArma(actor, item, { g }).catch((e) => console.warn(`${MODULE_ID} | aplicar o veneno na arma:`, e));
  }, true);
}

/* ------------------------------------------------------------------ */
/*  Os ganchos                                                         */
/* ------------------------------------------------------------------ */

globalThis.Hooks?.on?.("renderActorSheetV2", (app, html) => ligarNaFicha(app, html));
globalThis.Hooks?.on?.("renderActorSheet", (app, html) => ligarNaFicha(app, html));
globalThis.Hooks?.on?.("renderChatMessageHTML", (message, html) => ligarCartao(message, html));
globalThis.Hooks?.on?.("updateActor", (actor, changes, options, userId) => aoAtualizarAtor(actor, changes, options, userId));
globalThis.Hooks?.on?.("updateItem", (item, changes, options, userId) => aoAtualizarItem(item, changes, options, userId));
globalThis.Hooks?.on?.("updateCombat", (combat, changed, options, userId) => aoMudarTurno(combat, changed, options, userId));
globalThis.Hooks?.on?.("deleteCombat", (combat, options, userId) => aoApagarCombate(combat, options, userId));
globalThis.Hooks?.on?.("updateWorldTime", (worldTime, delta) => aoPassarOTempo(worldTime, delta));
globalThis.Hooks?.once?.("ready", async () => {
  await carregarSistema();
  globalThis.game?.socket?.on?.(CANAL, (msg) => receber(msg));
  const mod = globalThis.game?.modules?.get?.(MODULE_ID);
  if (mod) {
    mod.api = Object.assign(mod.api ?? {}, {
      aplicarVenenoNaArma: aplicarNaArma,
      envenenar: (alvo, receita, opcoes = {}) => entregarVeneno(alvo, receita, opcoes),
      rolarVenenoNoFimDoTurno: fimDoTurno,
    });
  }
});
