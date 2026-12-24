// A ENCANTAR OBJETO COM A METAMAGIA NO ITEM contra o SISTEMA DE VERDADE (pedidos de 23/12, 22:10 e 23:33): só roda
// com a pasta do sistema em LIGEIA_SISTEMA (LIGEIA_SISTEMA=../ligeia-rpg node tests/encantamentos-sistema.test.mjs) —
// e um sistema com o dano do encantamento (23/12, 23:33); sem ela, pula.
//   - a magia criada na oficina (Encantar Objeto Maior, a Magia Flamejante e a Magia Congelante "no item
//     encantado"), conjurada na espada de um aliado pelo resolveHitOnActor do dice.mjs: a caixa do sistema, o
//     encantamento (o +3, o Lento que viaja e o dano do encantamento: 3 de Fogo), as ações da espada intocadas,
//     nada no aliado; o danoExtraDoEncantamento nos golpes (não na Guarda, que não fere);
//   - o golpe da espada num goblin com Proteção 2 contra corte (o corte é reduzido, o Fogo não), o +3 na rolagem,
//     o Lento no goblin; numa salamandra imune a Fogo (só o corte); o ✕ que tira o Fogo junto;
//   - a magia da 0.41.0 (a marca do dano entre os efeitos que viajam), conjurada: a mesa troca a marca pelo dano
//     do encantamento, e o golpe causa o Fogo do mesmo jeito;
//   - a mesma magia "na magia": o Fogo e o Lento vão no aliado (a cadeia de sempre), e a espada só fica com o +3.
import fs from 'node:fs';

const SIS = process.env.LIGEIA_SISTEMA ?? '';
if (!SIS || !fs.existsSync(`${SIS}/module/helpers/dice.mjs`)) {
  console.log('Sem LIGEIA_SISTEMA (a pasta do sistema): pulado.');
  process.exit(0);
}

const copia = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
class Base { constructor(o = {}) { this.options = o; } }
const HandlebarsApplicationMixin = (C) => class extends C {};
const caixas = [];
const escolha = { item: null, acoes: [] };
class DialogV2 extends Base {
  static async wait(cfg) {
    caixas.push(cfg);
    const html = String(cfg?.content ?? '');
    if (/name="itemId"/.test(html)) return escolha.item;
    if (/name="acao"/.test(html)) return escolha.acoes;
    return null;
  }
}
let ultimoId = 0;
globalThis.foundry = {
  utils: {
    deepClone: copia, randomID: () => `r${String(++ultimoId).padStart(15, '0')}`, escapeHTML: (s) => String(s),
    mergeObject: (a, b) => ({ ...a, ...b }), getProperty: (o, p) => p.split('.').reduce((x, k) => x?.[k], o), setProperty() {},
    expandObject: (o) => o, flattenObject: (o) => o, isEmpty: (o) => !o || !Object.keys(o).length, debounce: (f) => f,
  },
  applications: { api: { ApplicationV2: Base, DialogV2, HandlebarsApplicationMixin }, sheets: { ItemSheetV2: Base, ActorSheetV2: Base },
    ux: { TextEditor: { implementation: { enrichHTML: async (s) => s } } }, handlebars: { renderTemplate: async () => '' } },
  documents: {}, canvas: { placeables: {} }, data: { fields: {} },
};
const mensagens = [];
globalThis.CONFIG = { LIGEIA: { conditions: { lento: { label: 'Lento' } }, damageTypes: { fogo: 'Fogo', corte: 'Corte' }, sizes: {}, arcaneWords: [] },
  sounds: { dice: '' }, Canvas: { visionModes: {}, lightAnimations: {} } };
