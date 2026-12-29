/**
 * LIGEIA — VISUAIS DE ÁREA (Livro do Jogador)
 * ===========================================================================
 * Pedido de 20/12: nenhuma magia criada sem animação, e a animação de uma
 * magia de área precisa ser DA ÁREA — a bola de fogo que voa até o centro da
 * área e explode lá, do tamanho dela; o chão que congela na Área Congelada.
 * O Automated Animations recebe do sistema só os tokens atingidos (não a
 * área), então tocava a explosão em cada alvo — e nada, quando a área não
 * pegava ninguém.
 *
 * As animações automáticas das magias de área levam, junto, o VISUAL DE ÁREA
 * (metaData.area, animacoes.mjs → visualDeArea). Quando o sistema manda o
 * Automated Animations tocar a ação, este arquivo entra antes (o gancho
 * "AutomatedAnimations-WorkflowStart"): acha a área que a ação acabou de pôr
 * no mapa, desenha nela — pelo Sequencer, para todos — e interrompe o
 * Automated Animations. Sem área achada, ele toca a animação de sempre.
 *
 *   círculo posto longe   o projétil do conjurador até o centro e, ao
 *                         chegar, o impacto do tamanho da área (e o chão)
 *   emanação (aura)       o impacto no conjurador, do tamanho da emanação
 *   cone, linha           o cone inteiro; da origem até a ponta
 *
 * A BARREIRA (metaData.cupula): a animação dela é só a cúpula do tamanho da
 * área, que barreiras.mjs desenha enquanto ela durar — então o Automated
 * Animations não toca nada ao conjurar (nem a cada inimigo empurrado).
 *
 * Desligar a animação da ação na ficha (●/○) desliga tudo isto: o sistema
 * nem chama o Automated Animations; a caixa "Sem animação" o interrompe
 * aqui; uma animação puxada do item não tem visual de área (toca a dela).
 */

import { existeNoSequencer, semAnimacao } from "./animacoes.mjs";
import { sonsLigados, psfxPresente } from "./sons.mjs";
import { geometria, emanacaoDe, ligDe, doSistema } from "./barreiras.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const ESCOPO = "ligeia-rpg";

/** Quanto tempo depois de pôr a área no mapa a animação ainda a procura. */
export const JANELA_MS = 20000;

/* ------------------------------------------------------------------ */
/*  As áreas que acabaram de aparecer                                  */
/* ------------------------------------------------------------------ */

/** As áreas criadas há pouco: { id, doc, quando, autor }. */
export const RECENTES = [];
/** As áreas que já ganharam um visual (uma área, um visual). */
const USADAS = new Set();

/** Anota uma área recém-criada (todo cliente anota: a do Mestre também vale). */
export function anotarArea(doc, autor = null, quando = Date.now()) {
  if (!doc || !ligDe(doc)) return;
  RECENTES.push({ id: doc.id, doc, quando, autor });
  while (RECENTES.length && quando - RECENTES[0].quando > 4 * JANELA_MS) RECENTES.shift();
  if (RECENTES.length > 40) RECENTES.splice(0, RECENTES.length - 40);
}

/** A forma da área que cada visual procura. */
const TIPO_DA_FORMA = { circulo: ["circle"], aura: ["circle"], cone: ["cone"], linha: ["ray", "line"] };

/**
 * A área desta animação: a mais recente da forma certa, das que apareceram
 * há pouco (as minhas primeiro). A da magia contínua é a emanação dela — o
 * mesmo item; a da mesma ação (o rótulo) primeiro, e, se nenhuma bate, a de
 * outra ação do item (a cópia da Replicante, o rótulo trocado na ficha); a da
 * instantânea, uma área passageira. A da emanação centrada em quem conjura
 * precisa estar em cima dele.
 *
 * @param {object} spec    o visual de área (metaData.area)
 * @param {object} ctx     { agora, eu, itemUuid, rotulo, origem: {x,y}, gridPx, sis, lista, usadas }
 * @returns {{doc: object, geo: object}|null}
 */
