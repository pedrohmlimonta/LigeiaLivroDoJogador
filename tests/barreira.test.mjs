// Testes da BARREIRA, do EMPURRAR PARA FORA e dos VISUAIS DE ÁREA (pedidos de 20/12 — sistema
// de 20/12, build _11): node tests/barreira.test.mjs (após python3 scripts/generate.py).
//   - o compêndio: a Barreira Arcana numa ação só (a aura dos inimigos, que os empurra para fora
//     pelo movimento da ação e é a barreira que protege só os aliados; a animação é a cúpula) e o
//     Empurrão Cinético (o movimento "para fora da área", sem distinção de aliado e inimigo);
//   - o validador: o empurrão para fora só em ação de área; a barreira com área que fica, com
//     rolagem e com as caixas certas;
//   - barreiras.mjs: as metamagias que vêm junto com a barreira entram quando ela é conjurada —
//     as de antes uma vez, as de agora numa ÁREA GÊMEA dela (pedido de 29/12, 13:40: em quem entra
//     e em quem começa o turno lá dentro), que some com ela; os efeitos dela renovam em vez de
//     acumular; a cúpula do tamanho da área e na cor das metamagias; os botões que somem da ficha;
//   - a Criação de Magias: toda metamagia na Barreira Arcana (ela continua uma barreira de uma
//     ação; cada metamagia escolhe em quem — nos inimigos, nos aliados, só em você, ou em você e
//     nos aliados —, as que não vão nos inimigos vêm junto com ela, sem cadeia), a Dimensional no
//     empurrão; e a migração 0.58.0 das barreiras criadas antes;
//   - os visuais de área: o que cada magia desenha na área (a bola de fogo que voa até o centro e
//     explode do tamanho dela, o chão que congela) e o gancho do Automated Animations;
//   - a migração 0.29.0: a Barreira Arcana (da 0.28.0 e de antes), o Empurrão Cinético, as auras de
//     criatura e o visual de área nas magias das fichas.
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
const V = await import('../esmodules/visuais-de-area.mjs');
const sf = await import('../esmodules/spellforge.mjs');
const mig = await import('../esmodules/migracoes.mjs');
const cat = JSON.parse(fs.readFileSync(path.join(raiz, 'scripts', 'aa-chaves.json'), 'utf8'));
const FREE = new Set(cat.free), PAT = new Set(cat.patreon);

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
// Igual campo a campo (a ordem das chaves não importa para o Foundry).
const canon = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
const igual = (a, b) => canon(a) === canon(b);
const lerRef = (ref) => { const [tipo, id, i, ...nome] = String(ref).split('|'); return { tipo, id, indice: Number(i), nome: nome.join('|') }; };
const bruto = (nome) => copia(brutos.find((d) => d.name === nome));
const BARREIRA = bruto('Barreira Arcana');
const EMPURRAO = bruto('Empurrão Cinético');
const paraFora = (a) => (a?.movement?.enabled && a.movement.kind === 'outOfArea' ? a.movement : null);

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
  const [p] = BARREIRA.system.actions;
  ok(BARREIRA.system.actions.length === 1, 'Barreira Arcana: uma ação só (a casca da 0.28.0 saiu — o sistema protege pelas caixas)');
  ok(p.canRoll && p.rollAttr === 'conjuracao' && p.defenseAttr === 'mente' && p.targetMode === 'aura' && p.area === '@nivel'
     && p.areaFilter === 'enemies' && !p.includeSelf && p.persistArea && p.persistTrigger === 'both' && p.persistSustain === 'standard'
     && p.persistRounds === '0' && p.costMp === '1',
     'a aura de 1m × Nível que acompanha você, que só os inimigos sentem — Mente contra a sua Conjuração ao erguê-la, ao entrar e no começo do turno; sustentada');
  ok(paraFora(p)?.who === 'targets' && paraFora(p).distance === '0' && !p.appliesEffects.length,
     'quem falha é empurrado para fora pelo MOVIMENTO da ação ("para fora da área", encostado na borda) — sem o efeito de antes');
  ok(p.isBarrier === true && p.barrierAllies === true && p.barrierAll === false && p.barrierEnemies === false && !p.chainActions.length,
     'e a área é a barreira que protege só os aliados (você conta como seu próprio aliado): quem ataca de fora precisa superar a sua Conjuração');
  ok(p.aaConfig?.metaData?.cupula === true && /antilifeshell/.test(p.aaConfig.metaData.chave) && p.aaEnabled === true && !p.aaConfig.metaData.area,
     'a animação automática é só a cúpula (sem o pulso): fica na ação para ●/○ e "Sem animação" desligarem a cúpula');
  ok(/empurrados para fora da barreira/.test(BARREIRA.system.description) && /devem superar sua rolagem de Conjuração/.test(BARREIRA.system.description),
     'a descrição do livro segue a mesma');
  const e = EMPURRAO.system.actions[0];
  ok(EMPURRAO.system.actions.length === 1 && e.targetMode === 'aura' && e.area === '5' && e.areaFilter === 'all' && !e.persistArea
     && paraFora(e)?.distance === '0' && !e.appliesEffects.length && e.damage === '1' && e.damageType === 'concussao'
     && /empurra para fora da emanação/.test(e.label),
     'Empurrão Cinético: Concussão +1 na emanação de 5m e TODOS (aliados e inimigos) que falham saem dela pelo movimento da ação');
  ok(e.aaConfig?.metaData?.area?.forma === 'aura' && /outpulse/.test(e.aaConfig.metaData.area.impacto),
     'a animação do Empurrão é a força que se expande até a borda da emanação (o visual de área)');
}

console.log('2) O validador');
{
  let [cod, saida] = validar([BARREIRA, EMPURRAO]);
  ok(cod === 0, `as duas do compêndio passam: ${saida.trim().split('\n')[0]}`);
  const semArea = copia(EMPURRAO);
  semArea.system.actions[0].targetMode = 'target';
  [cod, saida] = validar([semArea]);
  ok(cod !== 0 && /movimento para fora da área numa ação sem área/.test(saida), 'empurrar para fora numa ação de alvo: erro (não há de onde empurrar)');
  const semPersist = copia(BARREIRA);
  semPersist.system.actions[0].persistArea = false;
  [cod, saida] = validar([semPersist]);
  ok(cod !== 0 && /barreira sem emanação contínua/.test(saida), 'barreira sem área que fica: erro');
  const semRolagem = copia(BARREIRA);
  Object.assign(semRolagem.system.actions[0], { canRoll: false, label: '↳ Barreira sem rolagem' });
  [cod, saida] = validar([semRolagem]);
  ok(cod !== 0 && /barreira sem rolagem/.test(saida), 'barreira sem rolagem: erro (o sistema congela a rolagem da conjuração; sem ela, não barra nada)');
  const naoBool = copia(BARREIRA);
  naoBool.system.actions[0].barrierAllies = 'sim';
  [cod, saida] = validar([naoBool]);
  ok(cod !== 0 && /barrierAllies deveria ser bool/.test(saida), 'caixa da barreira que não é sim/não: erro');
}

console.log('3) barreiras.mjs: as metamagias em você e nos aliados da barreira, uma vez');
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
const defensora = { ...copia(BARREIRA.system.actions[0]), label: `↳ Magia Defensora ${B.NOS_ALIADOS_DA_BARREIRA}: +1 Bloqueio (cena)`, targetMode: 'target',
  includeSelf: true, canRoll: false, persistArea: false, isBarrier: false, costMp: '0', actionCost: 'none', movement: { enabled: false }, aaConfig: null };
const ITEM = { id: BARREIRA._id, name: BARREIRA.name, actor: LIA, system: { ...copia(BARREIRA.system), actions: [copia(BARREIRA.system.actions[0]), defensora] } };
const UUID = `Actor.a1.Item.${ITEM.id}`;
const itens = { [UUID]: ITEM };
const buscar = async (u) => itens[u] ?? null;
const ema = (extra = {}) => ({ itemUuid: UUID, actorUuid: 'Actor.a1', actionIndex: 0, actionLabel: ITEM.system.actions[0].label,
  attackTotal: null, isBarrier: true, barrierAllies: true, trigger: 'both', sustain: 'standard', durMode: 'scene', radius: 4, ...extra });
const area = (id, e, { follow = 'tok1', distance = 4, t = 'circle', x = 300, y = 450, transient = false } = {}) => ({
  id, parent: cena, t, x, y, distance, direction: 0, angle: 0, width: 0, atualizacoes: [],
  flags: { 'ligeia-rpg': { ...(e ? { emanation: e, transient: false } : { transient }), ...(follow ? { follow } : {}) } },
  async update(u) { this.atualizacoes.push(u); aplicar(this, u); },
});
let NA_CENA = [];
const rodadas = [];
const sisAreas = {
  areasDaCena: () => NA_CENA,
  pontoNaGeometria: (geo, p) => Math.hypot(p.x - geo.x, p.y - geo.y) <= geo.distance * 100,
  centroDeToken: (tk) => tk.center,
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
  game: { user: { id: 'gm' } } };
{
  ok(B.ehAcaoDeBarreira(ITEM.system.actions[0]) && !B.ehAcaoDeBarreira(defensora) && B.vemComABarreira(defensora)
     && B.acompanhantesDaBarreira(ITEM, 0).join() === '1' && !B.acompanhantesDaBarreira(ITEM, 1).length,
     'a barreira e o que vem junto com ela (a metamagia "em você e nos aliados na barreira")');
  const barreira = area('A', ema());
  NA_CENA = [barreira];
  ok(await B.rodarAcompanhantes(barreira, { buscar, g: gMesa }) === 0 && !rodadas.length, 'sem a rolagem congelada (ainda conjurando), nada roda');
  barreira.flags['ligeia-rpg'].emanation.attackTotal = 17;
  let n = await B.rodarAcompanhantes(barreira, { buscar, g: gMesa });
  const r = rodadas[0];
  ok(n === 1 && r.action.label === defensora.label && r.action !== defensora && r.action.autoTrigger === true && r.action._actionIndex === 1 && !('areaId' in r)
     && r.item === ITEM && r.actor === LIA && r.overrideTargets.map((x) => x.name).join() === 'Lia,Brutus',
     'a barreira foi conjurada (rolagem 17): a Magia Defensora (a de antes, sem área gêmea) roda UMA vez em você e no Brutus, que estão dentro — o Orc e o aliado longe, não; como um disparo da área (sem a caixa de rolagem: quem roda é o Mestre)');
  ok(barreira.flags[MOD]?.acompanhantes === true && await B.rodarAcompanhantes(barreira, { buscar, g: gMesa }) === 0 && rodadas.length === 1,
     'a marca na área impede repetir (a rolagem de novo, outra tela)');
  // O Mestre olhando outra cena: valem os tokens da cena da barreira, não os da tela dele.
  const outraCena = { id: 'cena2', grid: { distance: 1.5 }, tokens: [tk('d1', LIA, 300, 450), tk('d2', ALIADO, 330, 430), tk('d3', INIMIGO, 310, 460)] };
  const longe = area('L', ema({ attackTotal: 14 }));
  longe.parent = outraCena;
  rodadas.length = 0;
  n = await B.rodarAcompanhantes(longe, { buscar, g: { ...gMesa, canvas: { scene: cena, tokens: { placeables: [] } } } });
  ok(n === 1 && rodadas[0]?.overrideTargets.map((x) => x.name).join() === 'Lia,Brutus',
     'o Mestre olhando outra cena: os aliados são os da cena da barreira');
  const semJunto = { ...ITEM, system: { actions: [ITEM.system.actions[0]] } };
  itens['Actor.a1.Item.so'] = semJunto;
  ok(await B.rodarAcompanhantes(area('S', ema({ itemUuid: 'Actor.a1.Item.so', attackTotal: 12 })), { buscar, g: gMesa }) === 0,
     'a barreira sem metamagia em você: nada a rodar');

  // A ficha: o botão do que vem junto some; o da barreira fica.
  const botao = (itemId, k) => ({ dataset: { actionIndex: String(k) }, removido: false, remove() { this.removido = true; },
    closest: (sel) => (sel === '[data-item-id]' ? { dataset: { itemId } } : null) });
  const botoes = [botao(ITEM.id, 0), botao(ITEM.id, 1), botao('outro', 1)];
  const ficha = { document: { items: { get: (id) => (id === ITEM.id ? ITEM : id === 'outro' ? { id: 'outro', system: { actions: [{}, { label: 'Golpe', canRoll: true }] } } : null) } },
    element: { querySelectorAll: (sel) => (sel === '[data-action="itemRoll"]' ? botoes : []) } };
  ok(B.esconderAcompanhantes(ficha) === 1 && !botoes[0].removido && botoes[1].removido && !botoes[2].removido,
     'na ficha, o botão da metamagia que vem junto com a barreira sai (ela roda sozinha); o da barreira e os de outros itens ficam');

  const jogo = (eu, gm, ativos = []) => ({ game: { user: { id: eu, isGM: eu === gm }, users: Object.assign(ativos, { activeGM: gm ? { id: gm } : null }) } });
  ok(B.souQuemAge('j1', jogo('gm', 'gm')) && !B.souQuemAge('gm', jogo('j1', 'gm')) && B.souQuemAge('j1', jogo('j1', null))
     && !B.souQuemAge('j2', jogo('j1', null)), 'quem age: o Mestre ativo; sem Mestre na mesa, quem fez a mudança');
}

