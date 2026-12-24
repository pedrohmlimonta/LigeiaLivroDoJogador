// O VENENO NA ARMA contra o SISTEMA DE VERDADE (pedido de 23/12, 21:37): só roda com a pasta do sistema em
// LIGEIA_SISTEMA (LIGEIA_SISTEMA=../ligeia-rpg node tests/venenos-sistema.test.mjs); sem ela, pula.
//   - "Aplicar na arma" acertando você mesmo, pelo resolveHitOnActor do dice.mjs: a caixa do sistema lista as
//     suas armas (o frasco, marcado como não encantável, fica de fora), pergunta em quais ações, e o
//     applyEnchantment grava o veneno na arma — a duração (uma hora), um uso, gasto ao acertar; o veneno não
//     pega em quem aplica; o gancho da mesa acerta o encantamento (o id do veneno, só os ataques que o aceitam);
//   - o golpe da arma (efeitosAplicadosPelaAcao do enchant.mjs) aplica o veneno do encantamento no alvo, pelo
//     mesmo resolveHitOnActor — o efeito do sistema inteiro (a resistência, o dano contínuo, o degrau 0);
//   - gastarUsosDosEncantamentos: o erro não gasta, o acerto gasta, a última dose tira o encantamento;
//   - a segunda aplicação soma (2 doses); a Guarda da Espada não aplica nem gasta;
//   - o de contato: a falha na Agilidade encadeia a contaminação (chainConditionMet e resolvePreActivation do
//     sistema acham a ação do próprio frasco).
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
const avisos = [];
const mensagens = [];
globalThis.CONFIG = { LIGEIA: { conditions: { dano_continuo: { label: 'Dano Contínuo', icon: 'icons/svg/blood.svg' }, lento: { label: 'Lento' } },
  damageTypes: { veneno: 'Veneno', acido: 'Ácido' }, sizes: {}, arcaneWords: [] }, sounds: { dice: '' }, Canvas: { visionModes: {}, lightAnimations: {} } };
const gm = { id: 'gm', isGM: true, active: true, name: 'Mestre' };
globalThis.game = {
  settings: { get: () => false, register() {} }, user: gm, users: Object.assign([gm], { activeGM: gm, get: (id) => (id === 'gm' ? gm : null) }),
  modules: { get: () => null }, i18n: { localize: (s) => s, format: (s) => s }, combat: null, time: { worldTime: 1000 },
  socket: { emit() {}, on() {} }, actors: [], items: [], scenes: [],
};
globalThis.Hooks = { on() {}, once() {}, call() { return true; }, callAll() {} };
globalThis.ui = { notifications: { info: (m) => avisos.push(m), warn: (m) => avisos.push(m), error: (m) => avisos.push(m) } };
globalThis.ChatMessage = { create: async (d) => { mensagens.push(d); return d; }, getSpeaker: () => ({}) };
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = 7; return this; } };
globalThis.canvas = { scene: null, tokens: { placeables: [] }, grid: { size: 100 } };
globalThis.CONST = {};
globalThis.fromUuid = async () => null;

