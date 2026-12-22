/**
 * LIGEIA — BARREIRAS NO MAPA (Livro do Jogador)
 * ===========================================================================
 * Sistema de 20/12: a ação marcada "esta ação é uma barreira" deixa uma área
 * ENTRE o golpe e quem está dentro dela (helpers/area-barrier.mjs do
 * sistema). Quem ataca alguém lá dentro, de fora, precisa vencer com a mesma
 * rolagem primeiro a rolagem congelada da área (a da conjuração) e depois a
 * defesa do alvo. Quem ela protege são as caixas da barreira (todos, só
 * aliados, só inimigos) — separadas do filtro de alvos da área: a Barreira
 * Arcana atinge os INIMIGOS (rola contra a Mente deles e os empurra para fora
 * pelo movimento da ação) e protege os ALIADOS (você conta como seu próprio
 * aliado). Uma ação só, uma área só.
 *
 * Este arquivo cuida do que o sistema não faz sozinho:
 *
 * 1. O VISUAL. Enquanto a barreira estiver de pé, uma cúpula (a Antilife
 *    Shell do JB2A) do TAMANHO DA ÁREA — o raio que ela tem de verdade no
 *    mapa —, presa ao token quando a área o acompanha (a aura). Cada tela
 *    toca a sua (localmente) e a refaz ao abrir a cena; some quando a área
 *    some. É a ÚNICA animação da barreira: a animação automática da ação é a
 *    própria cúpula — o Automated Animations não toca nada ao conjurar
 *    (visuais-de-area.mjs o interrompe) —, então ●/○ e a caixa "Sem
 *    animação" na ficha da magia desligam a cúpula, uma animação puxada do
 *    item toca no lugar dela, e a configuração "Cúpula das barreiras no
 *    mapa" desliga todas no mundo.
 *
 * 2. "METAMAGIAS QUE AFETAREM VOCÊ TAMBÉM AFETAM SEUS ALIADOS DENTRO DA
 *    BARREIRA" (o livro). A Criação de Magias põe essas metamagias numa ação
 *    "↳ … (você e os aliados na barreira)" que NÃO vai em cadeia: o sistema
 *    roda a cadeia de uma área a cada disparo dela (cada inimigo que entra,
 *    cada começo de turno), e cada disparo repetiria a metamagia nos aliados.
 *    Aqui ela roda UMA vez, quando a barreira recebe a rolagem congelada (ao
 *    ser conjurada), em você e nos aliados que estão dentro. Na ficha, essas
 *    ações não ganham botão.
 *
 * Quem mexe nos documentos é o Mestre ativo (ou, sem Mestre na mesa, quem
 * fez a mudança). As áreas moram onde o sistema as põe (Region no V14,
 * MeasuredTemplate no V13): ler passa pelo helpers/areas.mjs do sistema. As
 * funções exportadas não dependem do Foundry (testes em Node).
 */

import { padraoAtivo, existeNoSequencer } from "./animacoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const ESCOPO = "ligeia-rpg";

/** A configuração que liga a cúpula no mundo todo. */
export const CONFIG_VISUAL = "visualDasBarreiras";

/**
 * A cúpula, em ordem: as chaves do Automated Animations (que registra o JB2A
 * no Sequencer), depois os caminhos do próprio JB2A. A primeira que existir
 * na mesa é a usada. A Antilife Shell é a mesma no JB2A gratuito e no Patreon.
 */
export const CUPULA = {
  nome: "Cúpula da barreira",
  caminhos: [
    "autoanimations.static.spell.antilifeshell.01.blue",
    "jb2a.antilife_shell.blue",
    "autoanimations.static.shieldspell.loop.01.blue",
    "jb2a.shield.01.loop.blue",
    "autoanimations.static.marker.bubble.01.blue",
    "jb2a.bubble.001.blue",
  ],
  opacidade: 0.75,
};

/* ------------------------------------------------------------------ */
/*  As ações                                                           */
/* ------------------------------------------------------------------ */

/** As formas de área (as que põem uma área no mapa). */
export const MODOS_DE_AREA = ["area", "aura", "cone", "line", "lineCustom"];

/** A ação é uma barreira de verdade (área que fica, com a rolagem que vira a barreira)? */
export const ehAcaoDeBarreira = (a) => !!a?.isBarrier && !!a.persistArea && !!a.canRoll && MODOS_DE_AREA.includes(a.targetMode);

/** O rótulo das metamagias "em você" que valem também nos aliados da barreira. */
export const NOS_ALIADOS_DA_BARREIRA = "(você e os aliados na barreira)";

