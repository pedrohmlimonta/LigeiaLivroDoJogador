// Testes do VENENO NA MESA (pedido de 23/12): node tests/venenos-mesa.test.mjs
//   - a arma: os ataques que aceitam o veneno, a marca nos ataques, o encantamento, as doses;
//   - aplicar na arma: a arma e as doses, Agilidade contra o manuseio por dose (+1D Lidar com Venenos),
//     a falha perde a dose (e, no de contato, expõe quem manuseia), as doses saem do frasco;
//   - o golpe que acerta: a marca chega ao alvo, o Mestre a tira, a dose da arma é gasta;
//   - no alvo: Vigor contra a dificuldade (+1D Resistência Anã), o dano de veneno (imunidade, RD), o
//     efeito "☠ <veneno>", o que acontece de imediato, as falhas no fim do turno, a trava, anular,
//     a nova dose (+2), tirar o efeito à mão;
//   - o fim da cena (o combate acaba, o relógio anda), o ✕ do encantamento, o botão, o socket, o clique
//     na ficha, as animações.
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2: class {} } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]), error: (m) => avisos.push(['error', m]) } };
const mensagens = [];
globalThis.ChatMessage = { getSpeaker: ({ actor } = {}) => ({ alias: actor?.name ?? 'Mestre' }), create: async (d) => { mensagens.push(d); return d; } };
globalThis.CONFIG = { LIGEIA: { conditions: { lento: { icon: 'icons/svg/clockwork.svg' }, dano_continuo: { icon: 'icons/svg/blood.svg' } } }, sounds: { dice: 'dados.ogg' } };
const sequencias = [];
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
M.TEMPOS.marca = 0;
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
  damageReductionFor: (a, t) => (t === 'veneno' ? a.system.rdVeneno ?? 0 : 0),
  damageVulnerabilityFor: () => ({ flat: 0, pct: 0, mult: 1 }),
  applyDamageToActor: async (a, n) => { danos.push([a.name, n]); a.system.resources.hp.value -= n; return { applied: true, dmg: n }; },
};
const NIVEL = { B: 1, A: 2, E: 3 };
const EFFECTS = {
  effectIsActive: (it, fx) => fx.enabled === true, levelMeets: (a, r) => (NIVEL[a] || 0) >= (NIVEL[r] || 0),
  immuneToDamage: (a, t) => (a.system.imuneA ?? []).includes(t),
  immunityReasonFor: (a, { label }) => ((a.system.imuneAoRotulo && String(label).toLowerCase().includes(a.system.imuneAoRotulo)) ? `imune a "${a.system.imuneAoRotulo}"` : ''),
};
const CONDS = { conditionModifiers: (a) => ({ damageTakenMult: (a.system.conditions ?? []).includes('intangivel') ? 0.5 : 1 }) };
M.usarSistema({ dice: DICE, effects: EFFECTS, conds: CONDS });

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

function novoAtor({ id, nome, tipo = 'personagem', vigor = 2, agilidade = 2, hp = 10, itens = [] }) {
  const a = {
    id, uuid: `Actor.${id}`, name: nome, type: tipo, isOwner: true, flags: {},
    system: { attributes: { vigor: { total: vigor }, agilidade: { total: agilidade } }, rollMods: {}, resources: { hp: { value: hp, max: hp } },
      appliedEffects: [], conditions: [] },
    items: new Colecao(), atualizacoes: [],
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u, o) { this.atualizacoes.push({ u: copia(u), o }); aplicar(this, u); },
    getActiveTokens: () => (a.tokenDoc ? [{ document: a.tokenDoc }] : []),
  };
  const t = { id: `t${id}`, name: nome, x: 0, y: 0, width: 1, height: 1, parent: cena, actor: a, hidden: false,
    getCenterPoint({ x = t.x, y = t.y, width = 1, height = 1 } = {}) { return { x: x + (width * GS) / 2, y: y + (height * GS) / 2 }; } };
  a.tokenDoc = t;
  cena.tokens.set(t.id, t);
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

const ARANHA = { nome: 'Veneno de Aranha', contaminacao: 'ferimento', acumula: true, trava: true,
  cura: 'uma rolagem de Conjuração de uma magia composta por Restaurar',
  falhas: [[{ tipo: 'condicao', id: 'lento' }], [{ tipo: 'condicao', id: 'imobilizado' }], [{ tipo: 'condicao', id: 'paralisado' }]] };
