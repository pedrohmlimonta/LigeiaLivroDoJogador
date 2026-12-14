// Testes da ROLAGEM DE CONJURAÇÃO (pedido de 14/12, 20:32): node tests/conjuracao.test.mjs
// (após python3 scripts/generate.py). Sessão 11: "Para conjurar uma magia você deve rolar Conjuração
// contra um alvo 10 ou oposta a uma rolagem específica dos alvos (descrita na magia)". Confere o
// compêndio (toda magia rola: contra a defesa dos alvos, contra a CD do texto ou contra 10), os
// itens mágicos, a Criação de Magias (o que ela cria e o que ela encadeia), o Encantamento (a magia
// guardada num item) e a migração das fichas.
import fs from 'fs';

class ApplicationV2 { constructor(o = {}) { this.options = o; } }
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const pack = (p) => fs.readdirSync(`${raiz}/packs-source/${p}`).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`${raiz}/packs-source/${p}/${f}`, 'utf8')));
const MAGIAS = pack('magias');
const copia = (x) => JSON.parse(JSON.stringify(x));
const doc = (lista, nome) => {
  const d = lista.find((x) => x.name === nome);
  if (!d) throw new Error(nome);
  return copia(d);
};
const comoDoc = (raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
  toObject() { return copia({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} }); } });
globalThis.game = { packs: new Map([[`${MOD}.magias`, { getDocuments: async () => MAGIAS.map(comoDoc) }]]), items: [] };

const cls = await import(new URL('../esmodules/classes.mjs', import.meta.url).href);
const sf = await import(new URL('../esmodules/spellforge.mjs', import.meta.url).href);
const enc = await import(new URL('../esmodules/encantamento.mjs', import.meta.url).href);
const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);
const { lerRef } = await import(new URL('../esmodules/referencias.mjs', import.meta.url).href);

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const contra10 = (a) => !!a && a.vsDifficulty === true && !a.canRoll && String(a.fixedDifficulty) === '10'
  && a.difficultyAttr === 'nenhum' && a.rollAttr === 'conjuracao';
const semRolagem = (a) => !a.canRoll && !a.vsDifficulty;

console.log('1) O compêndio: toda magia se conjura com uma rolagem');
const usadas = MAGIAS.flatMap((m) => m.system.actions.filter((a) => !/^↳/.test(a.label)).map((a) => [m.name, a]));
const faltam = usadas.filter(([, a]) => semRolagem(a)).map(([n, a]) => `${n}: ${a.label}`);
ok(!faltam.length, `as ${usadas.length} ações que se usam rolam — contra a defesa, contra a CD do texto ou contra 10${faltam.length ? `: ${faltam.join('; ')}` : ''}`);
const dez = usadas.filter(([, a]) => contra10(a));
const opostas = usadas.filter(([, a]) => a.canRoll);
ok(dez.length >= 40 && opostas.length >= 40, `${dez.length} contra 10 (não rolam contra os alvos) e ${opostas.length} opostas a uma rolagem dos alvos`);
ok(opostas.every(([, a]) => !a.vsDifficulty || String(a.damage ?? '').trim()),
   'a que rola contra a defesa dos alvos não ganha a CD 10 junto (a rolagem oposta é a da conjuração) — só o arremesso da Criar tem as duas');
const juntas = MAGIAS.flatMap((m) => m.system.actions.filter((a) => /^↳/.test(a.label)).map((a) => [m.name, a]));
ok(juntas.length >= 3 && juntas.every(([, a]) => semRolagem(a) || a.canRoll),
   `o que vem junto da conjuração (${juntas.length} ações "↳") não rola a CD de novo`);
const missil = doc(MAGIAS, 'Míssil Mágico').system.actions[0];
ok(contra10(missil) && /acerta automaticamente/.test(missil.label) && !missil.scalingDamage,
   'Míssil Mágico: acerta sozinho (sem a defesa do alvo), mas a conjuração rola contra 10 — sem passar, não sai');
