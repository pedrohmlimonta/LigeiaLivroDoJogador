// Testes do VENENO NA MESA (pedido de 23/12; o veneno como efeito do sistema, 23/12 12:38; um efeito só,
// com o de imediato no degrau 0, 23/12 13:38): node tests/venenos-mesa.test.mjs
//   - a arma: os ataques que aceitam o veneno, o EFEITO DO SISTEMA nos ataques (um só, com o de imediato
//     dentro), o encantamento, as doses;
//   - aplicar na arma: a arma e as doses, Agilidade contra o manuseio por dose (+1D Lidar com Venenos),
//     a falha perde a dose (e, no de contato, contamina quem manuseia), as doses saem do frasco;
//   - o acerto (o "sistema" do teste grava o efeito como a rolagem do sistema): a dose da arma que
//     acertou, a imunidade a dano de veneno, o Vigor do acerto (+1D Resistência Anã) — passou, sai;
//   - o começo do turno (o "sistema" do teste: o dano contínuo, a resistência, os degraus; a condição de
//     cada efeito como o syncConditionEffects do sistema — a PRIMEIRA da lista dele): o veneno escalona, a
//     condição de um degrau e o dano contínuo de outro tipo ganham o efeito ao lado (a âncora segura o
//     Dano Contínuo), anulado sai com tudo; o que vai ao lado sai quando o veneno sai (anulado, tirado à
//     mão, dois iguais);
//   - o fim da cena, o ✕ do encantamento, a migração da 0.34.0 e da 0.36.0 (o item, a arma, o envenenado,
//     os tokens sem vínculo), o clique na ficha, as animações.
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
const frasco = (estado, doses, id) => ({ ...V.itemDoVeneno({ ...estado, doses }), id });

const lia = novoAtor({ id: 'lia', nome: 'Lia', agilidade: 3, itens: [ADAGA, CLAVA, ESPADA, frasco(ARANHA, 3, 'aranha'), frasco(BILE, 2, 'bile'),
  frasco(PRESENTE, 2, 'presente'), habilidade('Lidar com Venenos', [{ type: 'rollDice', target: 'mente', value: '1', enabled: true }])] });
const gob = novoAtor({ id: 'gob', nome: 'Goblin', tipo: 'npc', vigor: 1, hp: 30 });
const ana = novoAtor({ id: 'ana', nome: 'Ana', vigor: 3, itens: [traco('Resistência Anã', [{ type: 'rollDice', target: 'vigor', value: '1', enabled: false }])] });
game.actors = [lia, gob, ana];

const efeitoDe = (a, re) => a.system.appliedEffects.find((x) => re.test(x.label));
const venenoEm = (a) => a.system.appliedEffects.filter((x) => V.ehVenenoNoAlvo(x));
const ataqueDaAdaga = () => lia.items.get('adaga').system.actions[0];
const ultima = () => texto(mensagens.at(-1)?.flavor ?? mensagens.at(-1)?.content);

/* ------------------------------------------------------------------ */

