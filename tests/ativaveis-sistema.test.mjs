// O GOLPE DE SORTE ATIVÁVEL contra o SISTEMA DE VERDADE (sistema de 29/12: a "Duração ligado" do item ativável;
// pedido de 29/12, 17:06): só roda com a pasta do sistema em LIGEIA_SISTEMA
// (LIGEIA_SISTEMA=../ligeia-rpg node tests/ativaveis-sistema.test.mjs) — e um sistema com a duração ligado; sem ela, pula.
//   - o Golpe de Sorte do compêndio numa ficha com o Avançado: ligar no Avançado cobra 1 PH (no Básico, nada), dá o
//     crítico automático nos ataques (e não nas outras rolagens), e o prazo marcado ao ligar é de 1 turno;
//   - a vez passa (alguém age no combate): o item desliga sozinho, e o crítico some; religar recomeça a conta;
//   - no começo do turno do dono (a conta das rodadas), o "em turnos" não desconta;
//   - ligado no Básico: sem custo e sem o crítico.
import fs from 'node:fs';
import path from 'node:path';

const SIS = process.env.LIGEIA_SISTEMA ?? '';
if (!SIS || !fs.existsSync(`${SIS}/module/helpers/item-duration.mjs`)) {
  console.log('Sem LIGEIA_SISTEMA com a duração ligado (a pasta do sistema de 29/12): pulado.');
  process.exit(0);
}

const copia = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
class Base { constructor(o = {}) { this.options = o; } }
const HandlebarsApplicationMixin = (C) => class extends C {};
globalThis.foundry = {
  utils: {
    deepClone: copia, randomID: () => 'r000000000000001', escapeHTML: (s) => String(s),
    mergeObject: (a, b) => ({ ...a, ...b }), getProperty: (o, p) => p.split('.').reduce((x, k) => x?.[k], o), setProperty() {},
    expandObject: (o) => o, flattenObject: (o) => o, isEmpty: (o) => !o || !Object.keys(o).length, debounce: (f) => f,
  },
  applications: { api: { ApplicationV2: Base, DialogV2: Base, HandlebarsApplicationMixin }, sheets: { ItemSheetV2: Base, ActorSheetV2: Base },
    ux: { TextEditor: { implementation: { enrichHTML: async (s) => s } } }, handlebars: { renderTemplate: async () => '' } },
  documents: {}, canvas: { placeables: {} }, data: { fields: {} },
};
globalThis.CONFIG = { LIGEIA: { conditions: {}, damageTypes: {}, sizes: {}, arcaneWords: [] }, sounds: { dice: '' },
  Canvas: { visionModes: {}, lightAnimations: {} } };
const gm = { id: 'gm', isGM: true, active: true, name: 'Mestre' };
globalThis.game = {
  settings: { get: () => false, register() {} }, user: gm, users: Object.assign([gm], { activeGM: gm, get: () => gm }),
  modules: { get: () => null }, i18n: { localize: (s) => s, format: (s) => s }, combat: null, time: { worldTime: 1000 },
  socket: { emit() {}, on() {} }, actors: [], items: [], scenes: [], packs: new Map(),
};
globalThis.Hooks = { on() {}, once() {}, call() { return true; }, callAll() {} };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.ChatMessage = { create: async (d) => d, getSpeaker: () => ({}) };
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = 7; return this; } };
globalThis.canvas = { scene: null, tokens: { placeables: [] }, grid: { size: 100 } };
globalThis.CONST = {};
globalThis.fromUuid = async () => null;
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const EF = await import(`${SIS}/module/helpers/effects.mjs`);
const DUR = await import(`${SIS}/module/helpers/item-duration.mjs`);
const D = await import(`${SIS}/module/helpers/dice.mjs`);

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };

const raiz = new URL('..', import.meta.url).pathname;
const pasta = path.join(raiz, 'packs-source', 'habilidades');
const GOLPE = fs.readdirSync(pasta).map((f) => JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8'))).find((d) => d.name === 'Golpe de Sorte');

function gravar(doc, u) {
  for (const [k, v] of Object.entries(u)) {
    const partes = k.split('.');
    let o = doc;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = copia(v);
  }
}

// A ficha da Lia, com o Golpe de Sorte no Avançado (do compêndio).
const lia = { name: 'Lia', documentName: 'Actor', isOwner: true, items: [], system: { appliedEffects: [], resources: { heroic: { value: 3 } } },
  async update(u) { gravar(this, u); } };
const golpe = { id: 'golpe00000000001', name: GOLPE.name, type: 'habilidade', parent: lia, system: { ...copia(GOLPE.system), level: 'A', activeLevel: 'A' },
  async update(u) {
    // O que o sistema faz no preUpdateItem (ligeia.mjs): o prazo nasce ao ligar e zera ao desligar.
    if (u['system.active'] === true && this.system.active === false) Object.assign(u, Object.fromEntries(Object.entries(DUR.prazoAoLigar(this)).map(([k, v]) => [`system.${k}`, v])));
    if (u['system.active'] === false && this.system.active === true) Object.assign(u, { 'system.activeRemaining': 0, 'system.activeUntil': null });
    gravar(this, u);
  } };
lia.items.push(golpe);
const critico = () => {
  lia.system.autoCrit = [...EF.aggregateEffectModifiers(lia).autocrit]; // o que a ficha deriva (actor-data.mjs)
  return D.hasAutoCrit(lia, 'forca', ['attack', 'attackMelee']);
};

console.log('1) Ligar no Avançado');
{
  ok(EF.activationLevelOf(golpe) === 'A' && EF.costsForLevel(golpe).map((c) => `${c.resource}:${c.value}`).join() === 'heroic:1',
     'ligado no Avançado, cobra 1 ponto heróico (o custo de ligar do sistema)');
  ok(!critico(), 'desligado: nenhum crítico automático');
  await golpe.update({ 'system.active': true });
  ok(golpe.system.active && golpe.system.activeRemaining === 1 && golpe.system.activeUntil === null && DUR.faltaDoItemLigado(golpe) === '1 turno',
     'ligado: o prazo é de 1 turno (a ficha mostra "faltam 1 turno")');
  ok(critico() && !D.hasAutoCrit(lia, 'mente', ['mente']) && !D.hasAutoCrit(lia, 'esquiva', ['defense']),
     'o ataque vira crítico automático (os dados saem 6: o 12 natural) — as outras rolagens, não');
}

console.log('2) A vez passa: desliga sozinho');
{
  // O começo do turno do dono conta as RODADAS — o "em turnos" não desconta aí.
  ok((await DUR.tickItensLigadosNoTurno(lia)).length === 0 && golpe.system.active, 'o começo do turno (a conta das rodadas) não mexe no item em turnos');
  const combate = { combatants: [{ actor: lia }, { actor: { name: 'Orc', isOwner: true, items: [], system: {} } }] };
  const fim = await DUR.tickItensLigadosPorTurno(combate);
  ok(fim.join() === 'Golpe de Sorte (Lia)' && golpe.system.active === false && golpe.system.activeRemaining === 0,
     'alguém age (a vez passou): o Golpe de Sorte desliga sozinho, e o chat diz qual');
  ok(!critico(), 'e o crítico automático some');
  await golpe.update({ 'system.active': true });
  ok(golpe.system.activeRemaining === 1 && critico(), 'religar recomeça a conta (mais 1 PH, mais 1 turno)');
  await DUR.tickItensLigadosPorTurno(combate);
  ok(!golpe.system.active, 'e desliga de novo quando a vez passa');
}

console.log('3) Ligar no Básico');
{
  golpe.system.activeLevel = 'B';
  ok(EF.activationLevelOf(golpe) === 'B' && EF.costsForLevel(golpe).length === 0, 'no Básico, ligar não cobra nada');
  await golpe.update({ 'system.active': true });
  ok(!critico(), 'e não dá o crítico (o Básico — 1×/cena, acertar superando a defesa por 2 — fica na ação de registro)');
  await DUR.tickItensLigadosPorTurno({ combatants: [{ actor: lia }] });
  ok(!golpe.system.active, 'e desliga quando a vez passa, do mesmo jeito');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