console.log('3b) Em quem, na barreira: as áreas gêmeas (pedido de 29/12, 13:40)');
{
  const base = copia(BARREIRA.system.actions[0]);
  const gemea = (recebe, nome, texto, extra = {}) => ({ ...copia(base), label: `↳ ${nome} ${B.MARCAS_DA_BARREIRA[recebe]}: ${texto}`, targetMode: 'aura',
    area: recebe === 'soVoce' ? String(B.RAIO_SO_VOCE) : '@nivel', range: '0', areaFilter: recebe === 'soVoce' ? 'all' : 'allies', includeSelf: recebe !== 'aliados',
    canRoll: false, defenseAttr: '', heal: '2', persistArea: true, persistTrigger: 'both', persistAffectsSelf: recebe !== 'aliados', persistSustain: 'none',
    isBarrier: false, barrierAllies: false, costMp: '0', actionCost: 'none', movement: { enabled: false }, aaConfig: null, chainActions: [], ...extra });
  const cura = gemea('voce', 'Magia Curativa', 'cura 2 PV — ao conjurar, em quem entra e a cada começo de turno lá dentro');
  const soEu = gemea('soVoce', 'Magia Curativa', 'cura 2 PV — ao conjurar e no começo de cada turno seu, com a barreira de pé');
  const nosAliados = gemea('aliados', 'Magia Defensora', '+1 Bloqueio (cena) — ao conjurar e em quem entra (renova, não acumula)',
    { heal: '', persistTrigger: 'enter', appliesEffects: [{ label: 'Muralha Viva (na barreira)', fxType: 'bonus', fxTarget: 'bloqueio', fxValue: '1' }] });
  const ITEM2 = { id: 'b2', name: 'Muralha Viva', actor: LIA, system: { actions: [copia(base), cura, soEu, nosAliados] } };
  itens['Actor.a1.Item.b2'] = ITEM2;
  ok(B.recebeDaAcao(cura) === 'voce' && B.recebeDaAcao(soEu) === 'soVoce' && B.recebeDaAcao(nosAliados) === 'aliados' && B.recebeDaAcao(base) === null
     && B.recebeDaAcao(defensora) === 'voce' && [cura, soEu, nosAliados].every(B.ehGemeaDaBarreira) && !B.ehGemeaDaBarreira(defensora)
     && [cura, soEu, nosAliados].every(B.vemComABarreira) && B.acompanhantesDaBarreira(ITEM2, 0).join() === '1,2,3',
     'em quem vai o que vem junto, pela marca no rótulo (você e os aliados; só você; só os aliados) — e o que vira área gêmea (aura que fica)');

  // Os dados da área gêmea: a barreira de raio 4m (com a Ampliada, a geometria de verdade), presa ao token.
  const emaB = ema({ itemUuid: 'Actor.a1.Item.b2', actionLabel: base.label, attackTotal: 16, durMode: 'rounds', rounds: 3, remaining: 2, sustain: 'standard' });
  const bar = area('G', emaB, { distance: 4 });
  bar.flags['ligeia-rpg'].areaMagica = true;
  bar.fillColor = '#123456';
  const dg = B.dadosDaGemea(bar, cura, 1, { userId: 'gm' });
  const eg = dg.flags['ligeia-rpg'].emanation;
  ok(dg.t === 'circle' && dg.distance === 4 && dg.x === 300 && dg.y === 450 && dg.hidden === true && dg.user === 'gm' && dg.fillColor === '#123456'
     && dg.flags['ligeia-rpg'].follow === 'tok1' && dg.flags['ligeia-rpg'].areaMagica === true && dg.flags['ligeia-rpg'].transient === false
     && dg.flags[MOD].daBarreira === 'G' && dg.flags[MOD].recebe === 'voce',
     'a área gêmea: o mesmo círculo da barreira (4m, no mesmo lugar), presa ao mesmo token, mágica como ela, escondida (quem a mostra é a cúpula) e marcada com a barreira de onde veio');
  ok(eg.actionLabel === cura.label && eg.actionIndex === 1 && eg.itemUuid === 'Actor.a1.Item.b2' && eg.affectsSelf === true && eg.trigger === 'both'
     && eg.isBarrier === false && eg.barrierAllies === false && eg.attackTotal === null && eg.rerollAttack === false && eg.sustain === '' && eg.radius === 4
     && eg.durMode === 'rounds' && eg.rounds === 3 && eg.remaining === 2,
     'a emanação dela dispara a metamagia (não a barreira), não barra nada, não pede sustentação e acaba junto com a barreira (a mesma conta de rodadas)');
  const dSo = B.dadosDaGemea(bar, soEu, 2);
  const dAl = B.dadosDaGemea(bar, nosAliados, 3);
  ok(dSo.distance === B.RAIO_SO_VOCE && dSo.flags['ligeia-rpg'].emanation.radius === B.RAIO_SO_VOCE && dSo.flags[MOD].recebe === 'soVoce'
     && dAl.flags['ligeia-rpg'].emanation.affectsSelf === false && dAl.flags['ligeia-rpg'].emanation.trigger === 'enter',
     '"só em você": um círculo pequeno, no seu centro (só o seu token dentro); "nos aliados": você de fora, e o que dura vale ao entrar');
  ok(B.dadosDaGemea(area('Z', ema(), { distance: 0 }), cura, 1) === null, 'a barreira sem raio: sem área gêmea');

  // Conjurada: as gêmeas nascem e já valem para quem está dentro.
  const criadas = [];
  const regioes = [];
  let regions = false;
  sisAreas.criarAreas = async (c, lista, o) => { criadas.push({ c, lista, o }); return lista.map(() => ({ id: `nova${criadas.length}` })); };
  sisAreas.usaRegions = () => regions;
  sisAreas.dadosDeRegion = (d) => ({ name: d.flags['ligeia-rpg'].emanation.actionLabel.slice(0, 60), shapes: [{ type: 'circle', radius: d.distance * 100 }],
    visibility: 2, flags: d.flags });
  rodadas.length = 0;
  NA_CENA = [bar];
  let n = await B.rodarAcompanhantes(bar, { buscar, g: gMesa });
  const nomes = (r) => r.overrideTargets.map((x) => x.name).join();
  ok(n === 3 && criadas.length === 3 && criadas.every((x) => x.c === cena && x.lista.length === 1 && x.o?.semRele === true)
     && criadas[0].lista[0].flags['ligeia-rpg'].emanation.actionIndex === 1 && criadas[1].lista[0].distance === B.RAIO_SO_VOCE
     && criadas[2].lista[0].flags[MOD].recebe === 'aliados',
     'a barreira conjurada: uma área gêmea para cada metamagia que vem junto, na cena da barreira (quem cria é o Mestre)');
  ok(rodadas.length === 3 && rodadas[0].areaId === 'nova1' && nomes(rodadas[0]) === 'Lia,Brutus' && rodadas[0].action.autoTrigger === true
     && rodadas[1].areaId === 'nova2' && nomes(rodadas[1]) === 'Lia' && rodadas[2].areaId === 'nova3' && nomes(rodadas[2]) === 'Brutus',
     'e cada uma já vale em quem está dentro: a cura em você e no Brutus, a "só em você" em você, a Defensora "nos aliados" só no Brutus — o Orc, nunca');
  ok(criadas.every((x) => x.lista[0].hidden === true), 'no V13 (templates) a gêmea nasce escondida');
  // V14: a Region da gêmea nasce só na camada das regions.
  regions = true;
  rodadas.length = 0; criadas.length = 0;
  const cena14 = { id: 'cena14', grid: { distance: 1.5 }, tokens: [tk('f1', LIA, 300, 450), tk('f2', ALIADO, 350, 450)],
    async createEmbeddedDocuments(tipo, lista) { regioes.push({ tipo, lista }); return lista.map((_, i) => ({ id: `reg${regioes.length}` })); } };
  const bar14 = area('G14', copia(emaB), { distance: 4 });
  bar14.parent = cena14;
  await B.rodarAcompanhantes(bar14, { buscar, g: gMesa });
  ok(!criadas.length && regioes.length === 3 && regioes.every((r) => r.tipo === 'Region' && r.lista[0].visibility === 0 && r.lista[0].flags[MOD].daBarreira === 'G14')
     && rodadas.map((r) => r.areaId).join() === 'reg1,reg2,reg3',
     'no V14 (Region): a gêmea nasce só na camada das regions (no mapa, só a barreira e a cúpula), como as armadilhas escondidas');
  regions = false;
  // Sem aliado dentro: a gêmea nasce (para quem entrar depois), sem rolar em ninguém.
  const soComOrc = { id: 'cena3', grid: { distance: 1.5 }, tokens: [tk('e1', LIA, 300, 450), tk('e3', INIMIGO, 310, 460)] };
  const bar3 = area('G3', copia(emaB), { distance: 4 });
  bar3.parent = soComOrc;
  rodadas.length = 0; criadas.length = 0;
  n = await B.rodarAcompanhantes(bar3, { buscar, g: gMesa });
  ok(n === 3 && criadas.length === 3 && rodadas.length === 2 && !rodadas.some((r) => r.action.label === nosAliados.label),
     'nenhum aliado dentro: a área "nos aliados" nasce mesmo assim (vale para quem entrar), sem cartão vazio no chat');
  // A barreira que não acompanha ninguém: "só em você" não vira área (você sai dela) — vale uma vez.
  const fixa = area('GF', copia(emaB), { distance: 4, follow: null });
  rodadas.length = 0; criadas.length = 0;
  await B.rodarAcompanhantes(fixa, { buscar, g: gMesa });
  ok(criadas.length === 2 && !criadas.some((x) => x.lista[0].flags[MOD].recebe === 'soVoce') && rodadas.some((r) => r.action.label === soEu.label && !r.areaId),
     'a barreira posta num ponto (não presa a você): "só em você" vale uma vez, ao conjurar — as outras gêmeas ficam no lugar da barreira');
  delete sisAreas.criarAreas; delete sisAreas.usaRegions; delete sisAreas.dadosDeRegion;

  // A barreira sai: as gêmeas dela também.
  const g1 = { id: 'x1', flags: { [MOD]: { daBarreira: 'G' } } };
  const g2 = { id: 'x2', flags: { [MOD]: { daBarreira: 'OUTRA' } } };
  const apagadas = [];
  const sisFalso = { areasDaCena: () => [bar, g1, g2], apagarAreas: async (c, ids) => { apagadas.push(...ids); } };
  ok(await B.apagarGemeas(bar, { sis: sisFalso }) === 1 && apagadas.join() === 'x1', 'a barreira saiu do mapa: as áreas gêmeas dela saem junto (as de outra barreira, não)');
  ok(await B.apagarGemeas({ id: 'semCena' }, { sis: sisFalso }) === 0, 'sem cena: nada');

  // O mesmo efeito, de novo, na mesma ficha: renova (fica o mais novo); outro efeito da mesma magia fica.
  const bloq = [{ type: 'bonus', target: 'bloqueio', value: 1 }];
  const ef = (label, appliedAt, extra = {}) => ({ label, appliedAt, source: 'Lia', effects: bloq, conditionId: '', ...extra });
  const lista = [ef('Muralha Viva (na barreira)', 100), ef('Abençoado', 50), ef('Muralha Viva (na barreira)', 200),
    ef('Muralha Viva (na barreira)', 150, { source: 'Outro mago' }), ef('Muralha Viva (na barreira)', 120, { conditionId: 'invisivel', effects: [] }),
    ef('Escudo', 10), ef('Escudo', 20)];
  const fica = B.efeitosRenovados(lista);
  ok(fica?.length === 6 && !fica.includes(lista[0]) && [1, 2, 3, 4, 5, 6].every((i) => fica.includes(lista[i])),
     'o +1 Bloqueio da barreira de novo: fica o mais novo; o de outro mago, a invisibilidade da mesma magia e os de fora da barreira ficam');
  ok(B.efeitosRenovados(fica) === null && B.efeitosRenovados([]) === null, 'nada repetido: nada a tirar');
  const ator = { system: { appliedEffects: copia(lista) }, updates: [], async update(u) { this.updates.push(u); } };
  const mesa = (eu) => ({ game: { user: { id: eu, isGM: eu === 'gm' }, users: Object.assign([], { activeGM: { id: 'gm' } }) } });
  ok(await B.renovarEfeitosDaBarreira(ator, { system: { appliedEffects: [] } }, 'j1', mesa('gm')) === true && ator.updates[0]['system.appliedEffects'].length === 6,
     'o Mestre ativo tira o repetido da ficha');
  ok(await B.renovarEfeitosDaBarreira(ator, { system: { hp: { value: 3 } } }, 'j1', mesa('gm')) === false
     && await B.renovarEfeitosDaBarreira(ator, { system: { appliedEffects: [] } }, 'j1', mesa('j1')) === false && ator.updates.length === 1,
     'outra mudança na ficha, ou outra tela: nada');

  // A cor da cúpula.
  ok(B.tonsDaCupula(['ignis', 'vitae', 'glacios']).map((t) => t.nome).join() === 'fogo,vida' && !B.tonsDaCupula(['majesto', 'forjuri', 'pluribus']).length
     && B.tonsDaCupula(['ignis', 'ignis', 'vitae']).map((t) => t.palavra).join() === 'ignis,vitae',
     'a cor da cúpula: a das palavras das metamagias (até duas, sem repetir); as de forma e a da própria barreira não mudam a cor');
  ok(B.giroDoMatiz(25) === 175 && B.giroDoMatiz(210) === 0 && B.giroDoMatiz(130) === -80 && B.giroDoMatiz(0) === 150 && B.giroDoMatiz(-150) === 0,
     'quanto girar o azul da cúpula (210°) até a cor: fogo +175°, vida −80°, sangue +150°');
}