console.log('1) A arma: os ataques que aceitam, o efeito do sistema nos ataques');
{
  const r = V.receitaDoItem(lia.items.get('aranha'));
  const opcoes = M.armasQueAceitam(lia, r);
  ok(opcoes.map((o) => o.item.id).join() === 'adaga,espada' && opcoes[1].acoes.join() === '0,1',
     'o veneno de ferimento: a Adaga e a Espada (os dois golpes), não a Clava nem os próprios frascos');
  ok(M.armasQueAceitam(lia, V.receitaDoItem(lia.items.get('bile'))).map((o) => o.item.id).join() === 'adaga,clava,espada', 'o de contato: as três');
  const rotulo = V.rotuloDoVeneno(r.nome, 'Espada Longa');
  const com = M.acoesComVeneno(copia(ESPADA.system.actions), r, rotulo);
  const fx = com[0].appliesEffects[0];
  ok(com[0].appliesEffects.length === 1 && com[1].appliesEffects.length === 1 && !com[2].appliesEffects.length
     && fx.label === '☠ Veneno de Aranha (Espada Longa)' && fx.fxTarget === 'dano_continuo' && fx.tickType === 'veneno' && fx.tickAmount === '1'
     && fx.resist && fx.resistDc === '10' && fx.escalation.length === 4 && V.ehAncora(fx.escalation[0]),
     'o efeito do sistema vai nos golpes (não na Guarda), com o nome da arma: o dano contínuo de veneno, a resistência, os degraus (e a âncora no 0)');
  ok(fx.fxAaConfig?.metaData?.chave === 'static.conditions.poison.02.darkgreen', '…com o veneno borbulhando no envenenado (o visual persistente)');
  ok(M.acoesSemVeneno(com, rotulo).every((a) => !a.appliesEffects.length) && M.acoesComVeneno(com, r, rotulo)[0].appliesEffects.length === 1,
     'tirar e pôr de novo não duplica');
  const pr = { ...V.receitaDoVeneno({ ...BILE, imediato: [{ tipo: 'condicao', id: 'abalado' }] }) };
  const com2 = M.acoesComVeneno(copia(ADAGA.system.actions), pr, V.rotuloDoVeneno(pr.nome, 'Adaga'));
  ok(com2[0].appliesEffects.length === 1 && com2[0].appliesEffects[0].label === '☠ Veneno: Bile de Verme Púrpura (Adaga)'
     && JSON.stringify(com2[0].appliesEffects[0].escalation.map((e) => [e.failure, e.type, e.target])) === JSON.stringify([['0', 'condition', 'dano_continuo'], ['0', 'condition', 'abalado'], ['1', 'info', 'all'], ['2', 'info', 'all']])
     && M.acoesSemVeneno(com2, '☠ Veneno: Bile de Verme Púrpura (Adaga)')[0].appliesEffects.length === 0,
     'o que acontece de imediato vai DENTRO do veneno, no degrau 0 (um efeito só nos golpes), e sai junto');
  const v036 = [{ ...ataque('Ataque — Adaga', 'perfuracao'), appliesEffects: [{ label: '☠ Veneno de X (Adaga)', tickType: 'veneno' }, { label: '☠ Veneno de X (Adaga) · Abalado' }, { label: 'Sangrar' }] }];
  ok(M.acoesSemVeneno(v036, '☠ Veneno de X (Adaga)')[0].appliesEffects.map((a) => a.label).join() === 'Sangrar',
     '…e o veneno da 0.36 (com o de imediato ao lado, na ação) sai inteiro');
  const marca = { label: '☠ Veneno: X', fxType: 'bonus', fxTarget: 'item:☠veneno|arma|abc', fxValue: '1' };
  ok(M.acoesSemVeneno([{ label: 'Ataque', appliesEffects: [marca, { label: 'Sangrar' }] }])[0].appliesEffects.map((a) => a.label).join() === 'Sangrar',
     'a marca da 0.34.0 sai também (o resto da ação fica)');
}

