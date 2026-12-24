// Testes do VENENO NA MESA (pedido de 23/12; o veneno como efeito do sistema, 23/12 12:38; um efeito só,
// com o de imediato no degrau 0, 23/12 13:38; na arma pelo ENCANTAMENTO do sistema, 23/12 21:37):
// node tests/venenos-mesa.test.mjs
//   - o veneno na arma: o encantamento que o sistema grava (o efeito que viaja, os usos, a duração) e o que
//     a mesa acerta logo depois — só nos ataques que o aceitam (o de ferimento, corte e perfuração), as doses
//     do mesmo veneno somadas (até 3), um veneno por arma, a arma sem ataque que o aceite;
//   - aplicar na arma (o "sistema" do teste encanta como o dice.mjs de 23/12 21:37): a dose a mais, a Clava
//     que não aceita o de ferimento, a Espada (os golpes, não a Guarda); o de contato que escapa da mão — a
//     contaminação encadeada na falha — e o Vigor do acerto em quem manuseava;
//   - o acerto (os efeitos da ação mais os do encantamento, como o efeitosAplicadosPelaAcao do sistema; o uso
//     gasto ao acertar, como o gastarUsosDosEncantamentos): a imunidade a dano de veneno, o Vigor do acerto
//     (+1D Resistência Anã) — passou, sai; a dose que a mesa não gasta mais; a última dose que limpa a arma;
//   - o começo do turno (o "sistema" do teste: o dano contínuo, a resistência, os degraus; a condição de
//     cada efeito como o syncConditionEffects do sistema — a PRIMEIRA da lista dele): o veneno escalona, a
//     condição de um degrau e o dano contínuo de outro tipo ganham o efeito ao lado (a âncora segura o
//     Dano Contínuo), anulado sai com tudo; o que vai ao lado sai quando o veneno sai (anulado, tirado à
//     mão, dois iguais);
//   - o fim da cena (o combate acaba: as armas secam), a migração da 0.34.0, da 0.36.0 e da 0.39.0 (o item,
//     a arma de antes virando o encantamento do sistema, o envenenado, os tokens sem vínculo), as animações.
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2: class {} } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]), error: (m) => avisos.push(['error', m]) } };
const mensagens = [];
globalThis.ChatMessage = { getSpeaker: ({ actor } = {}) => ({ alias: actor?.name ?? 'Mestre' }), create: async (d) => { mensagens.push(d); return d; } };
globalThis.CONFIG = { LIGEIA: { conditions: { lento: { icon: 'icons/svg/clockwork.svg' }, dano_continuo: { icon: 'icons/svg/blood.svg' } } }, sounds: { dice: 'dados.ogg' } };
const sequencias = [];
let ultimoFx = 0;
const novoFx = () => `fx${String(++ultimoFx).padStart(6, '0')}`;
const tocadas = [];
globalThis.Sequence = class {
  constructor() { this.efeitos = []; this.sons = []; }
  effect() {
    const e = {};
    const api = { file: (f) => { e.f = f; return api; }, atLocation: (p) => { e.em = p; return api; }, stretchTo: (p) => { e.ate = p; return api; },
      size: (n, o) => { e.casas = n; return api; }, belowTokens: () => api, forUsers: (u) => { e.para = u; return api; }, waitUntilFinished: () => api };
    this.efeitos.push(e);
    return api;
  }
  sound() { const s = {}; const api = { file: (f) => { s.f = f; return api; }, volume: () => api, delay: () => api, forUsers: () => api }; this.sons.push(s); return api; }
  async play() { tocadas.push({ efeitos: this.efeitos, sons: this.sons }); for (const e of this.efeitos) sequencias.push(e.f); }
};
globalThis.Sequencer = { Database: { getEntry: (p) => (String(p).startsWith('autoanimations.') ? [{ dbPath: p }] : null) } };

const MOD = 'ligeia-livro-do-jogador';
const registro = new Map();
globalThis.fromUuid = async (u) => registro.get(u) ?? null;

class Colecao extends Map {
  [Symbol.iterator]() { return this.values(); }
  find(fn) { return [...this.values()].find(fn); }
  filter(fn) { return [...this.values()].filter(fn); }
  some(fn) { return [...this.values()].some(fn); }
}

const gm = { id: 'gm', isGM: true, name: 'Mestre' };
const bia = { id: 'bia', isGM: false, name: 'Bia' };
const todos = [gm, bia];
const emitidos = [];
let ajustes = { animacoesAutomaticas: true };
globalThis.game = {
  user: gm, users: Object.assign([...todos], { activeGM: gm, get: (id) => todos.find((u) => u.id === id) }),
  settings: { get: (m, k) => ajustes[k] ?? true }, modules: { get: () => null }, actors: [], combat: null,
  socket: { emit: (canal, msg) => emitidos.push([canal, msg]), on() {} }, time: { worldTime: 1000 },
};

const V = await import('../esmodules/venenos-dados.mjs');
const M = await import('../esmodules/venenos-mesa.mjs');
const AM = await import('../esmodules/armadilhas-mapa.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const texto = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const esperarTudo = async () => { for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 1)); await AM.enfileirar(() => null); } };

/** Aplica uma atualização "a.b.c": valor (e "a.-=b": null) num objeto. */
function aplicar(alvo, upd) {
  for (const [k, v] of Object.entries(upd)) {
    const partes = k.split('.');
    let o = alvo;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    const ult = partes.at(-1);
    if (ult.startsWith('-=')) delete o[ult.slice(2)];
    else o[ult] = copia(v);
  }
}


/* ------------------------------------------------------------------ */
/*  O sistema de mentira                                               */
/* ------------------------------------------------------------------ */

const rolagens = [];
const chamadas = [];
const danos = [];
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
};
const NIVEL = { B: 1, A: 2, E: 3 };
/** O degrau entrando (effects.mjs do sistema, 23/12 13:38). */
function entrarEscalonados(ae, falha) {
  const deEntrar = (ae.escalation || []).filter((e) => e && e.enabled !== false && (parseInt(e.failure, 10) || 0) === falha);
  return deEntrar.map((e) => { ae.effects = [...(ae.effects || []), { ...copia(e), fromEscalation: String(falha) }]; return e.label || e.type; });
}
const EFFECTS = {
  effectIsActive: (it, fx) => fx.enabled === true, levelMeets: (a, r) => (NIVEL[a] || 0) >= (NIVEL[r] || 0),
  immuneToDamage: (a, t) => (a.system.imuneA ?? []).includes(t),
  immuneToCondition: (a, c) => (a.system.imuneACondicao ?? []).includes(c),
  entrarEscalonados,
};
M.usarSistema({ dice: DICE, effects: EFFECTS });

/**
 * O que o preUpdateActor do sistema faz ao gravar os efeitos: a condição de
 * cada efeito (conditionId) entra e sai com ele, sobre a lista que vier.
 */
function sincronizarCondicoes(ator, u) {
  const proximos = u['system.appliedEffects'];
  if (!Array.isArray(proximos)) return u;
  // conditions.mjs do sistema: a condição de um efeito é a PRIMEIRA da lista dele (e passa por cima da gravada).
  for (const ae of proximos) {
    const e = (ae?.effects || []).find((x) => x?.type === 'condition' && x?.target);
    if (e) ae.conditionId = e.target;
  }
  const base = new Set(u['system.conditions'] ?? ator.system.conditions ?? []);
  const antes = new Set((ator.system.appliedEffects ?? []).map((ae) => ae?.conditionId).filter(Boolean));
  const agora = new Set(proximos.filter((ae) => !ae?.disabled).map((ae) => ae?.conditionId).filter(Boolean));
  for (const id of antes) if (!agora.has(id)) base.delete(id);
  for (const id of agora) base.add(id);
  return { ...u, 'system.conditions': [...base] };
}