console.log('4) O visual: a cúpula do tamanho da área');
{
  const db = { getEntry: (c) => (c === 'jb2a.antilife_shell.blue' ? [{ dbPath: 'jb2a.antilife_shell.blue.01' }] : null) };
  const cA = area('VA', ema({ attackTotal: 15 }), { distance: 6 });
  let v = B.visualDaBarreira(cA, { db, gridDistance: 1.5 });
  ok(v?.arquivo === 'jb2a.antilife_shell.blue' && v.casas === 8 && v.token === 'tok1' && v.opacidade === B.CUPULA.opacidade,
     'raio 6m num grid de 1,5m: a cúpula tem 8 casas de diâmetro, presa ao token da aura (a Antilife Shell do JB2A gratuito)');
  v = B.visualDaBarreira(area('VB', ema(), { follow: null, distance: 3 }), { db, gridDistance: 1.5 });
  ok(v?.casas === 4 && !v.token && v.x === 300 && v.y === 450, 'a área que não acompanha ninguém: no centro dela (3m de raio → 4 casas)');
  ok(B.visualDaBarreira(area('VC', ema(), { t: 'cone' }), { db }) === null, 'cone ou linha: sem cúpula (ela é redonda)');
  ok(B.visualDaBarreira(area('VD', { ...ema(), isBarrier: false }), { db }) === null, 'a área que não é barreira: sem cúpula');
  ok(B.visualDaBarreira(cA, { db: { getEntry: () => null } }) === null, 'sem o JB2A na mesa: sem cúpula');
  const comAA = { getEntry: (c) => (c.startsWith('autoanimations.static.spell.antilifeshell') ? [{ dbPath: c }] : null) };
  ok(B.visualDaBarreira(cA, { db: comAA, gridDistance: 1.5 })?.arquivo === 'autoanimations.static.spell.antilifeshell.01.blue',
     'com o Automated Animations, a chave dele vem primeiro');
  const v14 = area('VE', ema(), { follow: null });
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
    filter(f, d) { this.c.push(`filter:${f}:${d.hue}${d.brightness ? `:${d.brightness}` : ''}`); return this; }
  }
  class Sequence {
    effect() { this.fx = new Fx(); (this.todos ??= []).push(this.fx); return this.fx; }
    play() { for (const fx of this.todos ?? []) tocadas.push(fx.c); return Promise.resolve(); }
  }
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
  ok(!(await B.tocarVisual(cA, { g, buscar })), 'a ação sem animação nenhuma: sem cúpula');
  // Pedido de 22/12: a cúpula é a animação PADRÃO da barreira — a puxada toca no lugar dela.
  ITEM.system.actions[0].aaConfig = A.comNota({ version: 5, isEnabled: true, isCustomized: true, menu: 'ontoken', primary: {} },
                                              { padrao: { config: semAnim, nome: 'Barreira Arcana (automática)' } });
  ok(!(await B.tocarVisual(cA, { g, buscar })), 'com uma animação puxada do item na ação: a puxada toca, a cúpula não');
  ITEM.system.actions[0].aaConfig = A.comNota(semAnim, { semAnimacao: true });
  ok(!(await B.tocarVisual(cA, { g, buscar })), 'com "Sem animação" marcada: nem a cúpula');
  ITEM.system.actions[0].aaConfig = semAnim;
  ok(!(await B.tocarVisual(area('VF', ema(), { follow: 'tok9' }), { g: { ...g, canvas: { ...g.canvas, scene: { id: 'outra' } } }, buscar })),
     'a área de outra cena (não a que está aberta): nada');
  tocou = await B.tocarVisual(area('VG', ema(), { follow: 'tokSumido', distance: 3 }), { g, buscar });
  ok(tocou && tocadas.at(-1).includes('atLocation:300,450') && tocadas.at(-1).includes('size:4:true'), 'o token que a aura acompanha não está na tela: a cúpula fica no centro');
  B.encerrarVisual('VA', g);
  ok(encerradas.join() === `${B.nomeDoVisual('VA')},${B.nomeDoVisual('VA')}-2`, 'encerrar: pelo nome da cúpula daquela área (e o da de dentro, da segunda cor)');
  NA_CENA = [area('S1', ema(), { distance: 3 }), area('S2', { ...ema(), isBarrier: false }), area('S3', ema(), { distance: 6 })];
  tocadas.length = 0;
  ok(await B.sincronizarVisuais(cena, g) === 2 && tocadas.length === 2, 'ao abrir a cena: uma cúpula por barreira de pé');
  ok(!(await B.tocarVisual(cA, { g: { ...g, Sequence: undefined }, buscar })), 'sem o Sequencer: nada (e nada quebra)');
  // A COR DA CÚPULA (pedido de 29/12, 13:40): a das metamagias da magia.
  ITEM.flags = { [MOD]: { barreira: { tons: B.tonsDaCupula(['ignis']) } } };
  tocadas.length = 0;
  tocou = await B.tocarVisual(area('VT', ema({ attackTotal: 15 }), { distance: 6 }), { g, buscar });
  ok(tocou && tocadas.length === 1 && tocadas[0].includes('filter:ColorMatrix:175') && tocadas[0].includes(`name:${B.nomeDoVisual('VT')}`),
     'com a Magia Flamejante (ignis): a cúpula cor de fogo (o azul girado +175°)');
  ITEM.flags[MOD].barreira.tons = B.tonsDaCupula(['tenebrae', 'vitae']);
  tocadas.length = 0;
  tocou = await B.tocarVisual(area('VU', ema({ attackTotal: 15 }), { distance: 6 }), { g, buscar });
  ok(tocou && tocadas.length === 2 && tocadas[0].includes('filter:ColorMatrix:55:0.6') && tocadas[0].includes('size:8:true')
     && tocadas[1].includes('filter:ColorMatrix:-80') && tocadas[1].includes(`name:${B.nomeDoVisual('VU')}-2`)
     && tocadas[1].some((c) => /^size:6\.8\d*:true$/.test(c)),
     'duas cores (tenebrae e vitae): a cúpula escura por fora e uma verde por dentro, um pouco menor, com o próprio nome');
  delete ITEM.flags;
}

console.log('5) A conta do empurrar para fora com a Magia Dimensional');
ok(sf.margemDoEmpurrao('5', '0', 1) === '5' && sf.margemDoEmpurrao('5', '0', 2) === '10' && sf.margemDoEmpurrao('5', '0', 0) === '0',
   'Empurrão Cinético (5m): até 10m de você com uma Dimensional (folga 5), até 15m com duas (folga 10)');
ok(sf.margemDoEmpurrao('@nivel', '0', 1) === '@nivel' && sf.margemDoEmpurrao('@nivel', '0', 2) === '2*@nivel'
   && sf.margemDoEmpurrao('5', '1', 1) === '7' && sf.margemDoEmpurrao('2*@nivel', '1', 1) === '2*@nivel+2',
   'com o raio em fórmula: (n + 1) × (raio + folga) − raio');
ok(B.margemDoEmpurrao === sf.margemDoEmpurrao, 'a mesma conta na Criação de Magias e na migração (barreiras.mjs)');

console.log('6) A Criação de Magias: toda metamagia na Barreira Arcana');
const M = sf.METAMAGIAS;
const baseB = todas.find((d) => d.name === 'Barreira Arcana');
const forjar = (meta, palavra, escolha = {}, tier = 'Intermediária', extra = {}) => sf.construirMagia({
  base: extra.base ?? baseB, tier, nome: extra.nome ?? '', palavra1: (extra.base ?? baseB).system.wordId, palavra2: palavra, palavra3: extra.p3 ?? '',
  pecs: extra.pecs ?? [], ajuste: 0, meta2: meta, meta3: extra.meta3 ?? null, escolha2: escolha, escolha3: extra.escolha3 ?? {} },
  { animar: extra.animar ?? false });
