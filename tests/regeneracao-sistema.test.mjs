// A REGENERAÇÃO contra o SISTEMA DE VERDADE (sistema de 29/12, o efeito "regen"; pedido de 29/12, 17:43): só roda
// com a pasta do sistema em LIGEIA_SISTEMA (LIGEIA_SISTEMA=../ligeia-rpg node tests/regeneracao-sistema.test.mjs) —
// e um sistema com a regeneração de recurso; sem ela, pula.
//   1) as ações do livro aplicadas pelo resolveHitOnActor (o Fluxo Arcano, a Magia Regeneradora, o Anel de
//      Regeneração, a Regeneração Arcana): viram a regeneração na ficha — e nada da de antes (o tickHeal);
//   2) no começo do turno: +1 PV e +1 PM, mesmo com duas regenerações de PV (não acumula); no máximo, nada;
//   3) os efeitos de item: a Faixa lendária (sempre) e a Regeneração das criaturas (a constante sempre; a
//      circunstancial só ligada).
import fs from 'node:fs';
import path from 'node:path';

const SIS = process.env.LIGEIA_SISTEMA ?? '';
const TURNO = `${SIS}/module/helpers/turn-effects.mjs`;
if (!SIS || !fs.existsSync(TURNO) || !/processResourceRegenAtTurnStart/.test(fs.readFileSync(TURNO, 'utf8'))) {
  console.log('Sem LIGEIA_SISTEMA com a regeneração de recurso (a pasta do sistema de 29/12): pulado.');
  process.exit(0);
}

const copia = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
class Base { constructor(o = {}) { this.options = o; } }
const HandlebarsApplicationMixin = (C) => class extends C {};
let ultimoId = 0;
globalThis.foundry = {
  utils: {
    deepClone: copia, randomID: () => `r${String(++ultimoId).padStart(15, '0')}`, escapeHTML: (s) => String(s),
    mergeObject: (a, b) => ({ ...a, ...b }), getProperty: (o, p) => p.split('.').reduce((x, k) => x?.[k], o), setProperty() {},
    expandObject: (o) => o, flattenObject: (o) => o, isEmpty: (o) => !o || !Object.keys(o).length, debounce: (f) => f,
  },
  applications: { api: { ApplicationV2: Base, DialogV2: Base, HandlebarsApplicationMixin }, sheets: { ItemSheetV2: Base, ActorSheetV2: Base },
    ux: { TextEditor: { implementation: { enrichHTML: async (s) => s } } }, handlebars: { renderTemplate: async () => '' } },
  documents: {}, canvas: { placeables: {} }, data: { fields: {} },
};
const mensagens = [];
globalThis.CONFIG = { LIGEIA: { conditions: {}, damageTypes: {}, sizes: {}, arcaneWords: [] }, sounds: { dice: '' },
  Canvas: { visionModes: {}, lightAnimations: {} } };
const gm = { id: 'gm', isGM: true, active: true, name: 'Mestre' };
const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const lerPack = (nome) => fs.readdirSync(path.join(raiz, 'packs-source', nome)).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(raiz, 'packs-source', nome, f), 'utf8')));
const MAGIAS = lerPack('magias');
const comoDoc = (raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
  toObject() { return copia({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} }); } });
