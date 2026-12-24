// Testes das ARMADILHAS NO MAPA (pedido de 23/12): node tests/armadilhas-mapa.test.mjs
//   - a ação "Colocar no mapa" no equipamento e o ataque sem área até o fim da cena;
//   - o que a área guarda, a forma (círculo, retângulo, um espaço), as casas do token;
//   - o caminho: onde entra, a casa antes e a casa em cima; o movimento cortado;
//   - o papel de quem entra (o lado de quem armou, "Apenas Inimigos", quem já sabe);
//   - as habilidades que somam +1D (sem contar duas vezes a que já está ligada);
//   - o gatilho inteiro num Foundry de mentira: o corte no preMoveToken, a Percepção do Mestre,
//     percebeu (não pisa), não percebeu (o passo e o ataque), quem já sabe, empurrão, teleporte,
//     o que o corte não pegou, a ação contínua no começo do turno, desligada;
//   - desarmar (perto, a ação padrão em combate — sem XP), revelar, ligar, tirar; colocar no mapa
//     (escondida pelo Mestre, à vista pelo jogador, o retângulo); o clique na ficha; a migração da 0.31.0;
//   - a animação do que ela faz, no lugar certo (pedido de 23/12): o plano (o que voa, o que enche a
//     área, a runa, o chão), o som, quem vê, a puxada e o "Sem animação"; a migração da 0.33.0;
//   - o retângulo (pedido de 23/12): largura × comprimento, encaixado na grade (os cantos nos
//     vértices), girado de 90 em 90° (ou livre com o Shift), e a animação de área cobrindo-o;
//   - plantar (pedidos de 24/12): a rolagem depois de escolher o lugar (o atributo de preparar, as
//     habilidades, a dificuldade com a área e as defesas), a falha que a deixa à vista de todos (quem
//     entra para antes, sem rolar; esconder tira isso), a ameaça natural sem rolar; a área pelo raio (no
//     círculo) e a cada 6 m² (no retângulo); a base na de Perceber, o peso das condições e o dano a menos;
//     desarmar contra a mesma de plantar; a migração da 0.49.0 (as fichas e as ações da 0.43.0 à 0.48.0).

globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2: class {} } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]), error: (m) => avisos.push(['error', m]) } };
const mensagens = [];
globalThis.ChatMessage = { getSpeaker: ({ actor } = {}) => ({ alias: actor?.name ?? 'Mestre' }), create: async (d) => { mensagens.push(d); return d; } };
globalThis.CONST = { REGION_VISIBILITY: { LAYER: 0, GAMEMASTER: 1, ALWAYS: 2 }, GRID_SNAPPING_MODES: { CENTER: 1, VERTEX: 2 } };
globalThis.CONFIG = { Token: { movement: { actions: { walk: {}, displace: { teleport: true }, blink: { teleport: true }, ligeiaForced: { measure: false } } } },
  sounds: { dice: 'dados.ogg' } };
const sequencias = [];
const tocadas = [];
globalThis.Sequence = class {
  constructor() { this.efeitos = []; this.sons = []; }
  effect() {
    const e = {};
    const api = { file: (f) => { e.f = f; return api; }, atLocation: (p) => { e.em = p; return api; }, stretchTo: (p) => { e.ate = p; return api; },
      size: (n, o) => { e.casas = n; e.gridUnits = !!o?.gridUnits; return api; }, belowTokens: () => { e.abaixo = true; return api; },
      forUsers: (u) => { e.para = u; return api; }, waitUntilFinished: (ms) => { e.espera = ms; return api; }, scaleToObject: (x) => { e.escala = x; return api; } };
    this.efeitos.push(e);
    return api;
  }
  sound() {
    const s = {};
    const api = { file: (f) => { s.f = f; return api; }, volume: (v) => { s.volume = v; return api; }, delay: (d) => { s.atraso = d; return api; },
      forUsers: (u) => { s.para = u; return api; } };
    this.sons.push(s);
    return api;
  }
  async play() { tocadas.push({ efeitos: this.efeitos, sons: this.sons }); for (const e of this.efeitos) sequencias.push(e.f); }
};
globalThis.Sequencer = { Database: { getEntry: (p) => (String(p).startsWith('autoanimations.') ? [{ dbPath: p }] : null) } };

const MOD = 'ligeia-livro-do-jogador';
const registro = new Map();
globalThis.fromUuid = async (u) => registro.get(u) ?? null;
globalThis.fromUuidSync = (u) => registro.get(u) ?? null;

class Colecao extends Map {
  [Symbol.iterator]() { return this.values(); }
  find(fn) { return [...this.values()].find(fn); }
  some(fn) { return [...this.values()].some(fn); }
}

const gm = { id: 'gm', isGM: true, name: 'Mestre' };
const bia = { id: 'bia', isGM: false, name: 'Bia' };
const teo = { id: 'teo', isGM: false, name: 'Teo' };
const todos = [gm, bia, teo];
const usuarios = Object.assign([...todos], { activeGM: gm, get: (id) => todos.find((u) => u.id === id) });
const cenas = new Map();
const emitidos = [];
globalThis.game = {
  user: gm, users: usuarios, scenes: { get: (id) => cenas.get(id) }, combat: null,
  socket: { emit: (canal, msg) => emitidos.push([canal, msg]), on() {} },
  settings: { get: () => true }, modules: { get: () => null }, packs: new Map(), items: [], actors: [],
};