for (const nome of ['Armadura Arcana', 'Luz', 'Invisibilidade', 'Escudo Arcano']) {
  ok(doc(MAGIAS, nome).system.actions.every((a) => /^↳/.test(a.label) || contra10(a)), `${nome}: Conjuração contra 10`);
}
const esfera = doc(MAGIAS, 'Esfera Ígnea').system.actions[0];
ok(esfera.canRoll && !esfera.vsDifficulty && esfera.rollAttr === 'conjuracao', 'Esfera Ígnea: oposta à defesa dos alvos, sem a CD 10 junto');
const tp = doc(MAGIAS, 'Teletransporte').system.actions;
ok(contra10(tp[0]) && contra10(tp[1]) && tp[2].canRoll && !tp[2].vsDifficulty && tp[2].defenseAttr === 'vigor',
   'Teletransporte: em você e no voluntário, contra 10; no involuntário, contra o Vigor dele (a rolagem oposta)');
const curar = doc(MAGIAS, 'Curar').system.actions[0];
ok(curar.vsDifficulty && String(curar.fixedDifficulty) === '10' && curar.scalingHeal, 'Curar: a CD que o texto já descrevia (contra 10, a cura escala acima dela)');
ok(doc(MAGIAS, 'Reviver').system.actions.every((a) => contra10(a)) && doc(MAGIAS, 'Viagem Temporal').system.actions.every((a) => contra10(a)),
   'as que não gastam a ação da rodada mas gastam a mana (Reviver, Viagem Temporal) também rolam');

console.log('2) O critério (classes.mjs): quem conjura, quem vem junto');
const A = (extra) => ({ label: 'Magia', canRoll: false, vsDifficulty: false, costMp: '1', actionCost: 'standard', ...extra });
let acoes = [
  A({}),                                                       // conjura: 1 PM
  A({ canRoll: true, defenseAttr: 'esquiva' }),                // já rola contra a defesa
  A({ label: '↳ Magia: o que vem junto', costMp: '0', actionCost: 'none' }),
  A({ label: 'Remoldar a água em outra forma (seu movimento, sem PM)', costMp: '0', actionCost: 'movement' }),
  A({ label: 'Cópia sem custo', costMp: '0', actionCost: 'none' }),
  A({ label: 'Do item lendário (sem mana)', costMp: '0', actionCost: 'standard' }),
  A({ label: 'Disparada por outra', costMp: '0', actionCost: 'simple' }),
  A({ vsDifficulty: true, fixedDifficulty: '12' }),           // a CD do texto fica
];
const n = cls.conjuracaoContra10(acoes, new Set([6]));
ok(n === 2 && contra10(acoes[0]) && contra10(acoes[5]), 'a ação com a mana da magia e a do item lendário (sem mana, com a ação de conjurar) rolam contra 10');
ok(acoes[1].canRoll && !acoes[1].vsDifficulty && semRolagem(acoes[2]) && semRolagem(acoes[3]) && semRolagem(acoes[4]) && semRolagem(acoes[6])
   && String(acoes[7].fixedDifficulty) === '12',
   'ficam como estão: a oposta, o "↳", o Remoldar (movimento, sem PM), a cópia sem custo, a disparada por outra e a CD do texto');
ok(cls.conjuracaoContra10(acoes, new Set([6])) === 0, 'de novo, nada muda');