/** O que a rolagem do sistema grava no alvo quando a ação acerta (dice.mjs, sistema de 23/12). */
function entradaDoSistemaDeVerdade(ae, atacante, atk = 12) {
  const isCondition = ae.fxType === 'condition';
  const fxVal = Number(ae.fxValue) || 0;
  return {
    granted: { itemIds: [], labels: [] }, label: ae.label, icon: 'icons/svg/aura.svg',
    effects: !isCondition && fxVal !== 0 ? [{ type: ae.fxType, target: ae.fxTarget, value: fxVal, enabled: true }] : [],
    escalation: copia(ae.escalation ?? []), failures: 0, conditionId: isCondition ? ae.fxTarget : '',
    polarity: ae.fxPolarity || 'none', nature: ae.fxNature || 'none', disabled: false,
    duration: { rounds: '0', remaining: 0, mode: ae.durationMode, until: null },
    endRoll: { enabled: !!ae.resist, attr: ae.resistAttr || 'vigor', dc: ae.resistVsCast ? atk : Number(ae.resistDc), vsCast: !!ae.resistVsCast,
      reroll: false, attackerUuid: atacante.uuid, attackerAttr: '', attackerMelee: false },
    tickDamage: { amount: Number(ae.tickAmount) || 0, type: ae.tickType || '', resource: 'hp' },
    tickHeal: { amount: 0, resource: 'hp' }, tempHp: 0, fxId: novoFx(), appliedAt: Date.now(),
    fxFile: '', fxScale: '1', fxAaConfig: ae.fxAaConfig ?? null, fxAaName: ae.fxAaName || '', fxAaPersist: true, source: atacante.name,
  };
}
/** …e o degrau 0 entrando junto, como o acerto do sistema faz logo depois de pôr o efeito (dice.mjs). */
const comDegrauZero = (entrada) => { entrarEscalonados(entrada, 0); return entrada; };

/** O acerto: o sistema grava os efeitos da ação no alvo; o gancho do Mestre vê. */
async function sistemaAplica(alvo, aps, atacante) {
  const novos = aps.map((ae) => comDegrauZero(entradaDoSistemaDeVerdade(ae, atacante)));
  const efeitos = [...alvo.system.appliedEffects, ...novos];
  await alvo.update({ 'system.appliedEffects': efeitos });
  const gancho = M.aoAtualizarAtor(alvo, { system: { appliedEffects: efeitos } }, {}, 'gm');
  await esperarTudo();
  return { novos, gancho };
}

/** O começo do turno no sistema (turn-effects.mjs): o dano contínuo; a resistência (passou, sai; falhou, escalona). */
async function sistemaComecaTurno(ator) {
  for (const ae of ator.system.appliedEffects) {
    const n = Number(ae.tickDamage?.amount) || 0;
    if (!ae.disabled && n > 0) { ator.system.resources.hp.value -= n; danos.push([ator.name, n, ae.tickDamage.type]); }
  }
  const arr = copia(ator.system.appliedEffects);
  const sai = new Set();
  for (const ae of arr) {
    if (!ae.endRoll?.enabled || ae.disabled) continue;
    const total = rolagens.length ? rolagens.shift() : 7;
    if (total >= Number(ae.endRoll.dc)) { sai.add(ae.fxId); continue; }
    ae.failures = (Number(ae.failures) || 0) + 1;
    for (const e of (ae.escalation ?? []).filter((x) => x.enabled !== false && Number(x.failure) === ae.failures)) {
      ae.effects = [...(ae.effects ?? []), { ...copia(e), fromEscalation: String(ae.failures) }];
    }
  }
  const efeitos = arr.filter((ae) => !sai.has(ae.fxId));
  await ator.update({ 'system.appliedEffects': efeitos });
  const gancho = M.aoAtualizarAtor(ator, { system: { appliedEffects: efeitos } }, {}, 'gm');
  await esperarTudo();
  return gancho;
}

/* ------------------------------------------------------------------ */
/*  A cena, os atores, as armas                                        */
/* ------------------------------------------------------------------ */

const GS = 100;
const cena = { id: 'C1', grid: { size: GS, distance: 1.5 }, tokens: new Colecao() };

function novoItem(dono, dadosDoItem) {
  const it = {
    ...copia(dadosDoItem), id: dadosDoItem.id, parent: dono, actor: dono,
    get uuid() { return `${dono.uuid}.Item.${this.id}`; },
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u, o) { this.atualizacoes ??= []; this.atualizacoes.push({ u: copia(u), o }); aplicar(this, u); },
    async delete() { dono.items.delete(this.id); this.apagado = true; },
  };
  it.flags ??= {};
  it.system.enchantments ??= [];
  dono.items.set(it.id, it);
  registro.set(it.uuid, it);
  return it;
}

function novoAtor({ id, nome, tipo = 'personagem', vigor = 2, agilidade = 2, hp = 10, itens = [], noCena = true }) {
  const a = {
    id, uuid: `Actor.${id}`, name: nome, type: tipo, isOwner: true, flags: {},
    system: { attributes: { vigor: { total: vigor }, agilidade: { total: agilidade } }, rollMods: {}, resources: { hp: { value: hp, max: hp } },
      appliedEffects: [], conditions: [] },
    items: new Colecao(), atualizacoes: [],
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u, o) { this.atualizacoes.push({ u: copia(u), o }); aplicar(this, sincronizarCondicoes(this, u)); },
    getActiveTokens: () => (a.tokenDoc ? [{ document: a.tokenDoc }] : []),
  };
  if (noCena) {
    const t = { id: `t${id}`, name: nome, x: 0, y: 0, width: 1, height: 1, parent: cena, actor: a, hidden: false, actorLink: true,
      getCenterPoint({ x = t.x, y = t.y, width = 1, height = 1 } = {}) { return { x: x + (width * GS) / 2, y: y + (height * GS) / 2 }; } };
    a.tokenDoc = t;
    cena.tokens.set(t.id, t);
  }
  registro.set(a.uuid, a);
  for (const d of itens) novoItem(a, d);
  return a;
}

const ataque = (label, damageType) => ({ label, canRoll: true, isWeapon: true, damageType, damage: '2', appliesEffects: [] });
const ADAGA = { id: 'adaga', name: 'Adaga', type: 'equipamento', system: { category: 'Arma (Lâminas Pequenas)', actions: [ataque('Ataque — Adaga', 'perfuracao')] } };
const CLAVA = { id: 'clava', name: 'Clava', type: 'equipamento', system: { category: 'Arma (Maças)', actions: [ataque('Ataque — Clava', 'concussao')] } };
const ESPADA = { id: 'espada', name: 'Espada Longa', type: 'equipamento', system: { category: 'Arma (Lâminas Grandes)',
  actions: [ataque('Ataque — Espada Longa', 'corte'), ataque('Ataque — Espada Longa (duas mãos, +1 dano)', 'corte'), { label: 'Guarda', canRoll: false, appliesEffects: [] }] } };