const T = await import('../esmodules/armadilhas-dados.mjs');
const M = await import('../esmodules/armadilhas-mapa.mjs');
const A = await import('../esmodules/animacoes.mjs');
const mig = await import('../esmodules/migracoes.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const texto = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const esperarTudo = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 0)); await M.enfileirar(() => null); } };

/** Aplica uma atualização "a.b.c": valor num objeto. */
function aplicar(alvo, upd) {
  for (const [k, v] of Object.entries(upd)) {
    const partes = k.split('.');
    let o = alvo;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = v;
  }
}

/* ------------------------------------------------------------------ */
/*  O sistema de mentira                                               */
/* ------------------------------------------------------------------ */

const GS = 100;
const GD = 1.5;
const px = (m) => (m / GD) * GS;
function pontoNaArea(area, p) {
  const g = area.geo;
  if (g.t === 'ray') {
    const r = (g.direction * Math.PI) / 180;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const ao = dx * Math.cos(r) + dy * Math.sin(r);
    if (ao < 0 || ao > px(g.distance) + 0.5) return false;
    return Math.abs(-dx * Math.sin(r) + dy * Math.cos(r)) <= px(g.width) / 2 + 0.5;
  }
  return Math.hypot(p.x - g.x, p.y - g.y) <= px(g.distance) + 0.5;
}
const criadasPeloJogador = [];
const apagadas = [];
const AREAS = {
  areasDaCena: (c) => c?.areas ?? [],
  areaPorId: (c, id) => c?.areas?.find((a) => a.id === id) ?? null,
  pontoNaArea,
  usaRegions: () => true,
  nomeDoDocumento: () => 'Region',
  dadosDeRegion: (tpl) => {
    const { 'ligeia-rpg': lig, ...outras } = tpl.flags;
    return { name: 'Área', color: tpl.fillColor, shapes: [{ type: tpl.t }], visibility: 2,
      flags: { ...outras, 'ligeia-rpg': { ...lig, geo: { t: tpl.t, x: tpl.x, y: tpl.y, distance: tpl.distance, direction: tpl.direction, width: tpl.width } } } };
  },
  criarAreas: async (c, lista) => { criadasPeloJogador.push(...lista); return lista.map((d, i) => ({ id: `J${i}`, ...d })); },
  apagarAreas: async (c, ids) => { apagadas.push(...ids); c.areas = c.areas.filter((a) => !ids.includes(a.id)); },
};
const rolagens = [];
const chamadas = [];
const ataques = [];
const DICE = {
  resolveAttr: (ator, k) => ({ value: ator.system.attributes[k]?.total ?? 0, dice: 0, rollDice: 0, rollBonus: 0 }),
  rerollFor: () => ({ reroll1: 0, reroll6: 0 }),
  critFor: () => ({ critBonus: 0, failBonus: 0 }),
  hasAutoCrit: () => false,
  rollLigeia: async (o) => {
    chamadas.push(o);
    const total = rolagens.length ? rolagens.shift() : 7;
    return { total, roll: { total }, outcome: total >= o.difficulty ? 'success' : 'fail', difficulty: o.difficulty };
  },
  buildRollFlavor: ({ label, result }) => `<div class="flavor">${label} ${result.outcome === 'success' ? 'Sucesso' : 'Falha'} (DC ${result.difficulty})</div>`,
  passesAreaFilter: (c, t, f) => {
    const lado = (a) => (a?.type === 'npc' ? (a.system?.isEnemy ? 'inimigo' : 'aliado') : 'aliado');
    return f === 'allies' ? lado(c) === lado(t) : f === 'enemies' ? lado(c) !== lado(t) : true;
  },
  rollItemAction: async (o) => { ataques.push(o); return { atkRolled: true }; },
};
const NIVEL = { B: 1, A: 2, E: 3 };
const EFFECTS = { effectIsActive: (it, fx) => fx.enabled === true, levelMeets: (a, r) => (NIVEL[a] || 0) >= (NIVEL[r] || 0) };
let economia = false;
let temAcao = true;
const gastos = [];
const ACOES = { actionEconomyOn: () => economia, spendActions: async (ator, tipo) => { gastos.push(tipo); return { ok: temAcao }; } };

class PreviaFalsa {
  constructor(geo) { this.geo = { ...geo }; this.camada = { nome: 'camada' }; PreviaFalsa.ultima = this; }
  desenhar() { this.desenhada = true; return true; }
  mover(x, y) { this.geo.x = x; this.geo.y = y; }
  girar(d) { this.geo.direction = d; }
  destruir() { this.destruida = true; }
}
M.usarSistema({ areas: AREAS, dice: DICE, effects: EFFECTS, acoes: ACOES, previa: { PreviaDeArea: PreviaFalsa } });

/* ------------------------------------------------------------------ */
/*  A cena, os atores, a armadilha                                     */
/* ------------------------------------------------------------------ */

function novaCena(id) {
  const c = {
    id, areas: [], tokens: new Colecao(), criadas: [],
    grid: { size: GS, distance: GD, isGridless: false,
      getSnappedPoint: (p, { mode }) => (mode === 1
        ? { x: Math.floor(p.x / GS) * GS + GS / 2, y: Math.floor(p.y / GS) * GS + GS / 2 }
        : { x: Math.round(p.x / GS) * GS, y: Math.round(p.y / GS) * GS }) },
    async createEmbeddedDocuments(tipo, lista) {
      return lista.map((d, i) => {
        const geo = d.flags?.['ligeia-rpg']?.geo ?? { t: d.t, x: d.x, y: d.y, distance: d.distance, direction: d.direction, width: d.width };
        const doc = { id: `R${c.criadas.length + i}`, documentName: tipo, ...d, geo, async update(u) { aplicar(this, u); } };
        c.criadas.push(doc);
        c.areas.push(doc);
        return doc;
      });
    },
  };
  cenas.set(id, c);
  return c;
}

function novoAtor({ id, nome, tipo = 'personagem', jogador = true, inimigo = false, percepcao = 2, agilidade = 2, mente = 2, itens = [] }) {
  const a = {
    id, uuid: `Actor.${id}`, name: nome, type: tipo, hasPlayerOwner: jogador, isOwner: true,
    system: { isEnemy: inimigo, rollMods: {}, attributes: { percepcao: { total: percepcao }, agilidade: { total: agilidade }, mente: { total: mente } } },
    items: new Colecao(itens.map((it) => [it.id, it])),
    getActiveTokens: () => [],
    testUserPermission: (u) => !!u?.isGM || (jogador && u?.id === 'bia'),
  };
  registro.set(a.uuid, a);
  return a;
}

function novoToken(cena, id, actor, x, y, { w = 1, h = 1 } = {}) {
  const t = {
    id, name: actor.name, x, y, width: w, height: h, elevation: 0, parent: cena, actor, actorId: actor.id,
    movimentos: [], atualizacoes: [],
    getCenterPoint({ x: px0 = t.x, y: py0 = t.y, width = t.width, height = t.height } = {}) { return { x: px0 + (width * GS) / 2, y: py0 + (height * GS) / 2 }; },
    getSnappedPosition({ x: sx, y: sy }) { return { x: Math.round(sx / GS) * GS, y: Math.round(sy / GS) * GS }; },
    async move(wps, opts) {
      const lista = Array.isArray(wps) ? wps : [wps];
      t.movimentos.push({ wps: lista, opts });
      const u = lista.at(-1);
      if (u) { t.x = u.x; t.y = u.y; }
      return true;
    },
    async update(u, o) { t.atualizacoes.push({ u, o }); Object.assign(t, u); },
    testUserPermission: (u) => actor.testUserPermission(u),
  };
  cena.tokens.set(id, t);
  return t;
}

/** Uma área de armadilha já no mapa. */
function novaArea(cena, id, geo, arm) {
  const a = { id, documentName: 'Region', geo: { direction: 0, width: 0, ...geo }, flags: { [MOD]: { armadilha: copia(arm) } },
    visibility: arm.escondida ? 1 : 2, color: M.COR, atualizacoes: [],
    async update(u) { this.atualizacoes.push(u); aplicar(this, u); } };
  cena.areas.push(a);
  return a;
}

const BOCA = { nome: 'Boca de Lobo', tipo: 'mecanica', desafio: 1, dano: 'perfuracao', efeitos: [{ id: 'agarrado', anula: 'forca' }],
  descricao: 'Dois arcos de metal dentados.', perceberExtras: [{ texto: 'A mola rangendo sob as folhas.', cd: 11 }] };
const dadosBoca = T.itemDaArmadilha(BOCA);
A.animarItem(dadosBoca, { existe: A.chaveSegura });
const covil = novoAtor({ id: 'covil', nome: 'Covil', tipo: 'npc', jogador: false, inimigo: true });
const itemBoca = { id: 'boca', uuid: 'Actor.covil.Item.boca', name: dadosBoca.name, type: 'equipamento', flags: dadosBoca.flags, system: dadosBoca.system,
  parent: covil, actor: covil };
covil.items.set('boca', itemBoca);
registro.set(itemBoca.uuid, itemBoca);
const armBoca = M.dadosDaArmadilhaNoMapa(dadosBoca.flags[MOD].armadilha, { itemUuid: itemBoca.uuid, donoUuid: covil.uuid, autor: 'gm', escondida: true, doMestre: true });

/** Um andar de lado, do canto (0,0) até (x,0). */
const andar = (x0, x1, acao = 'walk', y = 0) => ({ origin: { x: x0, y, elevation: 0, width: 1, height: 1 }, method: 'dragging',
  passed: { waypoints: [{ x: x1, y, elevation: 0, action: acao, snapped: true, explicit: true, checkpoint: false }] }, pending: { waypoints: [] } });

/* ------------------------------------------------------------------ */

console.log('1) O equipamento: Colocar no mapa e o ataque de uma vez só');
{
  const acoes = dadosBoca.system.actions;
  const ult = acoes.at(-1);
  ok(acoes.length === 4 && T.ehAcaoDeColocar(ult)
     && ult.label === 'Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)'
     && !ult.canRoll && ult.targetMode === 'none' && ult.actionCost === 'none' && !ult.aaConfig,
     'a Boca de Lobo ganha "Colocar no mapa (um espaço...)" no fim da lista — sem rolagem do sistema (quem rola para plantar é o módulo), sem ação, sem animação');
  const lancas = T.itemDaArmadilha({ nome: 'Lanças', tipo: 'mecanica', desafio: 4, dano: 'perfuracao', frequencia: 'continua', alcance: 'area', tamanho: '3' });
  const atq = lancas.system.actions[0];
  ok(T.ehAtaqueDaArmadilha(atq) && atq.targetMode === 'area' && !atq.persistArea && /— a cada rodada$/.test(atq.label)
     && lancas.system.actions.at(-1).label === 'Colocar no mapa (3m de raio; plantar: Agilidade contra 11 — na falha, à vista de todos; quem entra rola Percepção contra 9)',
     'a contínua em área: o ataque é uma rolagem só; a área que fica é a do Colocar no mapa (3m de raio: plantar 10 + 1, perceber 10 − 1)');
  const pend = T.itemDaArmadilha({ nome: 'Pêndulos', tipo: 'mecanica', desafio: 15, dano: 'corte', alcance: 'area', forma: 'linha', tamanho: '9', largura: '1,5' });
  ok(pend.system.actions.at(-1).label === 'Colocar no mapa (retângulo de 1,5m × 9m; plantar: Agilidade contra 17 — na falha, à vista de todos; quem entra rola Percepção contra 13)',
     '…o retângulo diz o tamanho dele (largura × comprimento; a "linha" de antes vira retângulo) — 13,5 m², dois de 6 m²: plantar 15 + 2, perceber 15 − 2');
}

console.log('2) O que fica no mapa: a armadilha, a forma, as casas do token');
{
  const a = armBoca;
  ok(a.nome === 'Boca de Lobo' && a.perceber === 9 && a.desarmar === 10 && a.atributos.join() === 'agilidade' && !('desafioXP' in a)
     && a.mecanismo === 'mandibulas' && a.dano === 'perfuracao'
     && a.frequencia === 'unica' && a.extras.length === 1 && a.extras[0].cd === 11 && a.escondida && a.doMestre && !a.desligada
     && a.percebeu.length === 0 && a.pegos.length === 0 && a.itemUuid === itemBoca.uuid && a.donoUuid === covil.uuid,
     'a área guarda Perceber 9, Desarmar 10 (Agilidade — a mesma de plantar, 02:43), o que ela faz (as mandíbulas), o que mais se percebe, de quem é — e quem já sabe dela (ninguém); sem XP');
  ok(a.plantar === 10 && !a.aVistaDeTodos, '…a dificuldade com que é plantada (9, +1 do Agarrado), e não está à vista de todos');
  const nat = M.dadosDaArmadilhaNoMapa({ nome: 'Musgo', tipo: 'natural', desafio: 7 });
  ok(nat.atributos.join() === 'agilidade,mente' && nat.perceber === 11 && nat.plantar === null && nat.desarmar === 11,
     'a ameaça natural se desarma com Agilidade ou Mente, contra a da tabela (11) — ninguém a planta');
  const ruim = M.dadosDaArmadilhaNoMapa({ ...BOCA, alcance: 'area', tamanho: '3' }, { escondida: true, doMestre: true, aVistaDeTodos: true });
  ok(ruim.aVistaDeTodos && !ruim.escondida && ruim.perceber === 8 && ruim.plantar === 11,
     'plantada mal: à vista de todos (nunca escondida); a de 3m de raio guarda Perceber 9 − 1 e Plantar 9 + 1 + 1 (o Agarrado)');
  const f1 = M.formaDaArmadilha(BOCA, 1.5);
  const f2 = M.formaDaArmadilha({ ...BOCA, alcance: 'area', tamanho: '3' });
  const f3 = M.formaDaArmadilha({ ...BOCA, alcance: 'area', forma: 'linha', tamanho: '9', largura: '1,5' });
  ok(f1.t === 'circle' && f1.distance === 0.75 && f1.umEspaco && f2.t === 'circle' && f2.distance === 3
     && f3.t === 'ray' && f3.distance === 9 && f3.width === 1.5 && f3.retangulo,
     'a forma: um espaço (meia casa de raio), o círculo da área, o retângulo (a linha do sistema: comprimento e largura)');
  const c1 = M.celulasDoToken({ x: 50, y: 50 }, 1, 1, 100);
  const c2 = M.celulasDoToken({ x: 100, y: 100 }, 2, 2, 100);
  ok(c1.length === 1 && c1[0].x === 50 && c2.length === 4 && c2.some((p) => p.x === 50 && p.y === 50) && c2.some((p) => p.x === 150 && p.y === 150),
     'as casas do token: a dele, ou as quatro do grande');
}

console.log('3) O caminho: onde entra, a casa antes e a casa em cima');
{
  const amostras = M.amostrarCaminho([{ x: 50, y: 50 }, { x: 550, y: 50 }], 25);
  ok(amostras.length === 21 && amostras[0].seg === 0 && amostras.at(-1).seg === 1 && amostras.at(-1).x === 550, 'o caminho em pedaços de um quarto de casa');
  const area = { geo: { t: 'circle', x: 350, y: 50, distance: 0.75 } };
  const dentro = (a, p) => pontoNaArea(a, p);
  const achado = M.acharEntrada(amostras, [area], dentro);
  ok(achado?.area === area && amostras[achado.k].x === 300, 'entra na armadilha na casa dela');
  const encaixar = (c) => ({ x: Math.round((c.x - 50) / 100) * 100 + 50, y: Math.round((c.y - 50) / 100) * 100 + 50 });
  const { antes, entrada } = M.paradasDaEntrada(amostras, achado.k, area, dentro, encaixar);
  ok(antes.x === 250 && antes.seg === 1 && entrada.x === 350, 'para ANTES na casa vizinha; a casa EM CIMA é a dela');
  ok(M.acharEntrada(M.amostrarCaminho([{ x: 350, y: 50 }, { x: 550, y: 50 }]), [area], dentro) === null, 'quem já começa dentro e sai não "entra"');
  ok(M.acharEntrada(M.amostrarCaminho([{ x: 50, y: 150 }, { x: 550, y: 150 }]), [area], dentro) === null, 'passar na fileira de baixo não pisa');
  const longe = { geo: { t: 'circle', x: 550, y: 50, distance: 0.75 } };
  ok(M.acharEntrada(amostras, [longe, area], dentro).area === area, 'duas no caminho: vale a primeira');
  const wps = [{ x: 200, y: 0, action: 'walk', elevation: 0, intermediate: true }, { x: 500, y: 0, action: 'walk', elevation: 0 }];
  const cortado = M.waypointsAte(wps, { x: 300, y: 0, seg: 2 }, { x: 0, y: 0 });
  ok(cortado.length === 2 && cortado[0].x === 200 && cortado[1].x === 300 && cortado[1].action === 'walk' && !('intermediate' in cortado[0]),
     'o movimento cortado: os pontos até lá (só os campos que o Foundry aceita)');
  ok(M.waypointsAte(wps, { x: 0, y: 0, seg: 0 }, { x: 0, y: 0 }).length === 0, 'armadilha na primeira casa: nem sai do lugar');
}

console.log('4) Quem entra: o lado de quem armou, "Apenas Inimigos", quem já sabe');
{
  const P = M.papelNaArmadilha;
  const arm = { tipo: 'mecanica', doMestre: true, percebeu: ['Actor.rui'], pegos: ['Actor.ana'] };
  ok(P(arm, 'Actor.x', { ehDono: true }) === 'lado' && P(arm, 'Actor.gob', { ehAliado: true }) === 'lado',
     'quem armou e os aliados dele passam sem disparar (sabem onde pisar)');
  ok(P(arm, 'Actor.lia', { ehAliado: true, deJogador: true }) === 'estranho',
     'na armadilha do Mestre, personagem de jogador nunca é do lado dela (mesmo com a ficha do dono sem "Inimigo")');
  ok(P({ ...arm, doMestre: false }, 'Actor.lia', { ehAliado: true, deJogador: true }) === 'lado', '…na do jogador, o grupo dele passa');
  ok(P({ ...arm, soInimigos: true }, 'Actor.gob', { ehAliado: true }) === 'imune', 'a mágica "Apenas Inimigos": o lado de quem armou é imune');
  ok(P({ ...arm, tipo: 'natural' }, 'Actor.gob', { ehAliado: true }) === 'estranho', 'a ameaça natural não tem lado');
  ok(P(arm, 'Actor.rui') === 'conhece' && P(arm, 'Actor.ana') === 'conhece' && P(arm, 'Actor.zed') === 'estranho', 'quem percebeu ou foi pego já sabe; os outros rolam');
  ok(P(arm, 'Actor.zed', { deJogador: true, visivel: true }) === 'conhece' && P(arm, 'Actor.orc', { visivel: true }) === 'estranho',
     'à vista dos jogadores (revelada), os personagens deles a conhecem; um NPC de fora ainda rola');
  const mal = { ...arm, aVistaDeTodos: true };
  ok(P(mal, 'Actor.orc', { visivel: true }) === 'conhece' && P(mal, 'Actor.zed', { deJogador: true }) === 'conhece'
     && P(mal, 'Actor.gob', { ehAliado: true }) === 'lado' && P({ ...mal, soInimigos: true }, 'Actor.gob', { ehAliado: true }) === 'imune',
     'plantada mal (24/12): à vista de todos — o NPC de fora e o personagem a conhecem (param antes, sem rolar); o lado de quem armou segue passando');
  const l = M.comCriatura(arm, 'Actor.zed', 'pego');
  ok(l.pegos.join() === 'Actor.ana,Actor.zed' && l.percebeu.join() === 'Actor.rui' && arm.pegos.length === 1, 'anotar quem foi pego (sem mexer na lista de antes)');
}

console.log('5) As habilidades: +1D cada (a ligada na ficha já está na conta)');
{
  const hab = (name, level, effects = []) => ({ type: 'habilidade', name, system: { level, effects } });
  const itens = [hab('Lidar com Armadilhas', 'B', [{ type: 'rollDice', target: 'mente', enabled: false }]),
    hab('Alerta', 'B', [{ type: 'rollDice', target: 'percepcao', level: 'A', enabled: false }]),
    hab('Explorador [Subterrâneos]', 'B', [{ type: 'rollDice', target: 'all', enabled: true }]),
    hab('Ofícios', 'B'), hab('Explorador [Florestas]', 'A')];
  const opts = { ativo: EFFECTS.effectIsActive, nivelAlcanca: EFFECTS.levelMeets };
  const per = M.periciasQueValem(itens, T.PERICIAS.mecanica.perceber, 'percepcao', opts);
  ok(per.length === 2 && per[0].nome === 'Lidar com Armadilhas' && !per[0].jaConta && per[1].nome === 'Explorador [Subterrâneos]' && per[1].jaConta,
     'perceber (mecânica): Lidar com Armadilhas soma; Alerta só no Avançado; o Explorador ligado já está na conta');
  itens[1].system.level = 'A';
  ok(M.periciasQueValem(itens, T.PERICIAS.mecanica.perceber, 'percepcao', opts).some((p) => p.nome === 'Alerta (A)' && !p.jaConta), '…com Alerta no Avançado, ele soma');
  const des = M.periciasQueValem(itens, T.PERICIAS.natural.desarmar, 'agilidade', opts).map((p) => p.nome);
  ok(des.join() === 'Lidar com Armadilhas,Explorador [Subterrâneos]', 'desarmar a ameaça natural: qualquer Explorador (o primeiro da ficha)');
  ok(M.periciasQueValem(itens, T.PERICIAS.mecanica.desarmar, 'agilidade', opts).map((p) => p.nome).join() === 'Lidar com Armadilhas,Ofícios,Explorador [Subterrâneos]',
     'desarmar a mecânica: Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos]');
}

console.log('6) O ataque do gatilho, os cartões');
{
  const atq = dadosBoca.system.actions[0];
  const c = M.acaoDoGatilho({ ...atq, costMp: '3', actionCost: 'standard', macroUuid: 'Macro.x', variableCost: { enabled: true } });
  ok(c.targetMode === 'target' && c.autoTrigger && c.skipRollDialog && c.actionCost === 'none' && c.costMp === '0' && c.macroUuid === ''
     && !c.variableCost.enabled && !c.persistArea && c.range === '0' && c.damage === atq.damage && c.appliesEffects.length === 1 && atq.targetMode === 'target',
     'a cópia: só em quem pisou, sem custo nem ação nem caixa — o dano e os efeitos da armadilha (a original não muda)');
  ok(M.extrasAlcancados(armBoca, 10).length === 0 && M.extrasAlcancados(armBoca, 11)[0].texto === 'A mola rangendo sob as folhas.', 'o que mais se percebe com 11');
  const html = M.cartao({ titulo: 'X', linhas: ['a'], botoes: M.botoesDeDesarmar(armBoca, 'C', 'A1') });
  ok(/data-ligeia-armadilha="desarmar" data-cena="C" data-area="A1" data-attr="agilidade"/.test(html) && /Desarmar \(Agilidade, 10\)/.test(html),
     'o botão de desarmar leva a cena, a armadilha e o atributo');
  ok(M.resumoParaOMestre(armBoca) === 'Perceber Normal - 9 · Desarmar Normal - 10 (Agilidade) · ação única · Desafio 1', 'o resumo para o Mestre (sem XP)');
  const calada = M.acaoDoGatilho(atq, { calar: true });
  ok(calada.aaEnabled === true && calada.aaConfig.isEnabled === false && A.ehSilencio(calada.aaConfig) && calada.animEnabled === false
     && c.aaConfig.metaData.chave === atq.aaConfig.metaData.chave,
     'calada: o silêncio (e não ●/○ desligado, que faria o sistema cair na animação geral do item); sem calar, a animação fica');
}

/* ------------------------------------------------------------------ */
const C1 = novaCena('C1');
const lia = novoAtor({ id: 'lia', nome: 'Lia', percepcao: 2 });
const rui = novoAtor({ id: 'rui', nome: 'Rui', percepcao: 3 });
const gob = novoAtor({ id: 'gob', nome: 'Goblin', tipo: 'npc', jogador: false, inimigo: true });
const AREA1 = novaArea(C1, 'A1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);

console.log('7) Não percebeu: para antes, o Mestre rola, o passo para cima dela e o ataque');
{
  const t = novoToken(C1, 'tLia', lia, 0, 0);
  rolagens.push(5);
  const r = M.aoPlanejarMovimento(t, andar(0, 500), {});
  ok(r === false, 'o movimento que entra na armadilha é recusado (o Foundry não deixa mudar o caminho)');
  await esperarTudo();
  const [corte, passo] = t.movimentos;
  ok(corte?.wps.length === 1 && corte.wps[0].x === 200 && corte.wps[0].y === 0 && corte.wps[0].action === 'walk' && corte.opts[M.MARCA] === 'parada'
     && corte.opts.method === 'dragging', 'refeito até a casa ANTES da armadilha (andando, como ela andava)');
  ok(chamadas.length === 1 && chamadas[0].difficulty === 9 && chamadas[0].attribute === 2 && chamadas[0].improvement === 0,
     'o Mestre rola a Percepção de Lia contra 9 (sem habilidades)');
  ok(passo?.wps[0].x === 300 && passo.wps[0].action === 'ligeiaForced' && passo.opts[M.MARCA] === 'passo' && passo.opts.ligeiaForced,
     'não percebeu: o passo para cima dela (sem gastar deslocamento)');
  const arm = M.armadilhaDe(AREA1);
  ok(arm.pegos.includes(lia.uuid) && !arm.escondida && AREA1.visibility === 2, 'Lia foi pega; a armadilha aparece para os jogadores');
  const m = mensagens.find((x) => /pisou nela/.test(texto(x.flavor)));
  ok(m && /Percepção — Boca de Lobo Falha/.test(texto(m.flavor)) && !m.whisper && m.rolls.length === 1 && /data-ligeia-armadilha="desarmar"/.test(m.flavor),
     'o cartão da rolagem: "não percebeu a armadilha e pisou nela!", à vista, com o botão de desarmar');
  const [atq] = ataques;
  ok(ataques.length === 1 && atq.actor === covil && atq.item === itemBoca && atq.overrideTargets[0] === lia && atq.action.autoTrigger
     && atq.action.targetMode === 'target' && atq.action.damage === '3' && atq.hidden === false,
     'o ataque da armadilha (o do equipamento, Perfuração +3 e Agarrado) só em Lia, à vista');
  ok(atq.action.aaConfig?.isEnabled === false && A.ehSilencio(atq.action.aaConfig), 'o sistema rola calado: a animação quem toca é o módulo');
  const ult = tocadas.at(-1);
  ok(sequencias.at(-1) === 'autoanimations.static.creature.bite.01.red' && ult.efeitos.length === 1 && ult.efeitos[0].em.x === 350 && ult.efeitos[0].em.y === 50
     && ult.efeitos[0].casas === 1.5 && ult.efeitos[0].gridUnits && !ult.efeitos[0].para,
     'as mandíbulas fecham em Lia, na casa da armadilha (350, 50), à vista de todos');
}

console.log('8) Percebeu: não pisa, e a armadilha aparece');
{
  AREA1.flags[MOD].armadilha.escondida = true;
  AREA1.visibility = 1;
  const t = novoToken(C1, 'tRui', rui, 0, 100);
  // Rui anda pela fileira de baixo e sobe na casa da armadilha.
  const mov = { origin: { x: 0, y: 100 }, method: 'dragging', passed: { waypoints: [{ x: 300, y: 100, action: 'walk' }, { x: 300, y: 0, action: 'walk' }, { x: 500, y: 0, action: 'walk' }] } };
  rolagens.push(12);
  const n = ataques.length;
  ok(M.aoPlanejarMovimento(t, mov, {}) === false, 'recusado');
  await esperarTudo();
  ok(t.movimentos.length === 1 && t.movimentos[0].wps.length === 1 && t.movimentos[0].wps[0].x === 300 && t.movimentos[0].wps[0].y === 100,
     'parou na casa antes (debaixo da armadilha) — e não deu passo nenhum');
  const arm = M.armadilhaDe(AREA1);
  ok(arm.percebeu.includes(rui.uuid) && !arm.escondida && AREA1.visibility === 2 && ataques.length === n, 'percebeu: anotado, revelada, sem ataque');
  const m = mensagens.at(-1);
  ok(/Rui percebeu a armadilha e não pisou nela/.test(texto(m.flavor)) && /Com 11: A mola rangendo/.test(texto(m.flavor)) && /data-ligeia-armadilha="desarmar"/.test(m.flavor),
     'o cartão: percebeu e não pisou; o que mais se percebe com 12 (a mola, com 11); o botão de desarmar');

  // Quem já sabe para antes, sem rolar.
  const antes = chamadas.length;
  t.x = 0; t.y = 0; t.movimentos.length = 0;
  ok(M.aoPlanejarMovimento(t, andar(0, 500), {}) === false, 'Rui de novo: recusado');
  await esperarTudo();
  ok(chamadas.length === antes && t.movimentos[0].wps[0].x === 200 && avisos.at(-1)[0] === 'info'
     && /Rui: para antes de Boca de Lobo — já sabe que ela está ali/.test(avisos.at(-1)[1]),
     'quem já sabe para antes sem rolar — sem precisar do Mestre (o aviso aparece para quem moveu)');
  // Revelada aos jogadores, os personagens deles a conhecem (veem no mapa).
  const ivo = novoAtor({ id: 'ivo', nome: 'Ivo' });
  const ti = novoToken(C1, 'tIvo', ivo, 0, 0);
  const antes2 = chamadas.length;
  ok(M.aoPlanejarMovimento(ti, andar(0, 500), {}) === false && /Ivo: para antes/.test(avisos.at(-1)[1]),
     'revelada: um personagem de jogador que nunca a viu também para antes (ela está no mapa)');
  await esperarTudo();
  ok(chamadas.length === antes2 && ti.movimentos[0].wps[0].x === 200, '…sem rolar');
}

console.log('9) O lado de quem armou, "Apenas Inimigos", desligada, sem Mestre');
{
  const tg = novoToken(C1, 'tGob', gob, 0, 0);
  ok(M.aoPlanejarMovimento(tg, andar(0, 500), {}) === undefined, 'o goblin (do lado do Covil) passa sem disparar');
  const neutro = novoAtor({ id: 'neutro', nome: 'Armadilhas', tipo: 'npc', jogador: false, inimigo: false });
  const armN = { ...copia(armBoca), donoUuid: neutro.uuid };
  const C2 = novaCena('C2');
  novaArea(C2, 'B1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armN);
  const zed = novoAtor({ id: 'zed', nome: 'Zed' });
  const tz = novoToken(C2, 'tZed', zed, 0, 0);
  rolagens.push(12);
  ok(M.aoPlanejarMovimento(tz, andar(0, 500), {}) === false, 'a armadilha do Mestre numa ficha sem "Inimigo" ainda pega o personagem de jogador');
  await esperarTudo();
  const C3 = novaCena('C3');
  const mag = M.dadosDaArmadilhaNoMapa({ nome: 'Runa', tipo: 'magica', desafio: 5, dano: 'fogo', alcance: 'area', tamanho: '1.5', soInimigos: true },
    { itemUuid: itemBoca.uuid, donoUuid: covil.uuid, escondida: true, doMestre: true });
  const AR = novaArea(C3, 'R1', { t: 'circle', x: 350, y: 50, distance: 1.5 }, mag);
  const tg3 = novoToken(C3, 'tGob3', gob, 0, 0);
  ok(M.aoPlanejarMovimento(tg3, andar(0, 500), {}) === undefined
     && await M.resolverEntrada({ cena: 'C3', area: 'R1', token: 'tGob3', modo: 'forcado' }) === 'imune',
     '"Apenas Inimigos": o lado de quem armou nem empurrado dispara');
  await M.ligarArea(AR, false);
  const tl3 = novoToken(C3, 'tLia3', lia, 0, 0);
  ok(M.armadilhaDe(AR).desligada && AR.color === M.COR_DESLIGADA && M.aoPlanejarMovimento(tl3, andar(0, 500), {}) === undefined,
     'desligada (e cinza): ninguém a dispara');
  await M.ligarArea(AR, true);
  ok(!M.armadilhaDe(AR).desligada && AR.color === M.COR, '…ligada de novo');
  usuarios.activeGM = null;
  ok(M.aoPlanejarMovimento(tl3, andar(0, 500), {}) === undefined, 'sem Mestre na mesa, as armadilhas não agem');
  usuarios.activeGM = gm;
  ok(M.aoPlanejarMovimento(tl3, { ...andar(0, 500, 'ligeiaForced') }, { ligeiaForced: true }) === undefined
     && M.aoPlanejarMovimento(tl3, andar(0, 500, 'displace'), {}) === undefined && M.aoPlanejarMovimento(tl3, andar(0, 500), { [M.MARCA]: 'passo' }) === undefined,
     'empurrão, teleporte e os movimentos do próprio módulo não são cortados');
}

console.log('10) Empurrado, teleportado, o que o corte não pegou, a ação contínua');
{
  const C4 = novaCena('C4');
  const ana = novoAtor({ id: 'ana', nome: 'Ana' });
  const AR = novaArea(C4, 'E1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  const ta = novoToken(C4, 'tAna', ana, 0, 0);
  let n = ataques.length;
  M.aoMoverToken(ta, { ...andar(0, 400, 'ligeiaForced'), method: 'api' }, { ligeiaForced: true }, gm);
  await esperarTudo();
  ok(ataques.length === n + 1 && ataques.at(-1).overrideTargets[0] === ana && M.armadilhaDe(AR).pegos.includes(ana.uuid)
     && /foi parar em cima da armadilha/.test(texto(mensagens.find((x) => /Ana/.test(texto(x.content)) && /parar/.test(texto(x.content)))?.content)),
     'empurrada por cima: o ataque, sem rolar Percepção (não dá para evitar)');
  const C5 = novaCena('C5');
  novaArea(C5, 'E2', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  const tr = novoToken(C5, 'tRui5', rui, 0, 0);
  n = ataques.length;
  M.aoMoverToken(tr, { origin: { x: 0, y: 0 }, destination: { x: 300, y: 0 }, passed: { waypoints: [{ x: 300, y: 0, action: 'displace' }] }, method: 'api' }, {}, gm);
  await esperarTudo();
  ok(ataques.length === n + 1 && ataques.at(-1).overrideTargets[0] === rui, 'teleportado para dentro: o ataque');
  // Andando, sem o corte (ex.: logo ao abrir o mundo): o Mestre acerta a posição.
  const C6 = novaCena('C6');
  const E3 = novaArea(C6, 'E3', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  const bo = novoAtor({ id: 'bo', nome: 'Bo' });
  const tb = novoToken(C6, 'tBo', bo, 500, 0);
  rolagens.push(15);
  M.aoMoverToken(tb, andar(0, 500), {}, gm);
  await esperarTudo();
  ok(tb.movimentos[0]?.wps[0].x === 200 && tb.movimentos[0].wps[0].action === 'displace', 'percebeu, mas o token já tinha passado: volta para antes dela');
  ok(E3.visibility === 2, '…e ela aparece para os jogadores');
  await M.revelarArea(E3, false);
  const cai = novoAtor({ id: 'cai', nome: 'Cai' });
  const tc = novoToken(C6, 'tCai', cai, 500, 0);
  rolagens.push(2);
  n = ataques.length;
  M.aoMoverToken(tc, andar(0, 500), {}, gm);
  await esperarTudo();
  ok(tc.movimentos[0]?.wps[0].x === 300 && tc.movimentos[0].wps[0].action === 'displace' && ataques.length === n + 1,
     'não percebeu e passou: volta para cima dela e sofre o ataque');
  ok(M.aoMoverToken(tc, andar(0, 500), {}, bia) === undefined && (game.user = bia, M.aoMoverToken(tc, andar(0, 500), {}, bia), game.user = gm, true)
     && ataques.length === n + 1, 'só o cliente do Mestre resolve');

  // A ação contínua: quem foi pego e continua dentro é atacado no começo do turno.
  const C7 = novaCena('C7');
  const cont = M.dadosDaArmadilhaNoMapa({ nome: 'Lanças', tipo: 'mecanica', desafio: 4, dano: 'perfuracao', frequencia: 'continua', alcance: 'area', tamanho: '3' },
    { itemUuid: itemBoca.uuid, donoUuid: covil.uuid });
  cont.pegos = [lia.uuid];
  novaArea(C7, 'L1', { t: 'circle', x: 350, y: 50, distance: 3 }, cont);
  const tl = novoToken(C7, 'tLia7', lia, 300, 0);
  const tr7 = novoToken(C7, 'tRui7', rui, 300, 100);
  n = ataques.length;
  ok(M.aoMudarTurno({ combatant: { token: tl } }, { turn: 1 }, {}, 'gm') === 1 && M.aoMudarTurno({ combatant: { token: tr7 } }, { turn: 2 }, {}, 'gm') === 0
     && M.aoMudarTurno({ combatant: { token: tl } }, { hp: 1 }, {}, 'gm') === 0, 'no turno de Lia (pega e dentro) ela é atacada; Rui (que não foi pego) não');
  await esperarTudo();
  ok(ataques.length === n + 1 && ataques.at(-1).overrideTargets[0] === lia, '…o ataque da armadilha de novo');
  tl.x = 900;
  ok(M.aoMudarTurno({ combatant: { token: tl } }, { turn: 1 }, {}, 'gm') === 0, 'fora dela, nada');
  const unica = novaCena('C8');
  novaArea(unica, 'U1', { t: 'circle', x: 350, y: 50, distance: 3 }, { ...copia(armBoca), pegos: [lia.uuid] });
  ok(M.aoMudarTurno({ combatant: { token: novoToken(unica, 'tl8', lia, 300, 0) } }, { turn: 1 }, {}, 'gm') === 0, 'na ação única, o turno não ataca');
}

console.log('11) Desarmar: perto, a rolagem com as habilidades, a ação em combate (sem XP)');
{
  const C9 = novaCena('C9');
  const AR = novaArea(C9, 'D1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, { ...copia(armBoca), escondida: false });
  const hab = (name) => ({ id: name, type: 'habilidade', name, system: { level: 'B', effects: [] } });
  const ladra = novoAtor({ id: 'ladra', nome: 'Nix', agilidade: 3, itens: [hab('Lidar com Armadilhas'), hab('Ofícios')] });
  const tn = novoToken(C9, 'tNix', ladra, 0, 0);
  globalThis.canvas = { scene: C9, tokens: { controlled: [{ document: tn }] }, grid: C9.grid };
  await M.pedirDesarme('C9', 'D1', 'agilidade');
  ok(avisos.at(-1)[0] === 'warn' && /perto da armadilha/.test(avisos.at(-1)[1]), 'longe: avisa (precisa estar numa casa vizinha)');
  tn.x = 200;
  rolagens.push(4);
  await M.pedirDesarme('C9', 'D1', 'agilidade');
  await esperarTudo();
  const ch = chamadas.at(-1);
  ok(ch.difficulty === 10 && ch.attribute === 3 && ch.improvement === 2 && C9.areas.length === 1 && /não conseguiu desarmar/.test(texto(mensagens.at(-1).flavor)),
     'falhou: Agilidade 3 + 2D (Lidar com Armadilhas, Ofícios) contra 10 (a mesma de plantar) — a armadilha fica');
  rolagens.push(11);
  await M.pedirDesarme('C9', 'D1', 'agilidade');
  await esperarTudo();
  ok(C9.areas.length === 0 && apagadas.includes('D1') && /desarmou a armadilha/.test(texto(mensagens.at(-1).flavor))
     && !/XP/.test(mensagens.at(-1).flavor), 'desarmou: sai do mapa (o cartão não fala de XP)');
  const AR2 = novaArea(C9, 'D2', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  economia = true; temAcao = false;
  game.combat = { started: true, combatants: new Colecao([['c1', { actor: ladra }]]) };
  ok(await M.desarmar({ cena: 'C9', area: 'D2', token: 'tNix', attr: 'agilidade' }) === 'sem-acao' && gastos.at(-1) === 'standard' && C9.areas.includes(AR2),
     'em combate, com a economia de ações: desarmar é a ação padrão (sem ela, não rola)');
  economia = false; temAcao = true; game.combat = null;
  ok(await M.desarmar({ cena: 'C9', area: 'D2', token: 'tNix', attr: 'agilidade', de: 'teo' }) === null, 'pedido de quem não é dono do token: ignorado');
  globalThis.canvas = { scene: C9, tokens: { controlled: [] }, grid: C9.grid };
  await M.pedirDesarme('C9', 'D2', 'agilidade');
  ok(/Selecione o seu token/.test(avisos.at(-1)[1]), 'sem token selecionado (nem personagem): avisa');
  void AR;
}

console.log('12) Os botões do Mestre: revelar, ligar, tirar; o socket');
{
  const C10 = novaCena('C10');
  const AR = novaArea(C10, 'G1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  const dados = { cena: 'C10', area: 'G1' };
  ok(await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'revelar', ...dados } }) === 'revelada' && AR.visibility === 2 && !M.armadilhaDe(AR).escondida
     && /agora aparece no mapa/.test(texto(mensagens.at(-1).content)) && !mensagens.at(-1).whisper, 'revelar: aparece para os jogadores, com um cartão à vista');
  ok(await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'revelar', ...dados } }) === 'escondida' && AR.visibility === 1, '…e esconder de novo');
  ok(await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'ligar', ...dados } }) === 'desligada' && M.armadilhaDe(AR).desligada, 'desligar');
  game.user = bia;
  await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'ligar', ...dados } });
  ok(/Só o Mestre/.test(avisos.at(-1)[1]) && M.armadilhaDe(AR).desligada, 'o jogador não mexe nisto');
  emitidos.length = 0;
  await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'tirar', ...dados } });
  ok(emitidos.length === 1 && emitidos[0][0] === `module.${MOD}` && emitidos[0][1].tipo === 'tirar' && emitidos[0][1].para === 'gm' && emitidos[0][1].de === 'bia',
     'tirar, do jogador: vai pelo socket para o Mestre');
  game.user = gm;
  ok(M.receber({ ...emitidos[0][1], para: 'outro' }) === null, 'o socket: só o Mestre a quem foi mandado atende');
  ok(await M.receber(emitidos[0][1]) === null && C10.areas.includes(AR), 'Bia não é dona da armadilha: não tira');
  await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'tirar', ...dados } });
  await esperarTudo();
  ok(!C10.areas.includes(AR), 'o Mestre tira do mapa');
  const C11 = novaCena('C11');
  novaArea(C11, 'H1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  novoToken(C11, 'tLia11', lia, 200, 0);
  ok(await M.atender({ tipo: 'entrou', cena: 'C11', area: 'H1', token: 'tLia11', modo: 'andou', de: 'teo', antes: { x: 200, y: 0 }, entrada: { x: 300, y: 0 } }) === null,
     'um pedido de "entrou" de quem não move aquele token: ignorado');
}