const metaDe = (nome) => { const [p, l] = Object.entries(M).find(([, x]) => x.some((m) => m.name === nome)); return [l.find((m) => m.name === nome), p]; };
const semTags = (d) => d.system.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const elos = (d) => d.system.actions.flatMap((a) => [...(a.chainActions ?? []), ...(a.preActivations ?? [])]);
{
  const variantes = [];
  const problemas = [];
  let comBarreira = 0;
  const EM_QUEM = [{}, { quem: 'voce' }, { quem: 'aliados' }, { quem: 'soVoce' }, { quem: 'alvo' }];
  for (const [palavra, lista] of Object.entries(M)) {
    for (const meta of lista) {
      for (const escolha of meta.alvoOuVoce || meta.kind === 'selfcond' ? EM_QUEM : [{}]) {
        let d;
        try { d = await forjar(meta, palavra, escolha); } catch (e) { problemas.push(`${meta.name}: ${e.message}`); continue; }
        variantes.push(d);
        const barreiras = d.system.actions.filter(B.ehAcaoDeBarreira);
        if (!barreiras.length) {
          const p = d.system.actions[0];
          if (p?.persistArea && B.MODOS_DE_AREA.includes(p.targetMode)) problemas.push(`${meta.name}: a barreira sumiu`);
          continue;
        }
        comBarreira++;
        const p = barreiras[0];
        if (!p.barrierAllies || p.barrierAll || p.barrierEnemies || p.areaFilter !== 'enemies') problemas.push(`${meta.name}: a barreira mudou de lado`);
        if (!paraFora(p)) problemas.push(`${meta.name}: a barreira perdeu o empurrão do movimento`);
        if (d.system.actions.some((a) => a.isBarrier && !a.canRoll)) problemas.push(`${meta.name}: voltou a casca`);
        const idxJunto = d.system.actions.flatMap((a, k) => (B.vemComABarreira(a) ? [k] : []));
        if (elos(d).some((e) => idxJunto.includes(lerRef(e.ref).indice))) problemas.push(`${meta.name}: a metamagia dos aliados foi para a cadeia`);
        // As áreas gêmeas: do tamanho e da duração da barreira, sem cobrar nem barrar.
        for (const a of d.system.actions.filter(B.ehGemeaDaBarreira)) {
          const so = B.recebeDaAcao(a) === 'soVoce';
          if (a.area !== (so ? String(B.RAIO_SO_VOCE) : p.area) || a.persistRounds !== p.persistRounds) problemas.push(`${meta.name}: a área gêmea não acompanha a barreira`);
          if (a.isBarrier || a.costMp !== '0' || a.actionCost !== 'none' || a.persistSustain !== 'none') problemas.push(`${meta.name}: a área gêmea cobra ou barra`);
          if (a.areaFilter !== (so ? 'all' : 'allies')) problemas.push(`${meta.name}: a área gêmea pega inimigos`);
        }
        // Os efeitos da magia renovam em vez de acumular.
        if (d.system.actions.some((a) => (a.appliesEffects ?? []).some((e) => e.fxType !== 'pushOut' && !String(e.label).endsWith(B.MARCA_DO_EFEITO)))) {
          problemas.push(`${meta.name}: efeito sem a marca da barreira`);
        }
      }
    }
  }
  ok(!problemas.length && comBarreira > 80, `${variantes.length} variantes (${comBarreira} com a barreira, com as quatro escolhas de em quem): uma ação, só aliados, o empurrão do movimento; as áreas gêmeas do tamanho dela; os efeitos com a marca${problemas.length ? ` — ${problemas.slice(0, 4).join(' | ')}` : ''}`);
  const [cod, saida] = validar(variantes);
  ok(cod === 0, `todas passam no validador: ${saida.trim().split('\n')[0]}`);
  if (cod) console.log(saida.split('\n').slice(0, 12).join('\n'));

  const [def, palDef] = metaDe('Magia Defensora');
  let d = await forjar(def, palDef, { quem: 'voce' });
  const k = d.system.actions.findIndex((a) => /^↳ Magia Defensora/.test(a.label));
  const sub = d.system.actions[k];
  ok(sub && sub.label.includes(B.NOS_ALIADOS_DA_BARREIRA) && B.ehGemeaDaBarreira(sub) && sub.areaFilter === 'allies' && sub.includeSelf && sub.persistAffectsSelf
     && sub.area === d.system.actions[0].area && sub.persistTrigger === 'enter' && sub.persistRounds === d.system.actions[0].persistRounds
     && !sub.isBarrier && sub.costMp === '0' && sub.actionCost === 'none' && sub.persistSustain === 'none'
     && !elos(d).some((e) => lerRef(e.ref).indice === k) && B.acompanhantesDaBarreira(d, 0).join() === String(k),
     'Magia Defensora "em você e nos aliados": uma ÁREA GÊMEA da barreira (o mesmo raio, a mesma duração), nos aliados e em você — ao conjurar e em quem entra; sem cadeia');
  ok(sub.appliesEffects.length === 1 && sub.appliesEffects[0].label === 'Barreira Arcana (Intermediária) (na barreira)'
     && / — ao conjurar e em quem entra \(renova, não acumula\)$/.test(sub.label),
     'o +1 Bloqueio leva o nome da magia e a marca da barreira: entrar de novo renova, não acumula');
  ok(/junto com ela, cada uma numa área igual à barreira \(presa a você; some com ela\): Magia Defensora \(você e os aliados na barreira\)/.test(semTags(d)),
     'a descrição da magia criada diz como ela vale');
  ok(d.flags[MOD].receita.escolhas[0].quem === 'voce' && /em você e nos aliados dentro da barreira/.test(d.flags[MOD].receita.escolhas[0].texto ?? semTags(d)),
     'a receita guarda a escolha');
  d = await forjar(def, palDef, { quem: 'alvo' });
  const naCadeia = d.system.actions.find((a) => /^↳ Magia Defensora/.test(a.label));
  ok(!d.system.actions.some(B.vemComABarreira) && elos(d).some((e) => d.system.actions[lerRef(e.ref).indice] === naCadeia && e.targets === 'hitOnly')
     && naCadeia.appliesEffects[0].label.endsWith(B.MARCA_DO_EFEITO),
     'a mesma nos inimigos: em cadeia da barreira, em quem ela atinge (a cada vez que ela os atinge — e renova, não acumula)');
  d = await forjar(def, palDef, {});
  ok(B.recebeDaAcao(d.system.actions.find(B.vemComABarreira)) === 'voce',
     'sem escolher em quem: em você e nos aliados dentro da barreira (o livro) — ela ataca quem atinge, e a Defensora só ajuda');
  d = await forjar(def, palDef, { quem: 'aliados' });
  let g = d.system.actions.find(B.vemComABarreira);
  ok(B.recebeDaAcao(g) === 'aliados' && B.ehGemeaDaBarreira(g) && !g.includeSelf && !g.persistAffectsSelf && g.label.includes('(os aliados na barreira)'),
     '"nos aliados dentro da barreira": a área gêmea sem você');
  d = await forjar(def, palDef, { quem: 'soVoce' });
  g = d.system.actions.find(B.vemComABarreira);
  ok(B.recebeDaAcao(g) === 'soVoce' && !B.ehGemeaDaBarreira(g) && g.targetMode === 'target' && g.includeSelf && / — uma vez, ao conjurar$/.test(g.label),
     '"só em você", o que dura a cena: uma vez, ao conjurar (você não entra na sua própria barreira)');

  // A cura: a cada vez (ao entrar e a cada começo de turno lá dentro).
  const [curativa, palV] = metaDe('Magia Curativa');
  d = await forjar(curativa, palV, {});
  g = d.system.actions.find(B.vemComABarreira);
  ok(B.ehGemeaDaBarreira(g) && g.heal === '2' && g.persistTrigger === 'both' && g.persistAffectsSelf && g.areaFilter === 'allies'
     && / — ao conjurar, em quem entra e a cada começo de turno lá dentro$/.test(g.label) && d.flags[MOD].barreira.tons.map((t) => t.palavra).join() === 'vitae',
     'Magia Curativa: cura você e os aliados ao conjurar, quem entra e quem começa o turno dentro da barreira — e a cúpula fica verde (vitae)');
  d = await forjar(curativa, palV, { quem: 'soVoce' });
  g = d.system.actions.find(B.vemComABarreira);
  ok(B.ehGemeaDaBarreira(g) && g.area === String(B.RAIO_SO_VOCE) && g.areaFilter === 'all' && g.persistTrigger === 'both' && g.includeSelf,
     'Magia Curativa "só em você": a área gêmea pequena, no seu centro — cura você ao conjurar e no começo de cada turno seu');
  // A regeneração (a do sistema, 29/12: 1 PV por rodada, não acumula) é o que dura: em quem entra.
  const [regen] = metaDe('Magia Regeneradora');
  d = await forjar(regen, palV, {}, 'Maior');
  g = d.system.actions.find(B.vemComABarreira);
  const efR = (g?.appliesEffects ?? []).filter((e) => e.fxType === 'regen');
  ok(B.ehGemeaDaBarreira(g) && String(g.heal ?? '') === '' && efR.length === 1 && efR[0].fxTarget === 'hp' && efR[0].durationMode === 'scene'
     && / \(na barreira\)$/.test(efR[0].label) && !(g.appliesEffects ?? []).some((e) => Number(e.tickHealAmount) > 0)
     && g.persistTrigger === 'enter' && g.areaFilter === 'allies' && g.persistAffectsSelf
     && /: regeneração até o fim da cena — ao conjurar e em quem entra \(renova, não acumula\)$/.test(g.label),
     'Magia Regeneradora: a regeneração do sistema até o fim da cena em quem está dentro ao conjurar e em quem entra (renova, não acumula) — não mais 1 PV a cada disparo');
  d = await forjar(regen, palV, { quem: 'soVoce' }, 'Maior');
  g = d.system.actions.find(B.vemComABarreira);
  ok(!B.ehGemeaDaBarreira(g) && g.targetMode === 'target' && g.includeSelf && (g.appliesEffects ?? []).some((e) => e.fxType === 'regen')
     && / — uma vez, ao conjurar$/.test(g.label),
     'Magia Regeneradora "só em você": a regeneração em você, uma vez, ao conjurar (dura a cena)');

  // O que pede clique e o que só tira: uma vez, ao conjurar.
  const [planar, palK] = metaDe('Magia Planar');
  d = await forjar(planar, palK, { quem: 'aliados' });
  g = d.system.actions.find(B.vemComABarreira);
  ok(!B.ehGemeaDaBarreira(g) && g.movement.enabled && g.movement.who === 'targets' && !g.includeSelf && /teleporta cada aliado/.test(g.label) && !g.canRoll,
     'Magia Planar "nos aliados": teleporta cada aliado lá dentro, uma vez, ao conjurar (sem rolagem)');
  d = await forjar(planar, palK, { quem: 'soVoce' });
  g = d.system.actions.find(B.vemComABarreira);
  ok(g.movement.who === 'self' && /teleporta você/.test(g.label), 'Magia Planar "só em você": você');
  d = await forjar(planar, palK, {});
  ok(!d.system.actions.some(B.vemComABarreira) && elos(d).some((e) => e.targets === 'hitOnly'),
     'Magia Planar sem escolher: nos inimigos que a barreira atinge (o livro: "as que afetariam alvos da magia afetam os inimigos")');
  const [restaura] = metaDe('Magia Restauradora');
  d = await forjar(restaura, palV, { quem: 'voce' });
  g = d.system.actions.find(B.vemComABarreira);
  ok(!B.ehGemeaDaBarreira(g) && g.removesEffects.length && / — uma vez, ao conjurar$/.test(g.label), 'Magia Restauradora: uma vez, ao conjurar, em quem está dentro');

  // A Furtiva só vai em você (e nos aliados): nos inimigos, não.
  const [furtiva, palI] = metaDe('Magia Furtiva');
  ok(sf.opcoesNaBarreira(furtiva).map(([v]) => v).join() === 'aliados,soVoce,voce' && sf.opcoesNaBarreira(curativa).map(([v]) => v).join() === 'alvo,aliados,soVoce,voce',
     'na janela: a Furtiva não tem "nos inimigos"; as outras têm as quatro escolhas');
  d = await forjar(furtiva, palI, { quem: 'alvo' });
  g = d.system.actions.find(B.vemComABarreira);
  ok(B.recebeDaAcao(g) === 'voce' && B.ehGemeaDaBarreira(g) && g.persistTrigger === 'enter', 'a Furtiva "nos inimigos" (receita velha): em você e nos aliados');
  ok(sf.comoAplicar(curativa, { quem: 'aliado' }, { barreira: true }).recebe === 'aliados' && sf.comoAplicar(curativa, {}, { barreira: true, padrao: 'voce' }).recebe === 'voce'
     && sf.comoAplicar(planar, {}, { barreira: true }).recebe === 'alvo' && sf.comoAplicar(curativa, { quem: 'aliados' }).recebe === undefined,
     'em quem: "num aliado que aceita" vira "nos aliados"; sem escolha, o padrão; fora da barreira, nada muda');
  ok(!sf.encadeia(curativa, sf.comoAplicar(curativa, { quem: 'voce' }, { barreira: true })) && sf.encadeia(curativa, sf.comoAplicar(curativa, { quem: 'alvo' }, { barreira: true })),
     '"Quando dispara" só nas que vão nos inimigos (as outras vêm junto com a barreira)');

  // Duas metamagias, cada uma no seu: a Flamejante (dano de fogo nos inimigos) e a Curativa nos aliados.
  const [flamejante, palF] = metaDe('Magia Flamejante');
  d = await forjar(flamejante, palF, {}, 'Maior', { p3: palV, meta3: curativa, escolha3: { quem: 'aliados' } });
  const p0 = d.system.actions[0];
  g = d.system.actions.find(B.vemComABarreira);
  const fogo = [p0.damageType, ...(p0.extraDamage ?? []).map((x) => x.type)].includes('fogo');
  ok(B.ehAcaoDeBarreira(p0) && fogo && B.recebeDaAcao(g) === 'aliados' && g.heal === '3' && B.acompanhantesDaBarreira(d, 0).length === 1
     && d.flags[MOD].barreira.tons.map((t) => t.nome).join() === 'fogo,vida',
     'Flamejante + Curativa nos aliados: a barreira queima os inimigos (a cada vez que os atinge) e a área gêmea cura os aliados; a cúpula de fogo, com uma verde por dentro');
  ok(/A cúpula da barreira fica da cor de fogo \(ignis\) e vida \(vitae\)/.test(semTags(d)), 'a descrição conta a cor da cúpula');
  const [protetora] = metaDe('Magia Protetora');
  d = await forjar(curativa, palV, { quem: 'voce' }, 'Maior', { p3: palDef, meta3: protetora, escolha3: { quem: 'aliados', damageType: 'fogo' } });
  const gem = d.system.actions.filter(B.vemComABarreira);
  ok(gem.length === 2 && gem.every(B.ehGemeaDaBarreira) && gem.map(B.recebeDaAcao).join() === 'voce,aliados' && B.acompanhantesDaBarreira(d, 0).length === 2,
     'duas metamagias com alvos diferentes (a cura em você e nos aliados; a Proteção só nos aliados): duas áreas gêmeas, cada uma com o seu filtro');
  // A Ampliada antes ou depois: a área gêmea tem o tamanho da barreira final.
  const ampliada0 = Object.values(M).flat().find((m) => m.name === 'Magia Ampliada');
  const palA = Object.entries(M).find(([, l]) => l.includes(ampliada0))[0];
  for (const [primeira, segunda] of [[[ampliada0, palA, {}], [curativa, palV, {}]], [[curativa, palV, {}], [ampliada0, palA, {}]]]) {
    d = await forjar(primeira[0], primeira[1], primeira[2], 'Maior', { p3: segunda[1], meta3: segunda[0], escolha3: segunda[2] });
    g = d.system.actions.find(B.vemComABarreira);
    ok(d.system.actions[0].area !== '@nivel' && g.area === d.system.actions[0].area, `${primeira[0].name} e depois ${segunda[0].name}: a área gêmea do tamanho da barreira ampliada (${g.area})`);
  }
  // Os efeitos nos inimigos também renovam (a Ardente a cada disparo).
  const [ardente] = metaDe('Magia Ardente');
  d = await forjar(ardente, palF, {});
  ok(d.system.actions.flatMap((a) => a.appliesEffects ?? []).filter((e) => e.fxType !== 'pushOut').every((e) => e.label.endsWith(B.MARCA_DO_EFEITO)),
     'a Magia Ardente nos inimigos: o dano contínuo leva a marca (a barreira o aplica a cada disparo — renova, não acumula)');
  // A animação de cada uma.
  d = await forjar(curativa, palV, {}, 'Intermediária', { animar: true });
  g = d.system.actions.find(B.vemComABarreira);
  ok(d.system.actions[0].aaConfig?.metaData?.cupula && g.aaConfig?.metaData?.chave && !g.aaConfig.metaData.area && !g.aaConfig.metaData.cupula,
     `a barreira com a cúpula; a área gêmea com a animação dela, em quem ela atinge (${g.aaConfig?.metaData?.chave})`);
  const ampliada = Object.values(M).flat().find((m) => m.name === 'Magia Ampliada');
  const palAmp = Object.entries(M).find(([, l]) => l.includes(ampliada))[0];
  d = await forjar(ampliada, palAmp, {}, 'Intermediária', { animar: true });
  ok(d.system.actions[0].area !== '@nivel' && d.system.actions[0].isBarrier && d.system.actions[0].aaConfig?.metaData?.cupula,
     `Magia Ampliada: a barreira cresce (${d.system.actions[0].area}) e a cúpula acompanha o raio de verdade; a animação é a cúpula`);
}