globalThis.game = {
  settings: { get: () => false, register() {} }, user: gm, users: Object.assign([gm], { activeGM: gm, get: (id) => (id === 'gm' ? gm : null) }),
  modules: { get: () => null }, i18n: { localize: (s) => s, format: (s) => s }, combat: null, time: { worldTime: 1000 },
  socket: { emit() {}, on() {} }, actors: [], items: [], scenes: [],
  packs: new Map([[`${MOD}.magias`, { getDocuments: async () => MAGIAS.map(comoDoc) }]]),
};
globalThis.Hooks = { on() {}, once() {}, call() { return true; }, callAll() {} };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.ChatMessage = { create: async (d) => { mensagens.push(d); return d; }, getSpeaker: () => ({}) };
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = 7; return this; } };
globalThis.canvas = { scene: null, tokens: { placeables: [] }, grid: { size: 100 } };
globalThis.CONST = {};
globalThis.fromUuid = async () => null;
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const D = await import(`${SIS}/module/helpers/dice.mjs`);
const F = await import(`${SIS}/module/helpers/effects.mjs`);
const T = await import(TURNO);
const sf = await import('../esmodules/spellforge.mjs');
const E = await import('../esmodules/encantamento.mjs');
const K = await import('../esmodules/criaturas.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const texto = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function gravar(doc, u) {
  for (const [k, v] of Object.entries(u)) {
    const partes = k.split('.');
    let o = doc;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = copia(v);
  }
}
class Colecao extends Map {
  [Symbol.iterator]() { return this.values(); }
  find(fn) { return [...this.values()].find(fn); }
  filter(fn) { return [...this.values()].filter(fn); }
  some(fn) { return [...this.values()].some(fn); }
  map(fn) { return [...this.values()].map(fn); }
}
function novoItem(dono, d) {
  const it = {
    ...copia(d), id: d.id ?? d._id ?? `i${String(++ultimoId).padStart(15, '0')}`, parent: dono, actor: dono, isOwner: true, documentName: 'Item',
    flags: copia(d.flags ?? {}),
    get uuid() { return `${dono.uuid}.Item.${this.id}`; },
    toObject() { return copia({ _id: this.id, name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u) { gravar(this, u); },
  };
  dono.items.set(it.id, it);
  return it;
}
function novoAtor(id, nome, { pv = 5, pm = 2, tipo = 'personagem' } = {}) {
  return {
    id, uuid: `Actor.${id}`, name: nome, type: tipo, isOwner: true, documentName: 'Actor', flags: {},
    system: { attributes: {}, rollMods: {}, resources: { hp: { value: pv, max: 10 }, mp: { value: pm, max: 8 }, heroic: { value: 1, max: 3 } },
      appliedEffects: [], conditions: [], details: { level: 4 } },
    items: new Colecao(),
    async update(u) { gravar(this, u); },
    getActiveTokens: () => [],
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
  };
}
const aplicar = (acao, alvo, { item, caster } = {}) => D.resolveHitOnActor(acao, alvo, {
  atkTotal: 12, defTotal: 0, dcTotal: null, acertou: true, cfg: {}, attackerMods: {}, caster: caster ?? alvo, item,
  outcome: { dealtDamage: false, drainBase: 0, drainScaling: 0 },
});
const regenNaFicha = (ator) => ator.system.appliedEffects.filter((ae) => (ae.effects ?? []).some((e) => e.type === 'regen'));
const deAntes = (ator) => ator.system.appliedEffects.filter((ae) => Number(ae.tickHeal?.amount) > 0);

const HAB = lerPack('habilidades');
const ITENS = lerPack('itens-magicos');
const doPack = (lista, nome) => copia(lista.find((d) => d.name === nome));

console.log('1) As ações do livro aplicadas pelo sistema');
const lia = novoAtor('lia', 'Lia');
{
  const fluxo = novoItem(lia, doPack(HAB, 'Fluxo Arcano'));
  await aplicar(fluxo.system.actions[0], lia, { item: fluxo });
  let r = regenNaFicha(lia);
  ok(r.length === 1 && r[0].effects.some((e) => e.type === 'regen' && e.target === 'mp') && !deAntes(lia).length && r[0].label === 'Fluxo Arcano',
     'Fluxo Arcano (E): a ficha ganha a regeneração de PM — sem a regeneração por rodada de antes');
  const b = MAGIAS.find((m) => m.name === 'Curar');
  const regen = sf.METAMAGIAS.vitae.find((m) => m.name === 'Magia Regeneradora');
  const magia = novoItem(lia, await sf.construirMagia({ base: comoDoc(b), tier: 'Maior', nome: 'Cura Viva', palavra1: b.system.wordId, palavra2: 'vitae',
    meta2: regen, escolha2: {}, pecs: [], ajuste: 0 }, { animar: false }));
  const comRegen = magia.system.actions.find((a) => (a.appliesEffects ?? []).some((e) => e.fxType === 'regen'));
  await aplicar(comRegen, lia, { item: magia });
  r = regenNaFicha(lia);
  ok(r.length === 2 && r.some((ae) => ae.label === 'Cura Viva' && ae.effects.some((e) => e.type === 'regen' && e.target === 'hp')),
     'Magia Regeneradora (Curar): a regeneração de PV até o fim da cena');
  const anel = novoItem(lia, doPack(ITENS, 'Anel de Regeneração (Maior)'));
  await aplicar(anel.system.actions.find((a) => /Regeneração/.test(a.label)), lia, { item: anel });
  ok(regenNaFicha(lia).length === 3 && F.recursosQueRegeneram(lia).join() === 'hp,mp',
     'o Anel de Regeneração por cima: três efeitos na ficha — e os recursos que regeneram são PV e PM (uma vez cada)');
}

console.log('2) No começo do turno: 1 de cada, sem acumular');
{
  mensagens.length = 0;
  const subiram = await T.processResourceRegenAtTurnStart(lia);
  ok(subiram.join() === 'hp,mp' && lia.system.resources.hp.value === 6 && lia.system.resources.mp.value === 3,
     'duas regenerações de PV e uma de PM: +1 PV e +1 PM (5 → 6, 2 → 3) — não acumula');
  ok(mensagens.length === 1 && /Regeneração: .*\+1 PV.*\+1 PM/.test(texto(mensagens[0].content)), `o chat avisa: "${texto(mensagens[0]?.content)}"`);
  lia.system.resources.hp.value = 10;
  mensagens.length = 0;
  const so = await T.processResourceRegenAtTurnStart(lia);
  ok(so.join() === 'mp' && lia.system.resources.hp.value === 10 && lia.system.resources.mp.value === 4, 'com os PV no máximo, só o PM sobe');
  for (const ae of lia.system.appliedEffects) ae.disabled = true;
  ok(F.recursosQueRegeneram(lia).length === 0, 'desligados os efeitos, nada regenera');
}

console.log('3) Os efeitos de item');
{
  const bia = novoAtor('bia', 'Bia');
  const faixa = { _id: 'faixa', name: 'Faixa', type: 'equipamento', img: '', flags: {}, system: { category: '', tags: [], actions: [], effects: [],
    description: '', price: '10 Vo', mode: 'passive', active: false, enchantments: [] } };
  const P = E.PROPRIEDADES.find((x) => x.id === 'energio-regeneracao-arcana');
  const lend = novoItem(bia, E.construirEncantamento(faixa, { nivel: 'Maior', escolhas: [{ prop: P, palavra: 'energio' }], lendario: true }, { animar: false }));
  ok(F.recursosQueRegeneram(bia).join() === 'mp' && lend.system.effects.some((e) => e.type === 'regen'),
     'a Faixa de Regeneração Arcana lendária: regenera PM sempre (o efeito do item)');
  const naoLend = novoItem(bia, doPack(ITENS, 'Faixa de Regeneração Arcana (Maior)'));
  await aplicar(naoLend.system.actions[0], bia, { item: naoLend });
  const ae = bia.system.appliedEffects.at(-1);
  ok(ae?.effects?.some((e) => e.type === 'regen' && e.target === 'mp') && ae.effects.some((e) => e.type === 'info' && /não se mover/.test(e.label ?? '')),
     'a Faixa (Maior) ativada: a regeneração de PM na ficha, com o lembrete do movimento junto');
  const orc = novoAtor('orc', 'Troll', { tipo: 'npc' });
  const constante = novoItem(orc, K.itemDoTraco({ uid: 'a', id: 'condicao-constante', nivel: 3, condicao: 'regeneracao' }, { nivel: 4 }, {}));
  ok(constante.type === 'traco' && F.recursosQueRegeneram(orc).join() === 'hp', 'a criatura com Condição Constante (Regeneração): regenera PV');
  const subiu = await T.processResourceRegenAtTurnStart(orc);
  ok(subiu.join() === 'hp' && orc.system.resources.hp.value === 6, 'e no começo do turno dela: +1 PV');
  const elfo = novoAtor('elfo', 'Ent', { tipo: 'npc' });
  const circ = novoItem(elfo, K.itemDoTraco({ uid: 'b', id: 'condicao-circunstancial', nivel: 3, condicao: 'regeneracao', situacao: 'ao sol' }, { nivel: 4 }, {}));
  ok(F.recursosQueRegeneram(elfo).length === 0, 'a Condição Circunstancial (Regeneração — ao sol) desligada: nada');
  await circ.update({ 'system.active': true });
  ok(F.recursosQueRegeneram(elfo).join() === 'hp', 'ligada (a situação aconteceu): regenera PV');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