console.log('13) Colocar no mapa: plantar, escondida (Mestre), à vista (jogador), o retângulo');
{
  const C12 = novaCena('C12');
  const handlers = {};
  const view = {};
  globalThis.canvas = { scene: C12, grid: C12.grid, app: { view },
    stage: { pivot: { x: 400, y: 300 }, on: (e, fn) => { handlers[e] = fn; }, off: (e) => { delete handlers[e]; } } };
  const n0 = chamadas.length;
  const p = M.colocarNoMapa(covil, itemBoca);
  ok(typeof handlers.mousedown === 'function' && PreviaFalsa.ultima.desenhada && /Clique onde fica a armadilha/.test(avisos.at(-1)[1]) && chamadas.length === n0,
     'a prévia segue o mouse; clique para pôr (a rolagem de plantar vem depois de escolher o lugar)');
  handlers.mousemove({ getLocalPosition: () => ({ x: 610, y: 220 }) });
  rolagens.push(12);
  handlers.mousedown({ getLocalPosition: () => ({ x: 720, y: 330 }), stopPropagation() {} });
  const area = await p;
  const reg = C12.criadas[0];
  ok(area === reg && reg.documentName === 'Region' && reg.visibility === 1 && reg.name === '☠ Boca de Lobo' && reg.color === M.COR
     && reg.geo.x === 750 && reg.geo.y === 350 && reg.geo.distance === 0.75 && reg.flags['ligeia-rpg'].transient === false && !reg.flags['ligeia-rpg'].emanation
     && reg.flags[MOD].armadilha.escondida && reg.flags[MOD].armadilha.itemUuid === itemBoca.uuid && reg.flags[MOD].armadilha.donoUuid === covil.uuid
     && !reg.flags[MOD].armadilha.aVistaDeTodos,
     'o Mestre planta: uma region só para o Mestre, no centro da casa, um espaço; sem emanação (o sistema não a dispara sozinho)');
  ok(chamadas.length === n0 + 1 && chamadas.at(-1).difficulty === 10 && chamadas.at(-1).attribute === 2 && chamadas.at(-1).improvement === 0,
     'plantar (24/12): o Covil rola Agilidade (o atributo de preparar) contra 10 — a de Perceber do Desafio, +1 do Agarrado');
  ok(PreviaFalsa.ultima.destruida && !handlers.mousedown && view.oncontextmenu === null, 'a prévia some e o mapa volta ao normal');
  const m = mensagens.at(-1);
  ok(m.whisper.join() === 'gm' && m.blind && m.rolls.length === 1 && /Plantar \(Agilidade\) — Boca de Lobo Sucesso \(DC 10\)/.test(texto(m.flavor))
     && /Covil plantou a armadilha — escondida dos jogadores\./.test(texto(m.flavor)) && /escondida dos jogadores/.test(texto(m.flavor))
     && /data-ligeia-armadilha="revelar"/.test(m.flavor) && /data-ligeia-armadilha="ligar"/.test(m.flavor) && /data-ligeia-armadilha="tirar"/.test(m.flavor),
     'a rolagem de plantar e o cartão do Mestre (só para ele): revelar/esconder, ligar/desligar, tirar do mapa');
  // O jogador põe a dele: rola, e fica à vista (é dele e do grupo), pelo sistema (que pede ao Mestre se precisar).
  game.user = bia;
  const pNix = novoAtor({ id: 'pnix', nome: 'Nix' });
  const itemP = { ...itemBoca, uuid: 'Actor.pnix.Item.boca', parent: pNix, actor: pNix };
  const p2 = M.colocarNoMapa(pNix, itemP);
  rolagens.push(12);
  handlers.mousedown({ getLocalPosition: () => ({ x: 120, y: 120 }), stopPropagation() {} });
  await p2;
  const tpl = criadasPeloJogador.at(-1);
  ok(tpl && tpl.hidden === false && !tpl.flags[MOD].armadilha.escondida && !tpl.flags[MOD].armadilha.doMestre && tpl.x === 150 && !tpl.flags[MOD].armadilha.aVistaDeTodos
     && !mensagens.at(-1).whisper && /Nix plantou a armadilha\./.test(texto(mensagens.at(-1).flavor)) && /data-ligeia-armadilha="tirar"/.test(mensagens.at(-1).flavor),
     'o jogador planta: à vista (é dele e do grupo), pelo sistema; a rolagem à vista, com "tirar do mapa"');
  game.user = gm;
  // O retângulo: segue o mouse encaixado na grade; o primeiro clique o fixa; o mouse o gira; o segundo confirma.
  const itemL = { ...itemBoca, uuid: 'Actor.covil.Item.pend', flags: { [MOD]: { armadilha: { ...BOCA, nome: 'Pêndulos', alcance: 'area', forma: 'retangulo', tamanho: '9', largura: '1,5' } } } };
  const p3 = M.colocarNoMapa(covil, itemL);
  ok(/Clique onde fica o retângulo da armadilha — ele se encaixa nas casas/.test(avisos.at(-1)[1]), 'o retângulo: como pôr');
  const pv = PreviaFalsa.ultima;
  handlers.mousemove({ getLocalPosition: () => ({ x: 420, y: 420 }) });
  ok(pv.geo.t === 'ray' && pv.geo.x === 100 && pv.geo.y === 450 && pv.geo.direction === 0 && pv.geo.width === 1.5 && pv.geo.distance === 9,
     '…a prévia segue o mouse encaixada na grade: deitado, de 100 a 700 na fileira de 400 a 500 (6 casas inteiras, não 5 e duas metades)');
  handlers.mousedown({ getLocalPosition: () => ({ x: 420, y: 420 }), stopPropagation() {} });
  ok(/gire o retângulo com o mouse — de 90 em 90°; com o Shift, livre/.test(avisos.at(-1)[1]) && !C12.criadas.some((r) => r.geo.t === 'ray'),
     '…o primeiro clique o fixa (e ainda não põe)');
  const pausa = () => new Promise((r) => setTimeout(r, 25));
  await pausa();
  handlers.mousemove({ getLocalPosition: () => ({ x: 430, y: 900 }) });
  ok(pv.geo.direction === 90 && pv.geo.x === 450 && pv.geo.y === 100, '…o mouse para baixo o põe em pé (a coluna de 400 a 500, de 100 a 700)');
  await pausa();
  handlers.mousemove({ getLocalPosition: () => ({ x: 700, y: 690 }), shiftKey: true });
  ok(pv.geo.direction === 45 && Math.abs(pv.geo.x - (450 - Math.SQRT1_2 * 300)) < 0.01 && Math.abs(pv.geo.y - (450 - Math.SQRT1_2 * 300)) < 0.01,
     '…com o Shift, livre (de 15 em 15°): o centro no centro da casa');
  await pausa();
  handlers.mousemove({ getLocalPosition: () => ({ x: 700, y: 690 }) });
  ok(pv.geo.direction === 0 && pv.geo.x === 100 && pv.geo.y === 450, '…sem o Shift, de volta à grade (o mouse à direita: deitado)');
  rolagens.push(12);
  handlers.mousedown({ getLocalPosition: () => ({ x: 430, y: 900 }), stopPropagation() {} });
  await p3;
  const rl = C12.criadas.at(-1);
  ok(rl.geo.t === 'ray' && rl.geo.x === 450 && rl.geo.y === 100 && rl.geo.direction === 90 && rl.geo.distance === 9 && rl.geo.width === 1.5,
     '…o segundo clique confirma, no ângulo do clique: a linha do sistema, da borda de cima (450, 100) para baixo, 9m por 1,5m');
  const dentroDoRet = (x, y) => pontoNaArea(rl, { x, y });
  ok([150, 250, 350, 450, 550, 650].every((y) => dentroDoRet(450, y)) && !dentroDoRet(450, 50) && !dentroDoRet(450, 750) && !dentroDoRet(350, 350) && !dentroDoRet(550, 350),
     '…pega as 6 casas da coluna e nenhuma vizinha');
  ok(chamadas.at(-1).difficulty === 12 && M.armadilhaDe(rl).perceber === 7 && M.armadilhaDe(rl).plantar === 12,
     '…e o retângulo de 1,5m × 9m (13,5 m², dois de 6 m²) no Desafio 1: plantar contra 9 + 2 + 1 (o Agarrado), Perceber 9 − 2');
  const n1 = chamadas.length;
  const p4 = M.colocarNoMapa(covil, itemBoca);
  view.oncontextmenu({ preventDefault() {} });
  ok(await p4 === null && C12.criadas.length === 2 && chamadas.length === n1, 'o botão direito desiste (e não rola nada)');
  ok(await M.colocarNoMapa(covil, { name: 'Espada', flags: {} }) === null && /não é uma armadilha/.test(avisos.at(-1)[1]), 'um equipamento qualquer não vai para o mapa');

  // A falha (24/12): a armadilha vai para o mapa à vista de todos.
  const p5 = M.colocarNoMapa(covil, itemBoca);
  rolagens.push(3);
  handlers.mousedown({ getLocalPosition: () => ({ x: 1020, y: 30 }), stopPropagation() {} });
  const ruim = await p5;
  const ar = M.armadilhaDe(ruim);
  const mr = mensagens.at(-1);
  ok(ruim.visibility === 2 && ar.aVistaDeTodos && !ar.escondida && ar.doMestre && ruim.geo.x === 1050 && ruim.geo.y === 50
     && /Plantar \(Agilidade\) — Boca de Lobo Falha \(DC 10\)/.test(texto(mr.flavor)) && /Covil não conseguiu esconder a armadilha: ela ficou à vista de todos/.test(texto(mr.flavor))
     && /no mapa, à vista de todos/.test(texto(mr.flavor)) && mr.whisper.join() === 'gm' && /data-ligeia-armadilha="revelar"/.test(mr.flavor)
     && avisos.at(-1)[0] === 'warn' && /Boca de Lobo: a rolagem de plantar falhou \(contra 10\) — ela ficou à vista de todos/.test(avisos.at(-1)[1]),
     'o Mestre falha: ela vai para o mapa à vista de todos (a region aparece para todos); a rolagem e o cartão, só para o Mestre');
  const urso = novoAtor({ id: 'urso', nome: 'Urso', tipo: 'npc', jogador: false, inimigo: false });
  const tu = novoToken(C12, 'tUrso', urso, 700, 0);
  const n2 = chamadas.length;
  emitidos.length = 0;
  ok(M.aoPlanejarMovimento(tu, andar(700, 1300), {}) === false && /Urso: para antes de Boca de Lobo — já sabe que ela está ali/.test(avisos.at(-1)[1]),
     '…um NPC de fora (que rolaria Percepção) para antes, sem rolar: ela está à vista de todos');
  await esperarTudo();
  ok(tu.movimentos[0]?.wps.at(-1).x === 900 && chamadas.length === n2 && !emitidos.length, '…o movimento vai só até a casa antes dela, e o Mestre não precisa fazer nada');
  ok(await M.aoClicarNoBotao({ dataset: { ligeiaArmadilha: 'revelar', cena: 'C12', area: ruim.id } }) === 'escondida'
     && ruim.visibility === 1 && !M.armadilhaDe(ruim).aVistaDeTodos && M.armadilhaDe(ruim).escondida,
     'esconder pelo cartão do Mestre tira o "à vista de todos" (o Mestre decide)');
  // O jogador que falha: à vista de todos também (os inimigos param antes, sem rolar).
  game.user = bia;
  const p6 = M.colocarNoMapa(pNix, itemP);
  rolagens.push(4);
  handlers.mousedown({ getLocalPosition: () => ({ x: 120, y: 520 }), stopPropagation() {} });
  await p6;
  const tpl2 = criadasPeloJogador.at(-1);
  ok(tpl2.flags[MOD].armadilha.aVistaDeTodos && !tpl2.flags[MOD].armadilha.escondida && tpl2.hidden === false && !mensagens.at(-1).whisper
     && /Nix não conseguiu esconder a armadilha: ela ficou à vista de todos/.test(texto(mensagens.at(-1).flavor)),
     'o jogador falha: à vista de todos; a rolagem à vista');
  game.user = gm;
  // A ameaça natural: ninguém a planta — vai sem rolar.
  const nat = T.itemDaArmadilha({ nome: 'Musgo', tipo: 'natural', desafio: 7, dano: 'veneno', alcance: 'area', tamanho: '3' });
  const itemN = { id: 'musgo', uuid: 'Actor.covil.Item.musgo', name: 'Musgo', type: 'equipamento', flags: nat.flags, system: nat.system, parent: covil, actor: covil };
  const n3 = chamadas.length;
  const p7 = M.colocarNoMapa(covil, itemN);
  handlers.mousedown({ getLocalPosition: () => ({ x: 1220, y: 830 }), stopPropagation() {} });
  const an = await p7;
  ok(chamadas.length === n3 && M.armadilhaDe(an).escondida && !M.armadilhaDe(an).aVistaDeTodos && M.armadilhaDe(an).plantar === null && M.armadilhaDe(an).perceber === 10
     && /no mapa, escondida dos jogadores/.test(texto(mensagens.at(-1).content)) && !mensagens.at(-1).rolls,
     'a ameaça natural vai sem rolar (ninguém a planta); 3m de raio tiram 1 de Perceber (11 → 10)');
  // As habilidades de preparar somam +1D; a área e as duas defesas mexem na dificuldade.
  const armador = novoAtor({ id: 'armador', nome: 'Armador', tipo: 'npc', jogador: false, inimigo: true, agilidade: 3,
    itens: [{ id: 'h1', type: 'habilidade', name: 'Lidar com Armadilhas', system: { level: 'B', effects: [] } }] });
  const pend = T.itemDaArmadilha({ nome: 'Pêndulos', tipo: 'mecanica', desafio: 15, dano: 'corte', alcance: 'area', forma: 'retangulo', tamanho: '9', largura: '1,5',
    defesa: 'esquiva', defesa2: 'bloqueio' });
  const itemPd = { id: 'pend', uuid: 'Actor.armador.Item.pend', name: 'Pêndulos', type: 'equipamento', flags: pend.flags, system: pend.system, parent: armador, actor: armador };
  const p8 = M.colocarNoMapa(armador, itemPd);
  handlers.mousedown({ getLocalPosition: () => ({ x: 1520, y: 120 }), stopPropagation() {} });
  rolagens.push(18);
  handlers.mousedown({ getLocalPosition: () => ({ x: 1520, y: 120 }), stopPropagation() {} });
  const ap = await p8;
  ok(chamadas.at(-1).difficulty === 16 && chamadas.at(-1).improvement === 1 && chamadas.at(-1).attribute === 3 && M.armadilhaDe(ap).escondida
     && /\(\+1D: Lidar com Armadilhas\)/.test(texto(mensagens.at(-1).flavor)) && M.armadilhaDe(ap).perceber === 13 && M.armadilhaDe(ap).plantar === 16,
     'os pêndulos de 1,5m × 9m (13,5 m²), Desafio 15, com duas defesas: plantar contra 16 (15 + 2 − 1), com +1D de Lidar com Armadilhas; quem entra, Percepção contra 13');
  // Sem como rolar (o sistema mudou): não vai para o mapa.
  const dice = M.usarSistema({}).dice;
  M.usarSistema({ dice: {} });
  const n4 = C12.criadas.length;
  const p9 = M.colocarNoMapa(covil, itemBoca);
  handlers.mousedown({ getLocalPosition: () => ({ x: 20, y: 920 }), stopPropagation() {} });
  ok(await p9 === null && C12.criadas.length === n4 && /Não consegui rolar para plantar a armadilha/.test(avisos.at(-1)[1]),
     'sem a rolagem do sistema, ela não vai para o mapa (e avisa)');
  M.usarSistema({ dice });
}