console.log('7) Os visuais de área: o que cada magia desenha na área');
const baseDe = (nome) => todas.find((d) => d.name === nome);
const area0 = (d) => d.system.actions[0].aaConfig?.metaData?.area;
{
  const segura = (k) => FREE.has(k) && PAT.has(k);
  const palAmp = Object.entries(M).find(([, l]) => l.some((m) => m.name === 'Magia Ampliada'))[0];
  const ampliada = M[palAmp].find((m) => m.name === 'Magia Ampliada');
  let d = await forjar(ampliada, palAmp, {}, 'Intermediária', { base: baseDe('Esfera Ígnea'), animar: true });
  let s = area0(d);
  ok(d.system.actions[0].targetMode === 'area' && s?.forma === 'circulo' && s.projetil === 'range.spell.fireballbeam.01.orange'
     && s.impacto === 'static.spell.fireball.explode.orange',
     'Esfera Ígnea + Magia Ampliada: a bola de fogo voa até o centro da área e explode lá, do tamanho dela');
  ok(/fireball\.explode/.test(d.system.actions[0].aaConfig.metaData.chave), '…e, de reserva (sem a área achada na hora), a explosão em cada alvo');
  d = await forjar(null, '', {}, 'Menor', { base: baseDe('Área Congelada'), animar: true });
  s = area0(d);
  ok(s?.forma === 'circulo' && !s.projetil && s.impacto === 'static.ice.icespikes.01.white' && s.chao === 'templatefx.circle.snowflakes.01.blue',
     'Área Congelada: o chão congela — o gelo nasce do ponto e cobre a área (as pontas de gelo do tamanho dela, sobre o círculo de neve no chão), nada voa até lá');
  d = await sf.construirMagia({ base: baseDe('Área Congelada'), tier: 'Menor', nome: '', palavra1: baseDe('Área Congelada').system.wordId, pecs: [], ajuste: 0 },
    { animar: true, existe: (k) => PAT.has(k) });
  ok(area0(d)?.chao === 'static.impact.groundcrack.frost.blue' && area0(d).impacto === 'static.ice.icespikes.01.white',
     '…com o JB2A Patreon na mesa, o chão rachado de gelo no lugar do círculo de neve');
  const vortica = Object.values(M).flat().find((m) => m.name === 'Magia Vórtica');
  const palV = Object.entries(M).find(([, l]) => l.includes(vortica))[0];
  d = await forjar(vortica, palV, {}, 'Intermediária', { base: baseDe('Esfera Ígnea'), animar: true });
  s = area0(d);
  ok(s?.forma === 'aura' && s.impacto === 'static.fire.groundcrack.01.orange' && !s.projetil, 'Esfera Ígnea + Magia Vórtica: a emanação de fogo do tamanho dela, em você');
  d = await forjar(null, '', {}, 'Menor', { base: baseDe('Esfera Ígnea'), animar: true });
  ok(!area0(d), 'Esfera Ígnea (de alvo): o projétil no alvo, como sempre — sem visual de área');
  d = await forjar(null, '', {}, 'Menor', { base: baseDe('Curar'), animar: true });
  ok(d.system.actions.every((a) => !a.aaConfig?.metaData?.area), 'benefícios (Curar) seguem em cada alvo');
  // Toda magia criada: cada visual de área com chaves que existem nas duas versões do JB2A.
  const fora = [];
  let comArea = 0;
  for (const base of todas) {
    for (const [p, l] of Object.entries(M)) {
      for (const m of l.filter((x) => ['area2x', 'aura', 'focada'].includes(x.kind) || /Ampliada|Vórtica|Focada/.test(x.name))) {
        let dd;
        try { dd = await forjar(m, p, {}, 'Intermediária', { base, animar: true }); } catch (e) { continue; }
        for (const a of dd.system.actions) {
          const ar = a.aaConfig?.metaData?.area;
          if (!ar) continue;
          comArea++;
          for (const campo of ['projetil', 'impacto', 'chao', 'cone', 'linha']) if (ar[campo] && !segura(ar[campo])) fora.push(`${base.name}/${m.name}: ${ar[campo]}`);
          if (ar.cone && !/^templatefx\.(cone|ray)\./.test(ar.cone)) fora.push(`${base.name}: cone ${ar.cone}`);
          if (ar.linha && !/^(range|templatefx\.ray)\./.test(ar.linha)) fora.push(`${base.name}: linha ${ar.linha}`);
        }
      }
    }
  }
  ok(comArea > 50 && !fora.length, `${comArea} ações de área nas magias criadas: todas com chaves das duas versões do JB2A e da forma certa${fora.length ? ` — ${fora.slice(0, 4).join(' | ')}` : ''}`);

  // Pedido de 20/12: nenhuma magia da Criação de Magias sem animação — cada magia de base, sem
  // metamagia e com cada uma (no alvo e em você), com as chaves das duas versões do JB2A, só do
  // gratuito e só do Patreon. Conta toda ação que se usa na ficha (as disparadas pelo próprio item
  // e as ↳ das metamagias rodam junto com ela).
  const R = await import('../esmodules/referencias.mjs');
  const ORDEM = ['Menor', 'Intermediária', 'Maior'];
  const casos = [[null, '', {}], ...Object.entries(M).flatMap(([p, l]) => l.flatMap((m) => (m.alvoOuVoce ? [{}, { quem: 'voce' }] : [{}]).map((e) => [m, p, e])))];
  for (const [edicao, existe] of [['das duas versões', A.chaveSegura], ['só do gratuito', (k) => FREE.has(k)], ['só do Patreon', (k) => PAT.has(k)]]) {
    const sem = [];
    let n = 0;
    for (const base of todas) {
      const minimo = Math.max(1, ORDEM.indexOf(base.system.tier) + 1);
      for (const [m, p, e] of casos) {
        const tier = ORDEM.find((t, i) => i + 1 >= (m ? Math.max(2, minimo) : minimo)) ?? 'Maior';
        let dd;
        try {
          dd = await sf.construirMagia({ base, tier, nome: '', palavra1: base.system.wordId, palavra2: p, palavra3: '', pecs: [], ajuste: 0,
            meta2: m, meta3: null, escolha2: e, escolha3: {} }, { animar: true, existe });
        } catch (err) { continue; }
        n++;
        const disparadas = R.acoesDisparadas(dd, { id: dd._id, nome: dd.name });
        const usadas = dd.system.actions.filter((a, i) => !disparadas.has(i) && !String(a.label ?? '').startsWith('↳'));
        if (!usadas.length || usadas.some((a) => !A.acaoAnimada(a))) sem.push(`${base.name}${m ? ` + ${m.name}${e.quem ? ' (você)' : ''}` : ''}`);
      }
    }
    ok(n > 6000 && !sem.length, `${n} magias criadas, com as animações ${edicao}: nenhuma sem animação${sem.length ? ` — ${sem.slice(0, 5).join(' | ')}` : ''}`);
  }
}