/** Esta ação vem junto com a barreira (a metamagia em você e nos aliados lá dentro)? */
export const vemComABarreira = (a) => typeof a?.label === "string" && a.label.includes(NOS_ALIADOS_DA_BARREIRA);

/** Os índices das ações que vêm junto com a barreira de índice `indice` (as do mesmo item). */
export function acompanhantesDaBarreira(item, indice) {
  const acoes = item?.system?.actions ?? [];
  if (!ehAcaoDeBarreira(acoes[indice])) return [];
  return acoes.flatMap((a, k) => (k !== indice && vemComABarreira(a) ? [k] : []));
}

/** "@nivel" × k, "3*@nivel" × k, número × k; o resto, k*(…). */
function vezes(f, k) {
  const s = String(f ?? "").trim();
  if (k === 1) return s;
  let m;
  if (s === "@nivel") return `${k}*@nivel`;
  if ((m = s.match(/^(\d+)\*@nivel$/))) return `${k * Number(m[1])}*@nivel`;
  if (/^\d+(\.\d+)?$/.test(s)) return String(k * Number(s));
  return `${k}*(${s})`;
}

/**
 * A distância do EMPURRAR PARA FORA dobrada (n vezes) pela Magia Dimensional:
 * o alvo sai da área e para `margem` metros além da borda — de quem está no
 * centro, a distância é o raio mais a margem. Dobrar (n = 1) leva-o ao dobro
 * dessa distância; a margem nova é o que passa da borda:
 * (n + 1) × (raio + margem) − raio. O Empurrão Cinético (5m, margem 0) passa
 * a jogar até 10m de você; com @nivel de raio, a margem vira "@nivel".
 */
export function margemDoEmpurrao(raio, margem = "0", n = 1) {
  const r = String(raio ?? "").trim() || "0";
  const m = String(margem ?? "").trim() || "0";
  if (!(n > 0)) return m;
  const num = (x) => /^\d+(\.\d+)?$/.test(x);
  if (num(r) && num(m)) return String(Math.round(((n + 1) * (Number(r) + Number(m)) - Number(r)) * 100) / 100);
  const parteRaio = vezes(r, n);
  if (m === "0") return parteRaio;
  return `${parteRaio}+${num(m) ? String((n + 1) * Number(m)) : `${n + 1}*(${m})`}`;
}

/* ------------------------------------------------------------------ */
/*  Leitura das áreas                                                  */
/* ------------------------------------------------------------------ */

/** A flag do sistema numa área (documento vivo ou dados). */
export function ligDe(area) {
  if (!area) return null;
  try {
    const f = area.getFlag?.(ESCOPO);
    if (f) return f;
  } catch (e) { /* escopo não registrado: lê direto */ }
  return area.flags?.[ESCOPO] ?? null;
}

/** A emanação gravada numa área (ou null). */
export const emanacaoDe = (area) => ligDe(area)?.emanation ?? null;

/** Esta área é uma barreira? */
export const ehBarreira = (area) => !!emanacaoDe(area)?.isBarrier;

/** A marca deste módulo numa área. */
const marcaDe = (area) => area?.flags?.[MODULE_ID] ?? {};

/**
 * O item e a ação de uma área (pela emanação): { item, acao, indice } ou
 * null. Se o rótulo gravado não é o da ação daquele índice (o item mudou
 * depois), vale a ação com o rótulo; sem ela, nenhuma.
 */
export async function acaoDaArea(area, buscar = globalThis.fromUuid) {
  const ema = emanacaoDe(area);
  if (!ema?.itemUuid || typeof buscar !== "function") return null;
  let item = null;
  try { item = await buscar(ema.itemUuid); } catch (e) { return null; }
  const acoes = item?.system?.actions ?? [];
  let indice = Number(ema.actionIndex);
  if (ema.actionLabel && acoes[indice]?.label !== ema.actionLabel) indice = acoes.findIndex((a) => a?.label === ema.actionLabel);
  const acao = acoes[indice];
  return acao ? { item, acao, indice } : null;
}

/* ------------------------------------------------------------------ */
/*  Quem age                                                           */
/* ------------------------------------------------------------------ */

/**
 * Este cliente é o que mexe nos documentos? O Mestre ativo (ele pode tudo);
 * sem Mestre na mesa, quem fez a mudança.
 */
export function souQuemAge(userId, g = globalThis) {
  const game = g.game;
  if (!game?.user) return false;
  const ativo = game.users?.activeGM;
  if (ativo) return ativo.id === game.user.id;
  const mestres = (game.users?.filter?.((u) => u.isGM && u.active) ?? []);
  if (mestres.length) return game.user.isGM && mestres[0]?.id === game.user.id;
  return userId === game.user.id;
}