console.log('14) O clique na ficha');
{
  const C13 = novaCena('C13');
  const handlers = {};
  globalThis.canvas = { scene: C13, grid: C13.grid, app: { view: {} },
    stage: { pivot: { x: 0, y: 0 }, on: (e, fn) => { handlers[e] = fn; }, off: (e) => { delete handlers[e]; } } };
  globalThis.HTMLElement = Object;
  const el = { dataset: {}, ouvintes: [], addEventListener(t, fn, cap) { this.ouvintes.push({ t, fn, cap }); } };
  const app = { element: el, document: covil };
  M.ligarColocarNaFicha(app, el);
  M.ligarColocarNaFicha(app, el);
  ok(el.ouvintes.length === 1 && el.ouvintes[0].cap === true, 'escuta a ficha uma vez, antes do sistema');
  const indice = itemBoca.system.actions.findIndex(T.ehAcaoDeColocar);
  const clique = (idx) => {
    const btn = { dataset: { actionIndex: String(idx) }, closest: (s) => (s === '[data-item-id]' ? { dataset: { itemId: 'boca' } } : null) };
    const ev = { target: { closest: (s) => (s === '[data-action="itemRoll"]' ? btn : null) }, parado: false,
      preventDefault() { this.parado = true; }, stopPropagation() {} };
    el.ouvintes[0].fn(ev);
    return ev;
  };
  ok(!clique(0).parado && !handlers.mousedown, 'o ataque da armadilha segue para o sistema');
  ok(clique(indice).parado && typeof handlers.mousedown === 'function', '"Colocar no mapa" fica com o módulo: abre a escolha do lugar');
  globalThis.canvas.app.view.oncontextmenu({ preventDefault() {} });
}