export function acharArea(spec, { agora = Date.now(), eu = null, itemUuid = null, rotulo = null, origem = null,
                                  gridPx = 100, sis = null, lista = RECENTES, usadas = USADAS } = {}) {
  const tipos = TIPO_DA_FORMA[spec?.forma];
  if (!tipos) return null;
  const candidatas = [];
  for (const r of lista) {
    if (agora - r.quando > JANELA_MS || usadas.has(r.id)) continue;
    // O círculo do raio em volta do alvo (raio-em-volta.mjs) só mostra a área: não é de ação nenhuma.
    // A área gêmea da barreira (barreiras.mjs) também não: quem a mostra é a cúpula.
    if (r.doc?.flags?.[MODULE_ID]?.emVolta || r.doc?.flags?.[MODULE_ID]?.daBarreira) continue;
    const lig = ligDe(r.doc) ?? {};
    const ema = emanacaoDe(r.doc);
    let bate = true;
    if (spec.persistente) {
      // A magia contínua: a emanação DELA (o mesmo item; a mesma ação primeiro).
      if (!ema || (itemUuid && ema.itemUuid && ema.itemUuid !== itemUuid)) continue;
      bate = !rotulo || !ema.actionLabel || ema.actionLabel === rotulo;
    } else if (!lig.transient) {
      // A instantânea só põe área passageira (a contínua de outra magia não serve).
      continue;
    }
    const geo = geometria(r.doc, sis);
    if (!geo || !tipos.includes(geo.t) || !(geo.distance > 0)) continue;
    if (spec.forma === "aura" && origem && Math.hypot(geo.x - origem.x, geo.y - origem.y) > gridPx) continue;
    candidatas.push({ r, geo, bate });
  }
  const peso = (c) => (c.r.autor === eu ? 0 : 2) + (c.bate ? 0 : 1);
  candidatas.sort((a, b) => (peso(a) - peso(b)) || (b.r.quando - a.r.quando));
  const achada = candidatas[0];
  return achada ? { doc: achada.r.doc, geo: achada.geo } : null;
}

/* ------------------------------------------------------------------ */
/*  O desenho                                                          */
/* ------------------------------------------------------------------ */

/** O caminho do Sequencer de uma chave do Automated Animations, se existir na mesa. */
function arquivoDe(chave, db) {
  if (!chave) return null;
  const caminho = `autoanimations.${chave}`;
  try { return existeNoSequencer(caminho, db) ? caminho : null; } catch (e) { return null; }
}

/** O centro de um token (o desenho ou o documento). */
function centroDoToken(tk, gridPx) {
  if (!tk) return null;
  if (tk.center && Number.isFinite(tk.center.x)) return { x: tk.center.x, y: tk.center.y };
  const d = tk.document ?? tk;
  if (!Number.isFinite(Number(d?.x))) return null;
  return { x: Number(d.x) + (Number(d.width) || 1) * gridPx / 2, y: Number(d.y) + (Number(d.height) || 1) * gridPx / 2 };
}

/**
 * Monta e toca o visual de uma área (para todos). Devolve o que tocou (para
 * os testes), ou null se nada do visual existe na mesa.
 *
 * @param {object} spec   o visual de área (metaData.area)
 * @param {object} geo    a geometria da área (metros, px e graus)
 * @param {object} ctx    { g, fonte (token), som: {file, volume}|null }
 */