console.log('2) Aplicar na arma');
{
  rolagens.push(10, 8, 11);
  const r = await M.aplicarNaArma(lia, lia.items.get('aranha'), { escolha: { armaId: 'adaga', doses: 3 } });
  const adaga = lia.items.get('adaga');
  const v = M.venenoDaArma(adaga);
  ok(r.aplicadas === 2 && r.perdidas === 1 && v.doses === 2 && v.rotulo === '☠ Veneno de Aranha (Adaga)' && v.versao === 3 && v.desde === 1000,
     'três doses: Agilidade contra 10 em cada (10 e 11 passam, 8 perde a dose); a Adaga fica com 2, com o nome do efeito');
  ok(chamadas.slice(-3).every((c) => c.improvement === 1 && c.difficulty === 10), '…+1D com Lidar com Venenos em cada (o efeito dela não é de Agilidade)');
  ok(adaga.system.enchantments.length === 1 && adaga.system.enchantments[0].label === '☠ Veneno de Aranha — 2 doses, até o fim da cena'
     && adaga.system.enchantments[0].durMode === 'scene' && adaga.system.actions[0].appliesEffects.length === 1
     && adaga.system.actions[0].appliesEffects[0].label === '☠ Veneno de Aranha (Adaga)',
     'o encantamento na arma ("☠ Veneno de Aranha — 2 doses, até o fim da cena") e o efeito do veneno no ataque');
  ok(!lia.items.get('aranha') && /Veneno de Aranha: acabou \(saiu da ficha\)/.test(texto(mensagens.at(-1).content)),
     'as três doses saem do frasco (que acaba e sai da ficha)');
  // O de contato que escorrega: contamina quem manuseia (o veneno na ficha dela; o Vigor vem a seguir).
  M.esquecerVistos();
  rolagens.push(5, 6);
  const antes = lia.system.appliedEffects.length;
  const r2 = await M.aplicarNaArma(lia, lia.items.get('bile'), { escolha: { armaId: 'clava', doses: 1 } });
  const nela = efeitoDe(lia, /Bile/);
  ok(r2.perdidas === 1 && !r2.aplicadas && lia.system.appliedEffects.length === antes + 1 && nela.label === '☠ Veneno: Bile de Verme Púrpura'
     && nela.endRoll.enabled && nela.endRoll.dc === '14' && nela.tickDamage.amount === '3' && nela.tickDamage.type === 'veneno'
     && nela.escalation.length === 2 && nela.failures === 0 && nela.endRoll.attackerUuid === lia.uuid && lia.system.conditions.includes('dano_continuo'),
     'o de contato que escorrega contamina quem manuseia: o efeito do sistema na ficha dela (Vigor 14, 3 de veneno por turno, os degraus)');
  const g = M.aoAtualizarAtor(lia, { system: { appliedEffects: lia.system.appliedEffects } }, {}, 'gm');
  await esperarTudo();
  ok(g.novos === 1 && chamadas.at(-1).difficulty === 14 && venenoEm(lia).length === 1 && /envenenado/.test(ultima()),
     '…e o Mestre faz o Vigor do acerto nela (6 contra 14: envenenada)');
  // O que o módulo põe direto numa ficha também entra com o degrau 0 dentro — pelo sistema, ou à mão sem ele.
  const comAbalado = V.efeitoDoVeneno(V.receitaDoVeneno({ ...BILE, imediato: [{ tipo: 'condicao', id: 'abalado' }] }));
  const e1 = M.entradaDoSistema(comAbalado);
  M.usarSistema({ effects: { ...EFFECTS, entrarEscalonados: undefined } });
  const e2 = M.entradaDoSistema(comAbalado);
  M.usarSistema({ effects: EFFECTS });
  ok([e1, e2].every((e) => e.effects.map((x) => `${x.target}@${x.fromEscalation}`).join() === 'dano_continuo@0,abalado@0' && e.escalation.length === 4 && e.conditionId === 'dano_continuo'),
     'o veneno que o módulo põe direto (quem manuseia e falha) entra com o degrau 0 dentro, como o acerto do sistema o põe');
}