console.log('15) A armadilha da 0.31.0 (a migração)');
{
  const velha = copia(dadosBoca);
  velha.system.actions = velha.system.actions.filter((a) => !T.ehAcaoDeColocar(a));
  velha.type = 'equipamento';
  const cont = T.itemDaArmadilha({ nome: 'Lanças', tipo: 'mecanica', desafio: 4, dano: 'perfuracao', frequencia: 'continua', alcance: 'area', tamanho: '3' });
  A.animarItem(cont, { existe: A.chaveSegura });
  cont.type = 'equipamento';
  cont.system.actions = cont.system.actions.filter((a) => !T.ehAcaoDeColocar(a));
  Object.assign(cont.system.actions[0], { persistArea: true, persistRounds: '0', persistDurationMode: 'scene', persistTrigger: 'both', persistRerollAttack: true });
  cont.system.actions[0].aaConfig.metaData.area.persistente = true;
  cont.system.actions[0].aaConfig.metaData.area.rotulo = cont.system.actions[0].label;
  const u = M.acertarArmadilhaAntiga(velha);
  ok(u['system.actions'].length === velha.system.actions.length + 1 && T.ehAcaoDeColocar(u['system.actions'].at(-1))
     && u['system.actions'][0].label === velha.system.actions[0].label && u[`flags.${MOD}.armadilhaNoMapa`] === '0.32.0',
     'a Boca de Lobo da 0.31.0 ganha "Colocar no mapa" no fim (as outras ações ficam onde estavam)');
  const u2 = M.acertarArmadilhaAntiga(cont);
  const a0 = u2['system.actions'][0];
  ok(!a0.persistArea && a0.persistDurationMode === 'rounds' && !a0.persistRerollAttack && !a0.aaConfig.metaData.area.persistente
     && !a0.aaConfig.metaData.area.rotulo && a0.aaConfig.metaData.chave === cont.system.actions[0].aaConfig.metaData.chave,
     'a contínua em área: o ataque deixa de pôr a área até o fim da cena (a animação escolhida fica)');
  ok(M.acertarArmadilhaAntiga({ ...velha, flags: { [MOD]: { ...velha.flags[MOD], armadilhaNoMapa: '0.32.0' } } }) === null
     && M.acertarArmadilhaAntiga(copia(dadosBoca)) === null && M.acertarArmadilhaAntiga({ type: 'equipamento', flags: {}, system: { actions: [] } }) === null,
     'uma vez só; a armadilha nova não muda; equipamento comum, nada');
  // Pelo migrarMundo (o registro).
  const raw = copia(velha);
  raw._id = 'armadilha0000001';
  const doc = { raw, updates: [], get id() { return raw._id; }, get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; }, toObject() { return copia(raw); },
    async update(upd) { this.updates.push(upd); aplicar(raw, upd); } };
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [{ name: 'Covil', items: [doc] }], packs: [] };
  avisos.length = 0;
  const n = await mig.migrarMundo(mundo);
  ok(n === 2 && T.ehAcaoDeColocar(raw.system.actions.at(-1)) && raw.flags[MOD].armadilhaNoMapa === '0.32.0' && raw.flags[MOD].armadilhaVersao === '0.33.0'
     && doc.updates.length === 1 && avisos.some((x) => /ganharam "Colocar no mapa"/.test(x[1])) && avisos.some((x) => /sem o XP do guia/.test(x[1])),
     'ao abrir o mundo, o Mestre ativo acerta as armadilhas das fichas — a 0.32.0 e a 0.33.0 numa gravação só (e avisa)');
  ok(await mig.migrarMundo(mundo) === 0 && doc.updates.length === 1, '…e na vez seguinte não muda nada');
}

console.log('16) A migração da 0.33.0: sem o XP, com o que ela faz');
{
  // Uma Boca de Lobo como a 0.32.0 gravava: o XP na ficha, no resumo e na receita, e a animação
  // padrão de antes (pelo tipo do dano, sem o mecanismo).
  const velha = copia(dadosBoca);
  velha.system.description = velha.system.description.replace('— Desafio 1', '— Desafio 1 (Desafio 3 para o XP)')
    + '\n<p><em>Vencer a armadilha — passar por ela sem que nenhum personagem seja abatido, ou desativá-la — dá 3 XP a cada personagem.</em></p>';
  velha.system.notes += ' · vencê-la dá 3 XP';
  velha.flags[MOD].armadilha.desafioXP = 3;
  delete velha.flags[MOD].armadilha.animacao;
  const atq0 = velha.system.actions[0];
  delete atq0.aaConfig.metaData.mecanismo;
  atq0.aaConfig.metaData.nome = 'Bote de estacas';
  const u = M.acertarArmadilhaSemXP(velha, { existe: A.chaveSegura });
  ok(!/XP/.test(u['system.description']) && /— Desafio 1<\/p>/.test(u['system.description']) && !/\n$/.test(u['system.description'])
     && u['system.description'] === dadosBoca.system.description && !/XP/.test(u['system.notes']) && u['system.notes'] === dadosBoca.system.notes,
     'sai o XP da ficha (o "Desafio 3 para o XP" e o "Vencer a armadilha") e do resumo — fica como a armadilha nova');
  ok(u[`flags.${MOD}.armadilha.-=desafioXP`] === null && u[`flags.${MOD}.armadilhaVersao`] === '0.33.0', '…e da receita; a marca da 0.33.0');
  const a0 = u['system.actions'][0];
  ok(a0.aaConfig.metaData.mecanismo === 'mandibulas' && a0.aaConfig.metaData.nome === 'Mandíbulas (boca de lobo)' && a0.aaConfig.metaData.chave === 'static.creature.bite.01.red',
     'a animação padrão passa a ser a do que ela faz (as mandíbulas)');
  // A puxada fica, com a nova padrão guardada debaixo dela; o "Sem animação" continua calado.
  const puxada = copia(velha);
  puxada.system.actions[0].aaConfig = { version: 5, isEnabled: true, isCustomized: true, menu: 'range', metaData: {},
    primary: { video: { dbSection: 'range', menuType: 'weapon', animation: 'arrow', variant: 'regular', color: 'regular' } } };
  const up = M.acertarArmadilhaSemXP(puxada, { existe: A.chaveSegura });
  const p0 = up['system.actions'][0].aaConfig;
  ok(A.ehPuxada(p0) && p0.primary.video.animation === 'arrow' && A.notaDe(p0)?.padrao?.config?.metaData?.mecanismo === 'mandibulas',
     'a animação puxada fica, e a nova padrão vai guardada debaixo dela');
  const calada = copia(velha);
  calada.system.actions[0].aaConfig = A.silencio();
  calada.system.actions[0].aaName = A.NOME_DO_SILENCIO;
  const uc = M.acertarArmadilhaSemXP(calada, { existe: A.chaveSegura });
  ok(!uc['system.actions'] || A.ehSilencio(uc['system.actions'][0].aaConfig), '"Sem animação" continua calado');
  const sem = copia(velha);
  for (const x of sem.system.actions) { delete x.aaConfig; for (const e of x.appliesEffects ?? []) delete e.fxAaConfig; }
  const us = M.acertarArmadilhaSemXP(sem, { existe: A.chaveSegura });
  ok(!us['system.actions'] && us['system.description'] === dadosBoca.system.description,
     'a salva com as animações automáticas desligadas continua sem animação (só perde o XP)');
  ok(M.acertarArmadilhaSemXP({ ...velha, flags: { [MOD]: { ...velha.flags[MOD], armadilhaVersao: '0.33.0' } } }) === null
     && M.acertarArmadilhaSemXP({ type: 'equipamento', flags: {}, system: { actions: [] } }) === null, 'uma vez só; equipamento comum, nada');
}