export function tocarArea(spec, geo, { g = globalThis, fonte = null, som = null } = {}) {
  if (typeof g.Sequence !== "function") return null;
  const db = g.Sequencer?.Database;
  const gridPx = Number(g.canvas?.grid?.size) || 100;
  const gridM = Number(g.canvas?.grid?.distance ?? g.canvas?.scene?.grid?.distance) || 1;
  const px = (m) => (m / gridM) * gridPx;
  const casas = (2 * geo.distance) / gridM;
  const origem = centroDoToken(fonte, gridPx);
  const centro = { x: geo.x, y: geo.y };
  const ponta = () => {
    const rad = (Number(geo.direction) || 0) * Math.PI / 180;
    return { x: geo.x + Math.cos(rad) * px(geo.distance), y: geo.y + Math.sin(rad) * px(geo.distance) };
  };
  const tocou = [];
  const seq = new g.Sequence();
  const comSom = () => {
    if (som?.file) { seq.sound().file(som.file).volume(som.volume ?? 0.75); tocou.push(`som:${som.file}`); }
  };
  if (spec.forma === "cone" || spec.forma === "linha") {
    const f = arquivoDe(spec.forma === "cone" ? spec.cone : spec.linha, db);
    if (!f) return null;
    comSom();
    seq.effect().file(f).atLocation(centro).stretchTo(ponta());
    tocou.push(`${spec.forma}:${f}`);
  } else {
    const impacto = arquivoDe(spec.impacto, db);
    const chao = arquivoDe(spec.chao, db);
    if (!impacto && !chao) return null;
    const projetil = spec.forma === "circulo" ? arquivoDe(spec.projetil, db) : null;
    // O projétil só faz sentido com a área longe de quem conjura.
    if (projetil && origem && Math.hypot(centro.x - origem.x, centro.y - origem.y) > gridPx) {
      seq.effect().file(projetil).atLocation(origem).stretchTo(centro).waitUntilFinished(-450);
      tocou.push(`projetil:${projetil}`);
    }
    comSom();
    if (chao) {
      seq.effect().file(chao).atLocation(centro).size(casas, { gridUnits: true }).belowTokens().fadeIn(400).fadeOut(1500);
      tocou.push(`chao:${chao}`);
    }
    if (impacto) {
      seq.effect().file(impacto).atLocation(centro).size(casas, { gridUnits: true }).zIndex(5);
      tocou.push(`impacto:${impacto}`);
    }
  }
  try {
    seq.play()?.catch?.((e) => console.warn(`${MODULE_ID} | o visual de área falhou:`, e));
  } catch (e) {
    console.warn(`${MODULE_ID} | não foi possível tocar o visual de área:`, e);
    return null;
  }
  return { tocou, casas };
}

/* ------------------------------------------------------------------ */
/*  O item de verdade por trás da animação (sistema de 28/12, 17:22)    */
/* ------------------------------------------------------------------ */

/**
 * O _id que o sistema dá ao item temporário da animação de uma ação — a
 * cópia de idDaAnimacaoDaAcao (helpers/integrations.mjs, sistema de 28/12,
 * 17:22), para quando o do sistema não puder ser lido. Estável: o mesmo
 * item, o mesmo rótulo e a mesma animação dão sempre o mesmo id.
 */