const habilidade = (name, efeitos = []) => ({ id: name.replace(/\W/g, '').toLowerCase(), name, type: 'habilidade', system: { level: 'B', effects: efeitos, actions: [] } });
const traco = (name, efeitos = []) => ({ id: name.replace(/\W/g, '').toLowerCase(), name, type: 'traco', system: { effects: efeitos, actions: [] } });

const ARANHA = { nome: 'Veneno de Aranha', contaminacao: 'ferimento',
  falhas: [[{ tipo: 'condicao', id: 'lento' }], [{ tipo: 'condicao', id: 'imobilizado' }], [{ tipo: 'condicao', id: 'paralisado' }]] };
const BILE = { nome: 'Bile de Verme Púrpura', contaminacao: 'contato', danoExtra: 2, dificuldadeExtra: 4,
  falhas: [[{ tipo: 'continuo', dano: 'acido' }], [{ tipo: 'continuo', dano: 'corte' }]] };
const PRESENTE = { nome: 'Presente das Profundezas', contaminacao: 'ingestao', dificuldadeExtra: 3,
  imediato: [{ tipo: 'condicao', id: 'enfraquecido' }], falhas: [[{ tipo: 'condicao', id: 'inconsciente' }]] };
const frasco = (estado, doses, id) => ({ ...V.itemDoVeneno({ ...estado, doses }, { id }), id });

const lia = novoAtor({ id: 'lia', nome: 'Lia', agilidade: 3, itens: [ADAGA, CLAVA, ESPADA, frasco(ARANHA, 3, 'aranha'), frasco(BILE, 2, 'bile'),
  frasco(PRESENTE, 2, 'presente'), habilidade('Lidar com Venenos', [{ type: 'rollDice', target: 'mente', value: '1', enabled: true }])] });
const gob = novoAtor({ id: 'gob', nome: 'Goblin', tipo: 'npc', vigor: 1, hp: 30 });
const ana = novoAtor({ id: 'ana', nome: 'Ana', vigor: 3, itens: [traco('Resistência Anã', [{ type: 'rollDice', target: 'vigor', value: '1', enabled: false }])] });
game.actors = [lia, gob, ana];

const efeitoDe = (a, re) => a.system.appliedEffects.find((x) => re.test(x.label));
const venenoEm = (a) => a.system.appliedEffects.filter((x) => V.ehVenenoNoAlvo(x));

/* ------------------------------------------------------------------ */
/*  O encantamento do sistema (enchant.mjs e dice.mjs de 23/12 21:37)  */
/* ------------------------------------------------------------------ */