console.log('17) A animação do que ela faz, no lugar certo');
{
  const V = { x: 350, y: 50 };
  const sim = () => true;
  // O que voa: da origem da linha até o atingido; o golpe nele.
  let p = M.planoDaAnimacao({ mecanismo: 'dardos', dano: 'perfuracao', vitima: V, geo: { t: 'ray', x: 50, y: 50, distance: 9 }, existe: sim });
  ok(p.length === 2 && p[0].arquivo === 'autoanimations.range.weapon.dart.01.white' && p[0].de.x === 50 && p[0].ate.x === 350 && p[0].espera === -400
     && p[1].arquivo === 'autoanimations.static.generic.impact.01.yellow' && p[1].em.x === 350,
     'os dardos voam da origem da linha até o atingido, e o impacto nele');
  p = M.planoDaAnimacao({ mecanismo: 'dardos', dano: 'veneno', vitima: V, geo: { t: 'ray', x: 50, y: 50, distance: 9 }, existe: sim });
  ok(p[0].chave === 'range.weapon.arrow.poison.green', '…envenenados, a flecha verde (o elemento dá a cor)');
  p = M.planoDaAnimacao({ mecanismo: 'dardos', dano: 'veneno', vitima: V, geo: null, existe: A.chaveSegura });
  ok(p[0].chave === 'range.weapon.arrow.regular.regular', '…sem a cor no JB2A da mesa, a flecha de sempre');
  const o1 = M.origemDoDisparo({ t: 'circle', x: 350, y: 50, distance: 0.75 }, V, 'R7');
  const o2 = M.origemDoDisparo({ t: 'circle', x: 350, y: 50, distance: 0.75 }, V, 'R7');
  ok(Math.round(Math.hypot(o1.x - V.x, o1.y - V.y)) === 400 && o1.x === o2.x && o1.y === o2.y,
     'o atingido no meio de um espaço: o disparo sai de um lado fixo da armadilha, quatro casas longe (o mesmo a cada vez)');
  const o3 = M.origemDoDisparo({ t: 'circle', x: 550, y: 250, distance: 3 }, V, 'R7');
  ok(o3.x === 550 && o3.y === 250, '…no círculo grande, com o atingido longe do centro: do centro (o pilar)');
  // O que enche a área: o círculo inteiro, depois o golpe no atingido.
  p = M.planoDaAnimacao({ mecanismo: 'gas', dano: 'veneno', vitima: V, geo: { t: 'circle', x: 550, y: 250, distance: 3 }, gridM: 1.5, existe: sim });
  ok(p.length === 2 && p[0].arquivo === 'autoanimations.templatefx.circle.poison.01.darkgreen' && p[0].em.x === 550 && p[0].casas === 4 && p[0].espera === -700
     && p[1].arquivo === 'autoanimations.static.impact.poison.01.green' && p[1].em.x === 350,
     'o gás enche o círculo (3m de raio = 4 casas de diâmetro), e o veneno no atingido');
  p = M.planoDaAnimacao({ mecanismo: 'gelo', dano: 'frio', vitima: V, geo: { t: 'circle', x: 550, y: 250, distance: 3 }, existe: sim });
  ok(p[0].arquivo === 'autoanimations.static.impact.frost.01.white' && p[0].em.x === 350, 'o gelo: no atingido, debaixo dele');
  p = M.planoDaAnimacao({ mecanismo: 'explosao', dano: 'fogo', vitima: V, geo: { t: 'circle', x: 550, y: 250, distance: 3 }, existe: sim });
  ok(p[0].arquivo === 'autoanimations.static.spell.fireball.explode.orange' && p[0].casas === 4 && p[1].arquivo === 'autoanimations.static.fire.eruption.01.orange',
     'a explosão do tamanho da área, e o fogo no atingido');
  // A runa: o símbolo onde ela está, debaixo dos tokens; o golpe no atingido.
  p = M.planoDaAnimacao({ mecanismo: 'runa', dano: 'necrotico', vitima: V, geo: { t: 'circle', x: 550, y: 250, distance: 3 }, existe: sim });
  ok(p[0].arquivo === 'autoanimations.static.magicsign.necromancy.runecomplete.green' && p[0].abaixo && p[0].casas === 3 && p[0].em.x === 550
     && p[1].arquivo === 'autoanimations.static.spell.sneakattack.01.darkgreen',
     'a runa necrótica acende verde no centro (até 3 casas, debaixo dos tokens), e o golpe necrótico no atingido');
  // O chão: as lanças saem debaixo do atingido; o fosso fica debaixo dos tokens, com a poeira.
  p = M.planoDaAnimacao({ mecanismo: 'lancas', dano: 'perfuracao', vitima: V, existe: A.chaveSegura, escalaToken: 2 });
  ok(p.length === 1 && p[0].chave === 'static.ice.icespikes.01.white' && p[0].casas === 2.8, 'as lanças no atingido (o token grande, as lanças maiores)');
  p = M.planoDaAnimacao({ mecanismo: 'fosso', dano: 'concussao', vitima: V, existe: sim });
  ok(p[0].chave === 'static.impact.groundcrack.01.white' && p[0].abaixo && p[1].chave === 'static.generic.smoke.02.grey', 'o fosso: o chão que cede e a poeira');
  p = M.planoDaAnimacao({ mecanismo: 'laminas', dano: 'corte', vitima: V, existe: sim });
  ok(p[0].chave === 'melee.generic.slashing.01.orange', 'as lâminas: o corte que passa');
  // O som: o do mecanismo, e o do que voa na faixa da distância.
  const sons = [];
  p = M.planoDaAnimacao({ mecanismo: 'virote', dano: 'perfuracao', vitima: V, geo: { t: 'ray', x: 50, y: 50, distance: 9 }, existe: sim,
    som: (k) => { sons.push(k); return { arquivo: 'psfx.x.30ft', distancia: 'psfx.x', volume: 0.7, atraso: 0 }; } });
  ok(sons.join() === 'range.weapon.bolt.physical.orange' && p[0].som.arquivo === 'psfx.x.15ft' && p[0].som.volume === 0.7,
     'o som vai com o primeiro passo — o virote a 3 casas, na faixa de 15 pés');
  // Tocar: no atingido escondido, só os Mestres veem e ouvem.
  const C7 = novaCena('C7');
  const escondido = novoToken(C7, 'tGob', gob, 300, 0);
  escondido.hidden = true;
  const AR = novaArea(C7, 'G1', { t: 'circle', x: 350, y: 50, distance: 0.75 }, armBoca);
  const atq = dadosBoca.system.actions[0];
  const fs = M.tocarArmadilha({ area: AR, arm: M.armadilhaDe(AR), item: itemBoca, acao: atq, tokenDoc: escondido });
  ok(fs?.join() === 'autoanimations.static.creature.bite.01.red' && tocadas.at(-1).efeitos[0].para?.join() === 'gm',
     'o goblin escondido: as mandíbulas só para o Mestre');
  // A escolhida na janela manda.
  const rede = { ...itemBoca, flags: { [MOD]: { armadilha: { ...itemBoca.flags[MOD].armadilha, animacao: 'rede' } } } };
  const fr = M.tocarArmadilha({ area: AR, arm: M.armadilhaDe(AR), item: rede, acao: atq, tokenDoc: novoToken(C7, 'tRui', rui, 300, 0) });
  ok(fr?.join() === 'autoanimations.static.spell.web.01.white', 'a animação escolhida na janela (a rede), no mapa também');
  // A puxada (sem token de quem a tem): o primeiro vídeo dela; o que voa, do lado fixo.
  const puxada = { ...atq, aaConfig: { version: 5, isEnabled: true, metaData: {},
    primary: { video: { dbSection: 'range', menuType: 'weapon', animation: 'arrow', variant: 'regular', color: 'regular' } } } };
  ok(M.animacaoDaAcao(puxada).tipo === 'puxada' && M.animacaoDaAcao(puxada).projetil, 'a puxada de projétil');
  const fp = M.tocarArmadilha({ area: AR, arm: M.armadilhaDe(AR), item: itemBoca, acao: puxada, tokenDoc: escondido });
  const ep = tocadas.at(-1).efeitos[0];
  ok(fp?.join() === 'autoanimations.range.weapon.arrow.regular.regular' && ep.ate.x === 350 && Math.round(Math.hypot(ep.em.x - 350, ep.em.y - 50)) === 400,
     '…voa do lado fixo da armadilha até o atingido');
  ok(M.tocarArmadilha({ area: AR, arm: M.armadilhaDe(AR), item: itemBoca, acao: { ...atq, animFile: 'efeitos/meu.webm' }, tokenDoc: escondido })?.join() === 'efeitos/meu.webm',
     'a animação própria da ação, no atingido');
  const marcada = { ...atq, aaConfig: A.marcarSemAnimacao(atq.aaConfig, atq.aaName, true).cfg };
  ok(M.animacaoDaAcao(marcada).tipo === 'nenhuma' && M.tocarArmadilha({ area: AR, arm: M.armadilhaDe(AR), item: itemBoca, acao: marcada, tokenDoc: escondido }) === null
     && M.animacaoDaAcao({ ...atq, aaEnabled: false }).tipo === 'sistema' && M.animacaoDaAcao({ ...atq, aaConfig: null }).tipo === 'sistema'
     && M.tocarArmadilha({ area: AR, arm: M.armadilhaDe(AR), item: itemBoca, acao: { ...atq, aaConfig: null }, tokenDoc: escondido }) === null,
     '"Sem animação": nada; sem animação nenhuma (ou ●/○ desligado): o que o sistema fizer — o módulo não inventa');
  // Com o token de quem tem a armadilha na cena: a puxada o sistema toca, como em qualquer rolagem.
  const torre = novoAtor({ id: 'torre', nome: 'Torre', tipo: 'npc', jogador: false, inimigo: true });
  const tTorre = novoToken(C7, 'tTorre', torre, 900, 0);
  torre.getActiveTokens = () => [{ document: tTorre }];
  const itemTorre = { ...itemBoca, id: 'torreBoca', uuid: 'Actor.torre.Item.b', parent: torre, actor: torre,
    system: { ...itemBoca.system, actions: [puxada, ...itemBoca.system.actions.slice(1)] } };
  registro.set(itemTorre.uuid, itemTorre);
  const AT = novaArea(C7, 'G2', { t: 'circle', x: 350, y: 50, distance: 0.75 }, { ...copia(armBoca), itemUuid: itemTorre.uuid, donoUuid: torre.uuid });
  const antes = tocadas.length;
  await M.dispararArmadilha(AT, escondido);
  ok(tocadas.length === antes && ataques.at(-1).action.aaConfig.primary.video.animation === 'arrow' && ataques.at(-1).actor === torre,
     'a puxada, com a Torre na cena: o sistema a toca do token dela (o módulo não repete)');
  const itemTorre2 = { ...itemTorre, uuid: 'Actor.torre.Item.c', system: { ...itemBoca.system } };
  registro.set(itemTorre2.uuid, itemTorre2);
  const AT2 = novaArea(C7, 'G3', { t: 'circle', x: 350, y: 50, distance: 0.75 }, { ...copia(armBoca), itemUuid: itemTorre2.uuid, donoUuid: torre.uuid });
  await M.dispararArmadilha(AT2, escondido);
  ok(tocadas.length === antes + 1 && sequencias.at(-1) === 'autoanimations.static.creature.bite.01.red' && A.ehSilencio(ataques.at(-1).action.aaConfig),
     '…e a padrão o módulo toca no atingido, mesmo com a Torre na cena (o sistema calado)');
}

console.log('18) A linha no V14: a origem certa (a region-polígono)');
{
  // Como o sistema faz: a linha vira um polígono que começa meia largura ao lado da
  // origem, e a leitura da region toma o primeiro vértice como origem.
  const W = (m) => (m / GD) * GS;
  const pontosDaLinha = (g) => {
    const r = (g.direction * Math.PI) / 180;
    const nx = -Math.sin(r) * W(g.width) / 2;
    const ny = Math.cos(r) * W(g.width) / 2;
    const fx = g.x + Math.cos(r) * W(g.distance);
    const fy = g.y + Math.sin(r) * W(g.distance);
    return [g.x + nx, g.y + ny, fx + nx, fy + ny, fx - nx, fy - ny, g.x - nx, g.y - ny];
  };
  const sis = {
    ...AREAS,
    geometriaDe: (doc) => ({ ...doc.flags['ligeia-rpg'].geo, x: doc.shapes[0].points[0], y: doc.shapes[0].points[1] }),
    pontoNaGeometria: (g, p) => pontoNaArea({ geo: g }, p),
  };
  M.usarSistema({ areas: sis });
  const geo = { t: 'ray', x: 150, y: 150, distance: 6, width: 1.5, direction: 0 };
  const reg = { documentName: 'Region', flags: { 'ligeia-rpg': { geo } }, shapes: [{ type: 'polygon', points: pontosDaLinha(geo) }] };
  const g = M.geometriaDaArmadilha(reg);
  ok(g.x === 150 && g.y === 150 && M.pontoNaArmadilha(reg, { x: 350, y: 150 }) && !M.pontoNaArmadilha(reg, { x: 350, y: 250 }),
     'a linha de 1,5m pega só a fileira dela (o sistema a lia meia casa para o lado e pegava duas)');
  const desce = { ...geo, direction: 90 };
  const reg2 = { documentName: 'Region', flags: { 'ligeia-rpg': { geo: desce } }, shapes: [{ type: 'polygon', points: pontosDaLinha(desce) }] };
  ok(M.pontoNaArmadilha(reg2, { x: 150, y: 350 }) && !M.pontoNaArmadilha(reg2, { x: 50, y: 350 }), '…em qualquer direção');
  const circ = { documentName: 'Region', flags: { 'ligeia-rpg': { geo: { t: 'circle', x: 350, y: 50, distance: 0.75 } } }, shapes: [{ type: 'circle' }] };
  sis.geometriaDe = (doc) => doc.flags['ligeia-rpg'].geo;
  ok(M.pontoNaArmadilha(circ, { x: 350, y: 50 }) && !M.pontoNaArmadilha(circ, { x: 450, y: 50 }), 'o círculo vai pela conta do sistema');
  M.usarSistema({ areas: AREAS });
}

console.log('19) O retângulo: encaixado na grade, girado, e a animação cobrindo-o');
{
  const R = (pt, o) => M.retanguloNaGrade(pt, o);
  let r = R({ x: 420, y: 420 }, { comprimento: 9, largura: 1.5, direcao: 0 });
  ok(r.centro.x === 400 && r.centro.y === 450 && r.x === 100 && r.y === 450 && r.direcao === 0,
     '1,5m × 9m deitado: os cantos nos vértices (100,400)–(700,500); a origem da linha no meio do lado esquerdo');
  r = R({ x: 420, y: 420 }, { comprimento: 9, largura: 1.5, direcao: 90 });
  ok(r.centro.x === 450 && r.centro.y === 400 && r.x === 450 && r.y === 100, '…em pé: (400,100)–(500,700), a origem em cima');
  r = R({ x: 420, y: 420 }, { comprimento: 6, largura: 3, direcao: 180 });
  ok(r.centro.x === 400 && r.centro.y === 400 && r.x === 600 && r.y === 400, '3m × 6m virado para a esquerda: 4 × 2 casas, (200,300)–(600,500)');
  r = R({ x: 420, y: 420 }, { comprimento: 3, largura: 3, direcao: 270 });
  ok(r.centro.x === 400 && r.centro.y === 400 && r.x === 400 && r.y === 500, '3m × 3m: um quadrado de 2 × 2 casas');
  r = R({ x: 420, y: 420 }, { comprimento: 9, largura: 1.5, direcao: 30 });
  ok(r.centro.x === 450 && r.centro.y === 450 && r.direcao === 30, 'girado fora da grade: o centro no centro da casa');
  r = R({ x: 420, y: 420 }, { comprimento: 9, largura: 1.5, direcao: 0, grade: 'livre' });
  ok(r.centro.x === 420 && r.centro.y === 420 && r.x === 120, 'sem grade: onde o mouse está');
  r = R({ x: 420, y: 420 }, { comprimento: 9, largura: 1.5, direcao: 90, grade: 'centro', centroDaCasa: () => ({ x: 433, y: 410 }) });
  ok(r.centro.x === 433 && r.centro.y === 410, 'na grade hexagonal: o centro no centro do hexágono (o encaixe do Foundry)');
  r = R({ x: 420, y: 420 }, { comprimento: 9, largura: 1.5, direcao: 0, vertice: (p) => ({ x: Math.round(p.x / 100) * 100 + 7, y: Math.round(p.y / 100) * 100 + 7 }) });
  ok(r.centro.x === 407 && r.centro.y === 457, 'o vértice vem do encaixe do Foundry quando ele existe (a grade deslocada)');
  r = R({ x: 420, y: 420 }, { comprimento: 18, largura: 6, direcao: 0, gs: 50, gd: 3 });
  ok(r.centro.x === 400 && r.centro.y === 400 && r.x === 250, 'outra grade (50px, 3m): 6m × 18m são 2 × 6 casas de 50px');
  ok([0, 44, 46, 91, 179, -91, 300, 359].map((d) => M.direcaoEncaixada(d)).join() === '0,0,90,90,180,270,270,0'
     && [40, 52, -10, 7].map((d) => M.direcaoEncaixada(d, true)).join() === '45,45,345,0',
     'a direção: de 90 em 90°, ou de 15 em 15° com o Shift');
  let t = M.ladrilhosDoRetangulo({ t: 'ray', x: 100, y: 450, distance: 9, width: 1.5, direction: 0 });
  ok(t.pontos.length === 6 && t.casas === 1 && t.pontos.map((p) => p.x).join() === '150,250,350,450,550,650' && t.pontos.every((p) => p.y === 450),
     'a animação no corredor de 1,5m × 9m: seis quadrados de uma casa, um em cada');
  t = M.ladrilhosDoRetangulo({ t: 'ray', x: 100, y: 450, distance: 3, width: 6, direction: 0 });
  ok(t.pontos.length === 2 && t.casas === 2 && t.pontos.map((p) => `${p.x},${p.y}`).join(' ') === '200,350 200,550',
     '…no largo e curto (6m × 3m), a fila vai pela largura');
  t = M.ladrilhosDoRetangulo({ t: 'ray', x: 0, y: 50, distance: 30, width: 1.5, direction: 0 });
  ok(t.pontos.length === 8 && t.pontos[0].x === 50 && t.pontos.at(-1).x === 1950, '…no comprido demais, até 8, de uma ponta à outra');
  t = M.ladrilhosDoRetangulo({ t: 'ray', x: 450, y: 100, distance: 4.5, width: 3, direction: 90 });
  ok(t.pontos.length === 2 && t.pontos.every((p) => Math.abs(p.x - 450) < 1e-9) && Math.round(t.pontos[0].y) === 200 && Math.round(t.pontos[1].y) === 300 && t.casas === 2,
     '…em pé, de 3m × 4,5m: dois de 2 casas, que se cruzam no meio');
  const V = { x: 350, y: 450 };
  const geo = { t: 'ray', x: 100, y: 450, distance: 9, width: 1.5, direction: 0 };
  let p = M.planoDaAnimacao({ mecanismo: 'esporos', vitima: V, geo, existe: () => true });
  const nuvens = p.filter((x) => x.chave === 'static.spell.sleep.01.yellow');
  ok(nuvens.length === 6 && nuvens.every((x) => x.casas === 1) && nuvens.slice(0, 5).every((x) => !x.espera) && nuvens[5].espera === -700
     && nuvens.map((x) => x.em.x).join() === '150,250,350,450,550,650' && p.at(-1).em.x === 350 && p.at(-1).casas === 1.2,
     'os esporos enchem o retângulo inteiro (seis nuvens juntas), e depois o golpe no atingido');
  p = M.planoDaAnimacao({ mecanismo: 'gelo', vitima: V, geo: { ...geo, width: 3 }, existe: () => true });
  ok(p.every((x) => x.em.x === 350), '…o que sai do chão continua no atingido');
  p = M.planoDaAnimacao({ mecanismo: 'runa', dano: 'fogo', vitima: V, geo: { ...geo, width: 3 }, existe: () => true });
  ok(p[0].em.x === 400 && p[0].em.y === 450 && p[0].casas === 2 && p[0].abaixo, 'a runa acende no centro do retângulo (do lado menor, 2 casas)');
  p = M.planoDaAnimacao({ mecanismo: 'dardos', vitima: V, geo, existe: () => true });
  ok(p[0].de.x === 100 && p[0].de.y === 450, 'os dardos saem da borda de onde a linha parte');
  const antes = tocadas.length;
  M.tocarPlano(M.planoDaAnimacao({ mecanismo: 'gas', vitima: V, geo, existe: () => true }));
  const efs = tocadas.at(-1)?.efeitos ?? [];
  ok(tocadas.length === antes + 1 && efs.filter((e) => e.casas === 1 && e.gridUnits).length >= 6, '…e o Sequencer recebe cada nuvem do tamanho da casa');
}