const BILE = { nome: 'Bile de Verme Púrpura', contaminacao: 'contato', danoExtra: 2, dificuldadeExtra: 4,
  falhas: [[{ tipo: 'continuo', dano: 'acido' }], [{ tipo: 'continuo', dano: 'corte' }]] };
const PRESENTE = { nome: 'Presente das Profundezas', contaminacao: 'ingestao', dificuldadeExtra: 3,
  imediato: [{ tipo: 'condicao', id: 'enfraquecido' }], falhas: [[{ tipo: 'condicao', id: 'inconsciente' }]] };
const frasco = (estado, doses, id) => ({ ...V.itemDoVeneno({ ...estado, doses }), id });

const lia = novoAtor({ id: 'lia', nome: 'Lia', agilidade: 3, itens: [ADAGA, CLAVA, ESPADA, frasco(ARANHA, 3, 'aranha'), frasco(BILE, 2, 'bile'),
  habilidade('Lidar com Venenos', [{ type: 'rollDice', target: 'mente', value: '1', enabled: true }])] });
const gob = novoAtor({ id: 'gob', nome: 'Goblin', tipo: 'npc', vigor: 1, hp: 12 });
const ana = novoAtor({ id: 'ana', nome: 'Ana', vigor: 3, itens: [traco('Resistência Anã', [{ type: 'rollDice', target: 'vigor', value: '1', enabled: false }])] });
game.actors = [lia, gob, ana];

/** O que o sistema faz quando o ataque acerta: grava os efeitos da ação no alvo (a marca entre eles). */
async function acertar(alvo, ap, atacante) {
  const entrada = { label: ap.label, effects: [{ type: 'bonus', target: ap.fxTarget, value: 1, enabled: true }], conditionId: '', disabled: false,
    duration: { rounds: '1', remaining: 1, mode: 'turns' }, endRoll: { enabled: false, attackerUuid: atacante.uuid }, fxId: `fx${Math.random().toString(36).slice(2, 10)}`, source: atacante.name };
  const efeitos = [...alvo.system.appliedEffects, entrada];
  await alvo.update({ 'system.appliedEffects': efeitos });
  return M.aoAtualizarAtor(alvo, { system: { appliedEffects: efeitos } }, {}, 'gm');
}
const efeitoDe = (a, re) => a.system.appliedEffects.find((x) => re.test(x.label));

/* ------------------------------------------------------------------ */

console.log('1) A arma: os ataques que aceitam, a marca');
{
  const r = V.receitaDoItem(lia.items.get('aranha'));
  const opcoes = M.armasQueAceitam(lia, r);
  ok(opcoes.map((o) => o.item.id).join() === 'adaga,espada' && opcoes[1].acoes.join() === '0,1',
     'o veneno de ferimento: a Adaga e a Espada (os dois golpes), não a Clava nem o próprio frasco');
  ok(M.armasQueAceitam(lia, V.receitaDoItem(lia.items.get('bile'))).map((o) => o.item.id).join() === 'adaga,clava,espada', 'o de contato: as três');
  const com = M.acoesComMarca(copia(ESPADA.system.actions), r, 'abc');
  ok(com[0].appliesEffects.length === 1 && com[1].appliesEffects.length === 1 && !com[2].appliesEffects.length
     && com[0].appliesEffects[0].fxTarget === 'item:☠veneno|arma|abc' && com[0].appliesEffects[0].label === '☠ Veneno: Veneno de Aranha'
     && M.acoesSemMarca(com).every((a) => !a.appliesEffects.length) && M.acoesComMarca(com, r, 'abc')[0].appliesEffects.length === 1,
     'a marca vai nos golpes (não na Guarda), sem a receita (ela fica na arma); tirar e pôr de novo não duplica');
}

