// Testes da BARREIRA e do EMPURRAR PARA FORA (pedido de 20/12, 07:36 — sistema de 20/12):
// node tests/barreira.test.mjs (após python3 scripts/generate.py).
//   - o compêndio: a Barreira Arcana (aura dos inimigos que empurra para fora + a casca dos
//     aliados, que é a barreira) e o Empurrão Cinético (empurra para fora da emanação);
//   - o validador: o empurrar para fora só em ação de área; a barreira precisa de área que fica
//     e de rolagem (a dela, ou a de quem a ergue em cadeia com "escolher");
//   - a cola de barreiras.mjs: a casca recebe a rolagem congelada da área principal e cai junto
//     com ela; quem age é o Mestre ativo;
//   - o visual: a cúpula do tamanho da área (o diâmetro em casas do grid), presa ao token na
//     aura, que segue a animação da ação que ergue a barreira e a configuração do mundo;
//   - a Criação de Magias: toda metamagia na Barreira Arcana mantém a casca limpa (nada dos
//     alvos nela) e com a área da principal; as "em você" vão nos aliados da barreira;
//   - a migração 0.28.0: a Barreira Arcana e o Empurrão Cinético das fichas viram os novos.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

class ApplicationV2 {
  #state = 0;
  #element = null;
  options;
  position = {};
  constructor(options = {}) { this.options = Object.freeze({ ...this.constructor.DEFAULT_OPTIONS, ...options }); }
  get state() { return this.#state; }
  get element() { return this.#element; }
  get id() { return 'app-1'; }
  get title() { return this.options.window?.title ?? ''; }
  get window() { return {}; }
  get rendered() { return this.#state === 2; }
  async render() { this.#state = 2; return this; }
  async close() { this.#state = -1; }
}
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(m), warn() {} } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const dir = path.join(raiz, 'packs-source', 'magias');
const brutos = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
const comoDoc = (raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
  toObject() { return JSON.parse(JSON.stringify({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} })); } });
const todas = brutos.map(comoDoc);
globalThis.game = { packs: new Map([[`${MOD}.magias`, { getDocuments: async () => todas }]]), items: [] };

const B = await import('../esmodules/barreiras.mjs');
const A = await import('../esmodules/animacoes.mjs');
const sf = await import('../esmodules/spellforge.mjs');
const mig = await import('../esmodules/migracoes.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const lerRef = (ref) => { const [tipo, id, i, ...nome] = String(ref).split('|'); return { tipo, id, indice: Number(i), nome: nome.join('|') }; };
const bruto = (nome) => copia(brutos.find((d) => d.name === nome));
const BARREIRA = bruto('Barreira Arcana');
const EMPURRAO = bruto('Empurrão Cinético');
const empurra = (a) => (a?.appliesEffects ?? []).find((e) => e.fxType === 'pushOut');

/** O validador do compêndio sobre documentos soltos: [código, saída]. */
function validar(docs) {
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'barreira-'));
  fs.mkdirSync(path.join(tmpd, 'packs-source', 'magias'), { recursive: true });
  docs.forEach((d, i) => fs.writeFileSync(path.join(tmpd, 'packs-source', 'magias', `${String(i).padStart(5, '0')}.json`), JSON.stringify(d)));
  let saida = '';
  let cod = 0;
  try {
    saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' });
  } catch (err) { cod = err.status; saida = `${err.stdout}${err.stderr}`; }
  fs.rmSync(tmpd, { recursive: true, force: true });
  return [cod, saida];
}

console.log('1) O compêndio: a Barreira Arcana e o Empurrão Cinético');
{
  const [p, c] = BARREIRA.system.actions;
  ok(BARREIRA.system.actions.length === 2, 'Barreira Arcana: duas ações — a aura dos inimigos e, logo depois, a casca (a barreira)');
  ok(p.canRoll && p.rollAttr === 'conjuracao' && p.defenseAttr === 'mente' && p.targetMode === 'aura' && p.area === '@nivel'
     && p.areaFilter === 'enemies' && !p.includeSelf && p.persistArea && p.persistTrigger === 'both' && p.persistSustain === 'standard'
     && p.persistRounds === '0' && p.costMp === '1' && !p.isBarrier,
     'a principal: aura de 1m × Nível que acompanha você — Conjuração vs Mente dos inimigos ao erguê-la, ao entrar e no começo do turno; sustentada');
  ok(p.appliesEffects.length === 1 && empurra(p)?.fxValue === '0' && empurra(p).fxPolarity === 'negative',
     'quem falha é empurrado para fora (encostado na borda) — efeito prejudicial');
  ok(!p.chainActions.length && !p.preActivations.length && B.indicesDasCascas(BARREIRA, 0).join() === '1' && B.principalDaCasca(BARREIRA, 1) === 0,
     'a casca NÃO vai em cadeia (o sistema roda a cadeia de uma área a cada disparo — cada inimigo que entrasse ergueria outra): quem a ergue é o módulo, junto com a aura');
  ok(c.isBarrier === true && !c.canRoll && !c.vsDifficulty && c.targetMode === 'aura' && c.area === p.area && c.areaFilter === 'allies'
     && c.includeSelf && c.persistArea && c.persistRounds === p.persistRounds && c.persistSustain === 'none' && c.costMp === '0'
     && c.actionCost === 'none' && !c.appliesEffects.length && /^↳/.test(c.label),
     'a casca: a mesma aura, dos aliados (com você), sem rolar — a barreira; não cobra nada, não sustenta (cai junto)');
  ok(A.ehCascaDeBarreira(c) && !A.ehCascaDeBarreira(p) && B.ehPrincipal(p) && !B.ehPrincipal(c), 'quem é a casca e quem é a principal');
  ok(!c.aaConfig && !c.animFile && A.animacaoAutomatica(p.aaConfig), 'a casca não anima sozinha (a cúpula é a de barreiras.mjs); a principal tem a animação automática');
  ok(/empurrados para fora da barreira/.test(BARREIRA.system.description) && /devem superar sua rolagem de Conjuração/.test(BARREIRA.system.description),
     'a descrição do livro segue a mesma');
  const e = EMPURRAO.system.actions[0];
  ok(EMPURRAO.system.actions.length === 1 && e.targetMode === 'aura' && e.area === '5' && e.areaFilter === 'all' && !e.persistArea
     && empurra(e)?.fxValue === '0' && !e.movement.enabled && e.damage === '1' && e.damageType === 'concussao'
     && /empurra para fora da emanação/.test(e.label),
     'Empurrão Cinético: Concussão +1 na emanação de 5m, e quem falha sai dela (o empurrão de 2m saiu)');
}

console.log('2) O validador');
{
  let [cod, saida] = validar([BARREIRA, EMPURRAO]);
  ok(cod === 0, `as duas do compêndio passam: ${saida.trim().split('\n')[0]}`);
  const semArea = copia(EMPURRAO);
  semArea.system.actions[0].targetMode = 'target';
  [cod, saida] = validar([semArea]);
  ok(cod !== 0 && /empurrar para fora numa ação sem área/.test(saida), 'empurrar para fora numa ação de alvo: erro (não há de onde empurrar)');
  const semPersist = copia(BARREIRA);
  semPersist.system.actions[1].persistArea = false;
  [cod, saida] = validar([semPersist]);
  ok(cod !== 0 && /barreira sem emanação contínua/.test(saida), 'barreira sem área que fica: erro');
  const solta = copia(BARREIRA);
  solta.system.actions = [solta.system.actions[1]];
  [cod, saida] = validar([solta]);
  ok(cod !== 0 && /barreira sem rolagem/.test(saida), 'casca sem a área que rola antes dela: erro (ela não barraria nada)');
  const trocada = copia(BARREIRA);
  trocada.system.actions.reverse();
  [cod, saida] = validar([trocada]);
  ok(cod !== 0 && /barreira sem rolagem/.test(saida), 'casca antes da principal: erro (quem a ergue é a área de cima)');
  const emCadeia = copia(BARREIRA);
  emCadeia.system.actions[0].chainActions = [{ ref: `action|${BARREIRA._id}|1|Barreira Arcana`, when: 'always', targets: 'pick', enabled: true }];
  [cod, saida] = validar([emCadeia]);
  ok(cod !== 0 && /a casca da barreira não vai em cadeia/.test(saida), 'casca em cadeia: erro (o sistema a ergueria de novo a cada disparo da aura)');
  const naoBool = copia(BARREIRA);
  naoBool.system.actions[1].isBarrier = 'sim';
  [cod, saida] = validar([naoBool]);
  ok(cod !== 0 && /isBarrier deveria ser bool/.test(saida), 'isBarrier que não é sim/não: erro');
  const rolando = copia(BARREIRA);
  rolando.system.actions = [{ ...rolando.system.actions[0], isBarrier: true }];
  [cod, saida] = validar([rolando]);
  ok(cod === 0, 'uma barreira que rola ela mesma (uma ação só) passa');
}

console.log('3) A cola de barreiras.mjs: o módulo ergue a casca, passa a rolagem, move e derruba');
// Uma cena falsa com áreas (Region no V14 / MeasuredTemplate no V13): update aplica as chaves com ponto.
const aplicar = (raw, u) => {
  for (const [k, v] of Object.entries(u)) {
    const partes = k.split('.');
    let o = raw;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = v;
  }
};
const cena = { id: 'cena1', grid: { distance: 1.5 } };
const LIA = { name: 'Lia', system: { rollHidden: false } };
const ALIADO = { name: 'Brutus', lado: 'ally' };
const INIMIGO = { name: 'Orc', lado: 'enemy' };
const ITEM = { id: BARREIRA._id, name: BARREIRA.name, actor: LIA, system: copia(BARREIRA.system) };
const UUID = `Actor.a1.Item.${ITEM.id}`;
const itens = { [UUID]: ITEM };
const buscar = async (u) => itens[u] ?? null;
const ema = (indice, extra = {}) => ({ itemUuid: UUID, actorUuid: 'Actor.a1', actionIndex: indice, actionLabel: ITEM.system.actions[indice].label,
  attackTotal: null, isBarrier: !!ITEM.system.actions[indice].isBarrier, trigger: 'both', sustain: indice === 0 ? 'standard' : '',
  durMode: 'scene', radius: 4, ...extra });
const area = (id, e, { follow = 'tok1', distance = 4, t = 'circle', marca = null, x = 300, y = 450 } = {}) => ({
  id, parent: cena, t, x, y, distance, direction: 0, angle: 0, width: 0, atualizacoes: [],
  flags: { 'ligeia-rpg': { emanation: e, ...(follow ? { follow } : {}) }, ...(marca ? { [MOD]: marca } : {}) },
  async update(u) { this.atualizacoes.push(u); aplicar(this, u); },
});
// O sistema falso: as áreas da cena, criar/mover/apagar, o ponto na área e a ação (rollItemAction).
let NA_CENA = [];
const apagadas = [];
const criadas = [];
const movidas = [];
const rodadas = [];
let nId = 0;
const sisAreas = {
  areasDaCena: () => NA_CENA,
  apagarAreas: async (c, ids) => { apagadas.push(...ids); NA_CENA = NA_CENA.filter((x) => !ids.includes(x.id)); },
  criarAreas: async (c, lista) => lista.map((d) => {
    const nova = area(`N${++nId}`, d.flags['ligeia-rpg'].emanation, { follow: d.flags['ligeia-rpg'].follow ?? null, distance: d.distance, t: d.t, x: d.x, y: d.y });
    nova.flags[MOD] = d.flags[MOD];
    nova.dados = d;
    criadas.push(nova);
    NA_CENA.push(nova);
    return nova;
  }),
  atualizarAreas: async (c, ups) => { movidas.push(...ups); for (const u of ups) { const a = NA_CENA.find((x) => x.id === u._id); if (a) Object.assign(a, u); } },
  pontoNaGeometria: (geo, p) => Math.hypot(p.x - geo.x, p.y - geo.y) <= geo.distance * 100,
};
const sisDice = {
  rollItemAction: async (o) => { rodadas.push(o); },
  passesAreaFilter: (quem, alvo, filtro) => (filtro === 'all' ? true : filtro === 'allies' ? (alvo === quem || alvo.lado === 'ally') : (alvo !== quem && alvo.lado === 'enemy')),
};
B.trocarImportador(async (caminho) => {
  if (caminho === 'helpers/areas.mjs') return sisAreas;
  if (caminho === 'helpers/dice.mjs') return sisDice;
  throw new Error(caminho);
});
const tk = (id, actor, x, y) => ({ id, actor, center: { x, y } });
const gMesa = { canvas: { scene: cena, tokens: { placeables: [tk('tok1', LIA, 300, 450), tk('t2', ALIADO, 350, 450), tk('t3', INIMIGO, 320, 470), tk('t4', { name: 'Longe', lado: 'ally' }, 3000, 3000)] } },
  game: { user: { id: 'gm', color: '#ff0000' } } };
{
  const comDuas = { system: { actions: [ITEM.system.actions[0], ITEM.system.actions[1], { ...ITEM.system.actions[0], label: 'Outra área' }, ITEM.system.actions[1], { label: 'texto', canRoll: false }] } };
  ok(B.indicesDasCascas(comDuas, 0).join() === '1' && B.indicesDasCascas(comDuas, 2).join() === '3' && !B.indicesDasCascas(comDuas, 1).length
     && B.principalDaCasca(comDuas, 3) === 2 && B.principalDaCasca(comDuas, 1) === 0 && B.principalDaCasca(comDuas, 4) === -1,
     'cada casca é da área que rola logo antes dela (duas principais no item: cada uma com a sua)');

  // A cast: a aura aparece no mapa (sem rolagem ainda) — o módulo ergue a casca no mesmo lugar, presa ao mesmo token.
  const principal = area('A', ema(0), { distance: 6 });
  NA_CENA = [principal];
  let feitas = await B.erguerCascas(principal, { buscar, g: gMesa });
  const nova = feitas[0];
  const en = nova?.flags['ligeia-rpg'].emanation;
  ok(feitas.length === 1 && nova.dados.t === 'circle' && nova.dados.x === 300 && nova.dados.y === 450 && nova.dados.distance === 6
     && nova.flags['ligeia-rpg'].follow === 'tok1' && nova.flags[MOD].principal === 'A',
     'a aura apareceu: a casca nasce do mesmo tamanho (6m), no mesmo lugar, presa ao mesmo token, marcada como da aura');
  ok(en.isBarrier === true && en.actionIndex === 1 && en.actionLabel === ITEM.system.actions[1].label && en.sustain === '' && en.trigger === 'both'
     && en.attackTotal === null && en.itemUuid === UUID && en.actorUuid === 'Actor.a1' && en.durMode === 'scene',
     'a emanação da casca: a ação-casca, barreira, sem sustentação (cai com a aura), ainda sem rolagem; a duração da aura');
  ok(!rodadas.length, 'sem a rolagem da aura, a ação da casca ainda não roda');
  ok(!(await B.erguerCascas(principal, { buscar, g: gMesa })).length && criadas.length === 1, 'erguer de novo (a cena colada, a área duplicada): a casca já está lá — nada');
  ok(!(await B.erguerCascas(nova, { buscar, g: gMesa })).length && !(await B.erguerCascas(area('X', { ...ema(0), itemUuid: 'nada' }), { buscar, g: gMesa })).length,
     'a própria casca não ergue nada; sem o item, nada');

  // A rolagem congelada chega na aura (o sistema, depois de resolver): a casca recebe a mesma e a ação dela roda, uma vez.
  principal.flags['ligeia-rpg'].emanation.attackTotal = 17;
  const deOutra = area('D', ema(1), { marca: { principal: 'Z' } });
  const outraMagia = area('E', { ...ema(1), itemUuid: 'Actor.a1.Item.outro' });
  NA_CENA.push(deOutra, outraMagia);
  let n = await B.passarRolagem(principal, { buscar, g: gMesa });
  ok(n === 1 && nova.flags['ligeia-rpg'].emanation.attackTotal === 17 && !deOutra.atualizacoes.length && !outraMagia.atualizacoes.length,
     'a rolagem congelada da aura (17) vai para a casca dela — a de outra conjuração e a de outra magia ficam');
  const r = rodadas[0];
  ok(rodadas.length === 1 && r.action === ITEM.system.actions[1] && r.item === ITEM && r.actor === LIA && r.areaId === nova.id
     && r.overrideTargets.map((x) => x.name).join() === 'Lia,Brutus',
     'a ação da casca roda uma vez, nos aliados dentro dela (você e o Brutus; o Orc e o aliado longe, não) — o aviso no chat e as metamagias "em você"');
  ok(await B.passarRolagem(principal, { buscar, g: gMesa }) === 0 && rodadas.length === 1, 'a rolagem de novo: a casca já tem — nada roda outra vez');
  ok(await B.passarRolagem(nova, { buscar, g: gMesa }) === 0, 'a casca não passa nada adiante');

  // A rolagem chegou antes de a casca ser erguida: ela já nasce valendo, e a ação roda.
  const rapida = area('R', ema(0, { attackTotal: 14 }), { distance: 3 });
  NA_CENA.push(rapida);
  feitas = await B.erguerCascas(rapida, { buscar, g: gMesa });
  ok(feitas[0]?.flags['ligeia-rpg'].emanation.attackTotal === 14 && rodadas.length === 2 && rodadas[1].areaId === feitas[0].id,
     'a aura já tinha a rolagem: a casca nasce valendo 14 e a ação dela roda');

  // A aura posta longe (não acompanha ninguém) foi remoldada ou arrastada: a casca vai junto.
  const longe = area('L', ema(0, { attackTotal: 12 }), { follow: null, distance: 4, x: 900, y: 900 });
  NA_CENA.push(longe);
  const [cascaLonge] = await B.erguerCascas(longe, { buscar, g: gMesa });
  ok(cascaLonge && !cascaLonge.flags['ligeia-rpg'].follow && cascaLonge.dados.x === 900, 'a área posta longe: a casca nasce em cima dela (sem token para acompanhar)');
  Object.assign(longe, { x: 1200, y: 600, distance: 8 });
  n = await B.moverCascas(longe, { buscar, g: gMesa });
  ok(n === 1 && movidas.at(-1)._id === cascaLonge.id && movidas.at(-1).x === 1200 && movidas.at(-1).y === 600 && movidas.at(-1).distance === 8,
     'a área mudou de lugar e de tamanho: a casca vai junto');
  ok(await B.moverCascas(longe, { buscar, g: gMesa }) === 0, 'já no mesmo lugar: nada');
  ok(await B.moverCascas(principal, { buscar, g: gMesa }) === 0, 'a aura que acompanha o token: o sistema move as duas — nada a fazer');

  // A aura saiu do mapa: as cascas dela saem junto.
  n = await B.derrubarCascas(principal, { buscar, g: gMesa });
  ok(n === 1 && apagadas.join() === nova.id && !NA_CENA.includes(nova) && NA_CENA.includes(deOutra) && NA_CENA.includes(feitas[0]),
     'a aura saiu do mapa: a casca dela sai junto; as das outras conjurações ficam');
  ok(await B.derrubarCascas(deOutra, { buscar, g: gMesa }) === 0, 'apagar uma casca não apaga mais nada');
  delete itens[UUID];
  ok(await B.derrubarCascas(rapida, { buscar, g: gMesa }) === 1, 'sem o item (apagado da ficha), a casca marcada como da área sai do mesmo jeito');
  itens[UUID] = ITEM;

  // A ficha: o botão da casca sai (ela sobe sozinha com a aura); o da aura fica.
  const botao = (itemId, k) => ({ dataset: { actionIndex: String(k) }, removido: false, remove() { this.removido = true; },
    closest: (sel) => (sel === '[data-item-id]' ? { dataset: { itemId } } : null) });
  const botoes = [botao(ITEM.id, 0), botao(ITEM.id, 1), botao('outro', 1)];
  const ficha = { document: { items: { get: (id) => (id === ITEM.id ? ITEM : id === 'outro' ? { id: 'outro', system: { actions: [{}, { label: 'Golpe', canRoll: true }] } } : null) } },
    element: { querySelectorAll: (sel) => (sel === '[data-action="itemRoll"]' ? botoes : []) } };
  ok(B.esconderCascas(ficha) === 1 && !botoes[0].removido && botoes[1].removido && !botoes[2].removido,
     'na ficha, o botão "↳ a barreira" sai (usada à parte, a casca não barraria nada); o da aura e os de outros itens ficam');

  const jogo = (eu, gm, ativos = []) => ({ game: { user: { id: eu, isGM: eu === gm }, users: Object.assign(ativos, { activeGM: gm ? { id: gm } : null }) } });
  ok(B.souQuemAge('j1', jogo('gm', 'gm')) && !B.souQuemAge('gm', jogo('j1', 'gm')) && B.souQuemAge('j1', jogo('j1', null))
     && !B.souQuemAge('j2', jogo('j1', null)), 'quem age: o Mestre ativo; sem Mestre na mesa, quem fez a mudança');
}

console.log('4) O visual: a cúpula do tamanho da área');
{
  const db = { getEntry: (c) => (c === 'jb2a.antilife_shell.blue' ? [{ dbPath: 'jb2a.antilife_shell.blue.01' }] : null) };
  const cA = area('VA', ema(1, { attackTotal: 15 }), { distance: 6 });
  let v = B.visualDaBarreira(cA, { db, gridDistance: 1.5 });
  ok(v?.arquivo === 'jb2a.antilife_shell.blue' && v.casas === 8 && v.token === 'tok1' && v.opacidade === B.CUPULA.opacidade,
     'raio 6m num grid de 1,5m: a cúpula tem 8 casas de diâmetro, presa ao token da aura (a Antilife Shell do JB2A gratuito)');
  v = B.visualDaBarreira(area('VB', ema(1), { follow: null, distance: 3 }), { db, gridDistance: 1.5 });
  ok(v?.casas === 4 && !v.token && v.x === 300 && v.y === 450, 'a área que não acompanha ninguém: no centro dela (3m de raio → 4 casas)');
  ok(B.visualDaBarreira(area('VC', ema(1), { t: 'cone' }), { db }) === null, 'cone ou linha: sem cúpula (ela é redonda)');
  ok(B.visualDaBarreira(area('VD', ema(0)), { db }) === null, 'a área que não é barreira: sem cúpula');
  ok(B.visualDaBarreira(cA, { db: { getEntry: () => null } }) === null, 'sem o JB2A na mesa: sem cúpula');
  const comAA = { getEntry: (c) => (c.startsWith('autoanimations.static.spell.antilifeshell') ? [{ dbPath: c }] : null) };
  ok(B.visualDaBarreira(cA, { db: comAA, gridDistance: 1.5 })?.arquivo === 'autoanimations.static.spell.antilifeshell.01.blue',
     'com o Automated Animations, a chave dele vem primeiro');
  const v14 = area('VE', ema(1), { follow: null });
  delete v14.distance;
  v14.flags['ligeia-rpg'].geo = { t: 'circle', x: 10, y: 20, distance: 4.5 };
  ok(B.visualDaBarreira(v14, { db, gridDistance: 1.5 })?.casas === 6, 'V14 (Region): o raio vem da geometria gravada pelo sistema');
  ok(B.visualDaBarreira(v14, { db, gridDistance: 1.5, sis: { geometriaDe: () => ({ t: 'circle', x: 0, y: 0, distance: 3 }) } })?.casas === 4,
     'com o helper do sistema, a geometria é a dele');

  // A Sequence falsa: grava a cadeia de chamadas.
  const tocadas = [];
  const encerradas = [];
  let tocandoAgora = new Set();
  class Fx {
    constructor() { this.c = []; }
    file(x) { this.c.push(`file:${x}`); return this; }
    attachTo(t) { this.c.push(`attachTo:${t.id}`); return this; }
    atLocation(p) { this.c.push(`atLocation:${p.x},${p.y}`); return this; }
    size(n, o) { this.c.push(`size:${n}:${o?.gridUnits}`); return this; }
    opacity(o) { this.c.push(`opacity:${o}`); return this; }
    fadeIn() { return this; }
    fadeOut() { return this; }
    scaleIn() { this.c.push('scaleIn'); return this; }
    persist() { this.c.push('persist'); return this; }
    name(n) { this.c.push(`name:${n}`); return this; }
    locally() { this.c.push('locally'); return this; }
  }
  class Sequence { effect() { this.fx = new Fx(); return this.fx; } play() { tocadas.push(this.fx.c); return Promise.resolve(); } }
  let ligada = true;
  const g = {
    game: { settings: { get: () => ligada } },
    Sequence,
    Sequencer: { Database: db, EffectManager: { getEffects: ({ name }) => (tocandoAgora.has(name) ? [{}] : []), endEffects: ({ name }) => encerradas.push(name) } },
    canvas: { scene: cena, grid: { distance: 1.5 }, tokens: { get: (id) => (id === 'tok1' ? { id } : null) } },
    fromUuid: buscar,
  };
  let tocou = await B.tocarVisual(cA, { g, buscar });
  ok(tocou && tocadas.length === 1 && tocadas[0].join(' ') === `file:jb2a.antilife_shell.blue attachTo:tok1 size:8:true opacity:${B.CUPULA.opacidade} persist name:${B.nomeDoVisual('VA')} locally scaleIn`,
     'toca a cúpula presa ao token, 8 casas, persistente, com nome (para encerrar depois) e só nesta tela');
  tocandoAgora = new Set([B.nomeDoVisual('VA')]);
  ok(!(await B.tocarVisual(cA, { g, buscar })) && tocadas.length === 1, 'já tocando nesta tela: não toca de novo');
  tocandoAgora = new Set();
  ligada = false;
  ok(!(await B.tocarVisual(cA, { g, buscar })), 'a configuração "Cúpula das barreiras no mapa" desligada: nada');
  ligada = true;
  ITEM.system.actions[0].aaEnabled = false;
  ok(!(await B.tocarVisual(cA, { g, buscar })), 'a animação da ação que ergue a barreira desligada (○ na ficha): sem cúpula');
  ITEM.system.actions[0].aaEnabled = true;
  const semAnim = ITEM.system.actions[0].aaConfig;
  ITEM.system.actions[0].aaConfig = null;
  ok(!(await B.tocarVisual(cA, { g, buscar })), 'a animação removida (✕): sem cúpula');
  ITEM.system.actions[0].aaConfig = semAnim;
  ok(!(await B.tocarVisual(area('VF', ema(1), { follow: 'tok9' }), { g: { ...g, canvas: { ...g.canvas, scene: { id: 'outra' } } }, buscar })),
     'a área de outra cena (não a que está aberta): nada');
  tocou = await B.tocarVisual(area('VG', ema(1), { follow: 'tokSumido', distance: 3 }), { g, buscar });
  ok(tocou && tocadas.at(-1).includes('atLocation:300,450') && tocadas.at(-1).includes('size:4:true'), 'o token que a aura acompanha não está na tela: a cúpula fica no centro');
  B.encerrarVisual('VA', g);
  ok(encerradas.join() === B.nomeDoVisual('VA'), 'encerrar: pelo nome da cúpula daquela área');
  NA_CENA = [area('S1', ema(1), { distance: 3 }), area('S2', ema(0)), area('S3', ema(1), { distance: 6 })];
  tocadas.length = 0;
  ok(await B.sincronizarVisuais(cena, g) === 2 && tocadas.length === 2, 'ao abrir a cena: uma cúpula por barreira de pé');
  ok(!(await B.tocarVisual(cA, { g: { ...g, Sequence: undefined }, buscar })), 'sem o Sequencer: nada (e nada quebra)');
}

console.log('5) A conta do empurrar para fora com a Magia Dimensional');
ok(sf.margemDoEmpurrao('5', '0', 1) === '5' && sf.margemDoEmpurrao('5', '0', 2) === '10' && sf.margemDoEmpurrao('5', '0', 0) === '0',
   'Empurrão Cinético (5m): até 10m de você com uma Dimensional (margem 5), até 15m com duas (margem 10)');
ok(sf.margemDoEmpurrao('@nivel', '0', 1) === '@nivel' && sf.margemDoEmpurrao('@nivel', '0', 2) === '2*@nivel'
   && sf.margemDoEmpurrao('5', '1', 1) === '7' && sf.margemDoEmpurrao('2*@nivel', '1', 1) === '2*@nivel+2',
   'com o raio em fórmula: (n + 1) × (raio + margem) − raio');
ok(B.margemDoEmpurrao === sf.margemDoEmpurrao, 'a mesma conta na Criação de Magias e na migração (barreiras.mjs)');

console.log('6) A Criação de Magias: toda metamagia na Barreira Arcana');
const M = sf.METAMAGIAS;
const baseB = todas.find((d) => d.name === 'Barreira Arcana');
const forjar = (meta, palavra, escolha = {}, tier = 'Intermediária', extra = {}) => sf.construirMagia({
  base: baseB, tier, nome: '', palavra1: 'forjuri', palavra2: palavra, palavra3: extra.p3 ?? '', pecs: extra.pecs ?? [], ajuste: 0,
  meta2: meta, meta3: extra.meta3 ?? null, escolha2: escolha, escolha3: extra.escolha3 ?? {} }, { animar: false });
const cascaDe = (d) => d.system.actions.find(A.ehCascaDeBarreira);
const quemErgue = (d, casca) => d.system.actions[B.principalDaCasca(d, d.system.actions.indexOf(casca))];
const emCadeia = (d, casca) => d.system.actions.some((a) => [...(a.chainActions ?? []), ...(a.preActivations ?? [])]
  .some((e) => lerRef(e.ref).indice === d.system.actions.indexOf(casca)));
{
  const variantes = [];
  const problemas = [];
  let comCasca = 0;
  let semCasca = 0;
  for (const [palavra, lista] of Object.entries(M)) {
    for (const meta of lista) {
      const escolhas = meta.alvoOuVoce ? [{}, { quem: 'voce' }] : [{}];
      for (const escolha of escolhas) {
        let d;
        try { d = await forjar(meta, palavra, escolha); } catch (e) { problemas.push(`${meta.name}: ${e.message}`); continue; }
        variantes.push(d);
        const casca = cascaDe(d);
        if (!casca) {
          // Sem área que fique no mapa (a Dimensional "viram alvo"...), não há o que proteger.
          const principal = d.system.actions.find((a) => String(a.label).startsWith('Barreira Arcana'));
          if (principal?.persistArea && B.MODOS_DE_AREA.includes(principal.targetMode)) problemas.push(`${meta.name}: a casca sumiu`);
          semCasca++;
          continue;
        }
        comCasca++;
        const p = quemErgue(d, casca);
        if (!p) { problemas.push(`${meta.name}: ninguém ergue a casca`); continue; }
        if (emCadeia(d, casca)) problemas.push(`${meta.name}: a casca foi para a cadeia (o sistema a ergueria a cada disparo)`);
        if (casca.appliesEffects.length || casca.damage || casca.canRoll || casca.areaFilter !== 'allies') {
          problemas.push(`${meta.name}: a casca ganhou o que é dos alvos (${casca.appliesEffects.map((e) => e.label).join(', ')})`);
        }
        for (const campo of ['targetMode', 'area', 'range', 'persistRounds', 'persistDurationMode']) {
          if (String(casca[campo]) !== String(p[campo])) problemas.push(`${meta.name}: a casca com ${campo} ${casca[campo]} ≠ ${p[campo]}`);
        }
        if (casca.costMp !== '0' || casca.persistSustain !== 'none') problemas.push(`${meta.name}: a casca cobra ou sustenta`);
        if (!empurra(p)) problemas.push(`${meta.name}: a principal perdeu o empurrar para fora`);
      }
    }
  }
  ok(!problemas.length && comCasca > 40, `${variantes.length} variantes (${comCasca} com a barreira, ${semCasca} sem área no mapa): a casca sempre limpa, com a área da principal${problemas.length ? ` — ${problemas.slice(0, 4).join(' | ')}` : ''}`);
  const [cod, saida] = validar(variantes);
  ok(cod === 0, `todas passam no validador: ${saida.trim().split('\n')[0]}`);
  if (cod) console.log(saida.split('\n').slice(0, 12).join('\n'));

  const [palDef, listaDef] = Object.entries(M).find(([, l]) => l.some((m) => m.name === 'Magia Defensora'));
  const defensora = listaDef.find((m) => m.name === 'Magia Defensora');
  let d = await forjar(defensora, palDef, { quem: 'voce' });
  const casca = cascaDe(d);
  const sub = d.system.actions.find((a) => /^↳ Magia Defensora/.test(a.label));
  const k = d.system.actions.indexOf(sub);
  ok(sub && /\(você e os aliados na barreira\)/.test(sub.label) && sub.targetMode === 'target' && sub.includeSelf
     && casca.chainActions.some((e) => lerRef(e.ref).indice === k && e.when === 'always' && e.targets === 'same')
     && !d.system.actions[0].chainActions.some((e) => lerRef(e.ref).indice === k),
     'Magia Defensora "em você": vai em você e nos aliados dentro da barreira (em cadeia da casca, sempre, nos mesmos) — o livro');
  d = await forjar(defensora, palDef, {});
  ok(!cascaDe(d).chainActions.length, 'a mesma no alvo: nos inimigos atingidos (nada na casca)');
  const ampliada = Object.values(M).flat().find((m) => m.name === 'Magia Ampliada');
  if (ampliada) {
    const palAmp = Object.entries(M).find(([, l]) => l.includes(ampliada))[0];
    d = await forjar(ampliada, palAmp, {});
    const p0 = d.system.actions[0];
    ok(p0.area !== '@nivel' && cascaDe(d)?.area === p0.area, `Magia Ampliada: a barreira cresce com a área (${p0.area}) — a cúpula segue o raio de verdade`);
  }
  const majesto = M.majesto?.find((m) => m.kind === 'range2x');
  if (majesto) {
    d = await forjar(majesto, 'majesto', { dimensional: 'alvo' });
    const c = cascaDe(d);
    const p0 = d.system.actions[0];
    ok(!c || (c.targetMode === p0.targetMode && c.range === p0.range && c.area === p0.area),
       `Dimensional "viram alvo": a casca tem a área da principal (${p0.targetMode}) — no mapa, o módulo a ergue em cima da área que a principal pôs`);
  }
}

console.log('7) A migração 0.28.0: a Barreira Arcana e o Empurrão Cinético das fichas');
// Como a 0.27.0 deixava: a área "no seu espaço", só no começo do turno, sem efeito nem casca, o escudo como animação.
const barreiraVelha = (extra = {}) => {
  const d = copia(BARREIRA);
  const a = d.system.actions[0];
  d.system.actions = [a];
  Object.assign(a, { label: 'Barreira Arcana (Conjuração vs Mente — emanação: ponha a área no seu espaço)', targetMode: 'area', range: '1',
    persistTrigger: 'turn', appliesEffects: [], chainActions: [] });
  a.aaConfig.primary.video = { ...a.aaConfig.primary.video, menuType: 'shieldspell', animation: 'complete', variant: '01', color: 'blue' };
  d.flags = {};
  return Object.assign(d, extra);
};
const empurraoVelho = (dist = '2') => {
  const d = copia(EMPURRAO);
  const a = d.system.actions[0];
  Object.assign(a, { label: 'Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra)', appliesEffects: [] });
  a.movement = { ...a.movement, enabled: true, distance: dist };
  d.flags = {};
  return d;
};
{
  ok(mig.VERSAO_AREAS === '0.28.0' && mig.MAGIAS_DAS_AREAS.join() === 'Barreira Arcana,Empurrão Cinético', 'a versão e as duas magias');
  let upd = mig.acertarAreas(barreiraVelha(), BARREIRA.system);
  ok(upd && upd[`flags.${MOD}.areas`] === '0.28.0' && JSON.stringify(upd['system.actions']) === JSON.stringify(BARREIRA.system.actions),
     'a Barreira Arcana do compêndio de antes vira EXATAMENTE a nova: aura, empurra para fora, ergue a casca (e a animação automática nova)');
  const comAura = barreiraVelha();
  comAura.system.actions[0].label = 'Barreira Arcana (Conjuração vs Mente — aura: acompanha você)';
  comAura.system.actions[0].targetMode = 'aura';
  comAura.system.actions[0].range = '';
  upd = mig.acertarAreas(comAura, BARREIRA.system);
  ok(upd?.['system.actions'][0].label === BARREIRA.system.actions[0].label && upd['system.actions'].length === 2,
     'a que já era aura (a peculiaridade Alcance (Aura) de antes): o mesmo rótulo novo, e a casca');
  const puxada = barreiraVelha();
  puxada.system.actions[0].aaConfig = { menu: 'ontoken', label: 'minha', primary: { video: { animation: 'fogo' } } };
  upd = mig.acertarAreas(puxada, BARREIRA.system);
  ok(upd?.['system.actions'][0].aaConfig.label === 'minha', 'a animação que você puxou fica');
  const semAnim = barreiraVelha();
  semAnim.system.actions[0].aaConfig = null;
  semAnim.system.actions[0].aaName = '';
  upd = mig.acertarAreas(semAnim, BARREIRA.system);
  ok(upd && !upd['system.actions'][0].aaConfig, 'sem animação (a criada com as animações desligadas): continua sem');

  // Criada na oficina: outro nome, a receita diz a base, a Ampliada e a Magia Defensora "em você" (de antes: em si).
  const forjada = barreiraVelha({ _id: 'forjada000000001', name: 'Muralha do Grifo', flags: { [MOD]: { receita: { base: 'Barreira Arcana' } } } });
  const fa = forjada.system.actions[0];
  fa.area = '2*@nivel';
  fa.label = 'Barreira Arcana (Conjuração vs Mente — emanação: ponha a área no seu espaço) — área 2m × Nível';
  const subVelha = { ...copia(fa), label: '↳ Magia Defensora (você): +1 Bloqueio (cena)', targetMode: 'self', includeSelf: true,
    canRoll: false, persistArea: false, costMp: '0', actionCost: 'none', persistSustain: 'none', chainActions: [], appliesEffects: [], aaConfig: null, aaName: '' };
  const outraSub = { ...copia(subVelha), label: '↳ Efeito de Magia Atordoante (Conjuração vs Esquiva)', targetMode: 'target', includeSelf: false, canRoll: true };
  forjada.system.actions.push(subVelha, outraSub);
  fa.chainActions = [
    { ref: `action|forjada000000001|1|Muralha do Grifo`, when: 'always', targets: 'own', enabled: true },
    { ref: `action|forjada000000001|2|Muralha do Grifo`, when: 'hit', targets: 'hitOnly', enabled: true },
  ];
  upd = mig.acertarAreas(forjada, BARREIRA.system);
  const [p, c, s1, s2] = upd?.['system.actions'] ?? [];
  ok(p && p.targetMode === 'aura' && p.range === '0' && p.persistTrigger === 'both' && empurra(p)
     && p.label === 'Barreira Arcana (aura em volta de você — Conjuração vs Mente dos inimigos: quem falha é empurrado para fora) — área 2m × Nível',
     'criada na oficina (Ampliada): a principal vira a aura que empurra — o rótulo diz o que ela faz, sem o tamanho do livro');
  ok(c?.isBarrier && c.area === '2*@nivel' && c.targetMode === 'aura' && c.costMp === '0' && c.persistSustain === 'none'
     && B.principalDaCasca({ system: { actions: upd['system.actions'] } }, 1) === 0,
     'a casca vem logo depois da principal, do tamanho da área ampliada (é a principal de cima que a ergue)');
  const r0 = p.chainActions.map((e) => lerRef(e.ref));
  const rc = c.chainActions.map((e) => lerRef(e.ref));
  ok(s1.label === '↳ Magia Defensora (você e os aliados na barreira): +1 Bloqueio (cena)' && s1.targetMode === 'target'
     && rc.length === 1 && rc[0].indice === 2 && rc[0].id === 'forjada000000001' && rc[0].nome === 'Muralha do Grifo'
     && c.chainActions[0].targets === 'same' && c.chainActions[0].when === 'always'
     && r0.length === 1 && r0[0].indice === 3 && p.chainActions[0].targets === 'hitOnly',
     'a metamagia "em você" passa para os aliados na barreira (em cadeia da casca, que roda uma vez); a dos alvos fica na principal — as referências andaram uma casa');
  const [cod, saida] = validar([{ ...forjada, system: { ...forjada.system, actions: upd['system.actions'] } }]);
  ok(cod === 0, `a criada, migrada, passa no validador: ${saida.trim().split('\n')[0]}`);

  ok(mig.acertarAreas(barreiraVelha({ flags: { [MOD]: { areas: '0.28.0' } } }), BARREIRA.system) === null, 'uma vez só por magia');
  ok(mig.acertarAreas(copia(BARREIRA), BARREIRA.system) === null, 'a do compêndio novo já está em dia (já tem a casca)');
  ok(mig.acertarAreas(barreiraVelha(), null) === null && mig.acertarAreas({ ...barreiraVelha(), name: 'Escudo Arcano' }, BARREIRA.system) === null,
     'sem a magia do compêndio, ou outra magia: nada');

  upd = mig.acertarAreas(empurraoVelho(), EMPURRAO.system);
  const e0 = upd?.['system.actions'][0];
  ok(e0 && e0.label === EMPURRAO.system.actions[0].label && !e0.movement.enabled && e0.movement.distance === '0' && empurra(e0)?.fxValue === '0'
     && JSON.stringify(empurra(e0)) === JSON.stringify(empurra(EMPURRAO.system.actions[0])),
     'Empurrão Cinético de antes (2m): empurra para fora da emanação, como o novo');
  const dim = empurraoVelho('4');
  dim.name = 'Onda Dimensional';
  dim.flags = { [MOD]: { receita: { base: 'Empurrão Cinético' } } };
  dim.system.actions[0].label = 'Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra) — empurra até 4m';
  upd = mig.acertarAreas(dim, EMPURRAO.system);
  ok(empurra(upd?.['system.actions'][0])?.fxValue === '5'
     && upd['system.actions'][0].label === 'Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra para fora da emanação) — empurra para fora até o dobro da distância da borda',
     'com a Dimensional (4m antes): até o dobro da distância da borda — 10m de você');
  const dim2 = empurraoVelho('6');
  dim2.system.actions[0].label = 'Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra) — empurra até 6m';
  upd = mig.acertarAreas(dim2, EMPURRAO.system);
  ok(empurra(upd?.['system.actions'][0])?.fxValue === '10' && /até o triplo da distância da borda/.test(upd['system.actions'][0].label),
     'com duas Dimensionais (6m antes): o triplo');
  const deAlvo = empurraoVelho();
  deAlvo.system.actions[0].targetMode = 'target';
  ok(mig.acertarAreas(deAlvo, EMPURRAO.system) === null, 'a que virou de alvo (sem área): fica como está');
}

console.log('8) A migração no mundo (o Mestre ativo, ao abrir)');
{
  const doc = (raw, ator = null) => ({
    raw, parent: ator, updates: [], get id() { return raw._id; },
    get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; },
    toObject() { return copia(raw); },
    async update(u) { this.updates.push(u); aplicar(raw, u); },
  });
  const ficha = { name: 'Lia', items: [] };
  const daFicha = barreiraVelha({ _id: 'naFicha000000001', _stats: { compendiumSource: `Compendium.${MOD}.magias.Item.${BARREIRA._id}` } });
  const bLia = doc(daFicha, ficha);
  const eLia = doc({ ...empurraoVelho('4'), _id: 'empurrao00000001', name: 'Onda', flags: { [MOD]: { receita: { base: 'Empurrão Cinético' } } } }, ficha);
  const outra = doc({ ...copia(brutos.find((x) => x.name === 'Escudo Arcano')), flags: {} }, ficha);
  ficha.items.push(bLia, eLia, outra);
  const pacote = { metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.magias`,
    lidos: 0,
    getIndex: async () => brutos.map((x) => ({ _id: x._id, name: x.name, type: x.type })),
    async getDocument(id) { this.lidos++; return { toObject: () => copia(brutos.find((x) => x._id === id)) }; } };
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha], packs: [pacote] };
  avisos.length = 0;
  const n = await mig.migrarMundo(mundo);
  const acoes = bLia.raw.system.actions;
  ok(acoes.length === 2 && acoes[1].isBarrier && !acoes[0].chainActions.length && bLia.raw.flags[MOD].areas === '0.28.0',
     'a Barreira Arcana da ficha ganha a casca, logo depois da aura (sem cadeia)');
  ok(empurra(eLia.raw.system.actions[0])?.fxValue === '5' && !eLia.raw.system.actions[0].movement.enabled, 'o Empurrão criado na oficina (com a Dimensional): até 10m de você');
  ok(!outra.updates.length, 'as outras magias não mudam');
  ok(n === 2 && pacote.lidos === 2 && avisos.some((m) => /2 magia\(s\) das fichas passaram a usar a barreira e o empurrar para fora/.test(m)),
     `o aviso ao Mestre (${n} mudanças; as duas magias lidas do compêndio)`);
  ok(await mig.migrarMundo(mundo) === 0 && bLia.updates.length === 1 && pacote.lidos === 2, 'ao abrir de novo, nada muda (e o compêndio nem é lido)');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