console.log('20) A migração da 0.49.0: plantar, desarmar, a área, as condições e o dano nas armadilhas das fichas (as da 0.43.0 à 0.48.0)');
{
  // O que a 0.43.0 (sem plantar) e a 0.44.0 (a área nos m², um passo a cada 3 m²) gravavam: a ficha e o rótulo.
  const V43 = {
   "runa": {
    "receita": {
     "nome": "Runa de Fogo",
     "tipo": "magica",
     "desafio": 5,
     "dano": "fogo",
     "alcance": "area",
     "tamanho": "1.5",
     "defesa": "esquiva",
     "defesa2": "vigor",
     "interacoes": [
      {
       "atributo": "percepcao",
       "dificuldade": "perceber",
       "tempo": "acao",
       "texto": "Notar a runa apagada no chão."
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 150 Vo — Peso 1</p>\n<p><strong>Runa de Fogo</strong> — Desafio 5</p>\n<h3>Perceber</h3>\n<p>Resultado 10 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +7 (Esquiva ou Vigor), Fogo +3</p>\n<h3>Interagir</h3>\n<p>Mente (Normal - 10), Ação: Desarmar a armadilha.</p>\n<p>Mente (Normal - 10), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Percepção (Normal - 10), Ação: Notar a runa apagada no chão.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Mente contra 10; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 150 Vo; 2 PMs a cada preparo.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; quem entra rola Percepção contra 10)"
   },
   "musgo": {
    "receita": {
     "nome": "Musgo Venenoso",
     "tipo": "natural",
     "desafio": 7,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3"
    },
    "description": "<p><strong>Ameaça Natural</strong> — Peso 1</p>\n<p><strong>Musgo Venenoso</strong> — Desafio 7</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a ameaça.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +9 (Esquiva), Veneno +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<p>Mente (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas, Sobrevivência e Conhecimento [Natureza] (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 11)"
   }
  };
  const V44 = {
   "runa": {
    "receita": {
     "nome": "Runa de Fogo",
     "tipo": "magica",
     "desafio": 5,
     "dano": "fogo",
     "alcance": "area",
     "tamanho": "1.5",
     "defesa": "esquiva",
     "defesa2": "vigor",
     "interacoes": [
      {
       "atributo": "percepcao",
       "dificuldade": "perceber",
       "tempo": "acao",
       "texto": "Notar a runa apagada no chão."
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 150 Vo — Peso 1</p>\n<p><strong>Runa de Fogo</strong> — Desafio 5</p>\n<h3>Perceber</h3>\n<p>Resultado 8 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +7 (Esquiva ou Vigor), Fogo +3</p>\n<h3>Interagir</h3>\n<p>Mente (Normal - 10), Ação: Desarmar a armadilha.</p>\n<p>Mente (Normal - 10), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Percepção (Fácil - 8), Ação: Notar a runa apagada no chão.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Mente contra 10; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 150 Vo; 2 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 11 — a de Perceber do Desafio (10), +2 pela área (7,07 m²), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 7,07 m² — tira 2 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Mente contra 11 — na falha, à vista de todos; quem entra rola Percepção contra 8)"
   },
   "musgo": {
    "receita": {
     "nome": "Musgo Venenoso",
     "tipo": "natural",
     "desafio": 7,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3"
    },
    "description": "<p><strong>Ameaça Natural</strong> — Peso 1</p>\n<p><strong>Musgo Venenoso</strong> — Desafio 7</p>\n<h3>Perceber</h3>\n<p>Resultado 2 - O personagem encontra a ameaça.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +9 (Esquiva), Veneno +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<p>Mente (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas, Sobrevivência e Conhecimento [Natureza] (rolagem de Percepção; a área — 28,27 m² — tira 9 da dificuldade). Desarmar: valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 2)"
   },
   "pendulos": {
    "receita": {
     "nome": "Pêndulos",
     "tipo": "mecanica",
     "desafio": 15,
     "dano": "corte",
     "frequencia": "continua",
     "alcance": "area",
     "forma": "retangulo",
     "tamanho": "9",
     "largura": "1,5"
    },
    "description": "<p><strong>Mecânica</strong> — Preço 7.500 Vo — Peso 1</p>\n<p><strong>Pêndulos</strong> — Desafio 15</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Contínua - Área)</h3>\n<p>retângulo de 1,5m × 9m, Ataque +13 (Esquiva), Corte +3 — a cada rodada em que o alvo permanecer na área de ação.</p>\n<h3>Interagir</h3>\n<p>Agilidade (Muito Difícil - 15), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Muito Difícil - 15), De uma hora a um dia: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma hora a um dia. Rolagem de Agilidade contra 15; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 7.500 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 19 — a de Perceber do Desafio (15), +4 pela área (13,5 m²); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção; a área — 13,5 m² — tira 4 da dificuldade). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (retângulo de 1,5m × 9m; plantar: Agilidade contra 19 — na falha, à vista de todos; quem entra rola Percepção contra 11)"
   }
  };
  const daVelha = (V, k, marca = null) => {
    const d = T.itemDaArmadilha(V[k].receita);
    d.type = 'equipamento';
    d.system.description = V[k].description;
    d.system.actions[d.system.actions.findIndex(T.ehAcaoDeColocar)].label = V[k].colocar;
    if (marca) d.flags[MOD].armadilhaPlantar = marca;
    return d;
  };
  const runa = daVelha(V43, 'runa');
  const nova = T.itemDaArmadilha(V43.runa.receita);
  const u = M.acertarArmadilhaPlantar(runa);
  ok(u['system.actions'].at(-1).label === 'Colocar no mapa (1,5m de raio; plantar: Mente contra 9 — na falha, à vista de todos; quem entra rola Percepção contra 10)'
     && JSON.stringify(u['system.actions'].slice(0, -1)) === JSON.stringify(runa.system.actions.slice(0, -1))
     && u['system.description'] === nova.system.description && u[`flags.${MOD}.armadilhaPlantar`] === '0.49.0',
     'a Runa de Fogo da 0.43.0: "Colocar no mapa" com plantar (10 − 1 pelas duas defesas) e a Percepção (10) — as outras ações intactas —, e a ficha igual à de agora');
  const musgo = daVelha(V43, 'musgo');
  const um = M.acertarArmadilhaPlantar(musgo);
  ok(um['system.actions'].at(-1).label === 'Colocar no mapa (3m de raio; quem entra rola Percepção contra 10)'
     && /Resultado 10 - O personagem encontra a ameaça\./.test(um['system.description']) && !/Plantar no mapa/.test(um['system.description']),
     'a ameaça natural: só a Percepção com a área (11 → 10, os 3m de raio) — ninguém a planta');
  // A da 0.44.0 — migrada por ela (a marca "0.44.0") ou criada nela (sem marca): passa de novo, para a regra de agora.
  const pend = daVelha(V44, 'pendulos', '0.44.0');
  const novaP = T.itemDaArmadilha(V44.pendulos.receita);
  const up = M.acertarArmadilhaPlantar(pend);
  ok(up['system.actions'].at(-1).label === 'Colocar no mapa (retângulo de 1,5m × 9m; plantar: Agilidade contra 17 — na falha, à vista de todos; quem entra rola Percepção contra 13)'
     && up['system.description'] === novaP.system.description && up[`flags.${MOD}.armadilhaPlantar`] === '0.49.0'
     && /Resultado 13 - O personagem encontra a armadilha\./.test(up['system.description']) && /\+2 pela área \(13,5 m²\)/.test(up['system.description']),
     'os Pêndulos da 0.44.0 (já migrados por ela): 13,5 m² dão 2 passos de 6 m² (não 4 de 3 m²) — plantar 15 + 2, Perceber 13 —, no rótulo e na ficha');
  // As da 0.45.0 (migradas por ela, com a marca "0.45.0"): os 2 a menos e as condições.
  const V45 = {
   "boca": {
    "receita": {
     "nome": "Boca de Lobo",
     "tipo": "mecanica",
     "desafio": 1,
     "dano": "perfuracao",
     "efeitos": [
      {
       "id": "agarrado",
       "anula": "forca"
      }
     ],
     "descricao": "Dois arcos de metal dentados.",
     "interacoes": [
      {
       "atributo": "forca",
       "dificuldade": "interagir",
       "tempo": "acao",
       "texto": "Remover a haste."
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><em>Dois arcos de metal dentados.</em></p>\n<p><strong>Boca de Lobo</strong> — Desafio 1</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +3 (Esquiva), Perfuração +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Força (Normal - 10), Ação: Remover a haste.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica agarrado até o fim da cena (Força anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 9 — a de Perceber do Desafio (9); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 9 — na falha, à vista de todos; quem entra rola Percepção contra 9)"
   },
   "gas": {
    "receita": {
     "nome": "Gás do Sono",
     "tipo": "magica",
     "desafio": 9,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3",
     "defesa": "vigor",
     "defesa2": "mente",
     "efeitos": [
      {
       "id": "inconsciente",
       "anula": "vigor"
      },
      {
       "id": "lento",
       "anula": "vigor",
       "duradouro": true
      },
      {
       "id": "menos_defesas",
       "quantos": 2,
       "anula": "mente"
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 1.500 Vo — Peso 1</p>\n<p><strong>Gás do Sono</strong> — Desafio 9</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4</p>\n<h3>Interagir</h3>\n<p>Mente (Difícil - 12), Ação: Desarmar a armadilha.</p>\n<p>Mente (Difícil - 12), De uma cena a uma hora: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica inconsciente até o fim da cena (Vigor anula), fica lento além da cena — só cuidados médicos ou uma magia o anulam e sofre −2 nas defesas até o fim da cena (Mente anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma cena a uma hora. Rolagem de Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 1.500 Vo; 4 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 12 — a de Perceber do Desafio (12), +1 pela área (3m de raio), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; plantar: Mente contra 12 — na falha, à vista de todos; quem entra rola Percepção contra 11)"
   }
  };
  const boca45 = daVelha(V45, 'boca', '0.45.0');
  const ub = M.acertarArmadilhaPlantar(boca45);
  const gas45 = daVelha(V45, 'gas', '0.45.0');
  const ug = M.acertarArmadilhaPlantar(gas45);
  ok(ub['system.actions'].at(-1).label === 'Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)'
     && ub['system.description'] === T.itemDaArmadilha(V45.boca.receita).system.description
     && ug['system.actions'].at(-1).label === 'Colocar no mapa (3m de raio; plantar: Mente contra 26 — na falha, à vista de todos; quem entra rola Percepção contra 11)'
     && /\+14 pelas condições e efeitos \(Inconsciente \+10, Lento além da cena \+2, −2 nas defesas \+2\)/.test(ug['system.description'])
     && ug['system.description'] === T.itemDaArmadilha(V45.gas.receita).system.description,
     'as da 0.45.0: a Boca de Lobo (9 → 10: 9 + 1 do Agarrado) e o Gás do Sono (12 → 26: 12 + 1 da área + 14 das condições, o Inconsciente com +10, − 1)');
  // As da 0.46.0: as sem dano descem o dano da tabela; o Inconsciente passa a +10; as com dano não mudam.
  const V46 = {
   "alarme": {
    "receita": {
     "nome": "Fio de Alarme",
     "tipo": "mecanica",
     "desafio": 2,
     "dano": "",
     "efeitos": [
      {
       "id": "alarme"
      }
     ],
     "descricao": "Um fio esticado com sinos."
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><em>Um fio esticado com sinos.</em></p>\n<p><strong>Fio de Alarme</strong> — Desafio 2</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +4 (Esquiva), sem dano</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido aciona um alarme.</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 8 — a de Perceber do Desafio menos 2 (7), +1 pelas condições e efeitos (Aciona um alarme +1); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 8 — na falha, à vista de todos; quem entra rola Percepção contra 9)"
   },
   "rede": {
    "receita": {
     "nome": "Rede Pesada",
     "tipo": "mecanica",
     "desafio": 21,
     "dano": "",
     "alcance": "area",
     "tamanho": "1.5",
     "efeitos": [
      {
       "id": "imobilizado",
       "anula": "forca"
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 20.000 Vo — Peso 1</p>\n<p><strong>Rede Pesada</strong> — Desafio 21</p>\n<h3>Perceber</h3>\n<p>Resultado 17 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +16 (Esquiva), sem dano</p>\n<h3>Interagir</h3>\n<p>Agilidade (Épica - 17), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Épica - 17), Dias: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica imobilizado até o fim da cena (Força anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva dias. Rolagem de Agilidade contra 17; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 20.000 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 16 — a de Perceber do Desafio menos 2 (15), +1 pelas condições e efeitos (Imobilizado +1); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Agilidade contra 16 — na falha, à vista de todos; quem entra rola Percepção contra 17)"
   },
   "laminas": {
    "receita": {
     "nome": "Lâminas",
     "tipo": "mecanica",
     "desafio": 21,
     "dano": "corte",
     "alcance": "area",
     "tamanho": "1.5"
    },
    "description": "<p><strong>Mecânica</strong> — Preço 20.000 Vo — Peso 1</p>\n<p><strong>Lâminas</strong> — Desafio 21</p>\n<h3>Perceber</h3>\n<p>Resultado 17 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +16 (Esquiva), Corte +6</p>\n<h3>Interagir</h3>\n<p>Agilidade (Épica - 17), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Épica - 17), Dias: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva dias. Rolagem de Agilidade contra 17; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 20.000 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 15 — a de Perceber do Desafio menos 2 (15); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Agilidade contra 15 — na falha, à vista de todos; quem entra rola Percepção contra 17)"
   }
  };
  const ua = M.acertarArmadilhaPlantar(daVelha(V46, 'alarme', '0.46.0'));
  const urd = M.acertarArmadilhaPlantar(daVelha(V46, 'rede', '0.46.0'));
  const ul = M.acertarArmadilhaPlantar(daVelha(V46, 'laminas', '0.46.0'));
  ok(ua['system.actions'].at(-1).label === 'Colocar no mapa (um espaço; plantar: Agilidade contra 7 — na falha, à vista de todos; quem entra rola Percepção contra 9)'
     && /−3 por não causar dano \(a tabela daria \+3\)/.test(ua['system.description']) && ua['system.description'] === T.itemDaArmadilha(V46.alarme.receita).system.description
     && urd['system.actions'].at(-1).label === 'Colocar no mapa (1,5m de raio; plantar: Agilidade contra 12 — na falha, à vista de todos; quem entra rola Percepção contra 17)'
     && urd['system.description'] === T.itemDaArmadilha(V46.rede.receita).system.description
     && ul['system.actions'].at(-1).label === 'Colocar no mapa (1,5m de raio; plantar: Agilidade contra 17 — na falha, à vista de todos; quem entra rola Percepção contra 17)',
     'as da 0.46.0: o fio de alarme sem dano (8 → 7: 9 + 1 − 3), a rede pesada sem dano de Desafio 21 (16 → 12: 17 + 1 − 6), as Lâminas com dano (15 → 17: a base volta a 17)');
  // As da 0.47.0 (2 abaixo da de Perceber): a base volta à de Perceber (02:29).
  const V47 = {
   "laminas1": {
    "receita": {
     "nome": "Lâminas Cegas",
     "tipo": "mecanica",
     "desafio": 21,
     "dano": "corte",
     "danoValor": 1,
     "alcance": "area",
     "tamanho": "1.5"
    },
    "description": "<p><strong>Mecânica</strong> — Preço 20.000 Vo — Peso 1</p>\n<p><strong>Lâminas Cegas</strong> — Desafio 21</p>\n<h3>Perceber</h3>\n<p>Resultado 17 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +16 (Esquiva), Corte +1</p>\n<h3>Interagir</h3>\n<p>Agilidade (Épica - 17), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Épica - 17), Dias: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva dias. Rolagem de Agilidade contra 17; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 20.000 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 10 — a de Perceber do Desafio menos 2 (15), −5 pelo dano menor (+1 em vez de +6); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 17)"
   },
   "gas": {
    "receita": {
     "nome": "Gás do Sono",
     "tipo": "magica",
     "desafio": 9,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3",
     "defesa": "vigor",
     "defesa2": "mente",
     "efeitos": [
      {
       "id": "inconsciente",
       "anula": "vigor"
      },
      {
       "id": "lento",
       "anula": "vigor",
       "duradouro": true
      },
      {
       "id": "menos_defesas",
       "quantos": 2,
       "anula": "mente"
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 1.500 Vo — Peso 1</p>\n<p><strong>Gás do Sono</strong> — Desafio 9</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4</p>\n<h3>Interagir</h3>\n<p>Mente (Difícil - 12), Ação: Desarmar a armadilha.</p>\n<p>Mente (Difícil - 12), De uma cena a uma hora: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica inconsciente até o fim da cena (Vigor anula), fica lento além da cena — só cuidados médicos ou uma magia o anulam e sofre −2 nas defesas até o fim da cena (Mente anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma cena a uma hora. Rolagem de Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 1.500 Vo; 4 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 24 — a de Perceber do Desafio menos 2 (10), +1 pela área (3m de raio), +14 pelas condições e efeitos (Inconsciente +10, Lento além da cena +2, −2 nas defesas +2), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; plantar: Mente contra 24 — na falha, à vista de todos; quem entra rola Percepção contra 11)"
   },
   "fio": {
    "receita": {
     "nome": "Fio de Alarme",
     "tipo": "mecanica",
     "desafio": 2,
     "dano": "",
     "efeitos": [
      {
       "id": "alarme"
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><strong>Fio de Alarme</strong> — Desafio 2</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +4 (Esquiva), sem dano</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido aciona um alarme.</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 5 — a de Perceber do Desafio menos 2 (7), +1 pelas condições e efeitos (Aciona um alarme +1), −3 por não causar dano (a tabela daria +3); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 5 — na falha, à vista de todos; quem entra rola Percepção contra 9)"
   }
  };
  const u47 = Object.fromEntries(Object.keys(V47).map((k) => [k, M.acertarArmadilhaPlantar(daVelha(V47, k, '0.47.0'))]));
  ok(Object.keys(V47).every((k) => u47[k]['system.description'] === T.itemDaArmadilha(V47[k].receita).system.description
       && u47[k]['system.actions'].at(-1).label === T.itemDaArmadilha(V47[k].receita).system.actions.at(-1).label)
     && /plantar: Agilidade contra 12/.test(u47.laminas1['system.actions'].at(-1).label) && /plantar: Mente contra 26/.test(u47.gas['system.actions'].at(-1).label)
     && /plantar: Agilidade contra 7/.test(u47.fio['system.actions'].at(-1).label),
     'as da 0.47.0: +2 em todas (as Lâminas com dano 1, 10 → 12; o Gás do Sono, 24 → 26; o fio de alarme, 5 → 7)');
  const runa44 = daVelha(V44, 'runa');
  const ur = M.acertarArmadilhaPlantar(runa44);
  ok(ur['system.actions'].at(-1).label === nova.system.actions.at(-1).label && ur['system.description'] === nova.system.description,
     'a Runa criada na 0.44.0 (sem marca): o círculo de 1,5m de raio não chega a 3m — plantar 10 − 1, Perceber 10');
  const mexida = daVelha(V43, 'runa');
  mexida.system.actions.at(-1).label = 'Colocar no mapa — a runa da porta';
  const um2 = M.acertarArmadilhaPlantar(mexida);
  ok(!um2['system.actions'] && um2['system.description'] === nova.system.description, 'o rótulo trocado à mão fica (a ficha muda)');
  // As da 0.48.0: preparar e desarmar (as ações e a ficha) passam a usar a de plantar (02:43).
  const V48 = {
   "boca": {
    "receita": {
     "nome": "Boca de Lobo",
     "tipo": "mecanica",
     "desafio": 1,
     "dano": "perfuracao",
     "efeitos": [
      {
       "id": "agarrado",
       "anula": "forca"
      }
     ],
     "interacoes": [
      {
       "atributo": "forca",
       "dificuldade": "desarmar",
       "tempo": "acao",
       "texto": "Arrancar a mola."
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><strong>Boca de Lobo</strong> — Desafio 1</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +3 (Esquiva), Perfuração +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Força (Fácil - 8), Ação: Arrancar a mola.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica agarrado até o fim da cena (Força anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 10 — a de Perceber do Desafio (9), +1 pelas condições e efeitos (Agarrado +1); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)",
    "acoes": [
     {
      "label": "Ataque da armadilha (Reação - Ação Única - Alvo): Ataque +3 (Esquiva), Perfuração +3",
      "fixedDifficulty": "8"
     },
     {
      "label": "Preparar a armadilha (Agilidade contra 8 — de uma rodada a uma cena; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras); cada falha perde de uma rodada a uma hora)",
      "fixedDifficulty": "8"
     },
     {
      "label": "Desarmar a armadilha (Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras))",
      "fixedDifficulty": "8"
     },
     {
      "label": "Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)",
      "fixedDifficulty": "8"
     }
    ]
   },
   "gas": {
    "receita": {
     "nome": "Gás do Sono",
     "tipo": "magica",
     "desafio": 9,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3",
     "defesa": "vigor",
     "defesa2": "mente",
     "efeitos": [
      {
       "id": "inconsciente",
       "anula": "vigor"
      },
      {
       "id": "lento",
       "anula": "vigor",
       "duradouro": true
      },
      {
       "id": "menos_defesas",
       "quantos": 2,
       "anula": "mente"
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 1.500 Vo — Peso 1</p>\n<p><strong>Gás do Sono</strong> — Desafio 9</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4</p>\n<h3>Interagir</h3>\n<p>Mente (Difícil - 12), Ação: Desarmar a armadilha.</p>\n<p>Mente (Difícil - 12), De uma cena a uma hora: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica inconsciente até o fim da cena (Vigor anula), fica lento além da cena — só cuidados médicos ou uma magia o anulam e sofre −2 nas defesas até o fim da cena (Mente anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma cena a uma hora. Rolagem de Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 1.500 Vo; 4 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 26 — a de Perceber do Desafio (12), +1 pela área (3m de raio), +14 pelas condições e efeitos (Inconsciente +10, Lento além da cena +2, −2 nas defesas +2), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; plantar: Mente contra 26 — na falha, à vista de todos; quem entra rola Percepção contra 11)",
    "acoes": [
     {
      "label": "Ataque da armadilha (Reação - Ação Única - Área): 3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4",
      "fixedDifficulty": "8"
     },
     {
      "label": "Preparar a armadilha (Mente contra 12 — de uma cena a uma hora; valem Lidar com Armadilhas e Conhecimento [Arcano]; cada falha perde de uma rodada a uma hora)",
      "fixedDifficulty": "12"
     },
     {
      "label": "Desarmar a armadilha (Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano])",
      "fixedDifficulty": "12"
     },
     {
      "label": "Colocar no mapa (3m de raio; plantar: Mente contra 26 — na falha, à vista de todos; quem entra rola Percepção contra 11)",
      "fixedDifficulty": "8"
     }
    ]
   },
   "musgo": {
    "receita": {
     "nome": "Musgo Venenoso",
     "tipo": "natural",
     "desafio": 7,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3"
    },
    "description": "<p><strong>Ameaça Natural</strong> — Peso 1</p>\n<p><strong>Musgo Venenoso</strong> — Desafio 7</p>\n<h3>Perceber</h3>\n<p>Resultado 10 - O personagem encontra a ameaça.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +9 (Esquiva), Veneno +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<p>Mente (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas, Sobrevivência e Conhecimento [Natureza] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 10)",
    "acoes": [
     {
      "label": "Ataque da armadilha (Reação - Ação Única - Área): 3m de raio, Ataque +9 (Esquiva), Veneno +3",
      "fixedDifficulty": "8"
     },
     {
      "label": "Desarmar a armadilha (Agilidade contra 11; valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno])",
      "fixedDifficulty": "11"
     },
     {
      "label": "Desarmar a armadilha (Mente contra 11; valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno])",
      "fixedDifficulty": "11"
     },
     {
      "label": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 10)",
      "fixedDifficulty": "8"
     }
    ]
   }
  };
  const daVelha48 = (k) => {
    const d = daVelha(V48, k, '0.48.0');
    d.system.actions = d.system.actions.map((a, i) => ({ ...a, label: V48[k].acoes[i].label, fixedDifficulty: V48[k].acoes[i].fixedDifficulty }));
    return d;
  };
  const u48 = Object.fromEntries(Object.keys(V48).map((k) => [k, M.acertarArmadilhaPlantar(daVelha48(k))]));
  const iguaisAsNovas = (k) => {
    const n = T.itemDaArmadilha(V48[k].receita);
    return u48[k]['system.actions'].every((a, i) => a.label === n.system.actions[i].label && a.fixedDifficulty === n.system.actions[i].fixedDifficulty)
      && u48[k]['system.description'] === n.system.description;
  };
  ok(iguaisAsNovas('boca') && iguaisAsNovas('gas') && u48.boca['system.actions'][1].fixedDifficulty === '10' && u48.boca['system.actions'][2].fixedDifficulty === '10'
     && u48.gas['system.actions'][2].fixedDifficulty === '26' && /Força \(Normal - 10\), Ação: Arrancar a mola\./.test(u48.boca['system.description'])
     && u48.boca['system.actions'][0].aaConfig === daVelha48('boca').system.actions[0].aaConfig
     && M.acertarArmadilhaPlantar(daVelha48('musgo')) === null,
     'as da 0.48.0: a Boca de Lobo prepara e desarma contra 10 (era 8), o Gás do Sono contra 26 (era 12) — nas ações e na ficha (também o que se faz contra Desarmar); o ataque fica; a ameaça natural não muda');
  ok(M.acertarArmadilhaPlantar(copia(nova)) === null && M.acertarArmadilhaPlantar(daVelha(V43, 'runa', '0.49.0')) === null
     && M.acertarArmadilhaPlantar({ type: 'equipamento', flags: {}, system: { actions: [] } }) === null,
     'a armadilha nova não muda; uma vez só (a marca da 0.49.0); equipamento comum, nada');
  // Pelo migrarMundo, com a 0.33.0 junto: a ficha sem o XP e com plantar, numa gravação só.
  const raw = daVelha(V43, 'runa');
  raw._id = 'armadilha0000044';
  raw.system.description = raw.system.description.replace('— Desafio 5</p>', '— Desafio 5 (Desafio 3 para o XP)</p>')
    + '\n<p><em>Vencer a armadilha — passar por ela sem que nenhum personagem seja abatido, ou desativá-la — dá 3 XP a cada personagem.</em></p>';
  raw.flags[MOD].armadilha.desafioXP = 3;
  const doc = { raw, updates: [], get id() { return raw._id; }, get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; }, toObject() { return copia(raw); },
    async update(upd) { this.updates.push(upd); aplicar(raw, upd); } };
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [{ name: 'Covil', items: [doc] }], packs: [] };
  avisos.length = 0;
  const n = await mig.migrarMundo(mundo);
  ok(n === 2 && doc.updates.length === 1 && raw.system.description === nova.system.description && !/XP/.test(raw.system.description)
     && raw.system.actions.at(-1).label === nova.system.actions.at(-1).label && raw.flags[MOD].armadilhaVersao === '0.33.0' && raw.flags[MOD].armadilhaPlantar === '0.49.0'
     && avisos.some((x) => /passaram a rolar para plantar no mapa/.test(x[1]) && /a cada 3m de raio no círculo ou a cada 6 m² no retângulo/.test(x[1]))
     && avisos.some((x) => /sem o XP do guia/.test(x[1])),
     'ao abrir o mundo: a 0.33.0 tira o XP e a de plantar escreve por cima disso (uma vê a descrição da outra), numa gravação só — e avisa');
  ok(await mig.migrarMundo(mundo) === 0 && doc.updates.length === 1, '…e na vez seguinte não muda nada');
  const c = mig.comMudancasNoSystem({ system: { a: 1, b: 2 }, flags: { x: 1 } }, { 'system.b': 3, 'flags.y': 2, 'system.c.d': 4 });
  ok(c.system.a === 1 && c.system.b === 3 && !('c' in c.system) && !c.flags.y, 'o que passa de uma migração de fora à seguinte: os campos do system');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