console.log('2) Aplicar na arma');
{
  const item = lia.items.get('aranha');
  rolagens.push(12, 5);
  const r = await M.aplicarNaArma(lia, item, { escolha: { armaId: 'adaga', doses: 2 } });
  await esperarTudo();
  const adaga = lia.items.get('adaga');
  const v = M.venenoDaArma(adaga);
  ok(r.aplicadas === 1 && r.perdidas === 1 && chamadas.at(-2).difficulty === 10 && chamadas.at(-2).attribute === 3 && chamadas.at(-2).improvement === 1,
     'duas doses: Agilidade 3 contra o manuseio 10, +1D com Lidar com Venenos — uma pegou, uma se perdeu');
  ok(v?.doses === 1 && v.receita.id === 'veneno de aranha' && v.desde === 1000 && adaga.system.enchantments.length === 1
     && adaga.system.enchantments[0].id === M.idDoEncantamento(v.id) && adaga.system.enchantments[0].label === '☠ Veneno de Aranha — 1 dose, até o fim da cena'
     && adaga.system.enchantments[0].durMode === 'scene' && adaga.system.enchantments[0].source === 'Lia',
     'a Adaga fica com 1 dose: um encantamento do sistema ("☠ Veneno de Aranha — 1 dose, até o fim da cena", de Lia)');
  ok(adaga.system.actions[0].appliesEffects.some(V.ehMarcaDeVeneno) && adaga.atualizacoes.at(-1).o.ligeiaVeneno && adaga.atualizacoes.at(-1).o.ligeiaAnimacoes,
     '…e a marca no golpe dela (gravado sem acordar os ganchos das animações)');
  ok(item.system.qty === 1 && mensagens.some((m) => /A dose se perdeu\./.test(texto(m.flavor)) && !/pele/.test(texto(m.flavor))) && sequencias.at(-1) === 'autoanimations.static.conditions.drop.02.green'
     && /Adaga está com 1 dose de Veneno de Aranha até o fim da cena/.test(texto(mensagens.at(-1).content)) && !emitidos.length,
     'as duas doses saem do frasco (sobra 1); o veneno escorre na arma (animação); o de ferimento perdido não expõe ninguém');
  rolagens.push(11, 11);
  const r2 = await M.aplicarNaArma(lia, item, { escolha: { armaId: 'adaga', doses: 3 } });
  ok(r2.aplicadas === 1 && M.venenoDaArma(adaga).doses === 2 && M.venenoDaArma(adaga).id === v.id && !lia.items.has('aranha') && rolagens.length === 1,
     'mais doses: o que o frasco tem (1) — a Adaga vai a 2 doses, o mesmo veneno; o frasco acaba e sai da ficha');
  rolagens.length = 0;
  const bile = lia.items.get('bile');
  ok(await M.aplicarNaArma(lia, bile, { escolha: { armaId: 'adaga', doses: 1 } }) === null && /já tem Veneno de Aranha/.test(avisos.at(-1)[1]),
     'um veneno por arma: a Adaga já tem o da aranha');
  rolagens.push(4);
  const r3 = await M.aplicarNaArma(lia, bile, { escolha: { armaId: 'clava', doses: 1 } });
  await esperarTudo();
  ok(r3.perdidas === 1 && !M.venenoDaArma(lia.items.get('clava')) && /tocou a pele/.test(mensagens.map((m) => texto(m.flavor)).join(' '))
     && chamadas.at(-1).difficulty === 14 && danos.at(-1)?.[0] === 'Lia' && M.estadoDoMesmo(lia, 'bile de verme purpura'),
     'o de contato perdido toca quem o manuseia: Lia rola Vigor contra a Bile (14), falha, e é envenenada');
  await M.anularVeneno(lia, M.estadoDoMesmo(lia, 'bile de verme purpura')[0]);
  ok(!Object.keys(M.estadosDe(lia)).length && !lia.system.appliedEffects.length && !lia.system.conditions.length, '(anular deixa Lia limpa)');
}

