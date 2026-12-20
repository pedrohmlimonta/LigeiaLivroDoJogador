/**
 * LIGEIA — BARREIRAS NO MAPA (Livro do Jogador)
 * ===========================================================================
 * Sistema de 20/12: a ação marcada "esta ação é uma barreira" deixa uma área
 * ENTRE o golpe e quem está dentro dela (helpers/area-barrier.mjs do
 * sistema). Quem ataca alguém lá dentro, de fora, precisa vencer com a mesma
 * rolagem primeiro a rolagem congelada da área e depois a defesa do alvo. E o
 * efeito "empurrar para fora da área" tira o alvo da área que disparou a ação.
 *
 * Este arquivo cuida do que o sistema não faz sozinho:
 *
 * 1. A CASCA. Uma área tem UM filtro, e ele diz ao mesmo tempo em quem a área
 *    age e quem a barreira protege. A Barreira Arcana precisa de dois: repele
 *    os INIMIGOS e protege você e os ALIADOS. Por isso ela tem duas ações: a
 *    PRINCIPAL (a área dos inimigos: rola a Conjuração contra a Mente e
 *    empurra para fora) e, logo depois dela no item, a CASCA (a área dos
 *    aliados: a barreira, que não rola — senão pediria defesa aos aliados).
 *
 *    Quem ergue a casca é este módulo, não uma ação em cadeia: o sistema roda
 *    a cadeia da área a cada disparo dela (o inimigo que entra, o começo do
 *    turno), e cada disparo ergueria outra casca e repetiria nos aliados as
 *    metamagias "em você". Aqui, quando a área principal aparece no mapa, a
 *    casca nasce UMA vez, com a forma e o lugar exatos dela (o raio que o
 *    custo escolhido ou a Ampliada deram, a área posta longe, a aura que
 *    acompanha o token). Quando a principal recebe a rolagem congelada, a
 *    casca recebe a MESMA — "sua rolagem de Conjuração", uma só, como no
 *    livro — e a ação da casca roda uma vez (o aviso no chat e as metamagias
 *    "em você", que valem para os aliados dentro da barreira). A principal
 *    mudou de lugar: a casca vai junto. A principal saiu do mapa (parou de
 *    sustentar, acabou a duração, o Mestre apagou): a casca sai junto.
 *
 *    A casca de uma ação é a ação-barreira sem rolagem que vem DEPOIS dela no
 *    item, antes da próxima ação que rola com área contínua.
 *
 * 2. O VISUAL. Enquanto a barreira estiver de pé, uma cúpula (a Antilife
 *    Shell do JB2A) do TAMANHO DA ÁREA — o raio que ela tem de verdade no
 *    mapa —, presa ao token quando a área o acompanha (a aura). Cada tela
 *    toca a sua (localmente) e a refaz ao abrir a cena; some quando a área
 *    some. Desliga com a animação da ação que ergue a barreira (●/○, ✕ na
 *    ficha) ou, no mundo todo, na configuração "Cúpula das barreiras".
 *
 * Quem mexe nos documentos é o Mestre ativo (ou, sem Mestre na mesa, quem
 * fez a mudança). As áreas moram onde o sistema as põe (Region no V14,
 * MeasuredTemplate no V13): ler, criar, mover e apagar passam pelo
 * helpers/areas.mjs do sistema. As funções exportadas não dependem do
 * Foundry (testes em Node).
 */

import { acaoAnimada, existeNoSequencer, ehCascaDeBarreira } from "./animacoes.mjs";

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
/*  As ações: a principal e a casca                                    */
/* ------------------------------------------------------------------ */

/** As formas de área (as que põem uma área no mapa). */
export const MODOS_DE_AREA = ["area", "aura", "cone", "line", "lineCustom"];

/** A ação que ergue uma casca: rola, com área que fica no mapa (e não é barreira ela mesma). */
export const ehPrincipal = (a) => !!a?.persistArea && !!a.canRoll && !a.isBarrier && MODOS_DE_AREA.includes(a.targetMode);

/** Quem ergue a casca de índice `indice`: a principal mais próxima antes dela no item, ou -1. */
export function principalDaCasca(item, indice) {
  const acoes = item?.system?.actions ?? [];
  if (!ehCascaDeBarreira(acoes[indice])) return -1;
  for (let j = indice - 1; j >= 0; j--) if (ehPrincipal(acoes[j])) return j;
  return -1;
}