console.log('8) O gancho do Automated Animations');
{
  // A Sequence falsa grava a cadeia de chamadas de cada efeito.
  const tocadas = [];
  class Fx {
    constructor(lista) { this.c = []; lista.push(this.c); }
    file(x) { this.c.push(`file:${x}`); return this; }
    atLocation(p) { this.c.push(`at:${Math.round(p.x)},${Math.round(p.y)}`); return this; }
    stretchTo(p) { this.c.push(`to:${Math.round(p.x)},${Math.round(p.y)}`); return this; }
    waitUntilFinished(n) { this.c.push(`wait:${n}`); return this; }
    size(n, o) { this.c.push(`size:${n}:${o?.gridUnits}`); return this; }
    belowTokens() { this.c.push('below'); return this; }
    fadeIn() { return this; }
    fadeOut() { return this; }
    zIndex() { return this; }
    volume(v) { this.c.push(`vol:${v}`); return this; }
  }
  class Sequence { constructor() { this.efs = []; } effect() { return new Fx(this.efs); } sound() { return new Fx(this.efs); } play() { tocadas.push(this.efs); return Promise.resolve(); } }
  const existe = new Set(['autoanimations.range.spell.fireballbeam.01.orange', 'autoanimations.static.spell.fireball.explode.orange',
    'autoanimations.static.ice.icespikes.01.white', 'autoanimations.templatefx.circle.snowflakes.01.blue', 'autoanimations.templatefx.cone.burninghands.01.orange']);
  let comPsfx = true;
  const g = { Sequence, Sequencer: { Database: { getEntry: (c) => (existe.has(c) ? [{}] : null) } },
    canvas: { grid: { size: 100, distance: 1.5 }, scene: cena },
    game: { user: { id: 'j1' }, settings: { get: () => true }, modules: { get: (id) => (comPsfx && id === 'psfx' ? { active: true } : null) } } };
  // As áreas que acabaram de aparecer.
  V.RECENTES.length = 0;
  const agora = 1_000_000;
  const passageira = area('T1', null, { follow: null, transient: true, x: 1300, y: 450, distance: 3 });
  V.anotarArea(passageira, 'j1', agora - 1500);
  const fonte = { center: { x: 300, y: 450 } };
  const cfgFogo = { metaData: { origem: MOD, area: { forma: 'circulo', projetil: 'range.spell.fireballbeam.01.orange', impacto: 'static.spell.fireball.explode.orange' } },
    primary: { sound: { enable: true, file: 'psfx.explosao', volume: 0.8 } } };
  let dados = { token: fonte, targets: [], item: { uuid: 'Actor.a1.Item.x' } };
  let r = V.antesDoAutomatedAnimations(dados, cfgFogo, { g, agora });
  const ef = tocadas.at(-1);
  ok(r === 'area' && dados.stopWorkflow === true, 'a bola de fogo achou a área que acabou de ser posta: o visual de área toca e o Automated Animations para');
  ok(ef?.[0]?.join(' ') === 'file:autoanimations.range.spell.fireballbeam.01.orange at:300,450 to:1300,450 wait:-450'
     && ef[1]?.join(' ') === 'file:psfx.explosao vol:0.8'
     && ef[2]?.join(' ') === 'file:autoanimations.static.spell.fireball.explode.orange at:1300,450 size:4:true',
     'o projétil sai de você até o centro da área e, ao chegar, o som e a explosão do tamanho dela (3m de raio num grid de 1,5m: 4 casas)');
  comPsfx = false;
  ok(V.antesDoAutomatedAnimations({ token: fonte, targets: [] }, cfgFogo, { g, agora }) === 'sem-area',
     'a mesma área não ganha dois visuais (a segunda animação, sem área nova, toca a de sempre)');
  dados = { token: fonte, targets: [] };
  V.anotarArea(area('T2', null, { follow: null, transient: true, x: 900, y: 900 }), 'j1', agora - 60_000);
  ok(V.antesDoAutomatedAnimations(dados, cfgFogo, { g, agora }) === 'sem-area' && !dados.stopWorkflow,
     'área antiga (de outra conjuração): não serve — o Automated Animations toca a animação de sempre');
  // A magia contínua: a emanação dela, recém-posta.
  const continua = area('E1', { itemUuid: 'Actor.a1.Item.z', actorUuid: 'Actor.a1', actionIndex: 0, actionLabel: 'Muralha de fogo', isBarrier: false },
    { follow: null, x: 600, y: 600 });
  V.anotarArea(continua, 'j1', agora - 500);
  const cfgContinua = { metaData: { origem: MOD, area: { forma: 'circulo', impacto: 'static.spell.fireball.explode.orange', persistente: true, rotulo: 'Muralha de fogo' } } };
  ok(V.antesDoAutomatedAnimations({ token: fonte, item: { uuid: 'Actor.a1.Item.outro' } }, cfgContinua, { g, agora }) === 'sem-area',
     'a contínua só usa a emanação do MESMO item');
  // Duas emanações do item: a da mesma ação (o rótulo) vence a mais nova de outra ação.
  const copiaE = area('E2', { itemUuid: 'Actor.a1.Item.z', actorUuid: 'Actor.a1', actionIndex: 1, actionLabel: '↳ cópia', isBarrier: false },
    { follow: null, x: 900, y: 600 });
  V.anotarArea(copiaE, 'j1', agora - 200);
  let r2 = V.antesDoAutomatedAnimations({ token: fonte, item: { uuid: 'Actor.a1.Item.z' } }, cfgContinua, { g, agora });
  ok(r2 === 'area' && tocadas.at(-1).some((c) => c.join(' ').includes('at:600,600')),
     '…e com o item certo, desenha na emanação da mesma ação, mesmo com outra mais nova (ao conjurar; a cada disparo depois, a área já é antiga e vale a animação de sempre)');
  r2 = V.antesDoAutomatedAnimations({ token: fonte, item: { uuid: 'Actor.a1.Item.z' } }, cfgContinua, { g, agora });
  ok(r2 === 'area' && tocadas.at(-1).some((c) => c.join(' ').includes('at:900,600')),
     'a cópia da Replicante (outra ação, a mesma animação): a outra emanação do item, ainda sem visual');
  // O sistema de 28/12 (17:22): a animação de cada ação chega ao Automated
  // Animations num item TEMPORÁRIO com um id só dela (a origem de cada uma) —
  // o uuid dele não é o do item, que a emanação guarda.
  const muralha = { id: 'z', uuid: 'Actor.a1.Item.z', name: 'Muralha', type: 'magia',
    system: { actions: [{ label: 'Abrir', aaConfig: null }, { label: 'Muralha de fogo', aaConfig: cfgContinua }] } };
  const outra = { id: 'y', uuid: 'Actor.a1.Item.y', name: 'Outra', type: 'magia', system: { actions: [{ label: 'x', aaConfig: { b: 1 } }] } };
  const doAtor = new Map([['z', muralha], ['y', outra]]);
  const ator = { uuid: 'Actor.a1', items: Object.assign([...doAtor.values()], { get: (id) => doAtor.get(id) }) };
  const tempDe = (it, a, extra = {}) => ({ id: V.idDaAnimacaoDaAcao(it, a), get uuid() { return `Actor.a1.Item.${this.id}`; },
    name: it.name, type: it.type, parent: ator, ...extra });
  const temp = tempDe(muralha, muralha.system.actions[1]);
  const achado = V.itemDaAnimacao(temp);
  ok(temp.uuid !== muralha.uuid && achado?.item === muralha && achado.acao === muralha.system.actions[1],
     'o temporário da ação (outro id, outro uuid): o item de verdade e a ação, pelo id da animação de cada ação');
  ok(V.itemDaAnimacao({ id: 'z', name: 'Muralha', type: 'magia', parent: ator })?.item === muralha
     && V.itemDaAnimacao({ id: 'qualquer000000000', name: 'Outra', type: 'magia', parent: ator })?.item === outra
     && V.itemDaAnimacao({ id: 'qualquer000000000', name: 'Sumida', type: 'magia', parent: ator }) === null,
     'a animação geral do item (o id dele) é ele mesmo; sem a ação, o único item com o mesmo nome; sem nada, nenhum');
  V.anotarArea(area('E3', { itemUuid: 'Actor.a1.Item.z', actorUuid: 'Actor.a1', actionIndex: 1, actionLabel: 'Muralha de fogo', isBarrier: false },
    { follow: null, x: 700, y: 700 }), 'j1', agora - 100);
  const r3 = V.antesDoAutomatedAnimations({ token: fonte, item: temp }, cfgContinua, { g, agora });
  ok(r3 === 'area' && tocadas.at(-1).some((c) => c.join(' ').includes('at:700,700')),
     'com o temporário do sistema novo, a magia contínua ainda acha a emanação DELA e desenha nela (antes, o uuid do temporário não batia)');
  const SIS = process.env.LIGEIA_SISTEMA ?? '';
  if (SIS && fs.existsSync(`${SIS}/module/helpers/integrations.mjs`)) {
    const I = await import(`${SIS}/module/helpers/integrations.mjs`);
    const casos = [[muralha, muralha.system.actions[1]], [outra, outra.system.actions[0]], [{}, {}],
      [{ id: 'Kq9xZ' }, { label: '↳ Explosão — ção', aaConfig: { primary: { video: { color: 'ü' } } } }]];
    ok(typeof I.idDaAnimacaoDaAcao === 'function' && casos.every(([i, a]) => I.idDaAnimacaoDaAcao(i, a) === V.idDaAnimacaoDaAcao(i, a)),
       'o sistema (integrations.mjs): o id da animação de cada ação é o mesmo da cópia do módulo');
    V.usarIdDoSistema(I.idDaAnimacaoDaAcao);
    ok(V.itemDaAnimacao(temp)?.acao === muralha.system.actions[1], '…e com o do sistema (o que o módulo usa na mesa), acha a mesma ação');
    V.usarIdDoSistema(null);
  }
  // A emanação em você: precisa estar em cima de você.
  V.anotarArea(area('T3', null, { follow: null, transient: true, x: 2000, y: 2000 }), 'j1', agora - 300);
  const cfgAura = { metaData: { origem: MOD, area: { forma: 'aura', impacto: 'static.ice.icespikes.01.white', chao: 'templatefx.circle.snowflakes.01.blue' } } };
  ok(V.antesDoAutomatedAnimations({ token: fonte }, cfgAura, { g, agora }) === 'sem-area', 'a emanação longe de você não é a sua');
  V.anotarArea(area('T4', null, { follow: null, transient: true, x: 300, y: 450, distance: 6 }), 'j1', agora - 200);
  ok(V.antesDoAutomatedAnimations({ token: fonte }, cfgAura, { g, agora }) === 'area'
     && tocadas.at(-1).some((c) => c.join(' ') === 'file:autoanimations.templatefx.circle.snowflakes.01.blue at:300,450 size:8:true below')
     && tocadas.at(-1).some((c) => c.join(' ') === 'file:autoanimations.static.ice.icespikes.01.white at:300,450 size:8:true'),
     'a emanação em você (6m): o chão que congela, sob os tokens, e o gelo que nasce — do tamanho dela');
  // Cone: da origem até a ponta.
  const cone = area('C1', null, { follow: null, transient: true, x: 300, y: 450, distance: 4.5, t: 'cone' });
  V.anotarArea(cone, 'j1', agora - 100);
  const cfgCone = { metaData: { origem: MOD, area: { forma: 'cone', cone: 'templatefx.cone.burninghands.01.orange' } } };
  ok(V.antesDoAutomatedAnimations({ token: fonte }, cfgCone, { g, agora }) === 'area'
     && tocadas.at(-1)[0].join(' ') === 'file:autoanimations.templatefx.cone.burninghands.01.orange at:300,450 to:600,450',
     'o cone inteiro, esticado da origem até a ponta (4,5m = 300px para a direita)');
  // A barreira: nada do Automated Animations.
  dados = { token: fonte };
  ok(V.antesDoAutomatedAnimations(dados, { metaData: { origem: MOD, cupula: true } }, { g, agora }) === 'cupula' && dados.stopWorkflow === true,
     'a barreira: o Automated Animations não toca nada (a animação dela é a cúpula, enquanto ela durar)');
  dados = { token: fonte };
  ok(V.antesDoAutomatedAnimations(dados, { metaData: { origem: 'outro' } }, { g, agora }) === 'fora' && !dados.stopWorkflow
     && V.antesDoAutomatedAnimations(dados, { metaData: { origem: MOD, automatica: true } }, { g, agora }) === 'fora',
     'animação puxada de fora, ou do módulo sem visual de área: o Automated Animations segue');
  V.anotarArea(area('T5', null, { follow: null, transient: true, x: 1500, y: 450 }), 'j1', agora - 100);
  ok(V.antesDoAutomatedAnimations({ token: fonte }, cfgFogo, { g: { ...g, Sequence: undefined }, agora }) === 'sem-area',
     'sem o Sequencer: a animação de sempre');
  const semArquivos = { ...g, Sequencer: { Database: { getEntry: () => null } } };
  ok(V.antesDoAutomatedAnimations({ token: fonte }, cfgFogo, { g: semArquivos, agora }) === 'sem-area', 'sem os arquivos na mesa: a animação de sempre');
}