console.log('3) O golpe acerta: a marca, a dose, o veneno');
{
  const adaga = lia.items.get('adaga');
  const marca = adaga.system.actions[0].appliesEffects.find(V.ehMarcaDeVeneno);
  rolagens.push(6);
  const n = await acertar(gob, marca, lia);
  await esperarTudo();
  ok(n === 1 && !gob.system.appliedEffects.some((x) => V.lerMarca(x.effects?.[0]?.target)), 'a marca chegou ao Goblin e o Mestre a tirou');
  ok(M.venenoDaArma(adaga).doses === 1 && adaga.system.enchantments[0].label === '☠ Veneno de Aranha — 1 dose, até o fim da cena', 'o acerto gastou uma dose da Adaga');
  const est = efeitoDe(gob, /^☠ Veneno de Aranha — Vigor 10/);
  const e = M.estadosDe(gob)[est?.fxId];
  ok(chamadas.at(-1).difficulty === 10 && chamadas.at(-1).attribute === 1 && danos.at(-1)?.join() === 'Goblin,1' && est && est.duration.mode === 'permanent'
     && !est.endRoll.enabled && est.endRoll.attackerUuid === lia.uuid && est.fxAaConfig?.metaData?.chave === 'static.conditions.poison.01.darkgreen',
     'Vigor 1 contra 10 falhou: 1 de dano de veneno e o efeito "☠ Veneno de Aranha — Vigor 10 no fim do turno" (permanente, com o visual do veneno)');
  ok(e?.cd === 10 && e.falhas === 0 && e.receita.id === 'veneno de aranha' && !e.fxIds.length && e.fonte.nome === 'Lia', '…o que a mesa sabe dele (a dificuldade, as falhas)');
  const card = mensagens.at(-1);
  ok(/Sofre 1 de dano de veneno/.test(texto(card.flavor)) && /No fim de cada turno, Vigor contra 10/.test(texto(card.flavor))
     && /data-ligeia-veneno="fim-do-turno"/.test(card.flavor) && card.rolls.length === 1 && sequencias.includes('autoanimations.static.impact.poison.01.green'),
     'o cartão: a rolagem, o dano, o que vem depois e o botão; o veneno pegando no Goblin (animação)');
  rolagens.push(12);
  await acertar(gob, marca, lia);
  await esperarTudo();
  ok(!M.venenoDaArma(adaga) && !adaga.system.enchantments.length && !adaga.system.actions[0].appliesEffects.length
     && mensagens.some((m) => /O veneno de Adaga acabou/.test(texto(m.content))) && /Resistiu/.test(texto(mensagens.at(-1).flavor)),
     'a última dose: a Adaga fica limpa (sem encantamento nem marca); o Goblin resistiu a esta (Vigor 12)');
  ok(Object.keys(M.estadosDe(gob)).length === 1 && M.estadosDe(gob)[est.fxId].cd === 10, 'resistir à nova dose não muda o veneno que já age');
  ok(await acertar(gob, marca, lia) === 1 && (await esperarTudo(), true) && Object.keys(M.estadosDe(gob)).length === 1 && danos.length === 2,
     'um golpe com a marca velha (a arma já sem veneno): nada');
}

console.log('4) O fim do turno: as falhas, a trava');
{
  const est = efeitoDe(gob, /^☠ Veneno de Aranha/);
  const combate = { id: 'K1', started: true, combatant: null, previous: { combatantId: 'cg' },
    combatants: new Colecao([['cg', { id: 'cg', actor: gob }], ['cl', { id: 'cl', actor: lia }]]) };
  rolagens.push(4);
  ok(M.aoMudarTurno(combate, { turn: 1 }, {}, 'gm') === 1, 'acabou o turno do Goblin: o veneno dele rola');
  await esperarTudo();
  const lento = efeitoDe(gob, /: Lento$/);
  ok(lento?.conditionId === 'lento' && gob.system.conditions.includes('lento') && lento.icon === 'icons/svg/clockwork.svg'
     && lento.fxAaConfig?.metaData?.chave === 'static.conditions.snowflakes.02.blue' && M.estadosDe(gob)[est.fxId].falhas === 1
     && /1ª falha: fica lento\./.test(texto(mensagens.at(-1).flavor)),
     '1ª falha: "☠ Veneno de Aranha: Lento" (a condição, com o visual dela)');
  rolagens.push(3);
  await M.fimDoTurno(gob, est.fxId);
  rolagens.push(3);
  ok(await M.fimDoTurno(gob, est.fxId) === 'travado', '2ª e 3ª falhas');
  ok(['lento', 'imobilizado', 'paralisado'].every((c) => gob.system.conditions.includes(c)) && M.estadosDe(gob)[est.fxId].travado
     && efeitoDe(gob, /^☠ Veneno de Aranha — só sai com uma rolagem de Conjuração/) && /A partir daqui, o efeito só sai com/.test(texto(mensagens.at(-1).flavor))
     && !/data-ligeia-veneno/.test(mensagens.at(-1).flavor),
     'imobilizado e paralisado (os anteriores ficam); com a trava, o rótulo diz o que o tira, e o botão some');
  const antes = chamadas.length;
  ok(await M.fimDoTurno(gob, est.fxId) === 'travado' && chamadas.length === antes, 'travado: o Vigor não rola mais');
  // Quem acabou o turno, achado pelo token (sem o id do combatente); e só quando o turno ou a rodada mudam.
  lia.flags[MOD] = { ...(lia.flags[MOD] ?? {}), venenos: { velho: { receita: V.receitaDoVeneno(ARANHA), cd: 10, falhas: 0, fxIds: [] } } };
  const porToken = { id: 'K2', previous: { tokenId: 'tlia' }, combatants: new Colecao([['cl', { id: 'cl', tokenId: 'tlia', actor: lia }]]) };
  ok(M.aoMudarTurno(porToken, { round: 2 }, {}, 'gm') === 1 && M.aoMudarTurno(porToken, { name: 'x' }, {}, 'gm') === 0
     && (await esperarTudo(), !Object.keys(M.estadosDe(lia)).length) && chamadas.length === antes,
     'quem acabou o turno também pelo token; só quando o turno ou a rodada mudam; o veneno sem o efeito na ficha só é esquecido');
  gob.system.appliedEffects.push({ label: 'Teia', conditionId: 'imobilizado', fxId: 'teia', disabled: false });
  await M.anularVeneno(gob, est.fxId);
  ok(!Object.keys(M.estadosDe(gob)).length && gob.system.appliedEffects.length === 1 && gob.system.conditions.join() === 'imobilizado',
     'anular: o veneno e o que ele causou saem — a condição que outro efeito segura (a teia) fica');
  gob.system.appliedEffects = [];
  gob.system.conditions = [];
}