const D = await import(`${SIS}/module/helpers/dice.mjs`);
const E = await import(`${SIS}/module/helpers/enchant.mjs`);
const F = await import(`${SIS}/module/helpers/effects.mjs`);
const V = await import('../esmodules/venenos-dados.mjs');
const M = await import('../esmodules/venenos-mesa.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const texto = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const esperar = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 1)); };

/** O que o update do Foundry faria com "system.x.y": valor; o gancho updateItem da mesa no cliente de quem gravou. */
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
    get uuid() { return `${dono.uuid}.Item.${this.id}`; },
    toObject() { return copia({ _id: this.id, name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u, o = {}) {
      gravar(this, u);
      const changes = {};
      for (const k of Object.keys(u)) gravar(changes, { [k]: u[k] });
      M.aoAtualizarItem(this, changes, o, game.user.id);
    },
  };
  it.system.enchantments ??= [];
  dono.items.set(it.id, it);
  return it;
}
function novoAtor({ id, nome, agilidade = 2, vigor = 2, itens = [] }) {
  const a = {
    id, uuid: `Actor.${id}`, name: nome, type: 'personagem', isOwner: true, documentName: 'Actor', flags: {},
    system: { attributes: { vigor: { total: vigor }, agilidade: { total: agilidade } }, rollMods: {}, resources: { hp: { value: 20, max: 20 } },
      appliedEffects: [], conditions: [], details: { level: 1 } },
    items: new Colecao(),
    async update(u) { gravar(this, u); },
    getActiveTokens: () => [],
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
  };
  for (const d of itens) novoItem(a, d);
  return a;
}

const ataque = (label, damageType) => ({ label, canRoll: true, isWeapon: true, damageType, damage: '2', appliesEffects: [] });
const ADAGA = { id: 'adaga', name: 'Adaga', type: 'equipamento', system: { category: 'Arma (Lâminas Pequenas)', actions: [ataque('Ataque — Adaga', 'perfuracao')] } };
const CLAVA = { id: 'clava', name: 'Clava', type: 'equipamento', system: { category: 'Arma (Maças)', actions: [ataque('Ataque — Clava', 'concussao')] } };
const ESPADA = { id: 'espada', name: 'Espada Longa', type: 'equipamento', system: { category: 'Arma (Lâminas Grandes)',
  actions: [ataque('Ataque — Espada Longa', 'corte'), ataque('Ataque — Espada Longa (duas mãos, +1 dano)', 'corte'), { label: 'Guarda', canRoll: false, appliesEffects: [] }] } };
const ARANHA = { nome: 'Veneno de Aranha', contaminacao: 'ferimento', doses: 3,
  falhas: [[{ tipo: 'condicao', id: 'lento' }], [{ tipo: 'condicao', id: 'imobilizado' }], [{ tipo: 'condicao', id: 'paralisado' }]] };
const BILE = { nome: 'Bile de Verme Púrpura', contaminacao: 'contato', doses: 2, danoExtra: 2, dificuldadeExtra: 4,
  falhas: [[{ tipo: 'continuo', dano: 'acido' }], [{ tipo: 'continuo', dano: 'corte' }]] };
const frasco = (estado, id) => ({ ...V.itemDoVeneno(estado, { id }), id });

const lia = novoAtor({ id: 'lia', nome: 'Lia', agilidade: 3, itens: [ADAGA, CLAVA, ESPADA, frasco(ARANHA, 'aranha0000000000'), frasco(BILE, 'bile000000000000')] });
const gob = novoAtor({ id: 'gob', nome: 'Goblin', vigor: 1 });
game.actors = [lia, gob];

const cfg = {};
/** O resolveHitOnActor de verdade, num alvo. */
const resolver = (acao, alvo, { item, acertou = true, atk = 12 } = {}) => D.resolveHitOnActor(acao, alvo, {
  atkTotal: atk, defTotal: 0, dcTotal: 10, acertou, cfg, attackerMods: {}, caster: lia, item, outcome: { dealtDamage: false, drainBase: 0, drainScaling: 0 },
});

console.log('1) Aplicar na arma: a ação do sistema em você mesmo, a caixa, o encantamento');
{
  const vidro = lia.items.get('aranha0000000000');
  const aplicar = vidro.system.actions.find((a) => V.ehAcaoDeAplicar(a));
  escolha.item = 'adaga'; escolha.acoes = [];
  caixas.length = 0;
  const r = await resolver(aplicar, lia, { item: vidro });
  await esperar();
  const html = caixas.map((c) => String(c.content)).join(' ');
  const adaga = lia.items.get('adaga');
  const [enc] = adaga.system.enchantments;
  ok(caixas.length === 2 && /value="adaga"/.test(html) && /value="clava"/.test(html) && /value="espada"/.test(html) && !/value="aranha0000000000"/.test(html)
     && /value="ataque — adaga"/.test(html),
     'a caixa do sistema lista as armas de Lia (o frasco, não encantável, fica de fora) e pergunta em quais ações da Adaga');
  ok(adaga.system.enchantments.length === 1 && enc.id === 'lv-veneno-veneno de aranha' && enc.label === '☠ Veneno de Aranha' && enc.durMode === 'hour'
     && enc.until === 1000 + 3600 && enc.uses === 1 && enc.usesMax === 1 && enc.spendOn === 'hit' && enc.actions.join() === 'ataque — adaga'
     && enc.appliesEffects.length === 1 && enc.appliesEffects[0].tickType === 'veneno' && !('fxEnchant' in enc.appliesEffects[0]) && !('fxViaEnchant' in enc.appliesEffects[0]),
     'o applyEnchantment grava o veneno na Adaga — uma hora, um uso, gasto ao acertar; o que viaja vai sem as marcas de encantar — e a mesa o acerta (o id do veneno, o ataque)');
  ok(!lia.system.appliedEffects.length && /Adaga/.test(texto(JSON.stringify(r ?? ''))) && /está com 1 dose de Veneno de Aranha/.test(texto(mensagens.at(-1)?.content)),
     'o veneno não pega em quem aplica (ele viaja na arma); o cartão do sistema diz a arma, e o da mesa, a dose');
  const fx = E.efeitosAplicadosPelaAcao(adaga.system.actions[0], adaga);
  ok(fx.length === 1 && fx[0].label === '☠ Veneno de Aranha' && fx[0].enchantLabel === '☠ Veneno de Aranha', 'o ataque da Adaga passa a aplicar o veneno (efeitosAplicadosPelaAcao do sistema)');
}

console.log('2) O golpe: o veneno no alvo, o uso gasto');
{
  const adaga = lia.items.get('adaga');
  const golpe = adaga.system.actions[0];
  await resolver(golpe, gob, { item: adaga, acertou: false });
  ok(!gob.system.appliedEffects.length && (await E.gastarUsosDosEncantamentos(adaga, golpe, { acertou: false })) === '' && adaga.system.enchantments[0].uses === 1,
     'o golpe que erra: nada no Goblin, e o uso fica (gasta ao acertar)');
  await resolver(golpe, gob, { item: adaga });
  const ae = gob.system.appliedEffects.find((x) => V.ehVenenoNoAlvo(x));
  ok(ae && ae.label === '☠ Veneno de Aranha' && ae.endRoll.enabled && Number(ae.endRoll.dc) === 10 && ae.tickDamage.type === 'veneno' && Number(ae.tickDamage.amount) === 1
     && ae.conditionId === 'dano_continuo' && ae.escalation.length === 4 && ae.effects.some((x) => x.target === 'dano_continuo' && String(x.fromEscalation) === '0')
     && gob.system.conditions.includes('dano_continuo'),
     'o acerto: o resolveHitOnActor põe no Goblin o efeito do sistema inteiro (Vigor 10 por rodada, 1 de veneno por turno, os degraus, a âncora no degrau 0)');
  const linhas = await E.gastarUsosDosEncantamentos(adaga, golpe, { acertou: true });
  await esperar();
  ok(!adaga.system.enchantments.length && /se esgotou/.test(texto(linhas)) && E.efeitosAplicadosPelaAcao(golpe, adaga).length === 0,
     '…e o gastarUsosDosEncantamentos tira a última dose: a Adaga fica limpa');
}

console.log('3) Duas doses na Espada; a Guarda não aplica nem gasta');
{
  const vidro = lia.items.get('aranha0000000000');
  const aplicar = vidro.system.actions.find((a) => V.ehAcaoDeAplicar(a));
  escolha.item = 'espada'; escolha.acoes = ['guarda'];
  await resolver(aplicar, lia, { item: vidro });
  await esperar();
  escolha.acoes = [];
  await resolver(aplicar, lia, { item: vidro });
  await esperar();
  const espada = lia.items.get('espada');
  const [enc] = espada.system.enchantments;
  ok(espada.system.enchantments.length === 1 && enc.uses === 2 && enc.usesMax === 2 && enc.actions.length === 2 && !enc.actions.includes('guarda'),
     'duas aplicações: 2 doses num encantamento só, nos dois golpes (marcada só a Guarda, a mesa a troca pelos golpes)');
  const guarda = espada.system.actions[2];
  ok(E.efeitosAplicadosPelaAcao(guarda, espada).length === 0 && (await E.gastarUsosDosEncantamentos(espada, guarda, { acertou: true })) === '' && enc.uses === 2,
     'a Guarda não aplica o veneno nem gasta a dose');
  const linhas = await E.gastarUsosDosEncantamentos(espada, espada.system.actions[1], { acertou: true });
  ok(espada.system.enchantments[0].uses === 1 && /☠ Veneno de Aranha 1\/2/.test(texto(linhas)), 'o golpe de duas mãos que acerta gasta uma: 1/2');
  escolha.item = 'clava';
  await resolver(aplicar, lia, { item: vidro });
  await esperar();
  ok(!lia.items.get('clava').system.enchantments.length && /a dose se perdeu/.test(texto(mensagens.at(-1)?.content)),
     'na Clava (concussão), o veneno de ferimento não pega: a dose se perdeu');
}

console.log('4) O de contato: a falha encadeia a contaminação');
{
  const vidro = lia.items.get('bile000000000000');
  const aplicar = vidro.system.actions.find((a) => V.ehAcaoDeAplicar(a));
  const [elo] = aplicar.chainActions;
  const alvo = F.resolvePreActivation(lia, elo.ref);
  ok(alvo?.kind === 'action' && alvo.item === vidro && alvo.action.label === V.ROTULO_CONTAMINACAO && alvo.action.targetMode === 'self'
     && alvo.action.appliesEffects.some((x) => V.ehEfeitoDeVeneno(x) && !x.fxEnchant),
     'a referência da cadeia acha, pelo sistema, a contaminação do próprio frasco (em você mesmo, o veneno comum)');
  const eu = (acertou) => ({ hits: [{ actor: lia, acertou, isSelf: true }] });
  ok(D.chainConditionMet(elo.when, eu(false)) && !D.chainConditionMet(elo.when, eu(true)), '…e só quando a Agilidade falha (o "errou" do sistema, em você mesmo)');
  await resolver(alvo.action, lia, { item: vidro });
  const ae = lia.system.appliedEffects.find((x) => V.ehVenenoNoAlvo(x));
  ok(ae && ae.label === '☠ Veneno: Bile de Verme Púrpura' && Number(ae.endRoll.dc) === 14 && Number(ae.tickDamage.amount) === 3,
     'a contaminação põe o veneno em quem manuseava (Vigor 14, 3 de veneno por turno)');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