console.log('3) A Criação de Magias');
const base = (nome) => comoDoc(MAGIAS.find((m) => m.name === nome));
const M = sf.METAMAGIAS;
const MG = (w, nome) => M[w].find((m) => m.name === nome);
const cria = (b, tier, palavras, metas = [], escolhas = [], extra = {}) => {
  const st = { base: b, tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
  palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
  return sf.construirMagia(st, { animar: false });
};
const pecs = (nome, re) => sf.parsePeculiaridades(base(nome)).filter((p) => re.test(p.texto));
const alvo = (d, elo) => d.system.actions[lerRef(elo.ref).indice];
let d = await cria(base('Armadura Arcana'), 'Menor', ['forjuri']);
ok(contra10(d.system.actions[0]), 'a magia criada de uma base contra 10 continua contra 10');
const pec = sf.parsePeculiaridades(base('Armadura Arcana')).find((p) => p.mod);
d = await cria(base('Armadura Arcana'), 'Menor', ['forjuri'], [], [], { pecs: pec ? [pec] : [] });
ok(pec && contra10(d.system.actions[0]) && Number(d.system.actions[0].rollBonus) === pec.mod,
   `o bônus das peculiaridades entra na rolagem contra 10 (${pec?.texto ?? '—'}: ${pec?.mod})`);
// Uma base de mundo de antes (sem rolagem nenhuma): conjura contra 10 desde o começo, e a
// cópia da Múltipla nasce dela com a mesma rolagem.
const velha = (nome) => {
  const raw = copia(MAGIAS.find((m) => m.name === nome));
  for (const a of raw.system.actions) { if (!a.canRoll) { a.vsDifficulty = false; a.fixedDifficulty = '8'; } }
  return comoDoc(raw);
};
d = await cria(velha('Míssil Mágico'), 'Intermediária', ['energio', 'pluribus'], [MG('pluribus', 'Magia Múltipla')]);
let cop = d.system.actions.find((a) => /Magia Múltipla/.test(a.label));
let elo = d.system.actions[0].chainActions.find((e) => alvo(d, e) === cop);
ok(contra10(d.system.actions[0]) && cop && contra10(cop) && cop.costMp === '0' && elo?.when === 'always',
   'Míssil Mágico de antes (sem rolagem) + Magia Múltipla: a original e a cópia rolam contra 10 (cada uma a sua, como as do Curar)');
d = await cria(base('Míssil Mágico'), 'Intermediária', ['energio', 'exitium'], [MG('exitium', 'Magia Potencializada')]);
elo = d.system.actions[0].chainActions.find((e) => alvo(d, e)?.damageType === 'final');
ok(contra10(d.system.actions[0]) && elo?.when === 'always' && alvo(d, elo).targetMode === 'self',
   'Míssil Mágico + Potencializada: o dano em você vem "ao conjurá-la", passe ou não da CD');
d = await cria(base('Escudo Arcano'), 'Intermediária', ['forjuri', 'ignis'], [MG('ignis', 'Magia Ardente')]);
const ataque = d.system.actions.find((a) => /Efeito de Magia Ardente/.test(a.label));
elo = d.system.actions[0].chainActions.find((e) => alvo(d, e) === ataque);
ok(ataque?.canRoll && ataque.defenseAttr === 'esquiva' && elo?.when === 'hit',
   'Escudo Arcano + Magia Ardente: o ataque da metamagia só sai se a conjuração passar da CD 10 ("se acertar")');
d = await cria(base('Míssil Mágico'), 'Intermediária', ['energio', 'carmo'], [MG('carmo', 'Magia Atordoante')]);
const atordoa = d.system.actions.find((a) => /Efeito de Magia Atordoante/.test(a.label));
elo = d.system.actions[0].chainActions.find((e) => alvo(d, e) === atordoa);
ok(contra10(d.system.actions[0]) && atordoa?.canRoll && elo?.when === 'hit',
   'Míssil Mágico + Atordoante: o míssil não dá defesa, então a condição ganha o ataque dela (Conjuração vs Esquiva) — depois de a conjuração passar');
d = await cria(base('Armadura Arcana'), 'Intermediária', ['forjuri', 'kreo'], [MG('kreo', 'Magia Material')]);
const teste = d.system.actions.find((a) => /Magia Material/.test(a.label) && a.vsDifficulty);
elo = d.system.actions[0].chainActions.find((e) => alvo(d, e) === teste);
ok(teste && elo?.when === 'hit', 'Armadura Arcana + Material: o objeto só é criado se a conjuração passar');
d = await cria(base('Esfera Ígnea'), 'Intermediária', ['ignis', 'kreo'], [MG('kreo', 'Magia Material')]);
const testeAtk = d.system.actions.find((a) => /Magia Material/.test(a.label) && a.vsDifficulty && a.targetMode === 'self');
elo = d.system.actions[0].chainActions.find((e) => alvo(d, e) === testeAtk);
ok(d.system.actions[0].canRoll && elo?.when === 'always', '…num ataque, o objeto vem acertando ou não (a rolagem é contra a defesa, como antes)');
const agua = pecs('Controlar a Água', /nova forma usando seu movimento/);
if (agua.length) {
  d = await cria(base('Controlar a Água'), 'Intermediária', ['devena', 'devena'], [], [], { pecs: agua });
  const rem = d.system.actions.find((a) => /^Remoldar /.test(a.label));
  ok(rem && semRolagem(rem) && rem.actionCost === 'movement' && rem.costMp === '0'
     && d.system.actions.filter((a) => !/^↳|^Remoldar /.test(a.label) && a.actionCost !== 'none').every((a) => a.canRoll || a.vsDifficulty),
     'Controlar a Água: remoldar com o movimento (sem PM) não é uma conjuração e não rola; as que conjuram rolam');
} else {
  ok(false, 'Controlar a Água: a peculiaridade de remoldar não foi encontrada');
}
// Conjurada como reação de DEFESA: a Conjuração contra o ataque é a rolagem oposta — sem a CD 10.
const ACEL = MG('saeculorum', 'Magia Acelerada');
d = await cria(base('Armadura Arcana'), 'Intermediária', ['forjuri', 'saeculorum'], [ACEL], [], { reacao: true, reacaoModo: 'defesa' });
ok(d.system.actions[0].isDefense && d.system.actions[0].canRoll && !d.system.actions[0].vsDifficulty,
   'como reação de defesa: Conjuração contra o ataque (a rolagem oposta), sem a CD 10');
d = await cria(base('Armadura Arcana'), 'Intermediária', ['forjuri', 'saeculorum'], [ACEL], [], { reacao: true, reacaoModo: 'ativavel' });
ok(d.system.actions[0].isReaction && contra10(d.system.actions[0]), 'como reação ativável (antes da defesa): contra 10, como conjurada no turno');

console.log('4) O Encantamento: a magia guardada num item');
const equip = pack('equipamentos');
const varinha = () => doc(equip, 'Varinha');
const receita = (it) => it.flags[MOD].encantamentos.at(-1);
const antiga = doc(MAGIAS, 'Armadura Arcana');
for (const a of antiga.system.actions) a.vsDifficulty = false;
let item = enc.construirItemConjurador(varinha(), { magia: antiga });
let vinc = enc.dadosDaMagiaDoItem({ id: 'v1', name: item.name }, receita(item));
ok(vinc.system.actions.every((a) => /^↳/.test(a.label) || contra10(a)), 'guardada antes da 0.26.0 (sem rolagem): a vinculada conjura contra 10');
item = enc.construirItemConjurador(varinha(), { magia: antiga, lendario: true });
vinc = enc.dadosDaMagiaDoItem({ id: 'v2', name: item.name }, receita(item));
ok(vinc.system.actions.every((a) => /^↳/.test(a.label) || (contra10(a) && a.costMp === '0')), 'no item lendário: sem mana, mas a conjuração rola contra 10');
const descr = doc(MAGIAS, 'Imagem Ilusória');
descr.system.actions = [];
item = enc.construirItemConjurador(varinha(), { magia: descr });
vinc = enc.dadosDaMagiaDoItem({ id: 'v3', name: item.name }, receita(item));
ok(vinc.system.actions.length === 1 && contra10(vinc.system.actions[0]) && /\(Conjuração vs 10\)$/.test(vinc.system.actions[0].label),
   'magia só descritiva: a ação "Conjurar" que ela ganha rola contra 10');

console.log('5) As fichas de antes: a migração ao abrir o mundo');
const antes = (nome) => {
  const raw = doc(MAGIAS, nome);
  for (const a of raw.system.actions) if (!a.canRoll) { a.vsDifficulty = false; a.fixedDifficulty = '8'; }
  return raw;
};
let upd = mig.acertarConjuracao(antes('Míssil Mágico'));
ok(upd && contra10(upd['system.actions'][0]) && upd[`flags.${MOD}.conjuracao`] === mig.VERSAO_CONJURACAO && mig.VERSAO_CONJURACAO === '0.26.0',
   'o Míssil Mágico de antes passa a rolar contra 10 (com a marca da 0.26.0)');
const tpVelho = antes('Teletransporte');
upd = mig.acertarConjuracao(tpVelho);
ok(upd && contra10(upd['system.actions'][0]) && contra10(upd['system.actions'][1]) && upd['system.actions'][2].canRoll && !upd['system.actions'][2].vsDifficulty,
   'o Teletransporte de antes: em você e no voluntário, contra 10; o involuntário segue contra o Vigor');
ok(mig.acertarConjuracao({ ...antes('Míssil Mágico'), flags: { [MOD]: { conjuracao: '0.26.0' } } }) === null, 'uma vez só por magia (quem tirar a CD depois não a vê voltar)');
ok(mig.acertarConjuracao(doc(MAGIAS, 'Míssil Mágico')) === null && mig.acertarConjuracao(doc(MAGIAS, 'Esfera Ígnea')) === null,
   'a que já rola (a do compêndio novo, a de ataque) não muda');
ok(mig.acertarConjuracao({ ...antes('Míssil Mágico'), type: 'habilidade' }) === null, 'só magias');
// A criada na oficina: o que ela dispara sozinha (pela referência) não rola de novo.
const criada = {
  _id: 'abcdefghijklmnop', name: 'Bênção Criada', type: 'magia', flags: { [MOD]: { receita: {} } },
  system: { actions: [
    { label: 'Bênção Criada (toque)', canRoll: false, vsDifficulty: false, costMp: '2', actionCost: 'standard',
      chainActions: [{ ref: 'action|abcdefghijklmnop|1|Bênção Criada', when: 'always', targets: 'same', enabled: true }] },
    { label: 'Bênção Criada: o efeito em você', canRoll: false, vsDifficulty: false, costMp: '0', actionCost: 'standard' },
  ] },
};
upd = mig.acertarConjuracao(criada);
ok(upd && contra10(upd['system.actions'][0]) && semRolagem(upd['system.actions'][1]),
   'a da oficina: a ação que conjura rola; a que ela dispara em cadeia, não');
// O Mestre ativo, ao abrir o mundo: só as magias do módulo.
const naFicha = (raw, extra = {}) => ({ ...raw, ...extra, updates: [], toObject() { return copia(raw); }, async update(u) { this.updates.push(u); } });
const doComp = naFicha(antes('Luz'), { _stats: { compendiumSource: `Compendium.${MOD}.magias.Item.${doc(MAGIAS, 'Luz')._id}` } });
const daOficina = naFicha({ ...antes('Armadura Arcana'), name: 'Armadura Arcana Maior', flags: { [MOD]: { receita: {} } } });
const caseira = naFicha({ ...antes('Luz'), name: 'Luz da Casa' });
const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [caseira], actors: [{ items: [doComp, daOficina] }],
  packs: [{ metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.magias`,
    getIndex: async () => MAGIAS.map((x) => ({ name: x.name, type: x.type })) }] };
const nMig = await mig.migrarMundo(mundo);
ok(nMig === 2 && doComp.updates[0]?.['system.actions'].every((a) => contra10(a)) && daOficina.updates[0]?.['system.actions'].every((a) => contra10(a))
   && !caseira.updates.length,
   'ao abrir o mundo, o Mestre acerta as magias do módulo (do compêndio, da oficina) — a caseira, com outro nome, não é tocada');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