console.log('5) De imediato, nova dose, anular no Vigor, imunidade, RD');
{
  const r = V.receitaDoVeneno(PRESENTE);
  rolagens.push(5);
  ok(await M.entregarVeneno(ana, r, { origem: 'comida' }) === 'pegou' && chamadas.at(-1).improvement === 1 && chamadas.at(-1).difficulty === 13,
     'a comida: Vigor 3 contra 13, +1D com a Resistência Anã (desligada na ficha)');
  ok(gob.system.resources.hp.value === 11 && ana.system.resources.hp.value === 7 && efeitoDe(ana, /: Enfraquecido$/)?.conditionId === 'enfraquecido'
     && ana.system.conditions.includes('enfraquecido') && /De imediato, fica enfraquecido\./.test(texto(mensagens.at(-1).flavor)),
     'o Presente: 3 de dano e Enfraquecido de imediato');
  const id = M.estadoDoMesmo(ana, r.id)[0];
  rolagens.push(13);
  ok(await M.fimDoTurno(ana, id) === 'anulou' && !ana.system.appliedEffects.length && !ana.system.conditions.length && !M.estadosDe(ana)[id]
     && /Anulou o veneno/.test(texto(mensagens.at(-1).flavor)),
     'Vigor 13 contra 13 no fim do turno: anulou — o Enfraquecido sai junto');
  const aranha = V.receitaDoVeneno(ARANHA);
  rolagens.push(5);
  await M.entregarVeneno(ana, aranha, { origem: 'ferida' });
  const [id2] = M.estadoDoMesmo(ana, aranha.id);
  rolagens.push(9);
  ok(await M.entregarVeneno(ana, aranha, { origem: 'arma' }) === 'nova-dose' && M.estadosDe(ana)[id2].cd === 12 && chamadas.at(-1).difficulty === 10
     && efeitoDe(ana, /Vigor 12 no fim do turno/) && /a dificuldade do veneno sobe para 12/.test(texto(mensagens.at(-1).flavor)) && Object.keys(M.estadosDe(ana)).length === 1,
     'nova dose da aranha em quem já está envenenado: Vigor contra 10 falhou — mais dano e a dificuldade sobe para 12 (um veneno só)');
  rolagens.push(12);
  ok(await M.entregarVeneno(ana, aranha, { origem: 'arma' }) === 'resistiu' && chamadas.at(-1).difficulty === 12, 'a próxima dose rola contra 12 (12 passa)');
  // Tirar o efeito à mão (ou uma dissipação): o resto sai junto.
  rolagens.push(2);
  await M.fimDoTurno(ana, id2);
  ok(efeitoDe(ana, /: Lento$/), '(a 1ª falha deixou lento)');
  ana.system.appliedEffects = ana.system.appliedEffects.filter((x) => x.fxId !== id2);
  M.aoAtualizarAtor(ana, { system: { appliedEffects: ana.system.appliedEffects } }, {}, 'gm');
  await esperarTudo();
  ok(!ana.system.appliedEffects.length && !ana.system.conditions.includes('lento') && !Object.keys(M.estadosDe(ana)).length,
     'tirar "☠ Veneno de Aranha" da ficha (à mão, ou uma dissipação): o Lento sai e a mesa esquece o veneno');
  gob.system.imuneA = ['veneno'];
  const nRol = chamadas.length;
  ok(await M.entregarVeneno(gob, aranha) === 'imune' && chamadas.length === nRol && /imune a veneno/.test(texto(mensagens.at(-1).content)), 'imune a dano de veneno: nem rola');
  gob.system.imuneA = [];
  gob.system.imuneAoRotulo = 'veneno';
  ok(await M.entregarVeneno(gob, aranha) === 'imune', 'imune a "veneno" (a circunstância): também');
  gob.system.imuneAoRotulo = '';
  gob.system.rdVeneno = 2;
  rolagens.push(3);
  ok(await M.entregarVeneno(gob, aranha) === 'sem-dano' && !Object.keys(M.estadosDe(gob)).length && /não o feriu \(RD 2 contra veneno\)/.test(texto(mensagens.at(-1).flavor)),
     'RD contra veneno maior que o dano: falhou, mas o veneno não o feriu — sem efeito');
  gob.system.rdVeneno = 0;
  const bile = V.receitaDoVeneno(BILE);
  rolagens.push(3, 3);
  await M.entregarVeneno(gob, bile, { origem: 'frasco' });
  await M.fimDoTurno(gob, M.estadoDoMesmo(gob, bile.id)[0]);
  const acido = efeitoDe(gob, /: Dano contínuo de ácido$/);
  ok(acido?.conditionId === 'dano_continuo' && acido.tickDamage.amount === '1' && acido.tickDamage.type === 'acido' && sequencias.includes('autoanimations.static.liquid.splash.01.green'),
     'a Bile no frasco: o frasco quebra no Goblin; na 1ª falha, dano contínuo de ácido (1 por turno, o sistema aplica)');
  await M.anularVeneno(gob, M.estadoDoMesmo(gob, bile.id)[0]);
}