/** Os índices das CASCAS que a ação de índice `indice` ergue (as que vêm depois dela, antes da próxima principal). */
export function indicesDasCascas(item, indice) {
  const acoes = item?.system?.actions ?? [];
  if (!ehPrincipal(acoes[indice])) return [];
  const out = [];
  for (let k = indice + 1; k < acoes.length; k++) {
    if (ehPrincipal(acoes[k])) break;
    if (ehCascaDeBarreira(acoes[k])) out.push(k);
  }
  return out;
}

/** O que a casca copia da área principal: a forma, o raio, o alcance e a duração. */
export const CAMPOS_DA_AREA = ["targetMode", "area", "range", "lineWidth", "coneAngle", "lineRotation", "randomTarget",
  "persistRounds", "persistDurationMode"];

/**
 * A casca com a área da principal (mutação in-place): a forma, o raio, o
 * alcance e a duração que as metamagias e as peculiaridades deram à
 * principal — é o que a ficha mostra; no mapa, a casca copia a área que a
 * principal pôs de verdade. A sustentação e o custo são só da principal (a
 * casca cai junto com ela).
 */
export function espelharCasca(principal, casca) {
  for (const campo of CAMPOS_DA_AREA) {
    if (campo in principal) casca[campo] = principal[campo];
  }
  casca.persistSustain = "none";
  casca.costMp = "0";
  return casca;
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

/** A marca deste módulo numa área (a casca guarda de qual área principal é). */
const marcaDe = (area) => area?.flags?.[MODULE_ID] ?? {};

/** O item e a ação de uma área (pela emanação): { item, acao, indice } ou null. */
export async function acaoDaArea(area, buscar = globalThis.fromUuid) {
  const ema = emanacaoDe(area);
  if (!ema?.itemUuid || typeof buscar !== "function") return null;
  let item = null;
  try { item = await buscar(ema.itemUuid); } catch (e) { return null; }
  const acoes = item?.system?.actions ?? [];
  let indice = Number(ema.actionIndex);
  if (!acoes[indice] || (ema.actionLabel && acoes[indice].label !== ema.actionLabel)) {
    const outro = acoes.findIndex((a) => a?.label === ema.actionLabel);
    if (outro >= 0) indice = outro;
  }
  const acao = acoes[indice];
  return acao ? { item, acao, indice } : null;
}

/**
 * As áreas-casca de uma área principal, na mesma cena: as que este módulo
 * ergueu para ela (marcadas com ela) e, sem marca, as das ações-casca dela
 * no mesmo item e ator.
 */
export function cascasDaArea(area, areas, indices) {
  const ema = emanacaoDe(area);
  if (!ema) return [];
  return areas.filter((t) => {
    if (t === area || t?.id === area?.id) return false;
    const e = emanacaoDe(t);
    if (!e?.isBarrier || e.itemUuid !== ema.itemUuid || e.actorUuid !== ema.actorUuid) return false;
    const dona = marcaDe(t).principal;
    if (dona) return dona === area.id;
    return !!indices?.includes(Number(e.actionIndex));
  });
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
/*  1. A casca                                                         */
/* ------------------------------------------------------------------ */

/** As funções do sistema (os testes trocam). */
const rota = (caminho) => (globalThis.foundry?.utils?.getRoute ? globalThis.foundry.utils.getRoute(caminho) : `/${caminho}`);
let importador = (caminho) => import(rota(`systems/ligeia-rpg/module/${caminho}`));

/** Troca o importador das funções do sistema (os testes). */
export function trocarImportador(fn) { importador = fn; }

async function doSistema(caminho) {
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

/** Os metadados de emanação da casca: os da principal (a duração, o raio, a rolagem) com a ação da casca. */
export function emanacaoDaCasca(emaPrincipal, acao, indice) {
  return {
    ...JSON.parse(JSON.stringify(emaPrincipal)),
    actionIndex: indice,
    actionLabel: acao.label || "",
    isBarrier: true,
    affectsSelf: !!acao.persistAffectsSelf,
    rerollAttack: !!acao.persistRerollAttack,
    trigger: acao.persistTrigger || "both",
    // A sustentação é só da principal: a casca cai junto com ela.
    sustain: "",
    attackTotal: emaPrincipal.attackTotal ?? null,
  };
}

/**
 * A área principal apareceu no mapa: ergue as cascas dela — uma área por
 * casca, na forma e no lugar exatos da principal (a aura acompanha o mesmo
 * token), com a ação da casca e a rolagem da principal, se ela já tiver.
 * @returns {Promise<object[]>} as cascas criadas
 */
export async function erguerCascas(area, { buscar = globalThis.fromUuid, g = globalThis } = {}) {
  const ema = emanacaoDe(area);
  if (!ema || ema.isBarrier) return [];
  const origem = await acaoDaArea(area, buscar);
  if (!origem) return [];
  const indices = indicesDasCascas(origem.item, origem.indice);
  if (!indices.length) return [];
  const cena = area.parent ?? g.canvas?.scene;
  const sis = await areasDoSistema();
  // As cascas já vieram junto (a cena duplicada, a área colada): nada a erguer.
  if (cascasDaArea(area, await areasDaCena(cena), indices).length) return [];
  const geo = geometria(area, sis);
  if (!geo || !(geo.distance > 0)) return [];
  const lig = ligDe(area) ?? {};
  const dados = indices.map((k) => ({
    ...geo,
    user: g.game?.user?.id,
    fillColor: area.fillColor ?? area.color ?? g.game?.user?.color ?? "#3a7bd5",
    flags: {
      [ESCOPO]: { transient: false, emanation: emanacaoDaCasca(ema, origem.item.system.actions[k], k),
        ...(lig.follow ? { follow: lig.follow } : {}) },
      [MODULE_ID]: { principal: area.id },
    },
  }));
  let criadas = [];
  try {
    criadas = typeof sis?.criarAreas === "function"
      ? await sis.criarAreas(cena, dados)
      : await cena?.createEmbeddedDocuments?.("MeasuredTemplate", dados) ?? [];
  } catch (e) {
    console.warn(`${MODULE_ID} | a casca da barreira não foi erguida:`, e);
    return [];
  }
  criadas = (criadas ?? []).filter(Boolean);
  // A principal já tinha a rolagem (ela chegou antes da casca): a barreira já vale.
  if (ema.attackTotal != null) await rodarCascas(area, criadas, indices, origem, { g });
  return criadas;
}

/**
 * A ação de cada casca, UMA vez, quando a barreira passa a valer: o aviso no
 * chat (quem ela protege) e o que vem em cadeia dela — as metamagias "em
 * você", que valem para você e os aliados dentro da barreira.
 * @returns {Promise<number>} quantas ações rodaram
 */
async function rodarCascas(area, cascas, indices, origem, { g = globalThis } = {}) {
  const dice = await doSistema("helpers/dice.mjs");
  if (typeof dice?.rollItemAction !== "function") return 0;
  const sis = await areasDoSistema();
  const ator = origem.item?.actor ?? origem.item?.parent ?? null;
  if (!ator) return 0;
  const tokens = g.canvas?.tokens?.placeables ?? [];
  let n = 0;
  for (const casca of cascas) {
    const k = Number(emanacaoDe(casca)?.actionIndex ?? indices[0]);
    const acao = origem.item.system.actions[k];
    if (!acao) continue;
    const geo = geometria(casca, sis) ?? geometria(area, sis);
    const dentro = (tk) => (typeof sis?.pontoNaGeometria === "function" ? sis.pontoNaGeometria(geo, tk.center) : true);
    const filtro = (alvo) => (typeof dice.passesAreaFilter === "function" ? dice.passesAreaFilter(ator, alvo, acao.areaFilter) : true);
    const alvos = [...new Set(tokens.filter((tk) => tk?.actor && dentro(tk) && filtro(tk.actor)
      && (acao.includeSelf !== false || tk.actor !== ator)).map((tk) => tk.actor))];
    try {
      await dice.rollItemAction({ actor: ator, item: origem.item, action: acao, overrideTargets: alvos,
        hidden: ator.system?.rollHidden ?? false, areaId: casca.id });
      n++;
    } catch (e) {
      console.warn(`${MODULE_ID} | a ação da casca da barreira falhou:`, e);
    }
  }
  return n;
}

/**
 * A área principal ganhou a rolagem congelada: as cascas dela, ainda sem
 * rolagem, passam a valer o MESMO total — a barreira vale a sua Conjuração —,
 * e a ação de cada uma roda (uma vez).
 * @returns {Promise<number>} quantas cascas receberam a rolagem
 */
export async function passarRolagem(area, { buscar = globalThis.fromUuid, g = globalThis } = {}) {
  const ema = emanacaoDe(area);
  const total = ema?.attackTotal;
  if (total == null || ema.isBarrier) return 0;
  const origem = await acaoDaArea(area, buscar);
  if (!origem) return 0;
  const indices = indicesDasCascas(origem.item, origem.indice);
  if (!indices.length) return 0;
  const cena = area.parent ?? g.canvas?.scene;
  const cascas = cascasDaArea(area, await areasDaCena(cena), indices)
    .filter((t) => emanacaoDe(t)?.attackTotal == null);
  const recebeu = [];
  for (const t of cascas) {
    try {
      await t.update({
        [`flags.${ESCOPO}.emanation.attackTotal`]: Number(total),
        [`flags.${MODULE_ID}.principal`]: area.id,
      });
      recebeu.push(t);
    } catch (e) {
      console.warn(`${MODULE_ID} | a casca da barreira não recebeu a rolagem:`, e);
    }
  }
  if (recebeu.length) await rodarCascas(area, recebeu, indices, origem, { g });
  return recebeu.length;
}

/**
 * A área principal mudou de lugar ou de forma (a Vórtica a remolda; o
 * Mestre a arrasta): as cascas dela vão junto. A aura que acompanha um
 * token não precisa — o sistema move as duas com ele.
 * @returns {Promise<number>} quantas cascas foram junto
 */
export async function moverCascas(area, { buscar = globalThis.fromUuid, g = globalThis } = {}) {
  const ema = emanacaoDe(area);
  if (!ema || ema.isBarrier || ligDe(area)?.follow) return 0;
  const origem = await acaoDaArea(area, buscar);
  if (!origem) return 0;
  const indices = indicesDasCascas(origem.item, origem.indice);
  if (!indices.length) return 0;
  const cena = area.parent ?? g.canvas?.scene;
  const sis = await areasDoSistema();
  const geo = geometria(area, sis);
  if (!geo) return 0;
  const mesmas = (t) => {
    const o = geometria(t, sis);
    return o && ["t", "x", "y", "distance", "direction", "angle", "width"].every((c) => String(o[c]) === String(geo[c]));
  };
  const cascas = cascasDaArea(area, await areasDaCena(cena), indices).filter((t) => !mesmas(t));
  if (!cascas.length) return 0;
  const { t, ...forma } = geo;
  const updates = cascas.map((c) => ({ _id: c.id, ...forma }));
  try {
    if (typeof sis?.atualizarAreas === "function") await sis.atualizarAreas(cena, updates);
    else await cena?.updateEmbeddedDocuments?.("MeasuredTemplate", updates);
  } catch (e) {
    console.warn(`${MODULE_ID} | a casca da barreira não foi junto:`, e);
    return 0;
  }
  return cascas.length;
}

/**
 * A área principal saiu do mapa (parou de sustentar, acabou a duração, o
 * Mestre apagou): as cascas dela saem junto.
 * @returns {Promise<number>} quantas cascas saíram
 */
export async function derrubarCascas(area, { buscar = globalThis.fromUuid, g = globalThis } = {}) {
  const ema = emanacaoDe(area);
  if (!ema || ema.isBarrier) return 0;
  const origem = await acaoDaArea(area, buscar);
  const indices = origem ? indicesDasCascas(origem.item, origem.indice) : [];
  const cena = area.parent ?? g.canvas?.scene;
  // Sem o item (apagado da ficha), as marcadas como desta área saem do mesmo jeito.
  const ids = cascasDaArea(area, await areasDaCena(cena), indices).map((t) => t.id).filter(Boolean);
  if (!ids.length) return 0;
  const sis = await areasDoSistema();
  try {
    if (typeof sis?.apagarAreas === "function") await sis.apagarAreas(cena, ids);
    else await cena?.deleteEmbeddedDocuments?.(cena?.regions?.size ? "Region" : "MeasuredTemplate", ids);
  } catch (e) {
    console.warn(`${MODULE_ID} | a casca da barreira não saiu junto:`, e);
    return 0;
  }
  return ids.length;
}

/* ------------------------------------------------------------------ */
/*  2. O visual                                                        */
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
  // A animação de quem ergue a barreira: a ação principal (a casca não anima sozinha).
  const origem = await acaoDaArea(area, buscar);
  if (!origem) return false;
  const iPrincipal = principalDaCasca(origem.item, origem.indice);
  const quem = iPrincipal >= 0 ? origem.item.system.actions[iPrincipal] : origem.acao;
  if (!acaoAnimada(quem)) return false;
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
/*  3. A ficha: a casca não ganha botão                                */
/* ------------------------------------------------------------------ */

/**
 * Tira da ficha do personagem o botão das CASCAS (🎲 "↳ Barreira Arcana: a
 * barreira"): ela sobe sozinha com a área de cima, e usada à parte faria uma
 * barreira sem rolagem — que não barra nada. O sistema esconde o que vem em
 * cadeia; a casca não vem (ver o cabeçalho), então quem esconde é aqui.
 * @returns {number} quantos botões saíram
 */
export function esconderCascas(app, html) {
  const El = globalThis.HTMLElement;
  const el = El && app?.element instanceof El ? app.element : (html?.[0] ?? html ?? app?.element);
  const actor = app?.document ?? app?.actor;
  if (!el?.querySelectorAll || !actor?.items) return 0;
  let n = 0;
  for (const btn of Array.from(el.querySelectorAll('[data-action="itemRoll"]'))) {
    const itemId = btn.closest?.("[data-item-id]")?.dataset?.itemId;
    const item = actor.items.get?.(itemId);
    const k = Number(btn.dataset?.actionIndex);
    if (item && Number.isInteger(k) && principalDaCasca(item, k) >= 0) { btn.remove?.(); n++; }
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  Ganchos                                                            */
/* ------------------------------------------------------------------ */

const ehArea = (doc) => !!ligDe(doc);
const CAMPOS_DA_FORMA = ["shapes", "x", "y", "distance", "direction", "angle", "width"];
const mudouAForma = (m) => CAMPOS_DA_FORMA.some((c) => c in (m ?? {})) || !!m?.flags?.[ESCOPO]?.geo;

async function aoCriar(doc, userId) {
  if (!ehArea(doc)) return;
  if (ehBarreira(doc)) await tocarVisual(doc);
  else if (emanacaoDe(doc) && souQuemAge(userId)) await erguerCascas(doc);
}

async function aoAtualizar(doc, mudancas, userId) {
  if (!ehArea(doc)) return;
  // A rolagem congelada chegou na área principal: a casca recebe a mesma.
  const toca = mudancas?.flags?.[ESCOPO]?.emanation && "attackTotal" in mudancas.flags[ESCOPO].emanation;
  if (toca && souQuemAge(userId)) await passarRolagem(doc);
  if (!mudouAForma(mudancas)) return;
  // A principal mudou de lugar ou de forma: a casca vai junto.
  if (!ehBarreira(doc) && souQuemAge(userId)) await moverCascas(doc);
  // A barreira mudou de lugar ou de tamanho (fora da aura que acompanha o token): refaz a cúpula.
  if (ehBarreira(doc) && !ligDe(doc)?.follow) {
    encerrarVisual(doc.id);
    await tocarVisual(doc);
  }
}

async function aoApagar(doc, userId) {
  if (!ehArea(doc)) return;
  encerrarVisual(doc.id);
  if (souQuemAge(userId)) await derrubarCascas(doc);
}

globalThis.Hooks?.once?.("init", () => {
  globalThis.game.settings.register(MODULE_ID, CONFIG_VISUAL, {
    name: "Cúpula das barreiras no mapa",
    hint: "Enquanto uma barreira (a Barreira Arcana, ou qualquer ação marcada como barreira) estiver de pé, "
      + "uma cúpula do JB2A do tamanho da área fica em volta dela — presa ao token quando ela o acompanha. "
      + "Precisa do Sequencer e do JB2A. Na ficha da magia, desligar (●/○) ou remover a animação da ação "
      + "que ergue a barreira também desliga a cúpula dela.",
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
  globalThis.Hooks?.on?.(`create${doc}`, (d, _o, userId) => { aoCriar(d, userId); });
  globalThis.Hooks?.on?.(`update${doc}`, (d, mudancas, _o, userId) => { aoAtualizar(d, mudancas, userId); });
  globalThis.Hooks?.on?.(`delete${doc}`, (d, _o, userId) => { aoApagar(d, userId); });
}
globalThis.Hooks?.on?.("renderActorSheetV2", esconderCascas);
globalThis.Hooks?.on?.("renderActorSheet", esconderCascas);
globalThis.Hooks?.once?.("ready", () => { sincronizarVisuais(); });
globalThis.Hooks?.on?.("canvasReady", () => { if (globalThis.game?.ready) sincronizarVisuais(); });