/* ------------------------------------------------------------------ */
/*  As funções do sistema                                              */
/* ------------------------------------------------------------------ */

const rota = (caminho) => (globalThis.foundry?.utils?.getRoute ? globalThis.foundry.utils.getRoute(caminho) : `/${caminho}`);
let importador = (caminho) => import(rota(`systems/ligeia-rpg/module/${caminho}`));

/** Troca o importador das funções do sistema (os testes). */
export function trocarImportador(fn) { importador = fn; }

/** Um módulo do sistema (helpers/areas.mjs...), ou null. */
export async function doSistema(caminho) {
  try { return await importador(caminho); } catch (e) { return null; }
}
const areasDoSistema = () => doSistema("helpers/areas.mjs");

/** As áreas da cena (pelo sistema; sem ele, as coleções diretas). */
async function areasDaCena(cena) {
  const sis = await areasDoSistema();
  if (typeof sis?.areasDaCena === "function") return sis.areasDaCena(cena);
  const col = cena?.regions?.size ? cena.regions : cena?.templates;
  return col ? Array.from(col) : [];
}

/**
 * A geometria de uma área no formato do template ({ t, x, y, distance,
 * direction, angle, width }, em metros e graus), pelo sistema; sem ele, o
 * próprio documento (V13) ou a flag `geo` (V14).
 */
export function geometria(area, sis = null) {
  if (typeof sis?.geometriaDe === "function") {
    const g = sis.geometriaDe(area);
    if (g) return g;
  }
  const de = (o) => ({ t: o.t || "circle", x: Number(o.x) || 0, y: Number(o.y) || 0, distance: Number(o.distance) || 0,
    direction: Number(o.direction) || 0, angle: Number(o.angle) || 0, width: Number(o.width) || 0 });
  if (Number.isFinite(Number(area?.distance))) return de(area);
  const geo = ligDe(area)?.geo;
  return geo ? de(geo) : null;
}

/* ------------------------------------------------------------------ */
/*  2. As metamagias em você e nos aliados da barreira                 */
/* ------------------------------------------------------------------ */

/**
 * A barreira recebeu a rolagem congelada (foi conjurada): as ações que vêm
 * junto com ela rodam UMA vez, em você e nos aliados que estão dentro dela.
 * A marca na área impede repetir (a rolagem de novo, outra tela).
 * @returns {Promise<number>} quantas ações rodaram
 */