console.log('6) O fim da cena: o combate acaba, o relógio anda; o ✕ do encantamento');
{
  const espada = lia.items.get('espada');
  const r = V.receitaDoVeneno(ARANHA);
  await M.gravarVenenoNaArma(espada, { receita: r, doses: 2, instancia: 'e1', por: 'Lia' });
  ok(espada.system.actions[0].appliesEffects.length === 1 && espada.system.actions[1].appliesEffects.length === 1 && !espada.system.actions[2].appliesEffects.length,
     'a Espada envenenada: os dois golpes com a marca');
  ok(M.aoApagarCombate({ combatants: [{ actor: lia }, { actor: gob }] }, {}, 'gm') === 1, 'o combate acabou: a Espada de Lia');
  await esperarTudo();
  ok(!M.venenoDaArma(espada) && !espada.system.enchantments.length && espada.system.actions.every((a) => !(a.appliesEffects ?? []).length)
     && /O veneno de Espada Longa secou \(fim da cena\)/.test(texto(mensagens.at(-1).content)), '…secou: sem encantamento, sem marcas');
  await M.gravarVenenoNaArma(espada, { receita: r, doses: 1, instancia: 'e2', por: 'Lia' });
  ok(M.aoPassarOTempo(1000 + 3599, 3599) === 0, 'menos de uma hora no relógio do mundo: fica');
  ok(M.aoPassarOTempo(1000 + 3600, 1) === 1 && (await esperarTudo(), !M.venenoDaArma(espada)), 'uma hora: secou');
  await M.gravarVenenoNaArma(espada, { receita: r, doses: 1, instancia: 'e3', por: 'Lia' });
  espada.system.enchantments = [];
  ok(M.aoAtualizarItem(espada, { system: { enchantments: [] } }, {}, 'gm') === true && (await esperarTudo(), true)
     && !M.venenoDaArma(espada) && espada.system.actions.every((a) => !(a.appliesEffects ?? []).length),
     'o ✕ do encantamento na ficha da arma: a marca e a nota saem junto');
  ok(M.aoAtualizarItem(espada, { system: { enchantments: [] } }, { ligeiaVeneno: true }, 'gm') === false
     && M.aoAtualizarItem(espada, { system: { enchantments: [] } }, {}, 'bia') === false, '(as gravações do próprio veneno, e as de outro cliente, não)');
}