console.log('3) O golpe acerta: a dose, o Vigor do acerto');
{
  M.esquecerVistos();
  rolagens.push(3);
  let { gancho } = await sistemaAplica(gob, ataqueDaAdaga().appliesEffects, lia);
  const fx = efeitoDe(gob, /Aranha/);
  ok(gancho.novos === 1 && M.venenoDaArma(lia.items.get('adaga')).doses === 1
     && lia.items.get('adaga').system.enchantments[0].label === '☠ Veneno de Aranha — 1 dose, até o fim da cena',
     'o acerto gasta uma dose da Adaga (pelo nome no efeito: "(Adaga)")');
  ok(fx && fx.endRoll.enabled && fx.endRoll.dc === 10 && gob.system.conditions.includes('dano_continuo') && chamadas.at(-1).difficulty === 10
     && /Vigor contra Veneno de Aranha \(10\)/.test(ultima()) && /envenenado — 1 de dano de veneno no começo de cada turno/.test(ultima()),
     'o Goblin rola Vigor contra 10 (3: falha) e fica envenenado: o efeito do sistema fica, com o Dano Contínuo');
  ok(sequencias.at(-1) === 'autoanimations.static.impact.poison.01.green', '…e o veneno pegando nele (a animação)');
  rolagens.push(12);
  ({ gancho } = await sistemaAplica(gob, ataqueDaAdaga().appliesEffects, lia));
  ok(gancho.novos === 1 && venenoEm(gob).length === 1 && !M.venenoDaArma(lia.items.get('adaga')) && !lia.items.get('adaga').system.enchantments.length
     && !lia.items.get('adaga').system.actions[0].appliesEffects.length && /O veneno de Adaga acabou/.test(texto(mensagens.at(-2).content))
     && /Resistiu: o veneno não pega/.test(ultima()),
     'o segundo acerto gasta a última dose (a Adaga fica limpa) e, com 12 no Vigor, o novo veneno sai: ficou só o primeiro');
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
  ok(fx.conditionId === 'dano_continuo' && lento?.label === '☠ Veneno de Aranha (Adaga) · Lento' && lento.conditionId === 'lento' && !lento.endRoll.enabled
     && lento.duration.mode === 'permanent' && gob.system.conditions.includes('dano_continuo') && gob.system.conditions.includes('lento'),
     '…a âncora segura o Dano Contínuo no veneno, e o Lento é marcado AO LADO (o sistema marca uma condição por efeito): as duas na ficha');
  rolagens.push(4);
  g = await sistemaComecaTurno(gob);
  ok(efeitoDe(gob, /Aranha \(Adaga\)$/).effects.map((e) => e.target).join() === 'dano_continuo,lento,imobilizado' && g.escalaram === 1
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

console.log('6) O fim da cena: o combate acaba, o relógio anda; o ✕ do encantamento');
{
  rolagens.push(22);
  await M.aplicarNaArma(lia, lia.items.get('bile'), { escolha: { armaId: 'espada', doses: 1 } });
  const espada = lia.items.get('espada');
  ok(M.venenoDaArma(espada)?.doses === 1 && espada.system.actions[0].appliesEffects.length === 1 && espada.system.actions[1].appliesEffects.length === 1,
     'a Bile na Espada (os dois golpes)');
  M.aoApagarCombate({ combatants: [{ actor: lia }] }, {}, 'gm');
  await esperarTudo();
  ok(!M.venenoDaArma(espada) && espada.system.actions.every((a) => !(a.appliesEffects ?? []).length) && /secou \(fim da cena\)/.test(texto(mensagens.at(-1).content)),
     'o combate acabou: o veneno seca (o efeito sai dos golpes e o encantamento sai)');
  // O relógio do mundo: uma hora.
  lia.items.set('bile2', null); lia.items.delete('bile2');
  novoItem(lia, frasco(BILE, 2, 'bile2'));
  rolagens.push(22);
  await M.aplicarNaArma(lia, lia.items.get('bile2'), { escolha: { armaId: 'clava', doses: 1 } });
  const clava = lia.items.get('clava');
  ok(M.aoPassarOTempo(1000 + 1800, 1800) === 0 && M.aoPassarOTempo(1000 + 3600, 1800) === 1, 'meia hora não seca; uma hora seca');
  await esperarTudo();
  ok(!M.venenoDaArma(clava), '…a Clava perdeu o veneno');
  // O ✕ do encantamento na ficha da arma.
  rolagens.push(22);
  await M.aplicarNaArma(lia, lia.items.get('bile2'), { escolha: { armaId: 'clava', doses: 1 } });
  clava.system.enchantments = [];
  ok(M.aoAtualizarItem(clava, { system: { enchantments: [] } }, {}, 'gm') === true, 'o ✕ do encantamento');
  await esperarTudo();
  ok(!M.venenoDaArma(clava) && !clava.system.actions[0].appliesEffects.length, '…tira o efeito dos golpes e a nota');
}

console.log('7) A migração da 0.34.0 e da 0.36.0: o item, a arma, o envenenado');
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
     && up[`flags.${MOD}.veneno`].versao === 3 && !up[`flags.${MOD}.veneno`].acumula
     && /no começo de cada turno/.test(up['system.description']) && !('system.qty' in up) && M.acertarItemDeVeneno({ ...antigo, flags: { [MOD]: { veneno: { versao: 3 } } } }) === null,
     'o equipamento de veneno: as ações refeitas (um efeito só, o de imediato no degrau 0, no lugar da marca), a ficha nova; as doses ficam; uma vez só');
  const de036 = M.acertarItemDeVeneno({ ...antigo, flags: { [MOD]: { veneno: { ...estado, receita: V.receitaDoVeneno(estado), versao: 2 } } } });
  ok(de036 && de036['system.actions'][0].appliesEffects.length === 1 && de036[`flags.${MOD}.veneno`].versao === 3,
     'o da 0.36 (o veneno e, na mesma ação, o de imediato ao lado) também vira um efeito só');
  // A arma de antes: a marca nos golpes.
  const receita = V.receitaDoVeneno(ARANHA);
  const arma = { name: 'Adaga', type: 'equipamento',
    system: { actions: [{ ...ataque('Ataque — Adaga', 'perfuracao'), appliesEffects: [{ label: '☠ Veneno: Veneno de Aranha', fxType: 'bonus', fxTarget: 'item:☠veneno|arma|abc', fxValue: '1' }] }] },
    flags: { [MOD]: { venenoNaArma: { id: 'abc', receita, doses: 2, desde: 900 } } } };
  const ua = M.acertarArmaEnvenenada(arma);
  ok(ua['system.actions'][0].appliesEffects.length === 1 && ua['system.actions'][0].appliesEffects[0].label === '☠ Veneno de Aranha (Adaga)'
     && ua[`flags.${MOD}.venenoNaArma`].rotulo === '☠ Veneno de Aranha (Adaga)' && ua[`flags.${MOD}.venenoNaArma`].doses === 2 && ua[`flags.${MOD}.venenoNaArma`].versao === 3,
     'a arma envenenada: a marca vira o efeito do sistema (com o nome da arma); as doses e o tempo ficam');
  const rotulo036 = '☠ Veneno: Bile de Verme Púrpura (Adaga)';
  const bileComAbalado = V.receitaDoVeneno({ ...BILE, imediato: [{ tipo: 'condicao', id: 'abalado' }] });
  const arma036 = { name: 'Adaga', type: 'equipamento',
    system: { actions: [{ ...ataque('Ataque — Adaga', 'perfuracao'), appliesEffects: [{ label: rotulo036, tickType: 'veneno', fxType: 'condition' }, { label: `${rotulo036} · Abalado` }] }] },
    flags: { [MOD]: { venenoNaArma: { id: 'abd', receita: bileComAbalado, doses: 1, desde: 900, rotulo: rotulo036, versao: 2 } } } };
  const ua2 = M.acertarArmaEnvenenada(arma036);
  ok(ua2['system.actions'][0].appliesEffects.length === 1 && ua2['system.actions'][0].appliesEffects[0].escalation.some((e) => e.target === 'abalado' && e.failure === '0')
     && ua2[`flags.${MOD}.venenoNaArma`].versao === 3 && M.acertarArmaEnvenenada({ ...arma036, flags: { [MOD]: { venenoNaArma: { ...arma036.flags[MOD].venenoNaArma, versao: 3 } } } }) === null,
     '…e a da 0.36: o veneno e o que ia ao lado na ação viram um efeito só (uma vez só)');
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
  ok(r.itens === 2 && r.armas === 1 && r.envenenados === 1 && mundo.items.get('pv').flags[MOD].veneno.versao === 3 && sintetico.items.get('pv2').flags[MOD].veneno.versao === 3
     && M.venenoDaArma(mundo.items.get('av')).versao === 3 && !mundo.flags[MOD].venenos?.e1 && /passaram para ele/.test(avisos.at(-1)[1]),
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

console.log('8) O clique na ficha; as animações: escondido, desligadas');
{
  const ouvintes = [];
  const el = { dataset: {}, addEventListener: (t, fn, cap) => ouvintes.push([t, fn, cap]) };
  M.ligarNaFicha({ element: el, document: lia }, null);
  M.ligarNaFicha({ element: el, document: lia }, null);
  ok(ouvintes.length === 1 && ouvintes[0][0] === 'click' && ouvintes[0][2] === true, 'a ficha: um ouvinte (na captura), uma vez só');
  novoItem(lia, frasco(BILE, 1, 'bile3'));
  const aplicarIdx = lia.items.get('bile3').system.actions.findIndex((a) => V.ehAcaoDeAplicar(a));
  let parou = false;
  const btn = { dataset: { actionIndex: String(aplicarIdx) }, closest: (s) => (s.includes('data-item-id') ? { dataset: { itemId: 'bile3' } } : btn) };
  rolagens.push(2);
  ouvintes[0][1]({ target: { closest: () => btn }, preventDefault() {}, stopPropagation() { parou = true; } });
  ok(parou, 'o clique em "Aplicar na arma" fica com o módulo (o sistema não o vê)');
  await esperarTudo();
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