export async function rodarAcompanhantes(area, { buscar = globalThis.fromUuid, g = globalThis } = {}) {
  const ema = emanacaoDe(area);
  if (!ema?.isBarrier || ema.attackTotal == null || marcaDe(area).acompanhantes) return 0;
  const origem = await acaoDaArea(area, buscar);
  if (!origem) return 0;
  const indices = acompanhantesDaBarreira(origem.item, origem.indice);
  if (!indices.length) return 0;
  const dice = await doSistema("helpers/dice.mjs");
  if (typeof dice?.rollItemAction !== "function") return 0;
  const ator = origem.item?.actor ?? origem.item?.parent ?? null;
  if (!ator) return 0;
  try { await area.update?.({ [`flags.${MODULE_ID}.acompanhantes`]: true }); } catch (e) { return 0; }
  const sis = await areasDoSistema();
  const geo = geometria(area, sis);
  const dentro = (tk) => {
    const c = typeof sis?.centroDeToken === "function" ? sis.centroDeToken(tk) : tk?.center;
    return !!c && (typeof sis?.pontoNaGeometria === "function" ? sis.pontoNaGeometria(geo, c) : true);
  };
  const aliado = (alvo) => (typeof dice.passesAreaFilter === "function" ? dice.passesAreaFilter(ator, alvo, "allies") : alvo === ator);
  // Os tokens da cena DA ÁREA (o Mestre pode estar olhando outra cena); sem ela, os da tela.
  const cena = area.parent ?? g.canvas?.scene;
  const tokens = cena?.tokens ? Array.from(cena.tokens) : (g.canvas?.tokens?.placeables ?? []);
  const alvos = [...new Set(tokens.filter((tk) => tk?.actor && dentro(tk) && aliado(tk.actor)).map((tk) => tk.actor))];
  let n = 0;
  for (const k of indices) {
    try {
      await dice.rollItemAction({ actor: ator, item: origem.item, action: origem.item.system.actions[k], overrideTargets: alvos,
        hidden: ator.system?.rollHidden ?? false });
      n++;
    } catch (e) {
      console.warn(`${MODULE_ID} | a metamagia nos aliados da barreira falhou:`, e);
    }
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  1. O visual                                                        */
/* ------------------------------------------------------------------ */

/** A configuração "Cúpula das barreiras no mapa" está ligada? */
function visualLigado(g = globalThis) {
  try { return g.game.settings.get(MODULE_ID, CONFIG_VISUAL) !== false; }
  catch (e) { return true; } // configuração ainda não registrada
}

/** O nome do visual de uma área (para encerrá-lo depois). */
export const nomeDoVisual = (id) => `ligeia-ldj-barreira-${id}`;

/**
 * O que tocar numa barreira: o arquivo, o tamanho (o diâmetro da área, em
 * casas do grid), onde (o token que ela acompanha, ou o centro) — ou null
 * (não é barreira, círculo sem raio, sem a cúpula na mesa).
 *
 * @param {object} area
 * @param {object} ctx  { db, gridDistance, sis }
 */
export function visualDaBarreira(area, { db = globalThis.Sequencer?.Database, gridDistance = 1, sis = null } = {}) {
  if (!ehBarreira(area)) return null;
  const g = geometria(area, sis);
  if (!g || !(g.distance > 0)) return null;
  // A cúpula é redonda: só o círculo (a aura, a área redonda) ganha o visual.
  if (g.t && g.t !== "circle") return null;
  const arquivo = CUPULA.caminhos.find((c) => { try { return existeNoSequencer(c, db); } catch (e) { return false; } });
  if (!arquivo) return null;
  const casas = (2 * g.distance) / (Number(gridDistance) || 1);
  return { arquivo, casas, x: g.x, y: g.y, token: ligDe(area)?.follow || null, opacidade: CUPULA.opacidade };
}

/** O visual desta área já está tocando nesta tela? */
function tocando(nome, g = globalThis) {
  try { return (g.Sequencer?.EffectManager?.getEffects?.({ name: nome }) ?? []).length > 0; }
  catch (e) { return false; }
}

/**
 * Toca a cúpula de uma barreira nesta tela (localmente), se a ação que a
 * ergue tem a animação ligada e a configuração deixa.
 * @returns {Promise<boolean>} tocou?
 */
export async function tocarVisual(area, { g = globalThis, buscar = g.fromUuid } = {}) {
  if (!ehBarreira(area) || !visualLigado(g)) return false;
  if (typeof g.Sequence !== "function" || !g.Sequencer?.Database) return false;
  const cena = area.parent ?? g.canvas?.scene;
  if (!cena || (g.canvas?.scene?.id && cena.id && cena.id !== g.canvas.scene.id)) return false;
  const nome = nomeDoVisual(area.id);
  if (tocando(nome, g)) return false;
  // A animação PADRÃO da ação da barreira é a cúpula: ●/○ e a caixa "Sem
  // animação" a desligam, e uma animação puxada do item toca no lugar dela.
  const origem = await acaoDaArea(area, buscar);
  if (!origem || !padraoAtivo(origem.acao)) return false;
  const sis = await areasDoSistema();
  const v = visualDaBarreira(area, { db: g.Sequencer.Database, gridDistance: g.canvas?.grid?.distance ?? cena?.grid?.distance, sis });
  if (!v) return false;
  try {
    const seq = new g.Sequence();
    const fx = seq.effect().file(v.arquivo);
    const token = v.token ? g.canvas?.tokens?.get?.(v.token) : null;
    if (token) fx.attachTo(token, { bindVisibility: false });
    else fx.atLocation({ x: v.x, y: v.y });
    fx.size(v.casas, { gridUnits: true })
      .opacity(v.opacidade)
      .fadeIn(600).fadeOut(600)
      .persist()
      .name(nome)
      .locally();
    if (typeof fx.scaleIn === "function") fx.scaleIn(0.15, 700, { ease: "easeOutCubic" });
    seq.play()?.catch?.((e) => console.warn(`${MODULE_ID} | a cúpula da barreira falhou:`, e));
    return true;
  } catch (e) {
    console.warn(`${MODULE_ID} | não foi possível tocar a cúpula da barreira:`, e);
    return false;
  }
}

/** Encerra a cúpula de uma área nesta tela. */
export function encerrarVisual(id, g = globalThis) {
  try { g.Sequencer?.EffectManager?.endEffects?.({ name: nomeDoVisual(id) }); }
  catch (e) { /* sem Sequencer: nada a encerrar */ }
}

/** Ao abrir a cena (ou recarregar a tela): as cúpulas das barreiras que estão de pé. */
export async function sincronizarVisuais(cena = globalThis.canvas?.scene, g = globalThis) {
  if (!cena) return 0;
  let n = 0;
  for (const area of await areasDaCena(cena)) {
    if (ehBarreira(area) && await tocarVisual(area, { g })) n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  3. A ficha: o que vem junto com a barreira não ganha botão         */
/* ------------------------------------------------------------------ */

/**
 * Tira da ficha do personagem o botão das ações que vêm junto com a barreira
 * (🎲 "↳ … (você e os aliados na barreira)"): elas rodam sozinhas quando a
 * barreira é conjurada. O sistema esconde o que vem em cadeia; elas não vêm
 * (ver o cabeçalho), então quem esconde é aqui.
 * @returns {number} quantos botões saíram
 */
export function esconderAcompanhantes(app, html) {
  const El = globalThis.HTMLElement;
  const el = El && app?.element instanceof El ? app.element : (html?.[0] ?? html ?? app?.element);
  const actor = app?.document ?? app?.actor;
  if (!el?.querySelectorAll || !actor?.items) return 0;
  let n = 0;
  for (const btn of Array.from(el.querySelectorAll('[data-action="itemRoll"]'))) {
    const itemId = btn.closest?.("[data-item-id]")?.dataset?.itemId;
    const item = actor.items.get?.(itemId);
    const k = Number(btn.dataset?.actionIndex);
    const acoes = item?.system?.actions ?? [];
    if (Number.isInteger(k) && vemComABarreira(acoes[k]) && acoes.some(ehAcaoDeBarreira)) { btn.remove?.(); n++; }
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  Ganchos                                                            */
/* ------------------------------------------------------------------ */

const ehArea = (doc) => !!ligDe(doc);
const CAMPOS_DA_FORMA = ["shapes", "x", "y", "distance", "direction", "angle", "width"];
const mudouAForma = (m) => CAMPOS_DA_FORMA.some((c) => c in (m ?? {})) || !!m?.flags?.[ESCOPO]?.geo;

async function aoCriar(doc) {
  if (ehArea(doc) && ehBarreira(doc)) await tocarVisual(doc);
}

async function aoAtualizar(doc, mudancas, userId) {
  if (!ehArea(doc) || !ehBarreira(doc)) return;
  // A rolagem congelada chegou: as metamagias em você e nos aliados da barreira, uma vez.
  const toca = mudancas?.flags?.[ESCOPO]?.emanation && "attackTotal" in mudancas.flags[ESCOPO].emanation;
  if (toca && souQuemAge(userId)) await rodarAcompanhantes(doc);
  // A barreira mudou de lugar ou de tamanho (fora da aura que acompanha o token): refaz a cúpula.
  if (mudouAForma(mudancas) && !ligDe(doc)?.follow) {
    encerrarVisual(doc.id);
    await tocarVisual(doc);
  }
}

function aoApagar(doc) {
  if (ehArea(doc)) encerrarVisual(doc.id);
}

globalThis.Hooks?.once?.("init", () => {
  globalThis.game.settings.register(MODULE_ID, CONFIG_VISUAL, {
    name: "Cúpula das barreiras no mapa",
    hint: "Enquanto uma barreira (a Barreira Arcana, ou qualquer ação marcada como barreira) estiver de pé, "
      + "uma cúpula do JB2A do tamanho da área fica em volta dela — presa ao token quando ela o acompanha. "
      + "É a animação padrão da barreira. Precisa do Sequencer e do JB2A. Na ficha da magia, desligar (●/○) "
      + "a animação da ação da barreira, ou marcar \"Sem animação\" nela, também desliga a cúpula dela; com uma "
      + "animação puxada do item na ação, toca a puxada no lugar da cúpula.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: (v) => {
      const cena = globalThis.canvas?.scene;
      if (!cena) return;
      if (v) sincronizarVisuais(cena);
      else areasDaCena(cena).then((lista) => lista.filter(ehBarreira).forEach((a) => encerrarVisual(a.id)));
    },
  });
});
for (const doc of ["Region", "MeasuredTemplate"]) {
  globalThis.Hooks?.on?.(`create${doc}`, (d) => { aoCriar(d); });
  globalThis.Hooks?.on?.(`update${doc}`, (d, mudancas, _o, userId) => { aoAtualizar(d, mudancas, userId); });
  globalThis.Hooks?.on?.(`delete${doc}`, (d) => { aoApagar(d); });
}
globalThis.Hooks?.on?.("renderActorSheetV2", esconderAcompanhantes);
globalThis.Hooks?.on?.("renderActorSheet", esconderAcompanhantes);
globalThis.Hooks?.once?.("ready", () => { sincronizarVisuais(); });
globalThis.Hooks?.on?.("canvasReady", () => { if (globalThis.game?.ready) sincronizarVisuais(); });