export function idDaAnimacaoDaAcao(item, action) {
  const base = `${item?.id || ""}|${action?.label || ""}|${JSON.stringify(action?.aaConfig ?? null)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9 ^ base.length;
  for (let i = 0; i < base.length; i++) {
    const c = base.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  const txt = (h1.toString(36) + h2.toString(36)).replace(/[^a-z0-9]/g, "");
  return `aa${txt}0000000000000000`.slice(0, 16);
}

/** O idDaAnimacaoDaAcao do sistema (lido no "ready"), ou a cópia acima. */
let ID_DA_ACAO = idDaAnimacaoDaAcao;
export function usarIdDoSistema(fn) { ID_DA_ACAO = typeof fn === "function" ? fn : idDaAnimacaoDaAcao; }

/**
 * O sistema de 28/12 (17:22) entrega a animação PRÓPRIA de cada ação ao
 * Automated Animations num item temporário com um _id só dela — a origem de
 * cada animação (numa cadeia, a segunda toca mesmo com a primeira ainda no
 * alvo). O uuid do temporário não é o do item, e a emanação que a ação pôs no
 * mapa guarda o do item. Isto acha o item de verdade (e a ação, quando dá):
 * o do mesmo id na ficha (a animação geral do item mantém o id dele), o item
 * com uma ação cujo id de animação é o do temporário, ou o único item da
 * ficha com o mesmo nome e tipo.
 *
 * @param {object} item o item que o Automated Animations recebeu
 * @param {object} [o]
 * @param {(item: object, acao: object) => string} [o.idDaAcao]
 * @returns {{item: object, acao: object|null}|null}
 */
export function itemDaAnimacao(item, { idDaAcao = ID_DA_ACAO } = {}) {
  if (!item) return null;
  const itens = item.parent?.items ?? null;
  const lista = itens ? Array.from(itens) : [];
  const doId = item.id ? (itens?.get?.(item.id) ?? lista.find((i) => i?.id === item.id)) : null;
  if (doId) return { item: doId, acao: null };
  if (item.id && typeof idDaAcao === "function") {
    for (const it of lista) {
      for (const a of it?.system?.actions ?? []) {
        let id = null;
        try { id = idDaAcao(it, a); } catch (e) { id = null; }
        if (id === item.id) return { item: it, acao: a };
      }
    }
  }
  const mesmos = lista.filter((i) => i && i.name === item.name && i.type === item.type);
  return mesmos.length === 1 ? { item: mesmos[0], acao: null } : null;
}

/** O uuid do item de verdade por trás da animação (ou o do que chegou). */
export const uuidDoItemDaAnimacao = (item) => itemDaAnimacao(item)?.item?.uuid ?? item?.uuid ?? null;

/* ------------------------------------------------------------------ */
/*  O gancho do Automated Animations                                   */
/* ------------------------------------------------------------------ */

/** O módulo do sistema com as áreas (carregado no "ready": o gancho não pode esperar). */
let SIS = null;
export function usarSistema(sis) { SIS = sis; }

/** O som da animação (o do PSFX), se os sons estão ligados. */
function somDaConfig(cfg, g) {
  const s = cfg?.primary?.sound;
  if (!s?.enable || !s.file || !sonsLigados(g) || !psfxPresente(g)) return null;
  return { file: s.file, volume: s.volume };
}

/**
 * Antes de o Automated Animations tocar qualquer animação: o lugar com a
 * caixa "Sem animação" não toca nada. E, numa animação deste módulo: a
 * barreira não toca nada (a cúpula é dela); a magia de área toca o visual de
 * área no lugar da animação em cada alvo.
 * @returns {"fora"|"sem-animacao"|"cupula"|"area"|"sem-area"} o que fez (para os testes)
 */
export function antesDoAutomatedAnimations(dados, cfg, { g = globalThis, agora = Date.now() } = {}) {
  if (!dados) return "fora";
  // A caixa "Sem animação" (pedido de 22/12) cala o lugar inteiro: nem a
  // animação puxada do item nem a padrão — nem o som. A marca vem na
  // configuração que o sistema entregou (a do Automated Animations, ou a do
  // item temporário, quando ele caiu no reconhecimento automático).
  if (semAnimacao(cfg) || semAnimacao(dados.item?.flags?.autoanimations)) {
    dados.stopWorkflow = true;
    return "sem-animacao";
  }
  const meta = cfg?.metaData;
  if (meta?.origem !== MODULE_ID) return "fora";
  if (meta.cupula) {
    dados.stopWorkflow = true;
    return "cupula";
  }
  const spec = meta.area;
  if (!spec) return "fora";
  const gridPx = Number(g.canvas?.grid?.size) || 100;
  const fonte = dados.token ?? null;
  // O item de verdade: a animação de uma ação chega num temporário com outro
  // id (sistema de 28/12, 17:22), e a emanação guarda o uuid do item.
  const achada = acharArea(spec, {
    agora, eu: g.game?.user?.id ?? null, itemUuid: uuidDoItemDaAnimacao(dados.item), rotulo: spec.rotulo ?? null,
    origem: centroDoToken(fonte, gridPx), gridPx, sis: SIS,
  });
  if (!achada) return "sem-area";
  const r = tocarArea(spec, achada.geo, { g, fonte, som: somDaConfig(cfg, g) });
  if (!r) return "sem-area";
  USADAS.add(achada.doc.id);
  dados.stopWorkflow = true;
  return "area";
}

for (const doc of ["Region", "MeasuredTemplate"]) {
  globalThis.Hooks?.on?.(`create${doc}`, (d, _o, userId) => { anotarArea(d, userId); });
}
globalThis.Hooks?.on?.("AutomatedAnimations-WorkflowStart", (dados, cfg) => {
  try { antesDoAutomatedAnimations(dados, cfg); }
  catch (e) { console.warn(`${MODULE_ID} | visual de área:`, e); }
});
globalThis.Hooks?.once?.("ready", async () => {
  usarSistema(await doSistema("helpers/areas.mjs"));
  // O id da animação de cada ação, como o sistema o calcula (sem ele, a cópia daqui).
  usarIdDoSistema((await doSistema("helpers/integrations.mjs"))?.idDaAnimacaoDaAcao);
});