console.log('7) O botão, o socket, o clique na ficha');
{
  const r = V.receitaDoVeneno(ARANHA);
  rolagens.push(2);
  await M.entregarVeneno(gob, r, { origem: 'ferida' });
  const [id] = M.estadoDoMesmo(gob, r.id);
  game.user = bia;
  gob.isOwner = false;
  const btn = { dataset: { ligeiaVeneno: 'fim-do-turno', ator: gob.uuid, estado: id } };
  ok(await M.aoClicarNoBotao(btn) === null && /Só o Mestre/.test(avisos.at(-1)[1]), 'o botão: quem não controla o envenenado não rola');
  gob.isOwner = true;
  await M.aoClicarNoBotao(btn);
  const [canal, msg] = emitidos.at(-1);
  ok(canal === AM.CANAL && msg.tipo === 'veneno-fim-do-turno' && msg.para === 'gm' && msg.de === 'bia', '…quem controla pede ao Mestre, pelo socket');
  game.user = gm;
  rolagens.push(12);
  ok(M.receber({ ...msg, para: 'bia' }) === null && M.receber({ tipo: 'entrou', para: 'gm' }) === null, 'o socket: só o Mestre a quem foi mandado, e só os pedidos do veneno');
  await M.receber(msg);
  ok(!M.estadosDe(gob)[id] && /Anulou o veneno/.test(texto(mensagens.at(-1).flavor)), 'o Mestre rola: anulou');
  // O clique na ficha: "Aplicar na arma" passa pelo módulo antes do sistema.
  const frascoNovo = novoItem(lia, frasco(ARANHA, 1, 'aranha2'));
  let ouvinte = null;
  const el = { dataset: {}, addEventListener: (t, fn) => { ouvinte = fn; } };
  M.ligarNaFicha({ element: el, document: lia }, el, { ...globalThis, HTMLElement: Object });
  let parou = false;
  const linha = { dataset: { itemId: 'aranha2' } };
  const btnAcao = { dataset: { actionIndex: '0' }, closest: (s) => (s === '[data-action="itemRoll"]' ? btnAcao : s === '[data-item-id]' ? linha : null) };
  globalThis.foundry.applications.api.DialogV2 = { wait: async () => null };
  ouvinte({ target: btnAcao, preventDefault() {}, stopPropagation() { parou = true; } });
  ok(parou && frascoNovo.system.qty === 1, 'o clique em "Aplicar na arma" é do módulo (a caixa abre; desistir não gasta nada)');
  parou = false;
  btnAcao.dataset.actionIndex = '1';
  ouvinte({ target: btnAcao, preventDefault() {}, stopPropagation() { parou = true; } });
  ok(!parou, '"Na ferida" segue para o sistema (com a marca)');
}

console.log('8) As animações: escondido, desligadas');
{
  gob.tokenDoc.hidden = true;
  const f = M.tocarVeneno('pegou', gob.tokenDoc);
  ok(f?.join() === 'autoanimations.static.impact.poison.01.green' && tocadas.at(-1).efeitos[0].para?.join() === 'gm', 'o Goblin escondido: o veneno pegando, só para o Mestre');
  gob.tokenDoc.hidden = false;
  ajustes.animacoesAutomaticas = false;
  const n = tocadas.length;
  rolagens.push(2);
  await M.entregarVeneno(gob, V.receitaDoVeneno(PRESENTE), { origem: 'comida' });
  const [id] = M.estadoDoMesmo(gob, 'presente das profundezas');
  ok(tocadas.length === n && !efeitoDe(gob, /^☠ Presente das Profundezas —/).fxAaConfig && !efeitoDe(gob, /: Enfraquecido$/).fxAaConfig,
     'com as animações automáticas desligadas: nada toca, e os efeitos ficam sem visual');
  ajustes.animacoesAutomaticas = true;
  await M.anularVeneno(gob, id);
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