console.log('9) A migração 0.29.0');
// A Barreira Arcana como a 0.28.0 deixava: a aura com o efeito de empurrar e a casca dos aliados.
const barreira028 = (extra = {}) => {
  const d = copia(BARREIRA);
  const a = d.system.actions[0];
  delete a.isBarrier; delete a.barrierAll; delete a.barrierAllies; delete a.barrierEnemies;
  a.label = 'Barreira Arcana (aura de 1m × Nível em volta de você — Conjuração vs Mente dos inimigos: quem falha é empurrado para fora)';
  a.movement = { ...a.movement, enabled: false, kind: 'push', distance: '0' };
  a.appliesEffects = [{ label: 'Repelido pela Barreira Arcana (empurrado para fora)', fxType: 'pushOut', fxTarget: 'all', fxValue: '0' }];
  a.aaConfig = copia(a.aaConfig);
  delete a.aaConfig.metaData.cupula;
  a.aaConfig.primary.video = { ...a.aaConfig.primary.video, menuType: 'generic', animation: 'outpulse', variant: '02', color: 'whiteblue' };
  const casca = { ...copia(a), label: '↳ Barreira Arcana: a barreira — protege você e seus aliados lá dentro (ataques de fora precisam superar a sua Conjuração)',
    canRoll: false, areaFilter: 'allies', includeSelf: true, isBarrier: true, appliesEffects: [], costMp: '0', persistSustain: 'none',
    actionCost: 'none', aaConfig: null, aaName: '', chainActions: [] };
  d.system.actions = [a, casca];
  d.flags = { [MOD]: { areas: '0.28.0' } };
  return Object.assign(d, extra);
};
// E como era até a 0.27.0: a área "no seu espaço", só no começo do turno, sem efeito.
const barreira027 = () => {
  const d = barreira028();
  const a = d.system.actions[0];
  d.system.actions = [a];
  Object.assign(a, { label: 'Barreira Arcana (Conjuração vs Mente — emanação: ponha a área no seu espaço)', targetMode: 'area', range: '1',
    persistTrigger: 'turn', appliesEffects: [] });
  d.flags = {};
  return d;
};
const empurrao028 = () => {
  const d = copia(EMPURRAO);
  const a = d.system.actions[0];
  a.movement = { ...a.movement, enabled: false, kind: 'push', distance: '0' };
  a.appliesEffects = [{ label: 'Empurrado para fora (Empurrão Cinético)', fxType: 'pushOut', fxTarget: 'all', fxValue: '0' }];
  d.flags = { [MOD]: { areas: '0.28.0' } };
  return d;
};
const empurrao027 = (dist = '2') => {
  const d = copia(EMPURRAO);
  const a = d.system.actions[0];
  Object.assign(a, { label: 'Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra)', appliesEffects: [] });
  a.movement = { ...a.movement, enabled: true, kind: 'push', distance: dist };
  d.flags = {};
  return d;
};
{
  ok(mig.VERSAO_AREAS === '0.29.0', 'a versão');
  let upd = mig.acertarAreas(barreira028(), BARREIRA.system);
  ok(upd && upd[`flags.${MOD}.areas`] === '0.29.0' && igual(upd['system.actions'], BARREIRA.system.actions),
     'a Barreira Arcana da 0.28.0 vira EXATAMENTE a nova: uma ação, o empurrão do movimento, a barreira dos aliados e a cúpula (sai o pulso e a casca)');
  upd = mig.acertarAreas(barreira027(), BARREIRA.system);
  ok(upd && igual(upd['system.actions'], BARREIRA.system.actions), 'a de até a 0.27.0 também (direto para a nova)');
  const puxada = barreira028();
  puxada.system.actions[0].aaConfig = { menu: 'ontoken', label: 'minha', primary: { video: { animation: 'fogo' } } };
  upd = mig.acertarAreas(puxada, BARREIRA.system);
  ok(upd?.['system.actions'][0].aaConfig.label === 'minha', 'a animação que você puxou fica');
  ok(mig.acertarAreas(copia(BARREIRA), BARREIRA.system) === null, 'a do compêndio novo já está em dia');
  ok(mig.acertarAreas({ ...barreira028(), flags: { [MOD]: { areas: '0.29.0' } } }, BARREIRA.system) === null, 'uma vez só por item');

  // Criada na oficina na 0.28.0: Ampliada, a Magia Defensora "em você" (em cadeia da casca) e um efeito nos alvos.
  const forjada = barreira028({ _id: 'forjada000000001', name: 'Muralha do Grifo' });
  forjada.flags[MOD].receita = { base: 'Barreira Arcana' };
  const [fa, fc] = forjada.system.actions;
  fa.area = '2*@nivel'; fc.area = '2*@nivel';
  fa.label = `${fa.label} — área 2m × Nível`;
  const def = { ...copia(fa), label: `↳ Magia Defensora ${B.NOS_ALIADOS_DA_BARREIRA}: +1 Bloqueio (cena)`, targetMode: 'target', includeSelf: true,
    canRoll: false, persistArea: false, persistSustain: 'none', persistTrigger: 'turn', costMp: '0', appliesEffects: [], chainActions: [], aaConfig: null, aaName: '',
    movement: { ...fa.movement, enabled: false } };
  const atord = { ...copia(def), label: '↳ Efeito de Magia Atordoante (Conjuração vs Esquiva)', targetMode: 'target', includeSelf: false, canRoll: true };
  forjada.system.actions.push(def, atord);
  fc.chainActions = [{ ref: 'action|forjada000000001|2|Muralha do Grifo', when: 'always', targets: 'same', enabled: true }];
  fa.chainActions = [{ ref: 'action|forjada000000001|3|Muralha do Grifo', when: 'hit', targets: 'hitOnly', enabled: true }];
  upd = mig.acertarAreas(forjada, BARREIRA.system);
  const acoes = upd?.['system.actions'] ?? [];
  const [p, s1, s2] = acoes;
  ok(acoes.length === 3 && p.isBarrier && p.barrierAllies && paraFora(p) && !p.appliesEffects.length && p.area === '2*@nivel'
     && p.label === 'Barreira Arcana (aura em volta de você — Conjuração vs Mente dos inimigos: quem falha é empurrado para fora; quem ataca você e seus aliados lá dentro, de fora, precisa superar a sua Conjuração) — área 2m × Nível',
     'a criada na oficina (Ampliada): uma ação só, do tamanho dela, e o rótulo diz o que ela faz');
  ok(s1.label.includes(B.NOS_ALIADOS_DA_BARREIRA) && !acoes.some((a) => (a.chainActions ?? []).some((e) => lerRef(e.ref).indice === 1))
     && p.chainActions.length === 1 && lerRef(p.chainActions[0].ref).indice === 2 && /Atordoante/.test(s2.label),
     'sai a casca: a Magia Defensora vem junto com a barreira (sem cadeia), e o efeito nos alvos segue em cadeia — a referência andou uma casa');
  const [cod, saida] = validar([{ ...forjada, system: { ...forjada.system, actions: acoes } }]);
  ok(cod === 0, `a criada, migrada, passa no validador: ${saida.trim().split('\n')[0]}`);
  // De até a 0.27.0, na oficina: a Defensora "(você)" em cadeia da aura.
  const antiga = barreira027();
  Object.assign(antiga, { _id: 'antiga0000000001', name: 'Velha' });
  antiga.flags = { [MOD]: { receita: { base: 'Barreira Arcana' } } };
  antiga.system.actions.push({ ...copia(def), label: '↳ Magia Defensora (você): +1 Bloqueio (cena)', targetMode: 'self' });
  antiga.system.actions[0].chainActions = [{ ref: 'action|antiga0000000001|1|Velha', when: 'always', targets: 'own', enabled: true }];
  upd = mig.acertarAreas(antiga, BARREIRA.system);
  ok(upd?.['system.actions'][1].label === `↳ Magia Defensora ${B.NOS_ALIADOS_DA_BARREIRA}: +1 Bloqueio (cena)` && upd['system.actions'][1].targetMode === 'target'
     && !upd['system.actions'][0].chainActions.length, 'a de até a 0.27.0 com a Defensora em você: passa a valer em você e nos aliados da barreira, sem cadeia');

  upd = mig.acertarAreas(empurrao028(), EMPURRAO.system);
  ok(igual(upd?.['system.actions'], EMPURRAO.system.actions), 'o Empurrão Cinético da 0.28.0 vira exatamente o novo (o efeito vira o movimento)');
  upd = mig.acertarAreas(empurrao027(), EMPURRAO.system);
  ok(paraFora(upd?.['system.actions'][0])?.distance === '0' && upd['system.actions'][0].label === EMPURRAO.system.actions[0].label,
     'o de até a 0.27.0 (2m) também');
  const dim = empurrao027('4');
  dim.name = 'Onda'; dim.flags = { [MOD]: { receita: { base: 'Empurrão Cinético' } } };
  dim.system.actions[0].label = 'Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra) — empurra até 4m';
  upd = mig.acertarAreas(dim, EMPURRAO.system);
  ok(paraFora(upd?.['system.actions'][0])?.distance === '5' && /empurra para fora até o dobro da distância da borda/.test(upd['system.actions'][0].label),
     'com a Dimensional (4m antes): até o dobro da distância da borda');
  const deAlvo = empurrao027(); deAlvo.system.actions[0].targetMode = 'target';
  ok(mig.acertarAreas(deAlvo, EMPURRAO.system) === null, 'a que virou de alvo (sem área): fica como está');

  // A aura de criatura da 0.28.0 (barreira repulsora com a casca).
  const K = await import('../esmodules/criaturas.mjs');
  const nova = K.itemDoTraco({ uid: 'a', id: 'aura-efeito', nivel: 1, noMapa: 'barreira', atributo: 'forca' }, { nivel: 4 }, {});
  const velha = copia(nova);
  Object.assign(velha, { _id: 'auraVelha0000001', type: 'traco', flags: { [MOD]: { criatura: { traco: 'aura-efeito' } } } });
  const va = velha.system.actions[0];
  delete va.isBarrier; delete va.barrierAll; delete va.barrierAllies; delete va.barrierEnemies;
  va.label = va.label.replace(/; quem ataca a criatura.*$/, '');
  va.movement = { ...va.movement, enabled: false, kind: 'push' };
  va.appliesEffects = [{ fxType: 'pushOut', fxValue: '0', label: 'empurrado' }];
  velha.system.actions.push({ ...copia(va), label: '↳ casca', canRoll: false, areaFilter: 'allies', isBarrier: true, appliesEffects: [] });
  upd = mig.acertarAreas(velha, null);
  const [ca] = upd?.['system.actions'] ?? [];
  ok(upd?.['system.actions'].length === 1 && ca.isBarrier && ca.barrierAllies && paraFora(ca) && !ca.appliesEffects.length
     && ca.label === nova.system.actions[0].label, 'a barreira repulsora da 0.28.0 (criaturas): uma ação só, como a nova');

  // O visual de área nas magias das fichas (as automáticas, sem trocar a escolhida).
  const velhaFogo = copia(brutos.find((x) => x.name === 'Área Congelada'));
  delete velhaFogo.system.actions[0].aaConfig.metaData.area;
  velhaFogo.flags = {};
  const vis = mig.acertarVisuais(velhaFogo);
  ok(vis?.['system.actions'][0].aaConfig.metaData.area?.chao === 'templatefx.circle.snowflakes.01.blue'
     && vis['system.actions'][0].aaConfig.metaData.chave === velhaFogo.system.actions[0].aaConfig.metaData.chave && vis[`flags.${MOD}.visuais`] === '0.29.0',
     'a magia de área das fichas ganha o visual de área (a animação escolhida fica)');
  ok(mig.acertarVisuais({ ...velhaFogo, flags: { [MOD]: { visuais: '0.29.0' } } }) === null && mig.acertarVisuais(copia(brutos.find((x) => x.name === 'Curar'))) === null,
     'uma vez só; e nada nas que não são de área');
}