const gm = { id: 'gm', isGM: true, active: true, name: 'Mestre' };
globalThis.game = {
  settings: { get: () => false, register() {} }, user: gm, users: Object.assign([gm], { activeGM: gm, get: (id) => (id === 'gm' ? gm : null) }),
  modules: { get: () => null }, i18n: { localize: (s) => s, format: (s) => s }, combat: null, time: { worldTime: 1000 },
  socket: { emit() {}, on() {} }, actors: [], items: [], scenes: [], packs: new Map(),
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
const EN = await import(`${SIS}/module/helpers/enchant.mjs`);
if (typeof EN.danoExtraDoEncantamento !== 'function') {
  console.log('Sistema anterior ao dano do encantamento (23/12, 23:33): pulado.');
  process.exit(0);
}
const S = await import('../esmodules/spellforge.mjs');
const E = await import('../esmodules/encantamentos-mesa.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const esperar = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 1)); };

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
    ...copia(d), id: d.id ?? d._id, parent: dono, actor: dono, isOwner: true, documentName: 'Item', flags: copia(d.flags ?? {}),
    toObject() { return copia({ _id: this.id, name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u, o = {}) {
      gravar(this, u);
      const changes = {};
      for (const k of Object.keys(u)) gravar(changes, { [k]: u[k] });
      E.aoAtualizarItem(this, changes, o, game.user.id);
    },
  };
  it.system.enchantments ??= [];
  dono.items.set(it.id, it);
  return it;
}
function novoAtor({ id, nome, itens = [], imune = [], efeitos = [] }) {
  const a = {
    id, uuid: `Actor.${id}`, name: nome, type: 'personagem', isOwner: true, documentName: 'Actor', flags: {},
    system: { attributes: { vigor: { total: 2 }, agilidade: { total: 2 } }, rollMods: {}, resources: { hp: { value: 30, max: 30 }, mp: { value: 10, max: 10 } },
      appliedEffects: copia(efeitos), conditions: [], details: { level: 3 }, immunities: { damage: imune, condition: [] } },
    items: new Colecao(),
    async update(u) { gravar(this, u); },
    getActiveTokens: () => [],
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
  };
  for (const d of itens) novoItem(a, d);
  return a;
}

const dir = new URL('../packs-source/magias/', import.meta.url).pathname;
const raw = JSON.parse(fs.readFileSync(dir + fs.readdirSync(dir).find((f) => f.startsWith('encantar-objeto')), 'utf8'));
const base = { id: raw._id, name: raw.name, system: raw.system, toObject() { return copia({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} }); } };
const meta = (p, n) => S.METAMAGIAS[p].find((m) => m.name === n);
const criar = (destino) => S.construirMagia({ base, tier: 'Maior', nome: 'Lâmina Ígnea', palavra1: 'sorcdiron', palavra2: 'ignis', palavra3: 'glacios', pecs: [], ajuste: 0,
  meta2: meta('ignis', 'Magia Flamejante'), meta3: meta('glacios', 'Magia Congelante'), escolha2: { destino }, escolha3: { destino } }, { animar: false });

const ataque = (label, damageType) => ({ label, canRoll: true, isWeapon: true, damage: '4', damageType, damageResource: 'hp', scalingDamage: false, extraDamage: [], appliesEffects: [] });
const ESPADA = { id: 'espada', name: 'Espada Longa', type: 'equipamento', system: { category: 'Arma (Lâminas Grandes)',
  actions: [ataque('Ataque — Espada Longa', 'corte'), ataque('Ataque — Espada Longa (duas mãos, +1 dano)', 'corte'), { label: 'Guarda', canRoll: false, damage: '', extraDamage: [], appliesEffects: [] }] } };
const PROTECAO_CORTE = { fxId: 'p1', label: 'Proteção', effects: [{ type: 'rd', target: 'corte', damageType: 'corte', value: 2, enabled: true }], disabled: false,
  duration: { mode: 'permanent' }, endRoll: { enabled: false }, tickDamage: { amount: 0 }, conditionId: '' };

/**
 * O resolveHitOnActor de verdade, com as parcelas como o rollItemAction as monta (o total = a fórmula): as da
 * própria ação e as do dano dos encantamentos do item (danoExtraDoEncantamento, com a origem).
 */
const parcelasDoGolpe = (acao, item) => [
  ...(acao.extraDamage ?? []).filter((x) => String(x.formula ?? '').trim()).map((x) => ({ roll: { total: Number(x.formula) }, type: x.type, resource: x.resource ?? 'hp', scaling: !!x.scaling })),
  ...EN.danoExtraDoEncantamento(acao, item).map((x) => ({ roll: { total: Number(x.formula) }, type: x.type, resource: x.resource, scaling: x.scaling, origem: x.enchantLabel })),
];
const resolver = (acao, alvo, { item, caster, acertou = true, atk = 12 } = {}) => D.resolveHitOnActor(acao, alvo, {
  damageRoll: String(acao.damage ?? '').trim() ? { total: Number(acao.damage) } : null,
  extraDamageRolls: parcelasDoGolpe(acao, item),
  atkTotal: atk, defTotal: 5, dcTotal: 10, acertou, cfg: {}, attackerMods: {}, caster, item, outcome: { dealtDamage: false, drainBase: 0, drainScaling: 0 },
});

console.log('1) A Lâmina Ígnea (a Flamejante e a Congelante no item encantado) na espada do aliado');
const lia = novoAtor({ id: 'lia', nome: 'Lia' });
const bruno = novoAtor({ id: 'bruno', nome: 'Bruno', itens: [ESPADA] });
const gob = novoAtor({ id: 'gob', nome: 'Goblin', efeitos: [PROTECAO_CORTE] });
const salamandra = novoAtor({ id: 'sal', nome: 'Salamandra', imune: ['fogo'] });
{
  const magia = novoItem(lia, { ...(await criar('item')), id: 'laminaignea00000', type: 'magia' });
  const conjurar = magia.system.actions[0];
  escolha.item = 'espada'; escolha.acoes = [];
  caixas.length = 0;
  await D.resolveHitOnActor(conjurar, bruno, { atkTotal: 14, defTotal: null, dcTotal: 10, acertou: true, cfg: {}, attackerMods: {}, caster: lia, item: magia,
    outcome: { dealtDamage: false, drainBase: 0, drainScaling: 0 } });
  await esperar();
  const espada = bruno.items.get('espada');
  const [enc] = espada.system.enchantments;
  ok(caixas.length === 2 && espada.system.enchantments.length === 1 && enc.label === 'Lâmina Ígnea' && enc.effects.length === 1 && enc.effects[0].type === 'bonus' && enc.effects[0].value === 3
     && enc.appliesEffects.length === 1 && enc.appliesEffects[0].fxTarget === 'lento'
     && JSON.stringify(enc.extraDamage) === JSON.stringify([{ formula: '3', type: 'fogo', resource: 'hp', scaling: false }]),
     'a caixa do sistema (o item, as ações) e o encantamento: o +3 nas rolagens, o Lento que viaja e o dano do encantamento (3 de Fogo)');
  const xd = (i) => EN.danoExtraDoEncantamento(espada.system.actions[i], espada).map((x) => `${x.formula} ${x.type} ${x.enchantLabel}`).join(', ');
  ok(xd(0) === '3 fogo Lâmina Ígnea' && xd(1) === '3 fogo Lâmina Ígnea' && xd(2) === '' && espada.system.actions.every((a) => !(a.extraDamage ?? []).length)
     && !(espada.flags['ligeia-livro-do-jogador']?.danoNoItem ?? []).length,
     'os dois golpes passam a causar +3 de Fogo pelo encantamento (o sistema rola; as ações da espada não mudam); a Guarda não fere e não ganha');
  ok(!bruno.system.appliedEffects.length && bruno.system.resources.hp.value === 30, 'nada no aliado: o efeito foi para a espada');

  console.log('2) O golpe da espada');
  const golpe = espada.system.actions[0];
  const mods = EN.enchantmentMods(espada, bruno, 'forca');
  ok(mods.bonus === 3 && mods.damage === 0, 'o +3 do encantamento na rolagem (o dano do encantamento sem tipo não muda: o Fogo é a parcela)');
  await resolver(golpe, gob, { item: espada, caster: bruno });
  ok(gob.system.resources.hp.value === 30 - (4 - 2) - 3, `o goblin com Proteção 2 contra corte: 4 de corte − 2 = 2, e os 3 de Fogo inteiros (PV ${gob.system.resources.hp.value})`);
  ok(gob.system.appliedEffects.some((ae) => ae.conditionId === 'lento') && gob.system.conditions.includes('lento'), '…e o Lento do encantamento no goblin');
  await resolver(golpe, salamandra, { item: espada, caster: bruno });
  ok(salamandra.system.resources.hp.value === 30 - 4, `a salamandra imune a Fogo: só os 4 de corte (PV ${salamandra.system.resources.hp.value})`);

  console.log('3) O encantamento acabou');
  await espada.update({ 'system.enchantments': [] });
  await esperar();
  ok(!EN.danoExtraDoEncantamento(espada.system.actions[0], espada).length && espada.system.actions.every((a) => !(a.extraDamage ?? []).length),
     'o ✕ (ou o fim do tempo, ou dos usos): o Fogo sai junto com o encantamento');

  console.log('3b) A magia da 0.41.0 (a marca do dano), conjurada');
  const de041 = JSON.parse(JSON.stringify(await criar('item')));
  const enc041 = de041.system.actions[0].appliesEffects.find((e) => e.fxEnchant);
  delete enc041.fxEnchantDamage;
  de041.system.actions[0].appliesEffects.splice(1, 0, { ...enc041, label: 'Lâmina Ígnea: +3 de dano de Fogo nas ações do item', fxValue: '0', fxEnchant: false,
    fxViaEnchant: true, fxTargetAction: 'ligeia:dano-no-item|fogo|3|hp' });
  const velha = novoItem(lia, { ...de041, id: 'laminaignea00041', type: 'magia' });
  escolha.item = 'espada'; escolha.acoes = [];
  await D.resolveHitOnActor(velha.system.actions[0], bruno, { atkTotal: 14, defTotal: null, dcTotal: 10, acertou: true, cfg: {}, attackerMods: {}, caster: lia, item: velha,
    outcome: { dealtDamage: false, drainBase: 0, drainScaling: 0 } });
  await esperar();
  const [e41] = espada.system.enchantments;
  ok(e41 && !e41.appliesEffects.some((x) => E.ehMarcaDeDanoNoItem(x)) && e41.extraDamage?.[0]?.type === 'fogo' && e41.extraDamage[0].formula === '3',
     'a marca que o sistema levou para o encantamento vira o dano dele (a mesa troca, no cliente de quem gravou)');
  const hp = gob.system.resources.hp.value;
  await resolver(espada.system.actions[0], gob, { item: espada, caster: bruno });
  ok(gob.system.resources.hp.value === hp - (4 - 2) - 3, '…e o golpe causa o Fogo como o da magia nova');
  await espada.update({ 'system.enchantments': [] });
  await esperar();
}

console.log('4) A mesma magia "na magia"');
{
  const bruno2 = novoAtor({ id: 'bruno2', nome: 'Bruno', itens: [ESPADA] });
  const magia = novoItem(lia, { ...(await criar('magia')), id: 'laminaignea00001', type: 'magia' });
  ok(magia.system.actions.length === 2 && magia.system.actions[1].damageType === 'fogo' && magia.system.actions[1].appliesEffects.some((e) => e.fxTarget === 'lento')
     && !magia.system.actions[0].appliesEffects.some((e) => e.fxViaEnchant),
     'na magia: o Fogo e o Lento vão no ataque em cadeia, contra quem a magia atinge (como sempre)');
  escolha.item = 'espada'; escolha.acoes = [];
  caixas.length = 0;
  await D.resolveHitOnActor(magia.system.actions[0], bruno2, { atkTotal: 14, defTotal: null, dcTotal: 10, acertou: true, cfg: {}, attackerMods: {}, caster: lia, item: magia,
    outcome: { dealtDamage: false, drainBase: 0, drainScaling: 0 } });
  await esperar();
  const espada = bruno2.items.get('espada');
  ok(caixas.length === 1 && espada.system.enchantments[0].effects[0].value === 3 && !espada.system.enchantments[0].appliesEffects.length
     && espada.system.actions.every((a) => !(a.extraDamage ?? []).length),
     '…e a espada só ganha o +3 (sem a pergunta das ações: nada viaja)');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