const MARCAS_DE_ENCANTAR = ['fxEnchant', 'fxViaEnchant', 'fxEnchantCount', 'enchantLabel', 'fxEnchantDurMode', 'fxEnchantDurRounds', 'fxEnchantUses', 'fxEnchantSpendOn'];
let ultimoEnc = 0;
const chaveDeAcao = (l) => String(l || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Aplicar na arma, como o sistema o faz: a ação acerta você mesmo (Agilidade passou), o efeito que encanta e
 * viaja abre a caixa (a arma escolhida; em quais ações — nenhuma marcada, todas), applyEnchantment grava
 * (id ao acaso, a duração e os usos do efeito) e o gancho da mesa, no cliente de quem gravou, acerta.
 */
async function sistemaEncanta(ator, armaId, acao, { acoes = [] } = {}) {
  const arma = ator.items.get(armaId);
  const fx = acao.appliesEffects ?? [];
  const via = fx.filter((x) => x?.fxViaEnchant).map((x) => { const c = copia(x); for (const k of MARCAS_DE_ENCANTAR) delete c[k]; return c; });
  let gancho = false;
  for (const ae of fx.filter((x) => x.fxEnchant && x.fxViaEnchant)) {
    const usos = Math.max(0, Math.round(Number(ae.fxEnchantUses) || 0));
    const lista = [...copia(arma.system.enchantments ?? []), {
      id: `sis${++ultimoEnc}`, label: ae.label || 'Encantamento', effects: [], rounds: String(ae.fxEnchantDurRounds), remaining: 0,
      durMode: ae.fxEnchantDurMode, until: game.time.worldTime + 3600 * (Number(ae.fxEnchantDurRounds) || 1), source: ator.name, disabled: false,
      appliesEffects: copia(via), actions: [...acoes], uses: usos, usesMax: usos, spendOn: ae.fxEnchantSpendOn === 'hit' ? 'hit' : 'use' }];
    await arma.update({ 'system.enchantments': lista });
    gancho = M.aoAtualizarItem(arma, { system: { enchantments: lista } }, {}, game.user.id) || gancho;
    await esperarTudo();
  }
  return { arma, gancho };
}

/** efeitosAplicadosPelaAcao do sistema: os da ação e os dos encantamentos que agem nela. */
function efeitosDaAcao(item, acao) {
  const k = chaveDeAcao(acao.label);
  const doEncanto = (item.system.enchantments ?? []).filter((e) => !e.disabled && (e.appliesEffects ?? []).length
    && (!(e.actions ?? []).filter(Boolean).length || e.actions.includes(k))).flatMap((e) => e.appliesEffects.map((x) => ({ ...copia(x), enchantLabel: e.label })));
  return [...(acao.appliesEffects ?? []), ...doEncanto];
}

/** gastarUsosDosEncantamentos do sistema: um uso de cada encantamento que age na ação (o "ao acertar", só se acertou). */
async function sistemaGasta(item, acao, { acertou = false } = {}) {
  const k = chaveDeAcao(acao.label);
  const age = (e) => (e.effects ?? []).length || ((e.appliesEffects ?? []).length && (!(e.actions ?? []).filter(Boolean).length || e.actions.includes(k)));
  let mudouAlgo = false;
  const novos = [];
  for (const e of item.system.enchantments ?? []) {
    const max = Number(e.usesMax) || 0;
    if (e.disabled || max <= 0 || !age(e) || (e.spendOn === 'hit' && !acertou)) { novos.push(e); continue; }
    mudouAlgo = true;
    const resta = Math.max(0, (Number(e.uses) || 0) - 1);
    if (resta > 0) novos.push({ ...e, uses: resta });
  }
  if (!mudouAlgo) return false;
  await item.update({ 'system.enchantments': novos });
  M.aoAtualizarItem(item, { system: { enchantments: novos } }, {}, game.user.id);
  await esperarTudo();
  return true;
}
const ultima = () => texto(mensagens.at(-1)?.flavor ?? mensagens.at(-1)?.content);

/* ------------------------------------------------------------------ */

console.log('1) O veneno na arma: o encantamento do sistema, acertado pela mesa');
{
  const aranha = V.efeitosDoVeneno(V.receitaDoVeneno(ARANHA));
  const bile = V.efeitosDoVeneno(V.receitaDoVeneno(BILE));
  const doSistema = (aps, extra = {}) => ({ id: 'sis1', label: aps[0].label, effects: [], rounds: '1', remaining: 0, durMode: 'hour', until: 4600,
    source: 'Lia', disabled: false, appliesEffects: copia(aps), actions: [], uses: 1, usesMax: 1, spendOn: 'hit', ...extra });
  const comEnc = (arma, encs) => ({ ...copia(arma), system: { ...copia(arma.system), enchantments: encs } });
  const receitas = { '☠ Veneno de Aranha': V.receitaDoVeneno(ARANHA), '☠ Veneno: Bile de Verme Púrpura': V.receitaDoVeneno(BILE) };
  const de = (r) => receitas[r] ?? null;
  const r1 = M.acertarVenenosDoItem(comEnc(ADAGA, [doSistema(aranha)]), de);
  const [e1] = r1.enchantments;
  ok(r1.enchantments.length === 1 && e1.id === 'lv-veneno-veneno de aranha' && e1.label === '☠ Veneno de Aranha' && e1.actions.join() === 'ataque — adaga'
     && e1.uses === 1 && e1.usesMax === 1 && e1.spendOn === 'hit' && e1.durMode === 'hour' && e1.appliesEffects[0].tickType === 'veneno'
     && /Adaga está com 1 dose de Veneno de Aranha até o fim da cena: cada acerto gasta uma/.test(texto(r1.linhas.join(' '))),
     'o encantamento que o sistema gravou na Adaga ganha o id do veneno (é por ele que as doses se juntam) e fica no ataque dela');
  const esp = (acoes) => M.acertarVenenosDoItem(comEnc(ESPADA, [doSistema(aranha, { actions: acoes })]), de).enchantments[0].actions;
  ok(esp([]).join() === 'ataque — espada longa,ataque — espada longa (duas maos, +1 dano)' && esp(['guarda']).length === 2
     && esp(['ataque — espada longa']).join() === 'ataque — espada longa',
     'na Espada: sem ações escolhidas (ou só a Guarda), os dois golpes — a Guarda não aplica o veneno nem gasta dose; escolhido um golpe, só ele');
  const clava = M.acertarVenenosDoItem(comEnc(CLAVA, [doSistema(aranha)]), de);
  ok(!clava.enchantments.length && /Clava não tem ataque em que Veneno de Aranha pegue \(o veneno de ferimento só age em armas de corte ou perfuração\): a dose se perdeu/.test(texto(clava.linhas.join(' ')))
     && M.acertarVenenosDoItem(comEnc(CLAVA, [doSistema(bile)]), de).enchantments.length === 1
     && !M.acertarVenenosDoItem({ name: 'Anel', system: { actions: [], enchantments: [doSistema(bile)] } }, de).enchantments.length,
     'a Clava não aceita o de ferimento (a dose se perdeu), mas aceita o de contato; o item sem ataque nenhum também perde a dose');
  const soma = M.acertarVenenosDoItem(comEnc(ADAGA, [{ ...e1, until: 4000 }, doSistema(aranha, { id: 'sis2', until: 5000 })]), de);
  ok(soma.enchantments.length === 1 && soma.enchantments[0].uses === 2 && soma.enchantments[0].usesMax === 2 && soma.enchantments[0].until === 5000
     && /2 doses de Veneno de Aranha/.test(texto(soma.linhas.join(' '))),
     'a segunda dose do mesmo veneno soma (2 doses; dura até a mais longa)');
  const cheia = M.acertarVenenosDoItem(comEnc(ADAGA, [{ ...e1, uses: 3, usesMax: 3 }, doSistema(aranha, { id: 'sis3' })]), de);
  ok(cheia.enchantments[0].uses === 3 && /já tinha 3 doses de Veneno de Aranha: a nova se perdeu/.test(texto(cheia.linhas.join(' '))), 'até 3 doses: a quarta se perde');
  const troca = M.acertarVenenosDoItem(comEnc(ADAGA, [{ ...e1, uses: 2 }, doSistema(bile, { id: 'sis4' }), { id: 'x', label: 'Arma Mágica', effects: [{ type: 'bonus' }] }]), de);
  ok(troca.enchantments.map((e) => e.label).join() === 'Arma Mágica,☠ Veneno: Bile de Verme Púrpura' && troca.enchantments[1].uses === 1
     && /Veneno de Aranha saiu de Adaga ?: Bile de Verme Púrpura tomou o lugar dele \(um veneno por arma\)/.test(texto(troca.linhas.join(' '))) && troca.veneno === 'Bile de Verme Púrpura',
     'outro veneno toma o lugar do que havia (um veneno por arma); o encantamento que não é veneno fica');
  ok(M.acertarVenenosDoItem(comEnc(ADAGA, [e1]), de) === null && M.acertarVenenosDoItem(comEnc(ADAGA, [{ id: 'x', label: 'Arma Mágica', effects: [] }]), de) === null,
     'o que já está acertado (ou não é veneno) fica como está');
  ok(M.receitaPeloRotulo(lia, '☠ Veneno de Aranha')?.contaminacao === 'ferimento' && M.receitaPeloRotulo(lia, '☠ Veneno: X') === null,
     'a contaminação vem do frasco na ficha de quem aplicou (pelo nome)');
}

console.log('2) Aplicar na arma: o sistema encanta, a mesa acerta');
{
  const aplicar = lia.items.get('aranha').system.actions.find((a) => V.ehAcaoDeAplicar(a));
  let { arma, gancho } = await sistemaEncanta(lia, 'adaga', aplicar);
  ok(gancho === true && arma.system.enchantments.length === 1 && arma.system.enchantments[0].id === 'lv-veneno-veneno de aranha'
     && arma.system.enchantments[0].uses === 1 && arma.system.actions[0].appliesEffects.length === 0
     && /Adaga está com 1 dose de Veneno de Aranha/.test(texto(mensagens.at(-1).content)),
     'Agilidade passou (o sistema): o veneno encanta a Adaga — os ataques dela ficam como estão, o veneno mora no encantamento —, e a mesa conta no chat');
  ({ arma } = await sistemaEncanta(lia, 'adaga', aplicar));
  ok(arma.system.enchantments.length === 1 && arma.system.enchantments[0].uses === 2, 'a segunda aplicação: 2 doses na Adaga');
  ({ arma } = await sistemaEncanta(lia, 'clava', aplicar));
  ok(!arma.system.enchantments.length && /a dose se perdeu/.test(texto(mensagens.at(-1).content)), 'na Clava, o de ferimento não pega: a dose se perdeu');
  ({ arma } = await sistemaEncanta(lia, 'espada', aplicar, { acoes: ['guarda'] }));
  ok(arma.system.enchantments[0].actions.length === 2 && !efeitosDaAcao(arma, arma.system.actions[2]).length
     && efeitosDaAcao(arma, arma.system.actions[0]).some((x) => V.ehEfeitoDeVeneno(x)),
     'na Espada, marcada só a Guarda: o veneno vai nos dois golpes, e a Guarda não o aplica');
  await arma.update({ 'system.enchantments': [] });
  // O de contato que escapa da mão: a falha na Agilidade encadeia a contaminação (o veneno em quem manuseava).
  M.esquecerVistos();
  const bile = lia.items.get('bile');
  const cadeia = bile.system.actions.find((a) => V.ehAcaoDeAplicar(a)).chainActions[0];
  const contaminar = bile.system.actions[Number(cadeia.ref.split('|')[2])];
  rolagens.push(6);
  const antes = lia.system.appliedEffects.length;
  const { gancho: g } = await sistemaAplica(lia, contaminar.appliesEffects, lia);
  const nela = efeitoDe(lia, /Bile/);
  ok(cadeia.when === 'miss' && contaminar.label === V.ROTULO_CONTAMINACAO && lia.system.appliedEffects.length === antes + 1
     && nela.label === '☠ Veneno: Bile de Verme Púrpura' && nela.endRoll.dc === 14 && nela.tickDamage.amount === 3 && nela.tickDamage.type === 'veneno'
     && g.novos === 1 && chamadas.at(-1).difficulty === 14 && venenoEm(lia).length === 1 && /envenenado/.test(ultima()),
     'o de contato que escorrega: a cadeia da falha põe o veneno em quem manuseava, e o Mestre faz o Vigor do acerto nela (6 contra 14: envenenada)');
  // O que o módulo põe direto numa ficha também entra com o degrau 0 dentro — pelo sistema, ou à mão sem ele.
  const comAbalado = V.efeitoDoVeneno(V.receitaDoVeneno({ ...BILE, imediato: [{ tipo: 'condicao', id: 'abalado' }] }));
  const e1 = M.entradaDoSistema(comAbalado);
  M.usarSistema({ effects: { ...EFFECTS, entrarEscalonados: undefined } });
  const e2 = M.entradaDoSistema(comAbalado);
  M.usarSistema({ effects: EFFECTS });
  ok([e1, e2].every((e) => e.effects.map((x) => `${x.target}@${x.fromEscalation}`).join() === 'dano_continuo@0,abalado@0' && e.escalation.length === 4 && e.conditionId === 'dano_continuo'),
     'o veneno que o módulo põe direto (a api "envenenar") entra com o degrau 0 dentro, como o acerto do sistema o põe');
}

console.log('3) O golpe acerta: o uso do encantamento, o Vigor do acerto');
{
  M.esquecerVistos();
  const adaga = lia.items.get('adaga');
  const golpe = adaga.system.actions[0];
  const atualizacoes = adaga.atualizacoes.length;
  rolagens.push(3);
  let { gancho } = await sistemaAplica(gob, efeitosDaAcao(adaga, golpe), lia);
  await sistemaGasta(adaga, golpe, { acertou: true });
  const fx = efeitoDe(gob, /Aranha/);
  ok(gancho.novos === 1 && adaga.system.enchantments[0].uses === 1 && adaga.atualizacoes.length === atualizacoes + 1,
     'o acerto da Adaga aplica o veneno do encantamento, e o sistema gasta o uso (2 → 1) — a mesa não mexe mais nas doses');
  ok(fx && fx.label === '☠ Veneno de Aranha' && fx.endRoll.enabled && fx.endRoll.dc === 10 && gob.system.conditions.includes('dano_continuo') && chamadas.at(-1).difficulty === 10
     && /Vigor contra Veneno de Aranha \(10\)/.test(ultima()) && /envenenado — 1 de dano de veneno no começo de cada turno/.test(ultima()),
     'o Goblin rola Vigor contra 10 (3: falha) e fica envenenado: o efeito do sistema fica, com o Dano Contínuo');
  ok(sequencias.at(-1) === 'autoanimations.static.impact.poison.01.green', '…e o veneno pegando nele (a animação)');
  await sistemaGasta(adaga, golpe, { acertou: false });
  ok(adaga.system.enchantments[0].uses === 1, 'o golpe que erra não gasta a dose (gasta ao acertar)');
  rolagens.push(12);
  ({ gancho } = await sistemaAplica(gob, efeitosDaAcao(adaga, golpe), lia));
  await sistemaGasta(adaga, golpe, { acertou: true });
  ok(gancho.novos === 1 && venenoEm(gob).length === 1 && !adaga.system.enchantments.length && !adaga.system.actions[0].appliesEffects.length
     && /Resistiu: o veneno não pega/.test(ultima()),
     'o segundo acerto gasta a última dose (o sistema tira o encantamento: a Adaga fica limpa) e, com 12 no Vigor, o novo veneno sai: ficou só o primeiro');
  const ok1 = M.aoAtualizarAtor(gob, { system: { appliedEffects: gob.system.appliedEffects } }, {}, 'gm');
  ok(ok1.novos === 0, 'o mesmo veneno não "chega" duas vezes');
}

console.log('4) O começo do turno (o sistema): o dano, a resistência, o escalonamento');
{
  const hp = gob.system.resources.hp.value;
  rolagens.push(5);
  let g = await sistemaComecaTurno(gob);
  const fx = efeitoDe(gob, /Aranha/);
  ok(gob.system.resources.hp.value === hp - 1 && fx.failures === 1 && fx.effects.map((e) => `${e.target}@${e.fromEscalation}`).join() === 'dano_continuo@0,lento@1'
     && g.escalaram === 1 && sequencias.at(-1) === 'autoanimations.static.impact.poison.01.green',
     'o sistema fere (1 de veneno), o Vigor falha e o veneno escalona: entra o Lento da 1ª falha (o módulo toca o veneno pegando)');
  const lento = efeitoDe(gob, /· Lento$/);
  ok(fx.conditionId === 'dano_continuo' && lento?.label === '☠ Veneno de Aranha · Lento' && lento.conditionId === 'lento' && !lento.endRoll.enabled
     && lento.duration.mode === 'permanent' && gob.system.conditions.includes('dano_continuo') && gob.system.conditions.includes('lento'),
     '…a âncora segura o Dano Contínuo no veneno, e o Lento é marcado AO LADO (o sistema marca uma condição por efeito): as duas na ficha');
  rolagens.push(4);
  g = await sistemaComecaTurno(gob);
  ok(efeitoDe(gob, /Aranha$/).effects.map((e) => e.target).join() === 'dano_continuo,lento,imobilizado' && g.escalaram === 1
     && efeitoDe(gob, /· Imobilizado$/) && ['dano_continuo', 'lento', 'imobilizado'].every((c) => gob.system.conditions.includes(c)),
     '…e o Imobilizado da 2ª (ao lado também)');
  rolagens.push(15);
  g = await sistemaComecaTurno(gob);
  ok(!venenoEm(gob).length && !gob.system.appliedEffects.length && g.escalaram === 0 && g.sobras === 1
     && !['dano_continuo', 'lento', 'imobilizado'].some((c) => gob.system.conditions.includes(c)),
     'um sucesso anula: o veneno sai, com tudo o que ele causou (o Lento e o Imobilizado ao lado também)');
  // O degrau de dano contínuo de outro tipo: o efeito ao lado que fere.
  M.esquecerVistos();
  const bile = lia.items.get('bile');
  rolagens.push(2);
  await sistemaAplica(gob, bile.system.actions.find((a) => /Arremessar/.test(a.label)).appliesEffects, lia);
  rolagens.push(3);
  g = await sistemaComecaTurno(gob);
  const lado = efeitoDe(gob, /· Dano contínuo de ácido/);
  ok(g.escalaram === 1 && lado && lado.label === '☠ Veneno: Bile de Verme Púrpura · Dano contínuo de ácido' && lado.tickDamage.amount === '1'
     && lado.tickDamage.type === 'acido' && !lado.endRoll.enabled && lado.duration.mode === 'permanent' && lado.conditionId === 'dano_continuo',
     'a Bile na 1ª falha: o degrau "Dano contínuo de ácido" ganha o efeito ao lado que fere 1 de ácido por turno');
  const hp2 = gob.system.resources.hp.value;
  rolagens.push(20);
  g = await sistemaComecaTurno(gob);
  ok(gob.system.resources.hp.value === hp2 - 4 && danos.slice(-2).map((d) => `${d[1]} ${d[2]}`).join() === '3 veneno,1 acido'
     && !gob.system.appliedEffects.length && g.sobras === 1 && !gob.system.conditions.includes('dano_continuo'),
     'no turno seguinte: 3 de veneno e 1 de ácido; o Vigor passa — o veneno sai e o ácido ao lado sai com ele');
}

console.log('5) O que vai ao lado, a imunidade, tirar à mão');
{
  M.esquecerVistos();
  const comida = lia.items.get('presente').system.actions[0];
  rolagens.push(4);
  await sistemaAplica(gob, comida.appliesEffects, lia);
  ok(venenoEm(gob).length === 1 && venenoEm(gob)[0].effects.map((e) => `${e.target}@${e.fromEscalation}`).join() === 'dano_continuo@0,enfraquecido@0'
     && efeitoDe(gob, /· Enfraquecido/) && gob.system.conditions.includes('enfraquecido') && gob.system.conditions.includes('dano_continuo')
     && venenoEm(gob)[0].conditionId === 'dano_continuo',
     'o Presente na comida: o Enfraquecido de imediato entra DENTRO do veneno (degrau 0) e é marcado ao lado (as duas condições)');
  // Tirar o veneno à mão (o ✕ da ficha): o que vai ao lado sai junto.
  const sem = gob.system.appliedEffects.filter((ae) => !V.ehVenenoNoAlvo(ae));
  await gob.update({ 'system.appliedEffects': sem });
  const g = M.aoAtualizarAtor(gob, { system: { appliedEffects: sem } }, {}, 'gm');
  await esperarTudo();
  ok(g.sobras === 1 && !gob.system.appliedEffects.length && !gob.system.conditions.includes('enfraquecido'),
     'tirar o veneno à mão tira o Enfraquecido ao lado');
  // Dois iguais: anular um tira só o que ia ao lado dele.
  M.esquecerVistos();
  rolagens.push(2);
  await sistemaAplica(gob, comida.appliesEffects, lia);
  await new Promise((r) => setTimeout(r, 3));
  rolagens.push(2);
  await sistemaAplica(gob, comida.appliesEffects, lia);
  ok(venenoEm(gob).length === 2 && gob.system.appliedEffects.filter((x) => V.ehAcompanhante(x)).length === 2, 'duas doses: dois venenos, dois Enfraquecidos');
  rolagens.push(20, 2);
  await sistemaComecaTurno(gob);
  const aoLado = gob.system.appliedEffects.filter((x) => V.ehAcompanhante(x)).map((x) => x.label.split(' · ')[1]).sort().join();
  ok(venenoEm(gob).length === 1 && aoLado === 'Enfraquecido,Inconsciente' && gob.system.conditions.includes('enfraquecido') && gob.system.conditions.includes('inconsciente'),
     '…um anulado (o outro falha e escalona): sai um Enfraquecido, o outro fica — e o Inconsciente da 1ª falha entra ao lado');
  await gob.update({ 'system.appliedEffects': [] });
  // A imunidade a dano de veneno (a Forma Divina da Natureza): o veneno não pega.
  M.esquecerVistos();
  ana.system.imuneA = ['veneno'];
  await sistemaAplica(ana, comida.appliesEffects, lia);
  ok(!ana.system.appliedEffects.length && /é imune a veneno/.test(ultima()) && !ana.system.conditions.length,
     'quem é imune a dano de veneno perde o veneno na hora (e o que veio ao lado)');
  ana.system.imuneA = [];
  // A Resistência Anã: +1D no Vigor do acerto.
  rolagens.push(13);
  await sistemaAplica(ana, comida.appliesEffects, lia);
  ok(chamadas.at(-1).improvement === 1 && chamadas.at(-1).difficulty === 13 && !ana.system.appliedEffects.length && /\+1D: Resistência Anã/.test(ultima()),
     'a Resistência Anã dá +1D no Vigor do acerto (13 contra 13: resistiu, nada fica)');
  ok(!ana.atualizacoes.some((x) => JSON.stringify(x.u).includes('· Enfraquecido')),
     '…e o Enfraquecido ao lado espera o Vigor do acerto: quem resiste nunca o recebe');
  // A imunidade a uma condição: o veneno pega, a condição não.
  ana.system.imuneACondicao = ['enfraquecido'];
  rolagens.push(2);
  await sistemaAplica(ana, comida.appliesEffects, lia);
  ok(venenoEm(ana).length === 1 && !efeitoDe(ana, /· Enfraquecido/) && !ana.system.conditions.includes('enfraquecido'),
     'quem é imune ao Enfraquecido fica envenenado, sem o Enfraquecido ao lado');
  ana.system.imuneACondicao = [];
  await ana.update({ 'system.appliedEffects': [] });
  // O que já estava na ficha antes (sem o carimbo de chegada) não é "novo".
  M.esquecerVistos();
  const velho = { ...comDegrauZero(entradaDoSistemaDeVerdade(comida.appliesEffects[0], lia)), appliedAt: 0 };
  await ana.update({ 'system.appliedEffects': [velho] });
  const g2 = M.aoAtualizarAtor(ana, { system: { appliedEffects: [velho] } }, {}, 'gm');
  await esperarTudo();
  ok(g2.novos === 0 && efeitoDe(ana, /· Enfraquecido/) && ana.system.conditions.includes('enfraquecido'),
     'o veneno que já estava na ficha (sem o carimbo de chegada) não rola o Vigor de novo — e ganha ao lado o que faltava');
  M.esquecerVistos();
  const novo = entradaDoSistemaDeVerdade(comida.appliesEffects[0], lia);
  M.jaVistos({ toObject: () => ({ system: { appliedEffects: [novo] } }) });
  ok(M.aoAtualizarAtor(ana, { system: { appliedEffects: [novo] } }, {}, 'gm').novos === 0, '…nem o que o Mestre viu ao abrir o mundo');
  await ana.update({ 'system.appliedEffects': [] });
}

console.log('6) O fim da cena: o combate acaba');
{
  const aplicar = lia.items.get('bile').system.actions.find((a) => V.ehAcaoDeAplicar(a));
  const { arma: espada } = await sistemaEncanta(lia, 'espada', aplicar);
  await espada.update({ 'system.enchantments': [...espada.system.enchantments, { id: 'am', label: 'Arma Mágica', effects: [{ type: 'bonus', target: 'all', value: '1' }] }] });
  ok(espada.system.enchantments.length === 2 && espada.system.enchantments[0].actions.length === 2, 'a Bile na Espada (os dois golpes), com uma Arma Mágica também');
  ok(M.aoApagarCombate({ combatants: [{ actor: lia }, { actor: gob }] }, {}, 'gm') === 1, 'o combate acabou: a Espada de quem lutou');
  await esperarTudo();
  ok(espada.system.enchantments.map((e) => e.label).join() === 'Arma Mágica' && /O veneno de Espada Longa secou \(fim da cena\)/.test(texto(mensagens.at(-1).content)),
     '…seca: o encantamento do veneno sai, o outro fica (a hora no relógio do mundo o sistema conta sozinho)');
}

console.log('7) A migração da 0.34.0, da 0.36.0 e da 0.39.0: o item, a arma, o envenenado');
{
  // O equipamento de veneno de antes: a marca nas ações.
  const estado = V.acertarEstado({ ...PRESENTE, doses: 2 });
  const antigo = { name: 'Presente das Profundezas', type: 'equipamento',
    system: { qty: 1, actions: [{ label: V.ROTULO_DO_USO.comida, appliesEffects: [{ label: '☠ Veneno: Presente das Profundezas', fxType: 'bonus',
      fxTarget: 'item:☠veneno|comida||%7B%7D', fxValue: '1', durationMode: 'turns' }] }], description: '<p>antiga</p>', notes: 'antiga' },
    flags: { [MOD]: { veneno: { ...estado, acumula: true, receita: V.receitaDoVeneno(estado), versao: 1 }, consumivel: true } } };
  const up = M.acertarItemDeVeneno(antigo);
  const fx = up['system.actions'][0].appliesEffects;
  ok(fx.length === 1 && fx[0].label === '☠ Veneno: Presente das Profundezas' && fx[0].tickType === 'veneno' && fx[0].resist && !V.ehMarcaDeVeneno(fx[0])
     && fx[0].escalation.map((e) => `${e.target}@${e.failure}`).join() === 'dano_continuo@0,enfraquecido@0,inconsciente@1'
     && up[`flags.${MOD}.veneno`].versao === 4 && !up[`flags.${MOD}.veneno`].acumula && up['system.noEnchant'] === true
     && /no começo de cada turno/.test(up['system.description']) && !('system.qty' in up) && M.acertarItemDeVeneno({ ...antigo, flags: { [MOD]: { veneno: { versao: 4 } } } }) === null,
     'o equipamento de veneno: as ações refeitas (um efeito só, o de imediato no degrau 0, no lugar da marca), a ficha nova (e ninguém o encanta); as doses ficam; uma vez só');
  const de036 = M.acertarItemDeVeneno({ ...antigo, flags: { [MOD]: { veneno: { ...estado, receita: V.receitaDoVeneno(estado), versao: 2 } } } });
  ok(de036 && de036['system.actions'][0].appliesEffects.length === 1 && de036[`flags.${MOD}.veneno`].versao === 4,
     'o da 0.36 (o veneno e, na mesma ação, o de imediato ao lado) também vira um efeito só');
  // O da 0.39: "Aplicar na arma" era da mesa (o clique interceptado); agora é a ação do sistema, e o de contato encadeia a contaminação.
  const bile039 = { _id: 'bil039', name: 'Bile de Verme Púrpura', type: 'equipamento',
    system: { qty: 2, actions: [{ label: 'Aplicar na arma — qualquer arma (consumível)', canRoll: false, appliesEffects: [] }] },
    flags: { [MOD]: { veneno: { ...V.acertarEstado({ ...BILE, doses: 2 }), receita: V.receitaDoVeneno(BILE), versao: 3 }, consumivel: true } } };
  const ub = M.acertarItemDeVeneno(bile039);
  const ap = ub['system.actions'].find((a) => V.ehAcaoDeAplicar(a));
  ok(ap && ap.targetMode === 'self' && ap.vsDifficulty && ap.rollAttr === 'agilidade' && ap.appliesEffects[0].fxEnchant && ap.appliesEffects[0].fxViaEnchant
     && ap.chainActions[0].ref === `action|bil039|2|Bile de Verme Púrpura` && ap.chainActions[0].when === 'miss'
     && ub['system.actions'][2].label === V.ROTULO_CONTAMINACAO && ub[`flags.${MOD}.veneno`].versao === 4,
     'o da 0.39: "Aplicar na arma" vira a ação do sistema (Agilidade em você mesmo, o efeito que encanta e viaja), e a falha encadeia a contaminação do próprio item');
  const renomeado = M.acertarItemDeVeneno({ ...bile039, name: 'Frasco Roxo' });
  ok(renomeado['system.actions'].find((a) => V.ehAcaoDeAplicar(a)).chainActions[0].ref === 'action|bil039|2|Frasco Roxo',
     '…o frasco renomeado na ficha: a cadeia o acha pelo nome dele (o do item, não o do veneno)');
  // A arma de antes: a marca nos golpes.
  const receita = V.receitaDoVeneno(ARANHA);
  const arma = { name: 'Adaga', type: 'equipamento',
    system: { actions: [{ ...ataque('Ataque — Adaga', 'perfuracao'), appliesEffects: [{ label: '☠ Veneno: Veneno de Aranha', fxType: 'bonus', fxTarget: 'item:☠veneno|arma|abc', fxValue: '1' }] }] },
    flags: { [MOD]: { venenoNaArma: { id: 'abc', receita, doses: 2, desde: 900 } } } };
  const ua = M.acertarArmaEnvenenada(arma);
  const [ench] = ua['system.enchantments'];
  ok(!ua['system.actions'][0].appliesEffects.length && ua['system.enchantments'].length === 1 && ench.id === 'lv-veneno-veneno de aranha'
     && ench.label === '☠ Veneno de Aranha' && ench.uses === 2 && ench.usesMax === 2 && ench.spendOn === 'hit' && ench.durMode === 'hour' && ench.until === 900 + 3600
     && ench.actions.join() === 'ataque — adaga' && ench.appliesEffects.length === 1 && ench.appliesEffects[0].tickType === 'veneno' && ench.appliesEffects[0].resist
     && !ench.appliesEffects[0].fxEnchant && ench.appliesEffects[0].fxAaConfig?.metaData?.chave === 'static.conditions.poison.02.darkgreen'
     && ua[`flags.${MOD}.-=venenoNaArma`] === null,
     'a arma envenenada de antes: a marca sai do ataque, e as doses viram o encantamento do sistema (2 usos, gastos ao acertar, até a hora que faltava; só no ataque); a nota sai');
  const rotulo036 = '☠ Veneno: Bile de Verme Púrpura (Adaga)';
  const bileComAbalado = V.receitaDoVeneno({ ...BILE, imediato: [{ tipo: 'condicao', id: 'abalado' }] });
  const arma036 = { name: 'Adaga', type: 'equipamento',
    system: { actions: [{ ...ataque('Ataque — Adaga', 'perfuracao'), appliesEffects: [{ label: rotulo036, tickType: 'veneno', fxType: 'condition' }, { label: `${rotulo036} · Abalado` }, { label: 'Sangrar' }] }],
      enchantments: [{ id: 'lv-veneno-abd', label: '☠ Veneno: Bile de Verme Púrpura — 1 dose, até o fim da cena', effects: [], durMode: 'scene' }, { id: 'am', label: 'Arma Mágica', effects: [{ type: 'bonus' }] }] },
    flags: { [MOD]: { venenoNaArma: { id: 'abd', receita: bileComAbalado, doses: 1, desde: 900, rotulo: rotulo036, versao: 2 } } } };
  const ua2 = M.acertarArmaEnvenenada(arma036);
  const ench2 = ua2['system.enchantments'].find((e) => e.id.startsWith('lv-veneno-'));
  ok(ua2['system.actions'][0].appliesEffects.map((e) => e.label).join() === 'Sangrar' && ua2['system.enchantments'].length === 2 && ua2['system.enchantments'][0].label === 'Arma Mágica'
     && ench2.id === 'lv-veneno-bile de verme purpura' && ench2.uses === 1 && ench2.appliesEffects[0].escalation.some((e) => e.target === 'abalado' && e.failure === '0'),
     '…e a da 0.36: o veneno e o que ia ao lado saem do ataque (o resto fica), o encantamento que só marcava sai, a Arma Mágica fica; o de imediato vai no degrau 0 do que viaja');
  const seca = M.acertarArmaEnvenenada({ ...arma036, flags: { [MOD]: { venenoNaArma: { ...arma036.flags[MOD].venenoNaArma, desde: -5000 } } } });
  ok(seca['system.enchantments'].map((e) => e.label).join() === 'Arma Mágica' && seca['system.actions'][0].appliesEffects.length === 1
     && M.acertarArmaEnvenenada({ ...arma036, flags: {} }) === null,
     'o veneno que já tinha secado (passou a hora) não volta; a arma sem a nota fica como está');
  // O envenenado de antes: o efeito "— Vigor N no fim do turno", o que ele causou e a nota.
  const ator = {
    system: { conditions: ['lento'], appliedEffects: [
      { fxId: 'e1', label: '☠ Veneno de Aranha — Vigor 10 no fim do turno', conditionId: '', effects: [], endRoll: { enabled: false, attackerUuid: 'Actor.lia' },
        tickDamage: { amount: '', type: '' }, duration: { mode: 'permanent' }, appliedAt: 5 },
      { fxId: 'e2', label: '☠ Veneno de Aranha: Lento', conditionId: 'lento', effects: [], endRoll: { enabled: false }, tickDamage: { amount: '' }, appliedAt: 5 },
      { fxId: 'x', label: 'Abençoado', conditionId: '', effects: [] },
    ] },
    flags: { [MOD]: { venenos: { e1: { receita, cd: 10, falhas: 1, fxIds: ['e2'], fonte: { uuid: 'Actor.lia' } } } } },
  };
  const ue = M.acertarEnvenenado(ator);
  const [p, l, o] = ue['system.appliedEffects'];
  ok(p.label === '☠ Veneno de Aranha' && p.endRoll.enabled && p.endRoll.dc === '10' && p.endRoll.attackerUuid === 'Actor.lia' && p.tickDamage.amount === '1'
     && p.tickDamage.type === 'veneno' && p.conditionId === 'dano_continuo' && p.failures === 1 && p.escalation.length === 4 && V.ehAncora(p.escalation[0])
     && p.effects.length === 1 && p.effects[0].target === 'dano_continuo' && V.ehVenenoNoAlvo(p),
     'o envenenado: o efeito vira o do sistema — o dano contínuo de veneno, a resistência por rodada, os degraus (com a âncora já dentro), a falha que já teve');
  ok(l.label === '☠ Veneno de Aranha · Lento' && V.ehAcompanhante(l) && o.label === 'Abençoado' && ue[`flags.${MOD}.venenos.-=e1`] === null
     && ue['system.conditions'].includes('dano_continuo') && ue['system.conditions'].includes('lento') && M.acertarEnvenenado({ system: {}, flags: {} }) === null,
     '…o Lento que ele já causou fica ao lado dele (sai com ele); o resto da ficha fica; a nota sai');
  // O mundo: os atores, os tokens sem vínculo, os itens do mundo.
  const mundo = novoAtor({ id: 'velho', nome: 'Velho', noCena: false, itens: [{ id: 'pv', ...antigo }, { id: 'av', ...arma }] });
  aplicar(mundo, { [`flags.${MOD}`]: copia(ator.flags[MOD]), 'system.appliedEffects': copia(ator.system.appliedEffects) });
  const sintetico = novoAtor({ id: 'sint', nome: 'Goblin (token)', noCena: false, itens: [{ id: 'pv2', ...antigo }] });
  const g = { ...globalThis, game: { ...game, actors: [mundo], items: [], scenes: [{ tokens: [{ actor: sintetico, actorLink: false }, { actor: mundo, actorLink: true }] }] } };
  const r = await M.migrarVenenos(g);
  ok(r.itens === 2 && r.armas === 1 && r.envenenados === 1 && mundo.items.get('pv').flags[MOD].veneno.versao === 4 && sintetico.items.get('pv2').flags[MOD].veneno.versao === 4
     && !M.venenoDaArma(mundo.items.get('av')) && mundo.items.get('av').system.enchantments[0]?.uses === 2 && !mundo.flags[MOD].venenos?.e1 && /passaram para ele/.test(avisos.at(-1)[1]),
     'a passada do Mestre: os itens dos atores e dos tokens sem vínculo, a arma e o envenenado — com o aviso');
  const r2 = await M.migrarVenenos(g);
  ok(r2.itens + r2.armas + r2.envenenados + r2.aoLado === 0, '…uma vez só');
  // O envenenado da 0.36: o Imobilizado da 2ª falha tomou o lugar do Dano Contínuo (o sistema marca a primeira condição).
  const de36 = novoAtor({ id: 'v36', nome: 'Envenenado da 0.36', noCena: false });
  const ae36 = comDegrauZero(entradaDoSistemaDeVerdade({ ...V.efeitoDoVeneno(V.receitaDoVeneno(ARANHA)), escalation: V.degrausDoVeneno(V.receitaDoVeneno(ARANHA)).filter((e) => !V.ehAncora(e)) }, lia));
  ae36.failures = 2;
  ae36.effects = [{ ...ae36.escalation[0], fromEscalation: '1' }, { ...ae36.escalation[1], fromEscalation: '2' }];
  await de36.update({ 'system.appliedEffects': [ae36] });
  ok(de36.system.appliedEffects[0].conditionId === 'lento' && !de36.system.conditions.includes('dano_continuo'),
     '(o sistema, sem a âncora: o Lento toma o lugar do Dano Contínuo, e o Imobilizado nem aparece)');
  const g36 = { ...globalThis, game: { ...game, actors: [de36], items: [], scenes: [] } };
  const r3 = await M.migrarVenenos(g36);
  const p36 = de36.system.appliedEffects.find((x) => V.ehVenenoNoAlvo(x));
  ok(r3.aoLado === 2 && p36.conditionId === 'dano_continuo' && V.ehAncora(p36.escalation[0]) && p36.effects[0].target === 'dano_continuo'
     && ['dano_continuo', 'lento', 'imobilizado'].every((c) => de36.system.conditions.includes(c))
     && de36.system.appliedEffects.filter((x) => V.ehAcompanhante(x)).map((x) => x.label.split(' · ')[1]).sort().join() === 'Imobilizado,Lento',
     'o da 0.36: o veneno ganha a âncora (o Dano Contínuo volta) e o Lento e o Imobilizado, ao lado — as três condições na ficha');
}

console.log('8) As animações: escondido, desligadas');
{
  gob.tokenDoc.hidden = true;
  const antes = tocadas.length;
  M.tocarVeneno('pegou', gob.tokenDoc);
  ok(tocadas.length === antes + 1 && tocadas.at(-1).efeitos[0].para?.join() === 'gm', 'o token escondido: só o Mestre vê o veneno pegando');
  gob.tokenDoc.hidden = false;
  ajustes.animacoesAutomaticas = false;
  ok(M.tocarVeneno('pegou', gob.tokenDoc) === null && !M.animarEfeitos([{ fxType: 'condition', fxTarget: 'lento' }], { id: 'x' })[0].fxAaConfig,
     'as animações automáticas desligadas: nada toca, e o efeito não ganha visual');
  ajustes.animacoesAutomaticas = true;
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