console.log('9b) A migração 0.58.0: as barreiras criadas antes (em quem, na barreira)');
{
  // Uma barreira criada na 0.57.0: a Defensora e a Regeneradora "em você e nos aliados" (uma vez, ao
  // conjurar), a Planar (teleporte) e a Ardente nos inimigos; os efeitos com o nome da magia.
  // Os efeitos como as magias criadas os gravam (o nome da magia no lugar do texto).
  const efeitoDe = async (nome, quem, achar, rotulo) => {
    const [m, pal] = metaDe(nome);
    const d0 = await forjar(m, pal, { quem }, 'Maior');
    const e = copia(d0.system.actions.flatMap((a) => a.appliesEffects ?? []).find(achar));
    e.label = rotulo;
    return e;
  };
  const efArdente = await efeitoDe('Magia Ardente', undefined, (e) => e.fxType === 'condition', 'Muralha Velha (dano contínuo de fogo)');
  const efBloq = await efeitoDe('Magia Defensora', 'alvo', (e) => e.fxTarget === 'bloqueio', 'Muralha Velha');
  const efRegen = await efeitoDe('Magia Regeneradora', 'alvo', (e) => e.fxType === 'regen', 'Muralha Velha');
  // Como a 0.57.0 gravava a regeneração: o bônus 0 com 1 de regeneração por rodada (o tickHeal).
  Object.assign(efRegen, { fxType: 'bonus', fxTarget: 'all', fxValue: '0', tickHealAmount: '1', tickHealResource: 'hp' });
  const velha = copia(BARREIRA);
  Object.assign(velha, { _id: 'velhaBarreira001', name: 'Muralha Velha', type: 'magia' });
  const [p] = velha.system.actions;
  p.appliesEffects = [efArdente];
  const junto = (texto, extra = {}) => ({ ...copia(p), label: `↳ ${texto}`, targetMode: 'target', includeSelf: true, canRoll: false, persistArea: false,
    persistSustain: 'none', isBarrier: false, barrierAllies: false, costMp: '0', actionCost: 'none', movement: { ...p.movement, enabled: false },
    appliesEffects: [], aaConfig: null, aaName: '', chainActions: [], ...extra });
  velha.system.actions.push(
    junto(`Magia Defensora ${B.NOS_ALIADOS_DA_BARREIRA}: +1 Bloqueio (cena)`, { appliesEffects: [efBloq] }),
    junto(`Magia Regeneradora ${B.NOS_ALIADOS_DA_BARREIRA}: regeneração até o fim da cena`, { appliesEffects: [efRegen] }),
    junto(`Magia Planar ${B.NOS_ALIADOS_DA_BARREIRA}: teleporta você até Mente metros (terra firme)`,
      { movement: { ...p.movement, enabled: true, kind: 'teleport', who: 'self', distance: '@mente' } }),
  );
  velha.flags = { [MOD]: { receita: { base: 'Barreira Arcana', palavras: ['forjuri', 'forjuri', 'vitae'], metamagias: ['Magia Defensora', 'Magia Regeneradora'] } } };
  const upd = sf.gemeasDaBarreiraNasFichas(velha);
  const [b0, def, reg, pla] = upd?.['system.actions'] ?? [];
  ok(upd && upd[`flags.${MOD}.gemeas`] === sf.VERSAO_GEMEAS && sf.VERSAO_GEMEAS === '0.58.0', 'a versão (uma vez por magia)');
  ok(B.ehGemeaDaBarreira(def) && def.persistTrigger === 'enter' && def.area === '@nivel' && def.areaFilter === 'allies' && def.includeSelf
     && def.label === `↳ Magia Defensora ${B.NOS_ALIADOS_DA_BARREIRA}: +1 Bloqueio (cena) — ao conjurar e em quem entra (renova, não acumula)`
     && def.appliesEffects[0].label === 'Muralha Velha (na barreira)',
     'a Defensora que valia uma vez vira a área gêmea da barreira (em quem entra; renova, não acumula)');
  ok(B.ehGemeaDaBarreira(reg) && String(reg.heal ?? '') === '' && reg.persistTrigger === 'enter' && reg.appliesEffects.length === 1
     && reg.appliesEffects[0].label === 'Muralha Velha (na barreira)'
     && reg.label === `↳ Magia Regeneradora ${B.NOS_ALIADOS_DA_BARREIRA}: regeneração até o fim da cena — ao conjurar e em quem entra (renova, não acumula)`,
     'a Regeneradora: o que dura, na área gêmea — em quem entra (renova, não acumula)');
  ok(!B.ehGemeaDaBarreira(pla) && pla.targetMode === 'target' && pla.label === velha.system.actions[3].label, 'o teleporte continua uma vez, ao conjurar');
  ok(b0.appliesEffects[0].label === 'Muralha Velha (dano contínuo de fogo) (na barreira)'
     && igual({ ...b0, appliesEffects: [] }, { ...velha.system.actions[0], appliesEffects: [] }),
     'a barreira fica como era; o efeito dela nos inimigos ganha a marca');
  const comEmpurrao = [{ appliesEffects: [{ label: 'Empurrado', fxType: 'pushOut' }, { label: '', fxType: 'condition', fxTarget: 'invisivel' }] }];
  ok(sf.marcarEfeitosDaBarreira(comEmpurrao) === 1 && comEmpurrao[0].appliesEffects[0].label === 'Empurrado'
     && comEmpurrao[0].appliesEffects[1].label === 'Invisível (na barreira)',
     'o empurrão para fora (não fica na ficha) não leva a marca; a condição sem rótulo leva o nome dela, com a marca');
  ok(upd[`flags.${MOD}.barreira`]?.tons?.map((t) => t.palavra).join() === 'vitae', 'a cúpula ganha a cor das metamagias (pela receita: vitae; forjuri não tinge)');
  // A 0.61.0 vem depois (registrada depois): a regeneração de antes vira a do sistema.
  const ambas = copia(velha);
  aplicar(ambas, upd);
  const upd61 = sf.acertarRegeneracao(ambas);
  const reg61 = upd61?.['system.actions']?.[2];
  ok(reg61?.appliesEffects?.length === 1 && reg61.appliesEffects[0].fxType === 'regen' && reg61.appliesEffects[0].fxTarget === 'hp'
     && reg61.appliesEffects[0].tickHealAmount === '0' && reg61.appliesEffects[0].label === 'Muralha Velha (na barreira)' && reg61.label === reg.label,
     'e a migração da 0.61.0 troca a regeneração de antes pela do sistema (o nome e a marca ficam)');
  aplicar(ambas, upd61);
  const [cod, saida] = validar([ambas]);
  ok(cod === 0, `a migrada passa no validador: ${saida.trim().split('\n')[0]}`);
  if (cod) console.log(saida.split('\n').slice(0, 14).join('\n'));
  const migrada = copia(velha);
  aplicar(migrada, upd);
  ok(sf.gemeasDaBarreiraNasFichas(migrada) === null, 'uma vez só (a marca na magia)');
  migrada.flags[MOD].gemeas = undefined;
  ok(sf.gemeasDaBarreiraNasFichas(migrada) === null, 'e, mesmo sem a marca, a já acertada fica como está');
  ok(sf.gemeasDaBarreiraNasFichas(copia(BARREIRA)) === null && sf.gemeasDaBarreiraNasFichas({ ...copia(BARREIRA), type: 'magia', flags: {} }) === null
     && sf.gemeasDaBarreiraNasFichas({ ...copia(EMPURRAO), type: 'magia' }) === null,
     'a Barreira Arcana do compêndio (sem metamagia) e as magias que não são barreira: nada');
  // A criada agora já está em dia.
  const [curativa, palV] = metaDe('Magia Curativa');
  const nova = await forjar(curativa, palV, {}, 'Intermediária', { nome: 'Muralha Viva' });
  ok(sf.gemeasDaBarreiraNasFichas({ ...nova, type: 'magia' }) === null, 'a barreira criada agora já está em dia');
}

console.log('10) A migração no mundo (o Mestre ativo, ao abrir)');
{
  const doc = (raw, ator = null) => ({
    raw, parent: ator, updates: [], get id() { return raw._id; },
    get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; },
    toObject() { return copia(raw); },
    async update(u) { this.updates.push(u); aplicar(raw, u); },
  });
  const ficha = { name: 'Lia', items: [] };
  const bLia = doc(barreira028({ _id: 'naFicha000000001', _stats: { compendiumSource: `Compendium.${MOD}.magias.Item.${BARREIRA._id}` } }), ficha);
  const eLia = doc({ ...empurrao028(), _id: 'empurrao00000001', name: 'Onda', flags: { [MOD]: { receita: { base: 'Empurrão Cinético' }, areas: '0.28.0' } } }, ficha);
  const outra = doc({ ...copia(brutos.find((x) => x.name === 'Escudo Arcano')), flags: {} }, ficha);
  ficha.items.push(bLia, eLia, outra);
  const pacote = { metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.magias`, lidos: 0,
    getIndex: async () => brutos.map((x) => ({ _id: x._id, name: x.name, type: x.type })),
    async getDocument(id) { this.lidos++; return { toObject: () => copia(brutos.find((x) => x._id === id)) }; } };
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha], packs: [pacote] };
  avisos.length = 0;
  const n = await mig.migrarMundo(mundo);
  ok(bLia.raw.system.actions.length === 1 && bLia.raw.system.actions[0].isBarrier && bLia.raw.flags[MOD].areas === '0.29.0',
     'a Barreira Arcana da ficha vira a de uma ação');
  ok(paraFora(eLia.raw.system.actions[0]) && !eLia.raw.system.actions[0].appliesEffects.length, 'o Empurrão criado na oficina empurra pelo movimento');
  ok(!outra.updates.length, 'as outras magias não mudam');
  ok(n >= 2 && pacote.lidos === 1 && avisos.some((m) => /barreira e o empurrar para fora/.test(m)), `o aviso ao Mestre (${n} mudanças; só a Barreira lida do compêndio)`);
  ok(await mig.migrarMundo(mundo) === 0 && pacote.lidos === 1, 'ao abrir de novo, nada muda (e o compêndio nem é lido)');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
