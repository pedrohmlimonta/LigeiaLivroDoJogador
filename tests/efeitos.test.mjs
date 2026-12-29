// Testes do sistema de 29/11 no Livro do Jogador: node tests/efeitos.test.mjs
// (depois de python3 scripts/generate.py).
//   - a CLASSE dos efeitos (positivo × negativo, mágico × natural), que é o
//     que as dissipações leem;
//   - as dissipações: Cancelar Magia (mágicos), Restaurar (negativos), o
//     Rompimento (positivos), Cuidados Médicos, a Poção de Restauração;
//   - os efeitos condicionais e a ativação automática;
//   - aplicar só os efeitos escolhidos (a caixa de escolha);
//   - ações e turnos a mais;
//   - a transformação (Forma Animal, Transmutar Criatura, Magia Metamórfica).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

// ApplicationV2 de teste: guarda os ouvintes da janela por seletor.
const ouvintes = new Map();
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
  async render() {
    ouvintes.clear();
    const conteudo = { filho: null, replaceChildren(x) { this.filho = x; },
      querySelectorAll(sel) { return [{ addEventListener(ev, fn) { ouvintes.set(`${sel}|${ev}`, fn); } }]; } };
    this.#element = conteudo;
    this._replaceHTML(await this._renderHTML(), conteudo);
    this.#state = 2;
    return this;
  }
  async close() { this.#state = -1; }
}
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const src = path.join(raiz, 'packs-source');
const pack = (p) => fs.readdirSync(path.join(src, p)).map((f) => JSON.parse(fs.readFileSync(path.join(src, p, f), 'utf8')));
const PACKS = Object.fromEntries(fs.readdirSync(src).map((p) => [p, pack(p)]));
const doc = (p, nome) => {
  const d = PACKS[p].find((x) => x.name === nome);
  if (!d) throw new Error(`${p}/${nome}`);
  return d;
};
const acao = (d, re) => d.system.actions.find((a) => re.test(a.label));
// Os efeitos que cada ação aplica, com os vinculados no degrau 0 (vinculos.mjs) de volta à parte.
const { desvincularEfeitos } = await import(new URL('../esmodules/vinculos.mjs', import.meta.url).href);
const todos = (aps) => desvincularEfeitos(aps ?? []);
const aplica = (d) => d.system.actions.flatMap((a) => todos(a.appliesEffects));

const comoDoc = (raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
  toObject() { return JSON.parse(JSON.stringify({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} })); } });
const magias = PACKS.magias.map(comoDoc);
// Fichas do mundo para o cardápio de formas.
const lobo = { uuid: 'Actor.lobo0000000000', id: 'lobo0000000000', name: 'Lobo', isOwner: true, getFlag: () => undefined };
const urso = { uuid: 'Actor.urso0000000000', id: 'urso0000000000', name: 'Urso', isOwner: true, getFlag: () => undefined };
globalThis.game = { packs: new Map([[`${MOD}.magias`, { getDocuments: async () => magias }]]), items: [], actors: [lobo, urso], users: null };

const cls = await import(new URL('../esmodules/classes.mjs', import.meta.url).href);
const sf = await import(new URL('../esmodules/spellforge.mjs', import.meta.url).href);
const enc = await import(new URL('../esmodules/encantamento.mjs', import.meta.url).href);
const { lerRef } = await import(new URL('../esmodules/referencias.mjs', import.meta.url).href);

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };

// A circunstância como o sistema a lê (helpers/effects.mjs → conditionMet):
// recurso em valor ou % do máximo; item ligado pelo TRECHO do nome, sem
// acento nem caixa. Repetida aqui para conferir o que o compêndio pede.
const normalizeKey = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
const compara = (a, op, b) => ({ lte: a <= b, lt: a < b, eq: a === b, gte: a >= b, gt: a > b, ne: a !== b })[op];
const valorDe = (v, ficha) => Number(String(v).replace('@nivel', String(ficha.nivel ?? 1)));
function cumpre(c, ficha) {
  if (!c?.enabled) return true;
  if (c.kind === 'resource') {
    const { valor, max } = ficha[c.target];
    return c.percent ? compara(Math.round((valor / max) * 100), c.op, valorDe(c.value, ficha)) : compara(valor, c.op, valorDe(c.value, ficha));
  }
  if (c.kind === 'itemActive') return ficha.itens.some((i) => i.ativo && normalizeKey(i.nome).includes(normalizeKey(c.target)));
  return true;
}

console.log('1) A classe de um efeito (classes.mjs — o mesmo critério do gerador)');
const ap = (fxType, fxTarget, fxValue = '0', extra = {}) => ({ fxType, fxTarget, fxValue, ...extra });
ok(cls.polaridadeAplicavel(ap('condition', 'cego')) === 'negative' && cls.polaridadeAplicavel(ap('condition', 'invisivel')) === 'positive',
   'condição: Cego atrapalha (negativo), Invisível ajuda (positivo)');
ok(cls.polaridadeAplicavel(ap('bonus', 'all', '-2')) === 'negative' && cls.polaridadeAplicavel(ap('bonus', 'esquiva', 'ceil(@nivel/2)')) === 'positive',
   'bônus pelo sinal do valor (−2 negativo; fórmula positiva, positivo)');
ok(cls.polaridadeAplicavel(ap('bonus', 'all', '0', { tickAmount: '1' })) === 'negative'
   && cls.polaridadeAplicavel(ap('bonus', 'all', '0', { tickHealAmount: '1' })) === 'positive'
   && cls.polaridadeAplicavel(ap('regen', 'mp', '1')) === 'positive',
   'dano contínuo é negativo; regeneração (a de antes e a do sistema, de 29/12) é positiva');
ok(cls.polaridadeAplicavel(ap('action', 'acao:turno', '1')) === 'positive' && cls.polaridadeAplicavel(ap('action', 'acao:standard', '-1')) === 'negative',
   'ação a mais é positiva; ação a menos, negativa');
ok(cls.polaridadeAplicavel(ap('bonus', 'all', '0', { resist: true })) === 'negative'
   && cls.polaridadeAplicavel(ap('bonus', 'all', '0'), { canRoll: true, targetMode: 'target' }) === 'negative'
   && cls.polaridadeAplicavel(ap('bonus', 'all', '0'), { canRoll: false, targetMode: 'self' }) === 'positive',
   'lembrete (valor 0): resistido ou contra a defesa de alguém, negativo; em você, positivo');
let sys = { actions: [{ appliesEffects: [ap('condition', 'cego'), ap('bonus', 'all', '1', { fxPolarity: 'negative', fxNature: 'natural' })],
  removesEffects: [{ mode: 'all', value: '', count: '', enabled: true }] }], effects: [{ type: 'rd', target: 'all', value: '2' }] };
cls.classificarItem(sys, 'magical');
const [c1, c2] = sys.actions[0].appliesEffects;
ok(c1.fxPolarity === 'negative' && c1.fxNature === 'magical' && c2.fxPolarity === 'negative' && c2.fxNature === 'natural',
   'classificarItem: decide só o vazio — o que já veio escrito fica');
ok(sys.actions[0].applyAllEffects === true && sys.actions[0].transformRounds === '0' && sys.actions[0].transformKeepHp === false
   && Array.isArray(sys.actions[0].transforms), '…e completa os campos novos da ação (aplicar todos, transformação)');
ok(JSON.stringify(sys.actions[0].removesEffects[0]) === JSON.stringify({ mode: 'all', value: '', count: '', enabled: true, polarity: 'any', nature: 'any', ask: false })
   && sys.effects[0].polarity === 'positive' && sys.effects[0].nature === 'magical',
   '…das regras de anular (sem filtro de classe, sem perguntar) e dos efeitos do item');
ok(JSON.stringify(cls.regraDeAnular({ mode: 'all', polarity: 'negative', ask: true, count: 1 }))
   === JSON.stringify({ mode: 'all', value: '', count: '1', polarity: 'negative', nature: 'any', ask: true, enabled: true }),
   'regraDeAnular: no formato do sistema');

console.log('2) Compêndio: todo efeito classificado, e com o critério de sempre');
let semClasse = [], magiaNatural = [], condErrada = [], totalFx = 0;
const percorrer = (onde, tipo, s) => {
  for (const a of s.actions ?? []) {
    for (const e of todos(a.appliesEffects)) {
      totalFx++;
      if (!['magical', 'natural'].includes(e.fxNature) || (!['positive', 'negative'].includes(e.fxPolarity) && e.fxType !== 'areaFilter')) semClasse.push(`${onde}: ${e.label}`);
      if (tipo === 'magia' && e.fxNature !== 'magical') magiaNatural.push(`${onde}: ${e.label}`);
      // A condição boa posta à força ("Vigor anula": a Forma Etérea num alvo involuntário) é negativa.
      if (e.fxType === 'condition' && e.fxPolarity !== (cls.COND_POSITIVAS.has(e.fxTarget) && !e.resist ? 'positive' : 'negative')) condErrada.push(`${onde}: ${e.label}`);
    }
  }
  for (const e of s.effects ?? []) {
    totalFx++;
    if (!['magical', 'natural'].includes(e.nature) || (!['positive', 'negative'].includes(e.polarity) && !['areaFilter', 'info'].includes(e.type))) semClasse.push(`${onde}: ${e.label}`);
  }
};
for (const [p, docs] of Object.entries(PACKS)) for (const d of docs) percorrer(`${p}/${d.name}`, d.type, d.system);
ok(totalFx > 1400 && !semClasse.length, `${totalFx} efeitos, todos com polaridade e natureza${semClasse.length ? ` (faltam: ${semClasse.slice(0, 4).join('; ')})` : ''}`);
ok(!magiaNatural.length, `o que uma magia aplica é mágico${magiaNatural.length ? ` (${magiaNatural.slice(0, 4).join('; ')})` : ''}`);
ok(!condErrada.length, `condição ruim é negativa; Invisível, Oculto, Intangível e as coberturas, positivas — menos postas à força (Vigor anula)${condErrada.length ? ` (${condErrada.slice(0, 4).join('; ')})` : ''}`);
let difs = 0;
for (const docs of Object.values(PACKS)) {
  for (const d of docs) {
    const copia = JSON.parse(JSON.stringify(d.system));
    for (const a of copia.actions ?? []) for (const e of a.appliesEffects ?? []) e.fxPolarity = '';
    for (const e of copia.effects ?? []) e.polarity = '';
    cls.classificarItem(copia, 'magical');
    (d.system.actions ?? []).forEach((a, i) => (a.appliesEffects ?? []).forEach((e, j) => { if (copia.actions[i].appliesEffects[j].fxPolarity !== e.fxPolarity) difs++; }));
    (d.system.effects ?? []).forEach((e, j) => { if (copia.effects[j].polarity !== e.polarity) difs++; });
  }
}
ok(difs === 0, `gerador (Python) e classes.mjs dão a mesma polaridade a todos (${difs} diferença(s))`);
const macula = doc('habilidades', 'Marca da Mácula');
ok(acao(macula, /\(A\)/).appliesEffects.every((e) => e.fxNature === 'magical') && acao(macula, /^Marca da Mácula —/).appliesEffects.every((e) => e.fxNature === 'natural')
   && aplica(doc('habilidades', 'Fúria')).every((e) => e.fxNature === 'natural') && aplica(doc('habilidades', 'Forma Animal')).every((e) => e.fxNature === 'magical'),
   'natureza: a Marca da Mácula (A) "até uma magia cancelar" é mágica (a Básica, natural); a Fúria, natural; a Forma Animal (PM), mágica');

console.log('3) Dissipação: o que cada ação anula');
const anula = (a) => (a?.removesEffects ?? []).map((r) => `${r.mode}:${r.value}|${r.polarity}|${r.nature}|${r.ask ? 'pergunta' : 'direto'}|${r.count}`);
let cm = doc('magias', 'Cancelar Magia');
ok(cm.system.actions.length === 3 && cm.system.actions.slice(0, 2).every((a) => anula(a).join() === 'all:|any|magical|pergunta|')
   && cm.system.actions[0].canRoll && cm.system.actions[0].defenseAttr === 'conjuracao' && !cm.system.actions[1].canRoll,
   'Cancelar Magia: os efeitos MÁGICOS do alvo, à escolha (Conjuração vs Conjuração; num aliado, sem rolagem)');
{
  // Sistema de 07/12: a terceira ação é ANTI-MAGIA — a área desfaz as áreas de magia cujo centro ela cobre.
  const zona = cm.system.actions[2];
  ok(zona.isAntiMagic === true && zona.targetMode === 'area' && zona.area === '1.5' && zona.range === '5*@nivel' && !zona.persistArea,
     'Cancelar Magia numa área de magia: anti-magia passageira (só desfaz, não fica barrando magia ali)');
}
ok(anula(doc('magias', 'Restaurar').system.actions[0]).join() === 'all:|negative|any|pergunta|',
   'Restaurar: os efeitos NEGATIVOS dos aliados na área, à escolha');
const cons = doc('magias', 'Consagrar');
ok(anula(cons.system.actions[1]).join() === 'condition:dominado|any|any|direto|,condition:enfeiticado|any|any|direto|,condition:abalado|any|any|direto|'
   && cons.system.actions[0].chainActions[0]?.ref.endsWith('|1|Consagrar') && cons.system.actions[1].areaFilter === 'allies',
   'Consagrar: fere os inimigos e, em cadeia, você e os aliados cancelam Controlado, Enfeitiçado e Abalado');
const med = doc('habilidades', 'Medicina').system.actions.filter((a) => /Cuidados médicos/.test(a.label));
ok(med.length === 2 && med.every((a) => anula(a).join() === 'label:cuidados médicos|negative|any|pergunta|'),
   'Medicina (B e A): encerra o que "Cuidados Médicos anula" (negativos, à escolha)');
ok(['Kit de Primeiros Socorros', 'Remédio'].every((n) => anula(doc('equipamentos', n).system.actions[0]).join() === 'label:cuidados médicos|negative|any|pergunta|'),
   'Kit de Primeiros Socorros e Remédio: o mesmo, como cuidados médicos');
const romp = PACKS['itens-magicos'].find((d) => /de Rompimento/.test(d.name));
const rompAtk = romp && acao(romp, /^✦ .*Rompimento/);
ok(rompAtk && anula(rompAtk).join() === 'all:|positive|any|direto|' && !anula(acao(romp, /^Ataque/)).length,
   `${romp?.name}: a versão ✦ do ataque cancela os efeitos POSITIVOS do alvo (o ataque comum, não)`);
const restau = PACKS['itens-magicos'].find((d) => /^Poção de Restauração/.test(d.name));
ok(restau && anula(restau.system.actions[0]).join() === 'all:|negative|any|pergunta|1',
   'Poção de Restauração: cancela UM efeito negativo de quem bebe, à escolha');
// O Encantamento: o que o item já fazia é natural; o que a propriedade põe, mágico.
const arma = { _id: 'sint', name: 'Clava Envenenada', type: 'equipamento', img: '', flags: {},
  system: { category: 'Arma Corpo a Corpo', tags: ['arma'], tagsExtra: '', qty: 1, weight: 1, price: '10 Vo', notes: '', description: '',
    actions: [{ ...sf.novaAcao('Ataque — Clava Envenenada', { canRoll: true, rollAttr: 'forca', isWeapon: true, isMelee: true, damage: '1', damageType: 'concussao', scalingDamage: true,
      appliesEffects: [sf.novoApplies('Envenenado (Vigor anula)', { fxType: 'condition', fxTarget: 'enfraquecido', resist: true })] }), actionCost: 'standard' }],
    enchantments: [], costsCumulative: false, noEnchant: false, fxFile: '', fxScale: '1', fxAaConfig: null, fxAaName: '', fxAaPersist: true,
    animOnActivate: true, mode: 'passive', active: false, effects: [], costs: [] } };
const P = (id) => enc.PROPRIEDADES.find((x) => x.id === id);
const encantada = enc.construirEncantamento(arma, { escolhas: [{ prop: P('inanis-rompimento'), palavra: 'inanis' }, { prop: P('ignis-ardente'), palavra: 'ignis' }] }, { animar: false });
const base0 = encantada.system.actions[0].appliesEffects[0];
const combinada = encantada.system.actions.find((a) => /Rompimento/.test(a.label) && /Ardente/.test(a.label));
// O veneno da clava (a condição Enfraquecido) e o que as propriedades põem — todos com o nome do item (nomes.mjs).
const daClava = (e) => e.fxType === 'condition' && e.fxTarget === 'enfraquecido';
ok(base0.fxNature === 'natural' && combinada?.appliesEffects.find(daClava)?.fxNature === 'natural'
   && combinada?.appliesEffects.filter((e) => !daClava(e)).every((e) => e.fxNature === 'magical' && e.fxPolarity === 'negative')
   && combinada.appliesEffects.every((e) => e.label.startsWith(encantada.name))
   && anula(combinada).join() === 'all:|positive|any|direto|',
   'Encantamento: o veneno da arma continua natural; o fogo do Ardente é mágico; o Rompimento anula os positivos');

console.log('4) Efeitos condicionais e ativação automática');
const ficha = (pv, max, nivel = 4, itens = []) => ({ hp: { valor: pv, max }, nivel, itens });
const fr = doc('habilidades', 'Força Repentina').system;
ok(fr.mode === 'active' && fr.autoActivate.enabled && fr.autoActivate.kind === 'resource' && fr.autoActivate.target === 'hp'
   && fr.autoActivate.op === 'lte' && fr.autoActivate.value === '@nivel' && fr.autoActivate.off === false,
   'Força Repentina: liga SOZINHA quando os PV chegam ao Nível (e fica ligada até você desligar)');
ok(cumpre({ ...fr.autoActivate, enabled: true }, ficha(4, 20)) && !cumpre({ ...fr.autoActivate, enabled: true }, ficha(5, 20)),
   '…Nível 4: com 4 PV liga; com 5, não');
ok(fr.effects.filter((e) => e.type === 'tempHp').map((e) => `${e.level}${e.value}`).join() === 'B2,A2'
   && fr.actions.length === 2 && fr.actions.every((a) => a.applyAllEffects === false && a.appliesEffects.length === 2),
   '…a sobrevida (2; 4 no Avançado) vem ao ligar; o 1D (2D) em Força OU Agilidade é a escolha da ação');
const fd = doc('tracos', 'Fúria Draconiana').system.effects.find((e) => e.conditional?.enabled);
ok(fd && fd.enabled !== false && fd.type === 'bonus' && fd.target === 'attack' && cumpre(fd.conditional, ficha(7, 15)) && !cumpre(fd.conditional, ficha(8, 15))
   && !cumpre(fd.conditional, ficha(5, 10)),
   'Fúria Draconiana: +1 nos ataques com MAIS da metade dos PV perdidos (7/15 sim; 8/15 e 5/10 não)');
const rf = doc('habilidades', 'Reação Furiosa').system;
const rfCond = rf.effects.find((e) => e.conditional?.enabled);
ok(rfCond?.type === 'crit' && rfCond.level === 'A' && cumpre(rfCond.conditional, ficha(4, 20)) && !cumpre(rfCond.conditional, ficha(9, 20))
   && todos(acao(doc('habilidades', 'Reação Furiosa'), /Avançado/).appliesEffects).some((e) => e.conditional?.enabled && e.fxType === 'crit'),
   'Reação Furiosa (A): crítico 10-12 só com PV ≤ Nível — no item e na ação');
const just = doc('habilidades', 'Juramento [Justiça]').system.effects.find((e) => e.conditional?.enabled);
ok(just && just.enabled === false && just.value === 'ceil(@nivel/2)' && just.conditional.percent && just.conditional.op === 'lte',
   'Juramento [Justiça] (3 Pontos): +metade do Nível nos ataques com PV na metade ou menos (ligue com 3 Pontos)');
const grito = acao(doc('habilidades', 'Grito de Guerra'), /aliados/).appliesEffects[0];
ok(grito.conditional?.enabled && grito.conditional.who === 'caster' && grito.conditional.op === 'gt' && grito.conditional.value === '0',
   'Grito de Guerra: o 1D vale até quem GRITOU chegar a 0 PV (circunstância de quem aplicou)');
const bal = doc('habilidades', 'Baluarte').system.effects.filter((e) => e.conditional?.kind === 'itemActive');
const leves = doc('habilidades', 'Usar Armaduras Leves').system.effects.filter((e) => e.conditional?.kind === 'itemActive');
const vestindo = (nome, extra = []) => ficha(10, 10, 4, [{ nome, ativo: true }, ...extra]);
const soma = (efs, f, alvo) => efs.filter((e) => e.target === alvo && cumpre(e.conditional, f)).reduce((t, e) => t + Number(e.value), 0);
ok(['Armadura de Placas', 'Armadura de Escamas', 'Cota de Malha', 'Armadura de Couro de Cores Cintilantes (Menor)'].every((n) => soma(bal, vestindo(n), 'esquiva') === 1 && soma(bal, vestindo(n), 'conjuracao') === 1),
   'Baluarte: vestindo qualquer armadura (ou uma mágica feita dela), a penalidade fica 1 menor na Esquiva e na Conjuração');
ok(soma(bal, ficha(10, 10, 4, [{ nome: 'Armadura Arcana', ativo: true }, { nome: 'Combater sem Armadura', ativo: true }]), 'esquiva') === 0
   && soma(bal, ficha(10, 10, 4, [{ nome: 'Armadura de Placas', ativo: false }]), 'esquiva') === 0,
   '…mas não com a magia Armadura Arcana, nem com Combater sem Armadura, nem com a armadura desligada');
const lB = leves.filter((e) => e.level === 'B');
ok(soma(lB, vestindo('Armadura de Couro'), 'esquiva') === 1 && soma(leves, vestindo('Armadura de Peles'), 'esquiva') === 2
   && soma(leves, vestindo('Armadura de Couro'), 'esquiva') === 1 && soma(leves, vestindo('Cota de Malha'), 'esquiva') === 0,
   'Usar Armaduras Leves: −1 na penalidade das leves (Avançado: −2 na de Peles; a de Couro só tem 1); nada na pesada');

console.log('5) Aplicar só os efeitos escolhidos (a caixa do sistema)');
const escolhe = [];
for (const docs of Object.values(PACKS)) for (const d of docs) for (const a of d.system.actions ?? []) if (a.applyAllEffects === false) escolhe.push([d, a]);
ok(escolhe.length >= 9 && escolhe.every(([, a]) => a.appliesEffects.length >= 2),
   `${escolhe.length} ações perguntam quais efeitos entram — todas com mais de um para escolher`);
ok(PACKS.magias.flatMap((d) => d.system.actions).filter((a) => a.applyAllEffects !== false).length > 60,
   '…e as demais continuam aplicando todos (a caixa "todos")');
const aa = doc('magias', 'Aumento Arcano');
ok(aa.system.actions[0].applyAllEffects === false && aa.system.actions[0].appliesEffects.length === 7, 'Aumento Arcano: um botão, sete benefícios para marcar');
ok(doc('magias', 'Melhoria Arcana').system.actions[0].appliesEffects.map((e) => e.fxTarget).join() === 'forca,agilidade,vigor,mente,percepcao',
   'Melhoria Arcana: 1D no atributo escolhido, entre os cinco');
const ca = acao(doc('habilidades', 'Companheiro Animal'), /fica mais forte/);
ok(ca?.level === 'A' && ca.targetMode === 'target' && ca.appliesEffects.map((e) => e.fxTarget).join() === 'forca,vigor,agilidade',
   'Companheiro Animal (A): mire o companheiro e escolha 1D em Força, Vigor ou Agilidade');
const alma = doc('tracos', 'Alma Entrópica').system.actions[0];
ok(alma.applyAllEffects === false && alma.appliesEffects.length === 5 && alma.appliesEffects.every((e) => e.fxType === 'dice'),
   'Alma Entrópica: o dado de melhoria no atributo sorteado (marque o do 1d6)');

console.log('6) Ações e turnos a mais');
const imp = doc('habilidades', 'Impulso de Combate').system.actions[0];
ok(imp.applyAllEffects === false && imp.appliesEffects.length === 5
   && imp.appliesEffects.every((e) => e.fxType === 'action' && e.fxTarget === 'acao:standard' && e.fxValue === '1' && e.durationMode === 'turns' && e.durationRounds === '1'
     && /neste turno/.test(e.label)),
   'Impulso de Combate: marque quantos ataques extras — cada um, +1 ação padrão NESTE TURNO (acaba quando a vez passa)');
const [dejaAviso, deja] = doc('complicacoes', 'Efeito Colateral [pluribus]').system.actions;
ok(deja.targetMode === 'target' && deja.appliesEffects[0].fxTarget === 'acao:turno' && deja.appliesEffects[0].durationMode === 'rounds'
   && dejaAviso.rollTrigger?.word === 'pluribus' && !deja.rollTrigger,
   'Efeito Colateral [pluribus] (Déjà vu): o aviso dispara sozinho; o inimigo sorteado ganha um turno inteiro a mais pela segunda ação');
ok(aplica(doc('magias', 'Velocidade')).some((e) => e.fxTarget === 'acao:movement') && aplica(doc('magias', 'Lentidão')).some((e) => e.fxType === 'action' && e.fxPolarity === 'negative'),
   'Velocidade dá ação; Lentidão tira (e é negativa: Restaurar a encerra)');

console.log('7) Transformação');
const fa = doc('habilidades', 'Forma Animal');
const [t0, t1, t2] = fa.system.actions;
ok(fa.system.mode === 'passive' && Array.isArray(t0.transforms) && t0.transformRounds === '0' && t0.transformKeepHp === false
   && t0.costMp === '1' && t0.actionCost === 'simple' && sf.acoesQueTransformam([t0]).length === 1,
   'Forma Animal: a ação transforma (1 PM, ação rápida, a cena toda; PV da fera) — arraste as feras para ela');
ok(t0.chainActions[0]?.ref === `action|${fa._id}|1|Forma Animal` && t0.chainActions[0].targets === 'pick' && t0.chainActions[0].when === 'always'
   && t1.applyAllEffects === false && t1.appliesEffects.map((e) => e.fxTarget).join() === 'forca,agilidade' && t1.actionCost === 'none',
   '…em cadeia, você mira o token já transformado e escolhe o 1D (Força ou Agilidade) da forma nova');
ok(t2.level === 'A' && t2.applyAllEffects === false && t2.appliesEffects.length === 6 && !t2.chainActions.length,
   '…e no Avançado, o benefício da forma (Percepção, Deslocamento, Proteção, ataque) é outra escolha');
const tc = doc('magias', 'Transmutar Criatura');
ok(sf.acoesQueTransformam(tc.system.actions).length === 1 && tc.system.actions[0].transformKeepHp === true && tc.system.actions[0].defenseAttr === 'vigor',
   'Transmutar Criatura: a completa transforma (Conjuração vs Vigor) e mantém os PV; a parcial é o lembrete do traço');
const base = (nome) => magias.find((d) => d.name === nome);
const pecs = (nome, ...res) => sf.parsePeculiaridades(base(nome)).filter((p) => res.some((r) => r.test(p.texto)));
const criar = (nome, tier, res = [], extra = {}) => sf.construirMagia({ base: base(nome), tier, nome: '', palavra1: base(nome).system.wordId,
  pecs: pecs(nome, ...res), ajuste: 0, ...extra }, { animar: false });
let d = await criar('Transmutar Criatura', 'Maior', [/aumenta em \+4/], { formas: [{ uuid: lobo.uuid, name: 'Lobo' }, { uuid: urso.uuid, name: 'Urso' }] });
ok(d.system.actions[0].transforms.map((t) => t.actorName).join() === 'Lobo,Urso' && /Desafio até 2× Nível \+4/.test(d.system.actions[0].label)
   && d.flags[MOD].receita.formas?.length === 2 && /Formas da transformação: Lobo, Urso/.test(d.system.description),
   'Criação de Magias: as formas marcadas na oficina entram no cardápio da completa (Desafio +4 no rótulo; na receita e na descrição)');
d = await criar('Transmutar Criatura', 'Menor', [/Apenas Parcial/]);
ok(d.system.actions.length === 1 && /parcial/.test(d.system.actions[0].label) && /\+2 nos Pontos de Criação/.test(d.system.actions[0].label),
   'Transmutar Criatura "Apenas Parcial": a completa sai, a parcial ganha os +2 Pontos de Criação');
const MM = sf.METAMAGIAS.sangon.find((m) => m.name === 'Magia Metamórfica');
d = await sf.construirMagia({ base: base('Raio Arcano'), tier: 'Intermediária', nome: '', palavra1: base('Raio Arcano').system.wordId,
  palavra2: 'sangon', meta2: MM, escolha2: {}, pecs: [], ajuste: 0, formas: [{ uuid: urso.uuid, name: 'Urso' }] }, { animar: false });
let sub = d.system.actions.find((a) => (a.transforms ?? []).length);
let elo = d.system.actions[0].chainActions.find((c) => Number(c.ref.split('|')[2]) === d.system.actions.indexOf(sub));
ok(MM.kind === 'metamorfica' && sub && sub.canRoll && sub.rollAttr === 'conjuracao' && sub.defenseAttr === 'vigor' && sub.costMp === '0'
   && sub.transforms[0].actorUuid === urso.uuid && sub.transformKeepHp && elo?.targets === 'hitOnly' && elo.when === 'hit',
   'Magia Metamórfica no alvo: em cadeia, Conjuração contra o Vigor de quem a magia atingiu — quem falhar vira a forma (sem PM a mais)');
d = await sf.construirMagia({ base: base('Raio Arcano'), tier: 'Intermediária', nome: '', palavra1: base('Raio Arcano').system.wordId,
  palavra2: 'sangon', meta2: MM, escolha2: { quem: 'voce' }, pecs: [], ajuste: 0 }, { animar: false });
sub = d.system.actions.find((a) => /você assume a forma/.test(a.label));
ok(sub && sub.targetMode === 'self' && !sub.canRoll && Array.isArray(sub.transforms) && !sub.transforms.length
   && /arraste as fichas para esta ação/.test(sub.label),
   'Magia Metamórfica em você: você vira a forma, sem rolagem (sem fichas marcadas: arraste-as depois para a ação)');
ok([d, await criar('Cancelar Magia', 'Menor')].every((x) => x.system.actions.flatMap((a) => a.appliesEffects).every((e) => e.fxNature === 'magical')
   && x.system.actions.every((a) => typeof a.applyAllEffects === 'boolean')), 'toda magia criada sai classificada (mágica) e com os campos novos');
// A janela: o cardápio de formas aparece nas magias que transformam.
const criadas = [];
const ator = { name: 'Transmutador', id: 'eu', items: [{ type: 'habilidade', name: 'Palavra Arcana [sangon]', system: { level: 'B' } }],
  async createEmbeddedDocuments(tipo, lista) { criadas.push(...lista); return lista.map((x) => ({ ...x, sheet: null })); } };
const app = sf.abrirCriacaoDeMagia(ator);
Object.assign(app.forja, { palavra1: 'sangon', tier: 'Menor' });
await app.render();
app.forja.baseId = app.bases.find((x) => x.name === 'Transmutar Criatura')?.id;
await app.render();
ok(app.element.filho.innerHTML.includes('Formas da transformação') && app.element.filho.innerHTML.includes(`value="${lobo.uuid}"`),
   'oficina: "Formas da transformação" com as suas fichas, nas magias que transformam');
ouvintes.get('input[name=forma]|change')({ target: { value: urso.uuid, checked: true } });
await app.criar();
ok(criadas.at(-1)?.system.actions[0].transforms.map((t) => t.actorName).join() === 'Urso', 'marcar o Urso e criar: o Urso no cardápio da transformação');
const app2 = sf.abrirCriacaoDeMagia(ator);
Object.assign(app2.forja, { palavra1: 'sangon', tier: 'Menor' });
await app2.render();
app2.forja.baseId = app2.bases.find((x) => x.name === 'Transmutar Matéria')?.id;
await app2.render();
ok(!app2.element.filho.innerHTML.includes('Formas da transformação'), '…e não aparece nas que não transformam (Transmutar Matéria)');

console.log('8) CD fixa OU a defesa do alvo — uma rolagem só');
// O sistema rola a defesa sempre que canRoll está ligado; com a CD marcada
// junto, exigia as duas (o Curar contra 10 E a Esquiva de quem recebe a cura).
const comCD = [];
for (const docs of Object.values(PACKS)) {
  for (const d0 of docs) {
    const ver = (s) => {
      for (const a of s.actions ?? []) if (a.vsDifficulty) comCD.push([d0.name, a]);
      for (const k of ['grantedTraits', 'keySkills']) for (const sn of s[k] ?? []) ver(sn.system);
    };
    ver(d0.system);
  }
}
// Só o ATAQUE que também precisa da CD (com dano: a Criar e arremessar — o
// objeto tem de existir e de acertar) rola as duas. O dano que acerta
// sozinho (o Míssil Mágico, a Aura Arcana) rola só a CD de conjurar.
const ataqueComCD = comCD.filter(([, a]) => a.canRoll);
ok(comCD.length >= 50 && comCD.every(([, a]) => !a.canRoll || String(a.damage ?? '').trim())
   && ataqueComCD.length === 1 && ataqueComCD[0][0] === 'Criar' && ataqueComCD[0][1].defenseAttr === 'esquiva',
   `${comCD.length} ações contra CD fixa (a CD 10 de conjurar das magias que não rolam contra os alvos, Curar, Reparar, Criar, Transmutar Matéria, a sobrevida do Aumento Arcano, Medicina, Kit, Insanidades, Moldar Energia): nenhuma rola também a defesa — só o arremesso da Criar (o objeto tem de existir E acertar a Esquiva)`);
// Sessão 11: "Para conjurar uma magia você deve rolar Conjuração contra um alvo
// 10 ou oposta a uma rolagem específica dos alvos (descrita na magia)".
const semRolagem = PACKS.magias.flatMap((m) => m.system.actions
  .filter((a) => !a.canRoll && !a.vsDifficulty && !/^↳/.test(a.label)).map((a) => `${m.name}: ${a.label}`));
ok(!semRolagem.length, `toda magia do compêndio se conjura com rolagem — contra a defesa dos alvos, contra a CD do texto ou contra 10 (só o que vem junto, "↳", não rola de novo)${semRolagem.length ? `: ${semRolagem.join('; ')}` : ''}`);
const missil = doc('magias', 'Míssil Mágico').system.actions[0];
const armadura = doc('magias', 'Armadura Arcana').system.actions[0];
ok(missil.vsDifficulty && missil.fixedDifficulty === '10' && !missil.canRoll && missil.rollAttr === 'conjuracao'
   && armadura.vsDifficulty && armadura.fixedDifficulty === '10' && armadura.difficultyAttr === 'nenhum',
   'o Míssil Mágico acerta sozinho (sem a defesa do alvo) e a Armadura Arcana vai em você — o que rola é a conjuração, contra 10');
const curar = doc('magias', 'Curar').system.actions[0];
ok(curar.vsDifficulty && curar.fixedDifficulty === '10' && !curar.canRoll && curar.rollAttr === 'conjuracao' && curar.scalingHeal,
   'Curar: Conjuração contra 10 (a cura escala +1 a cada 2 acima da CD), sem a Esquiva do alvo');
sys = { actions: [{ canRoll: true, vsDifficulty: true, fixedDifficulty: '10', appliesEffects: [] }, { canRoll: true, vsDifficulty: false, appliesEffects: [] }] };
cls.classificarItem(sys, 'magical');
ok(sys.actions[0].canRoll === false && sys.actions[1].canRoll === true && cls.rola(sys.actions[0]) && cls.rola(sys.actions[1]),
   'classes.mjs acerta a ação de mundo que tem as duas (fica a CD); a que só rola a defesa continua igual');
d = await criar('Curar', 'Menor', [/gestuais/]);
ok(!d.system.actions[0].canRoll && d.system.actions[0].vsDifficulty && d.system.actions[0].rollBonus === '1',
   'Criação de Magias: o bônus das peculiaridades entra na rolagem contra a CD (Curar com componentes gestuais: +1)');
d = await criar('Aumento Arcano', 'Menor', [/gestuais/]);
ok(d.system.actions[0].rollBonus === '1' && d.system.actions[1].rollBonus === '1' && d.system.actions.every((a) => a.vsDifficulty && !a.canRoll),
   '…nas duas ações do Aumento Arcano, que rolam a conjuração contra 10 (o benefício) e a sobrevida');

// As fichas do mundo: o Mestre ativo acerta, ao abrir o mundo, os itens do
// módulo que ficaram com as duas (e não toca nos demais).
const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);
const velhoCurar = (extra = {}) => {
  const raw = JSON.parse(JSON.stringify(doc('magias', 'Curar')));
  raw.system.actions[0].canRoll = true;
  const it = { ...raw, ...extra, updates: [], toObject() { return JSON.parse(JSON.stringify(raw)); }, async update(u) { this.updates.push(u); } };
  return it;
};
const doCompendio = velhoCurar({ _stats: { compendiumSource: `Compendium.${MOD}.magias.Item.${doc('magias', 'Curar')._id}` } });
const criadaNaOficina = velhoCurar({ name: 'Curar Maior', flags: { [MOD]: { receita: {} } } });
const pelaNome = velhoCurar();
const caseira = velhoCurar({ name: 'Cura da Casa' });
const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [caseira],
  actors: [{ items: [doCompendio, criadaNaOficina, pelaNome] }],
  packs: [{ metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.magias`,
    getIndex: async () => PACKS.magias.map((x) => ({ name: x.name, type: x.type })) }] };
const migrados = await mig.migrarMundo(mundo);
ok(migrados === 3 && [doCompendio, criadaNaOficina, pelaNome].every((x) => x.updates[0]?.['system.actions'][0].canRoll === false)
   && !caseira.updates.length && mig.corrigirRolagemDupla(doc('magias', 'Curar')) === null,
   'ao abrir o mundo, o Mestre acerta as cópias do módulo (do compêndio, da oficina, pelo nome) — a ação caseira com outro nome não é tocada');
ok(await mig.migrarMundo({ ...mundo, user: { isGM: false, id: 'p1' } }) === 0, '…e só o Mestre ativo faz isso');
{
  // 0.21.0: o Efeito Colateral que já estava nas fichas recebe a ação à espreita do compêndio.
  const colComp = doc('complicacoes', 'Efeito Colateral [ignis]');
  const velha = JSON.parse(JSON.stringify(colComp));
  velha.system.actions = velha.system.actions.map(({ rollTrigger, ...a }) => ({ ...a, rollTrigger: { enabled: false, attr: '', op: 'lte', value: '12', word: '', magicOnly: false, anyItem: false } }));
  const naFicha = { ...velha, flags: {}, updates: [], toObject() { return JSON.parse(JSON.stringify(velha)); }, async update(u) { this.updates.push(u); } };
  const jaArmada = { ...JSON.parse(JSON.stringify(colComp)), flags: {}, updates: [], toObject() { return JSON.parse(JSON.stringify(colComp)); }, async update(u) { this.updates.push(u); } };
  const desligada = { ...velha, flags: { [MOD]: { colateral: '0.21.0' } }, updates: [], toObject() { return { ...JSON.parse(JSON.stringify(velha)), flags: { [MOD]: { colateral: '0.21.0' } } }; }, async update(u) { this.updates.push(u); } };
  const packComp = { metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.complicacoes`,
    getIndex: async () => PACKS.complicacoes.map((x) => ({ name: x.name, type: x.type })), getDocuments: async () => PACKS.complicacoes };
  const mundoC = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [{ items: [naFicha, jaArmada, desligada] }], packs: [packComp] };
  const nC = await mig.migrarMundo(mundoC);
  const u = naFicha.updates[0] ?? {};
  ok(nC === 1 && u['system.actions']?.[0]?.rollTrigger?.word === 'ignis' && u['system.actions'][0].rollTrigger.enabled && u[`flags.${MOD}.colateral`] === '0.21.0'
     && jaArmada.updates[0] && !jaArmada.updates[0]['system.actions'] && !desligada.updates.length,
     'ao abrir o mundo, o Efeito Colateral das fichas passa a disparar sozinho (uma vez só: o gatilho desligado depois não volta)');
}
{
  // O ataque que também precisa da CD (a Criar e arremessar) não é "acertado": as duas valem.
  const joga = doc('magias', 'Criar').system.actions[2];
  ok(mig.corrigirRolagemDupla(doc('magias', 'Criar')) === null && cls.rolagemUnica({ ...joga }).canRoll === true && cls.exigeCdEDefesa(joga),
     'a migração e a classificação deixam o arremesso da Criar com as duas (o objeto tem de existir e acertar)');
}

console.log('9) Alvo involuntário: Vigor contra a Conjuração (Vigor anula)');
const tp = doc('magias', 'Teletransporte').system.actions;
ok(tp.length === 3 && tp[0].targetMode === 'self' && !tp[0].canRoll && tp[0].vsDifficulty && tp[0].fixedDifficulty === '10' && tp[0].movement.who === 'self',
   'Teletransporte em você: só a conjuração, contra 10 (sem passar, você não vai)');
ok(tp[1].targetMode === 'target' && tp[1].isMelee && !tp[1].canRoll && tp[1].vsDifficulty && tp[1].movement.who === 'targets' && tp[1].movement.kind === 'teleport',
   'num alvo voluntário (toque): sem a defesa dele — a conjuração contra 10 leva a criatura ou o objeto');
ok(tp[2].canRoll && tp[2].rollAttr === 'conjuracao' && tp[2].defenseAttr === 'vigor' && !tp[2].defenseAttr2 && !tp[2].vsDifficulty
   && tp[2].movement.who === 'targets' && tp.every((a) => a.costMp === '1' && a.actionCost === 'movement'),
   'num alvo involuntário: Conjuração contra o Vigor dele, sem CD fixa — só quem falha é teleportado (1 PM, movimento)');
for (const [nome, n] of [['Aumentar', 3], ['Diminuir', 2]]) {
  const [vol, inv] = doc('magias', nome).system.actions;
  ok(!vol.canRoll && todos(vol.appliesEffects).every((e) => !e.resist && e.fxPolarity === 'positive')
     && inv.canRoll && inv.defenseAttr === 'vigor' && todos(inv.appliesEffects).length === n
     && todos(inv.appliesEffects).every((e) => e.resist && e.resistAttr === 'vigor' && e.resistVsCast && (e.label === nome || /\(Vigor anula\)$/.test(e.label)) && e.fxPolarity === 'negative'),
     `${nome}: no alvo que aceita, como antes; no involuntário, Conjuração contra Vigor e cada efeito com Vigor anula — negativo para ele (Restaurar o encerra)`);
  ok(inv.appliesEffects.length === 1 && inv.appliesEffects[0].fxType === 'size' && inv.appliesEffects[0].escalation.length === n - 1
     && inv.appliesEffects[0].escalation.every((d) => d.failure === '0' && d.fromEscalation === 'vinculo' && d.polarity === 'negative')
     && vol.appliesEffects.length === 1,
     `${nome}: um efeito só no alvo (o tamanho, com os dados no degrau 0) — uma rolagem de Vigor encerra tudo`);
}
ok(cls.polaridadeAplicavel({ fxType: 'dice', fxTarget: 'forca', fxValue: '1', resist: true }) === 'negative',
   'regra da classe: o que o alvo resiste ("X anula") atrapalha quem recebe');
d = await sf.construirMagia({ base: base('Teletransporte'), tier: 'Intermediária', nome: '', palavra1: 'krucigon', palavra2: 'majesto',
  meta2: sf.METAMAGIAS.majesto.find((m) => m.name === 'Magia Dimensional'), escolha2: {}, pecs: [], ajuste: 0 }, { animar: false });
ok(d.system.actions[2].canRoll && d.system.actions[2].defenseAttr === 'vigor' && d.system.actions[2].range === '6*@nivel'
   && d.system.actions[0].movement.distance === '2*(20*@nivel)',
   'Teletransporte + Magia Dimensional: o toque do involuntário passa a ter alcance (6m × Nível) e continua contra o Vigor');

console.log('10) Saeculorum: a Acelerada na sustentação e a Duradoura (durações do sistema build 35)');
const DUR = sf.METAMAGIAS.saeculorum.find((m) => m.name === 'Magia Duradoura');
const ACEL = sf.METAMAGIAS.saeculorum.find((m) => m.name === 'Magia Acelerada');
const comMetas = (nome, tier, metas = [], res = [], extra = {}) => {
  const st = { base: base(nome), tier, nome: '', palavra1: base(nome).system.wordId, pecs: pecs(nome, ...res), ajuste: 0, ...extra };
  metas.forEach(([p, m, e], i) => Object.assign(st, { [`palavra${i + 2}`]: p, [`meta${i + 2}`]: m, [`escolha${i + 2}`]: e ?? {} }));
  return sf.construirMagia(st, { animar: false });
};
const criadasSaec = [];
let a, fx;
const receita = (x) => x.flags[MOD].receita;
const sx = async (...a) => { const x = await comMetas(...a); criadasSaec.push(x); return x; };
ok(DUR.kind === 'duradoura' && ACEL.kind === 'acelerada', 'Magia Duradoura e Magia Acelerada automatizadas');
// Acelerada: na sustentável, ela reduz a conjuração OU a sustentação — uma das duas.
d = await sx('Barreira Arcana', 'Intermediária', [['saeculorum', ACEL, { acelerada: 'sustentacao' }]]);
ok(d.system.casting === 'Ação' && d.system.duration === 'Sustentável — Ação Rápida' && d.system.actions[0].persistSustain === 'simple'
   && d.system.actions[0].actionCost === 'standard' && receita(d).escolhas[0].acelerada === 'sustentacao',
   'Barreira Arcana + Acelerada na sustentação: sustentar cai de Ação para Ação Rápida; conjurar continua sendo a Ação');
d = await sx('Barreira Arcana', 'Intermediária', [['saeculorum', ACEL]]);
ok(d.system.casting === 'Ação Rápida' && d.system.duration === 'Sustentável — Ação' && d.system.actions[0].persistSustain === 'standard',
   '…na conjuração (o padrão): conjurar cai para a Ação Rápida e sustentar continua custando a Ação');
d = await sx('Barreira Arcana', 'Maior', [['saeculorum', ACEL, { acelerada: 'sustentacao' }], ['saeculorum', ACEL]]);
ok(d.system.casting === 'Ação Rápida' && d.system.actions[0].persistSustain === 'simple',
   'duas Aceleradas: uma em cada (conjuração e sustentação na rápida)');
d = await sx('Invocar', 'Intermediária', [['saeculorum', ACEL, { acelerada: 'sustentacao' }]]);
ok(d.system.duration === 'Sustentável — Ação Rápida' && d.system.actions[0].summons[0].sustain === 'simple'
   && d.system.actions[1].appliesEffects[0].fxSustain === 'simple', 'Invocar (Sustentável — Movimento): a criatura e o objeto sustentados pela Ação Rápida');
d = await sx('Escudo Arcano', 'Maior', [['saeculorum', ACEL, { acelerada: 'sustentacao' }], ['saeculorum', ACEL, { acelerada: 'sustentacao' }]]);
ok(d.system.duration === 'Sustentável — Ação Rápida' && d.system.actions[0].appliesEffects.every((e) => e.fxSustain === 'simple')
   && /dali, só a reação/.test(d.system.description) && sf.acelerarSustentacao('simple') === 'simple'
   && sf.acelerarSustentacao('standard') === 'simple' && sf.acelerarSustentacao('movement') === 'simple',
   'a Ação Rápida é o último passo: Escudo Arcano já é rápida — sem marcar a reação, avisa e não muda');
d = await sx('Escudo Arcano', 'Intermediária', [['saeculorum', ACEL, { acelerada: 'sustentacao' }]], [], { sustentarReacao: true });
ok(d.system.duration === 'Sustentável — Reação' && d.system.actions[0].appliesEffects.every((e) => e.fxSustain === 'reaction')
   && receita(d).sustentarReacao === true && d.system.casting === 'Ação',
   'chegando na ação rápida, a sustentação pode ser a reação: o Escudo Arcano sustentado pela reação (conjurar continua a Ação)');
d = await sx('Barreira Arcana', 'Intermediária', [['saeculorum', ACEL, { acelerada: 'sustentacao' }]], [], { sustentarReacao: true });
ok(d.system.duration === 'Sustentável — Reação' && d.system.actions[0].persistSustain === 'reaction',
   'Barreira Arcana (Sustentável — Ação): a Acelerada leva a sustentação até a rápida, e dali para a reação');
d = await sx('Barreira Arcana', 'Intermediária', [['saeculorum', ACEL]], [], { sustentarReacao: true });
ok(d.system.duration === 'Sustentável — Ação' && d.system.actions[0].persistSustain === 'standard' && !receita(d).sustentarReacao,
   'a Acelerada na conjuração não mexe na sustentação: marcar a reação de sustentar não vale sem a Acelerada nela');
d = await sx('Escudo Arcano', 'Intermediária', [['saeculorum', DUR]], [], { sustentarReacao: true });
ok(d.system.duration === 'Uma cena' && !receita(d).sustentarReacao, 'com a Duradoura não há sustentação — nem pela reação');
d = await sx('Míssil Mágico', 'Intermediária', [['saeculorum', ACEL, { acelerada: 'sustentacao' }]]);
ok(d.system.casting === 'Ação' && /não é sustentável/.test(d.system.description), 'na magia que não é sustentável, escolher a sustentação não muda nada (e avisa)');
// Duradoura: a sustentável deixa de ser sustentável e dura uma cena; de novo, uma hora; depois, um dia.
d = await sx('Barreira Arcana', 'Intermediária', [['saeculorum', DUR]]);
a = d.system.actions[0];
ok(d.system.duration === 'Uma cena' && a.persistSustain === 'none' && a.persistDurationMode === 'scene',
   'Barreira Arcana + Duradoura: deixa de ser sustentável — a área fica a cena, sem pedir ação por turno');
d = await sx('Barreira Arcana', 'Maior', [['saeculorum', DUR], ['saeculorum', DUR]]);
a = d.system.actions[0];
ok(d.system.duration === 'Uma hora' && a.persistDurationMode === 'hour' && a.persistRounds === '1',
   '…duas vezes: uma hora (no relógio do mundo)');
d = await sx('Barreira Arcana', 'Lendária (4 palavras)', [['saeculorum', DUR], ['saeculorum', DUR], ['saeculorum', DUR]]);
ok(d.system.duration === 'Um dia' && d.system.actions[0].persistDurationMode === 'day', '…três vezes (lendária): um dia');
d = await sx('Barreira Arcana', 'Maior', [['saeculorum', DUR], ['saeculorum', ACEL, { acelerada: 'sustentacao' }]]);
ok(d.system.duration === 'Uma cena' && d.system.actions[0].persistSustain === 'none' && /deixa de ser sustentável — não muda nada/.test(d.system.description),
   'com a Duradoura, a Acelerada na sustentação não tem o que reduzir (avisa)');
d = await sx('Controlar Criatura', 'Intermediária', [['saeculorum', DUR]]);
ok(d.system.actions[0].appliesEffects.every((e) => e.fxSustain === 'none' && e.durationMode === 'scene'), 'Controlar Criatura + Duradoura: o Dominado dura a cena, sem sustentar');
d = await sx('Invocar Animais', 'Maior', [['saeculorum', DUR], ['saeculorum', DUR]]);
ok(d.system.actions[0].summons.every((x) => x.sustain === 'none' && x.durationMode === 'hour' && x.rounds === '1'),
   'Invocar Animais + Duradoura duas vezes: a fera fica uma hora, sem sustentar');
d = await sx('Forma Etérea', 'Intermediária', [['saeculorum', DUR]]);
ok(d.system.actions[0].appliesEffects[0].label === d.name && d.system.actions[0].appliesEffects[0].fxSustain === 'none'
   && d.system.actions[0].appliesEffects[0].durationMode === 'scene',
   'o efeito é o Intangível da magia criada, com o nome dela, por uma cena e sem sustentar');
// O que já dura uma cena (ou mais) dura mais.
d = await sx('Lentidão', 'Intermediária', [['saeculorum', DUR]]);
ok(d.system.duration === 'Uma hora' && d.system.actions[0].appliesEffects.every((e) => e.durationMode === 'hour' && e.durationRounds === '1'),
   'Lentidão (Uma cena) + Duradoura: uma hora — a magia e o Lento');
d = await sx('Armadura Arcana', 'Intermediária', [['saeculorum', DUR]]);
ok(doc('magias', 'Armadura Arcana').system.actions[0].appliesEffects.every((e) => e.durationMode === 'day')
   && d.system.duration === 'Um mês' && d.system.actions[0].appliesEffects.every((e) => e.durationMode === 'month')
   && /Proteção 2 — um mês/.test(d.system.actions[0].label),
   'Armadura Arcana: no compêndio, um dia (a Duração "Dia" do livro); com a Duradoura, um mês (acima de um dia)');
d = await sx('Transmutar Criatura', 'Intermediária', [['saeculorum', DUR]]);
ok(doc('magias', 'Transmutar Criatura').system.actions[0].transformDurationMode === 'scene'
   && d.system.actions[0].transformDurationMode === 'hour' && d.system.actions[0].transformRounds === '1',
   'Transmutar Criatura: a transformação dura a cena; com a Duradoura, uma hora');
// O dano contínuo que a magia já causa dura mais; a de dano sem duração ganha o dele.
d = await sx('Esfera Ígnea', 'Intermediária', [['saeculorum', DUR]]);
fx = d.system.actions[0].appliesEffects.filter((e) => e.fxTarget === 'dano_continuo');
ok(fx.length === 1 && fx[0].tickType === 'fogo' && fx[0].durationMode === 'hour' && fx[0].resistAttr === 'agilidade',
   'Esfera Ígnea + Duradoura: o fogo que ela já deixa queima uma hora (sem ganhar outro)');
d = await sx('Raio Necrótico', 'Maior', [['saeculorum', DUR], ['saeculorum', DUR]]);
ok(d.system.actions[0].appliesEffects.filter((e) => e.fxTarget === 'dano_continuo').every((e) => e.durationMode === 'day'),
   'Raio Necrótico + Duradoura duas vezes: o dano contínuo necrótico dura um dia');
d = await sx('Míssil Mágico', 'Intermediária', [['saeculorum', DUR]]);
fx = d.system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo');
ok(fx && fx.tickType === 'energia' && fx.tickAmount === '1' && fx.durationMode === 'scene' && fx.resist && fx.resistAttr === 'vigor'
   && fx.label === `${d.name} (dano contínuo de energia)`,
   'Míssil Mágico (energio, sem duração) + Duradoura: 1 de dano contínuo de energia por uma cena (Vigor anula)');
d = await sx('Míssil Mágico', 'Maior', [['saeculorum', DUR], ['saeculorum', DUR]]);
ok(d.system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo')?.durationMode === 'hour', '…duas vezes: o dano contínuo dura uma hora');
d = await sx('Míssil Mágico', 'Maior', [['ignis', sf.METAMAGIAS.ignis.find((m) => m.kind === 'damage')], ['saeculorum', DUR]]);
ok(d.system.actions[0].damageType === 'fogo' && d.system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo')?.tickType === 'fogo',
   'com uma metamagia de dano (ignis), o dano e o dano contínuo mudam juntos para fogo');
d = await sx('Míssil Mágico', 'Maior', [['traumato', sf.METAMAGIAS.traumato.find((m) => m.kind === 'damage')], ['saeculorum', DUR]]);
fx = d.system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo');
ok(fx?.tickType === 'psiquico' && fx.resistAttr === 'mente' && fx.label === `${d.name} (dano contínuo psíquico)`,
   'o psíquico é o único que Vigor não anula: Mente anula');
d = await sx('Esfera Ígnea', 'Intermediária', [['fulgur', sf.METAMAGIAS.fulgur.find((m) => m.name === 'Magia Eletrizante')]]);
fx = d.system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo');
ok(d.system.actions[0].damageType === 'raio' && fx?.tickType === 'raio' && fx.resistAttr === 'vigor' && fx.label === `${d.name} (dano contínuo de raio)`,
   'Esfera Ígnea + Magia Eletrizante: o dano contínuo da base muda de tipo com o dano (fogo → raio, Vigor anula)');
d = await sx('Explodir', 'Intermediária', [['saeculorum', DUR]]);
ok(d.system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo')?.tickType === 'energia',
   'Explodir (Dano Final de Energia): o dano contínuo é de energia');
d = await sx('Raio de Gelo', 'Intermediária', [['saeculorum', DUR]]);
ok(!d.system.actions[0].appliesEffects.some((e) => e.fxTarget === 'dano_continuo') && d.system.actions[0].appliesEffects.every((e) => e.durationMode === 'hour'),
   'Raio de Gelo (dano + Lento até o fim da cena): a Duradoura faz o Lento durar uma hora — não há dano contínuo a acrescentar');
d = await sx('Revelar Passado', 'Intermediária', [['saeculorum', DUR]]);
ok(d.system.actions.flatMap((x) => x.appliesEffects ?? []).every((e) => e.durationMode === 'rounds') && /não há o que prolongar/.test(d.system.description),
   'o que dura rodadas fica (o transe do Revelar Passado): sem duração nem dano, a Duradoura fica registrada');
// A cura: no Curar (sem duração), a Duradoura deixa a regeneração do sistema (29/12).
const regenDe = (e) => e.fxType === 'regen';
d = await sx('Curar', 'Intermediária', [['saeculorum', DUR]]);
fx = d.system.actions[0].appliesEffects.filter(regenDe);
ok(fx.length === 1 && fx[0].label === d.name && fx[0].fxTarget === 'hp' && fx[0].fxValue === '1' && fx[0].tickHealAmount === '0'
   && fx[0].durationMode === 'scene' && fx[0].fxPolarity === 'positive' && fx[0].fxNature === 'magical' && d.system.actions[0].heal !== ''
   && /ganha regeneração \(1 PV por rodada, não acumula\) por uma cena/i.test(d.system.description),
   'Curar + Duradoura: cura na hora e deixa a regeneração (1 PV por rodada, não acumula) por uma cena');
d = await sx('Curar', 'Maior', [['saeculorum', DUR], ['saeculorum', DUR]]);
ok(d.system.actions[0].appliesEffects.find(regenDe)?.durationMode === 'hour', '…duas vezes: a regeneração dura uma hora');
d = await sx('Curar', 'Maior', [['saeculorum', DUR], ['saeculorum', DUR]], [/regeneração/]);
fx = d.system.actions.flatMap((x) => x.appliesEffects ?? []).filter(regenDe);
ok(fx.length === 1 && fx[0].durationMode === 'day' && fx[0].label === d.name,
   'Curar com a regeneração da peculiaridade (até o fim da cena): a Duradoura só a estende (duas vezes: um dia) — sem outra por cima');
const ticks = [];
for (const docs of Object.values(PACKS)) for (const d0 of docs) for (const a0 of d0.system.actions ?? []) for (const e of a0.appliesEffects ?? []) ticks.push(e.tickAmount, e.tickHealAmount);
ok(ticks.length > 1500 && ticks.every((t) => ['0', '1', '', undefined].includes(t))
   && Object.values(PACKS).flat().flatMap((d0) => d0.system.actions ?? []).flatMap((a0) => a0.appliesEffects ?? []).every((e) => ['0', '', undefined].includes(e.tickHealAmount))
   && criadasSaec.flatMap((x) => x.system.actions).flatMap((x) => x.appliesEffects ?? []).every((e) => ['0', '1'].includes(String(e.tickAmount)) && String(e.tickHealAmount) === '0'),
   'dano contínuo nunca passa de 1 por turno (compêndio e magias criadas); a regeneração de antes (tickHeal) não aparece');
// A janela: a Acelerada pergunta o que reduz, na sustentável.
const ator2 = { name: 'Cronomante', id: 'c2', items: [{ type: 'habilidade', name: 'Palavra Arcana [forjuri]', system: { level: 'B' } },
  { type: 'habilidade', name: 'Palavra Arcana [saeculorum]', system: { level: 'B' } }],
  async createEmbeddedDocuments(tipo, lista) { criadas.push(...lista); return lista.map((x) => ({ ...x, sheet: null })); } };
const app3 = sf.abrirCriacaoDeMagia(ator2);
Object.assign(app3.forja, { palavra1: 'forjuri', tier: 'Intermediária', palavra2: 'saeculorum' });
await app3.render();
app3.forja.baseId = app3.bases.find((x) => x.name === 'Barreira Arcana')?.id;
app3.forja.meta2i = sf.METAMAGIAS.saeculorum.findIndex((m) => m.kind === 'acelerada');
await app3.render();
let h = app3.element.filho.innerHTML;
ok(h.includes('name="escolha2-acelerada"') && h.includes('Conjuração: <b>Ação Rápida</b>'), 'janela: numa sustentável, a Acelerada pergunta o que reduz (padrão: a conjuração)');
ouvintes.get('select[name=escolha2-acelerada]|change')({ target: { value: 'sustentacao' } });
await new Promise((r) => setTimeout(r, 0));
await app3.render();
h = app3.element.filho.innerHTML;
ok(h.includes('Conjuração: <b>Ação</b>') && h.includes('Duração: <b>Sustentável — Ação Rápida</b>'), '…escolhida a sustentação: conjurar continua Ação, sustentar vira Ação Rápida');
await app3.criar();
ok(criadas.at(-1)?.system.actions[0].persistSustain === 'simple', 'e a magia criada sai assim');
const app4 = sf.abrirCriacaoDeMagia(ator2);
Object.assign(app4.forja, { palavra1: 'forjuri', tier: 'Intermediária', palavra2: 'saeculorum' });
await app4.render();
app4.forja.baseId = app4.bases.find((x) => x.name === 'Armadura Arcana')?.id;
app4.forja.meta2i = sf.METAMAGIAS.saeculorum.findIndex((m) => m.kind === 'acelerada');
await app4.render();
ok(!app4.element.filho.innerHTML.includes('name="escolha2-acelerada"'), '…e não pergunta na que não é sustentável');

console.log('12) Sistema 0.2.0: adjacência, luz e visão no compêndio e nos itens mágicos');
{
  const tat = doc('habilidades', 'Táticas de Grupo');
  const efs = (d) => d.system.effects.map((e) => `${e.type}:${e.target}:${e.value}:${e.per ?? ''}:${e.level}`).join();
  ok(tat.system.mode === 'passive' && efs(tat) === 'adjAlliesSelf:defense:1:1:B,adjAlliesSelf:attack:1:1:A'
     && tat.system.effects.every((e) => e.enabled && e.polarity === 'positive'),
     'Táticas de Grupo: +1 nas defesas (B) e nos ataques (A) POR ALIADO ADJACENTE — o sistema conta na hora, sem ligar nada');
  const aos = tat.system.actions.filter((a) => /aliados adjacentes/.test(a.label));
  ok(aos.length === 2 && aos.every((a) => a.targetMode === 'aura' && a.areaFilter === 'allies' && !a.includeSelf && a.actionCost === 'none')
     && todos(aos[1].appliesEffects).map((e) => e.fxTarget).join() === 'defense,attack' && aos[1].appliesEffects.length === 1,
     '…e os aliados colados em você recebem o +1 deles pela ação (aura, só aliados)');
  const horda = doc('habilidades', 'Enfrentar a Horda');
  ok(efs(horda) === 'adjEnemiesSelf:attackMelee:1:1:E,bonus:attackMelee:-1::E',
     'Enfrentar a Horda (Épica): +1 por inimigo adjacente no corpo a corpo, −1 que tira o próprio alvo da conta');
  const [acesa, chao] = doc('equipamentos', 'Tocha').system.actions;
  ok(acesa.targetMode === 'self' && acesa.appliesEffects[0].fxType === 'light' && acesa.appliesEffects[0].fxTarget === 'torch'
     && acesa.appliesEffects[0].fxValue === '5' && acesa.appliesEffects[0].durationMode === 'hour' && acesa.appliesEffects[0].fxLightColor === '#ff9329'
     && chao.targetMode === 'area' && chao.range === '1.5' && !chao.persistArea && chao.appliesEffects[0].durationMode === 'hour' && chao.appliesEffects[0].fxLightArea,
     'Tocha: acesa na mão, o token ilumina 5m (1 hora); deixada no chão ao seu lado, a luz fica onde ela caiu');
  ok(doc('equipamentos', 'Lanterna').system.actions.map((a) => a.appliesEffects[0].fxValue).join() === '10,10', 'Lanterna: 10m, na mão ou pendurada');
  for (const m of [10, 20]) {
    const t = doc('tracos', `Visão no Escuro (${m}m)`);
    ok(t.system.mode === 'passive' && efs(t) === `vision:darkvision:${m}::all`, `Visão no Escuro (${m}m): visão no escuro de verdade no token, passiva`);
  }
  const luzAsp = doc('habilidades', 'Primeiro Aspecto [Luz]');
  ok(luzAsp.system.actions.filter((a) => (a.appliesEffects ?? []).some((e) => e.fxType === 'light')).length === 4,
     'Aspecto da Luz: o símbolo sagrado e as três auras acendem luz (a aura ilumina o alcance dela)');
  // Itens mágicos.
  const mascara = doc('itens-magicos', 'Máscara de Visão no Escuro (Intermediário)');
  ok(mascara.system.actions[0].appliesEffects[0].fxType === 'vision' && mascara.system.actions[0].appliesEffects[0].fxValue === '10'
     && !/sem automação/.test(mascara.system.description), 'Máscara de Visão no Escuro: ativa a visão no escuro (10m) até o fim da cena');
  const cores = doc('itens-magicos', 'Armadura de Couro de Cores Cintilantes (Menor)');
  const [vestir, flash, brilho] = cores.system.actions;
  ok(lerRef(vestir.preActivations[0].ref).id === cores._id && lerRef(vestir.preActivations[0].ref).nome === cores.name
     && lerRef(flash.chainActions[0].ref).indice === 2 && lerRef(flash.chainActions[0].ref).id === cores._id
     && brilho.targetMode === 'self' && brilho.costMp === '0' && brilho.appliesEffects[0].fxTarget === 'chroma' && brilho.appliesEffects[0].fxValue === '3',
     'Cores Cintilantes: o clarão atordoa em volta e, em cadeia, a armadura brilha em você (3m); o "Vestir" liga a própria armadura mágica');
  const marca = PACKS['itens-magicos'].find((x) => x.name.startsWith('Machado de Batalha de Marca Luminosa'));
  const luzM = aplica(marca).find((e) => e.fxType === 'light');
  ok(luzM && luzM.fxValue === '0' && luzM.fxLightDim === '1.5' && luzM.fxPolarity === 'negative', 'Marca Luminosa: quem é atingido emite uma luz fraca (só a penumbra) — negativo para ele');
  ok(aplica(doc('itens-magicos', 'Pedra Solar (10m)')).some((e) => e.fxType === 'light' && e.durationMode === 'day')
     && aplica(doc('itens-magicos', 'Espada Longa Brilhante (Menor)')).some((e) => e.fxType === 'light' && e.fxValue === '10'),
     'Pedra Solar (um dia) e Brilhante (10m): luz de verdade');
  // A classe dos efeitos novos.
  ok(cls.polaridadeEfeito({ type: 'vision', target: 'darkvision', value: '10' }) === 'positive'
     && cls.polaridadeEfeito({ type: 'visionBlock', target: 'darkvision', value: '0' }) === 'negative'
     && cls.polaridadeEfeito({ type: 'adjEnemiesSelf', target: 'defense', value: '-2' }) === 'negative',
     'classes: visão ajuda, impedir visão atrapalha, adjacência pelo sinal');
  // O validador recusa o que o sistema não leria.
  const tmpV = fs.mkdtempSync(path.join(os.tmpdir(), 'efeitos-020-'));
  fs.mkdirSync(`${tmpV}/packs-source/habilidades`, { recursive: true });
  const ruim = JSON.parse(JSON.stringify(tat));
  ruim.system.effects[0].target = 'arma:espadas';
  ruim.system.effects.push({ ...ruim.system.effects[1], type: 'vision', target: 'raio-x' });
  ruim.system.actions[0].targetMode = 'self';
  ruim.system.actions[0].appliesEffects.push({ ...ruim.system.actions[0].appliesEffects[0], fxType: 'light', fxTarget: 'torch', fxLightArea: true, fxValue: '5' });
  // Sistema de 07/12: escuridão com animação de luz, "serve contra" fora de reação, anti-magia sem área,
  // equipamento na ficha do alvo numa ação em você, a ação de um alvo que não é item.
  ruim.system.actions[0].appliesEffects.push({ ...ruim.system.actions[0].appliesEffects[0], fxType: 'light', fxTarget: 'torch', fxLightDark: true, fxValue: '5' });
  Object.assign(ruim.system.actions[0], { defenseVs: 'magic', isAntiMagic: true,
    itemSummons: [{ itemUuid: '', itemName: 'Corda', count: '1', useGlobalCount: true, where: 'target', durationMode: 'scene', rounds: '0', enabled: true }] });
  ruim.system.effects[1].targetAction = 'Golpe';
  Object.assign(ruim.system.actions[1], { isDefense: true, actionCost: 'standard', defenseRollAttr: 'carisma' });
  fs.writeFileSync(`${tmpV}/packs-source/habilidades/ruim.json`, JSON.stringify(ruim));
  // O gatilho por rolagem (07/12, 12:40): numa complicação que não rola, só
  // olhando o próprio item, nunca dispara; a palavra é o id; com palavra, só magia.
  const colat = JSON.parse(JSON.stringify(doc('complicacoes', 'Efeito Colateral [ignis]')));
  Object.assign(colat.system.actions[0].rollTrigger, { anyItem: false, op: 'menor', word: 'Ígnis', magicOnly: false });
  fs.mkdirSync(`${tmpV}/packs-source/complicacoes`, { recursive: true });
  fs.writeFileSync(`${tmpV}/packs-source/complicacoes/colat.json`, JSON.stringify(colat));
  const colat2 = JSON.parse(JSON.stringify(doc('complicacoes', 'Efeito Colateral [noxia]')));
  Object.assign(colat2.system.actions[0].rollTrigger, { magicOnly: false });
  fs.writeFileSync(`${tmpV}/packs-source/complicacoes/colat2.json`, JSON.stringify(colat2));
  let saidaV = '';
  try { execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmpV)}))`], { encoding: 'utf8' }); }
  catch (e) { saidaV = `${e.stdout}${e.stderr}`; }
  ok(/adjacência só vale/.test(saidaV) && /visão com modo 'raio-x'/.test(saidaV) && /luz na área numa ação sem área/.test(saidaV)
     && /reação ao ser atacado com custo 'standard'/.test(saidaV) && /defenseRollAttr 'carisma'/.test(saidaV)
     && /escuridão com animação 'torch'/.test(saidaV) && /defenseVs 'magic' numa ação que não é reação/.test(saidaV)
     && /anti-magia numa ação sem área/.test(saidaV) && /equipamento na ficha do alvo numa ação sem alvo/.test(saidaV)
     && /targetAction 'Golpe' num efeito sem alvo de item/.test(saidaV),
     'validador: adjacência fora das rolagens, modo de visão inexistente, luz na área sem área, reação com custo errado, escuridão com animação de luz, "serve contra" fora de reação, anti-magia sem área, equipamento no alvo sem alvo e a ação de um alvo que não é item são recusados');
  ok(/gatilho por rolagem que só olha este item, num item que não rola/.test(saidaV) && /rollTrigger.op='menor' fora das opções/.test(saidaV)
     && /rollTrigger.word 'Ígnis'/.test(saidaV) && /rollTrigger com palavra arcana sem 'só vindo de magia'/.test(saidaV),
     'validador: o gatilho da complicação que só olha ela mesma (nunca dispara), o lado inválido, a palavra fora do id e a palavra sem "só magia" são recusados');
  fs.rmSync(tmpV, { recursive: true, force: true });
}

console.log('13) Sistema de 07/12 no compêndio: escuridão, anti-magia, Moldar Objeto e o bônus no item');
{
  const escuro = (d) => aplica(d).filter((e) => e.fxType === 'light' && e.fxLightDark);
  const esc = escuro(doc('magias', 'Escuridão'));
  ok(esc.length === 1 && esc[0].fxTarget === 'magicalGloom' && esc[0].fxLightArea && esc[0].durationMode === 'scene' && esc[0].fxLightPriority === '0'
     && /desligue "Escuridão na área"/.test(doc('magias', 'Escuridão').system.actions[0].label),
     'Escuridão: a área fica escura de verdade (fonte negativa, animação de trevas) — ao parar de sustentar, desliga-se o efeito na ficha');
  const vazio = doc('itens-magicos', 'Anel do Vazio (Maior)');
  ok(vazio.system.actions[0].isAntiMagic === true && vazio.system.actions[0].targetMode === 'aura' && vazio.system.actions[0].area === '10'
     && !/sem automação/.test(vazio.system.description), 'Vazio: aura de 10m de anti-magia de verdade (magia nenhuma funciona dentro)');
  const prio = (nome) => escuro(doc('itens-magicos', nome)).map((e) => e.fxLightPriority).join();
  ok(prio('Lanterna do Crepúsculo (Menor)') === '1' && prio('Lanterna do Crepúsculo (Maior)') === '3' && prio('Espada Curta Macabra (Intermediário)') === '2',
     'Crepúsculo e Macabra: escuridão em quem usa, com a prioridade do nível do item (só a luz de um item de nível maior a vence)');
  const luzes = (nome) => aplica(doc('itens-magicos', nome)).filter((e) => e.fxType === 'light' && !e.fxLightDark).map((e) => e.fxLightPriority);
  ok(luzes('Espada Longa Brilhante (Menor)').join() === '1' && luzes('Armadura de Couro de Cores Cintilantes (Maior)').join() === '3',
     'Brilhante e Cores Cintilantes: luz de item com a prioridade do nível dele');
  const mo = doc('magias', 'Moldar Objeto');
  ok(mo.system.wordId === 'sangon' && mo.system.actions.length === 1 && mo.system.actions[0].vsDifficulty && mo.system.actions[0].fixedDifficulty === '10'
     && !/Transmutar Matéria/.test(mo.system.description) && /altera o Formato dele porém mantendo o mesmo peso/.test(mo.system.description),
     'Moldar Objeto (sangon): Conjuração contra 10 + Dureza do material, com o texto do pedido');
  const nat = doc('habilidades', 'Conhecimento [Natureza]').system.effects.find((e) => e.target === 'item:Moldar Objeto');
  ok(nat && nat.type === 'bonus' && nat.value === '1', 'Conhecimento (Natureza): +1 em Conjuração de Moldar Objeto (bônus no item, pelo nome)');
  const criar = doc('magias', 'Criar');
  const [criarRola, criarSurge, criarJoga] = criar.system.actions;
  ok(criarRola.vsDifficulty && criarRola.targetMode === 'self' && criarSurge.itemSummons?.[0]?.where === 'ground' && criarSurge.range === '5*@nivel',
     'Criar: rola contra 10 + Dureza e, dando certo, o objeto surge no chão, ao alcance da magia (o sistema mede pelo da ação que conjura)');
  ok(criarJoga.canRoll && criarJoga.vsDifficulty && criarJoga.fixedDifficulty === '10' && criarJoga.defenseAttr === 'esquiva'
     && criarJoga.damage === '0' && criarJoga.damageType === 'concussao' && criarJoga.scalingDamage && criarJoga.targetMode === 'target'
     && /tipo e dano à escolha na hora/.test(criarJoga.label) && criarJoga.chainActions?.[0]?.when === 'hit',
     'Criar e arremessar: Conjuração contra a Esquiva — o objeto tem de existir (CD) e acertar; o tipo e o dano (+0 a +6) na hora; acertando, o objeto cai no chão');
  const invocar = doc('magias', 'Invocar');
  const objInv = invocar.system.actions[1];
  ok(objInv.itemSummons?.[0]?.where === 'self' && !objInv.itemSummons[0].itemUuid && objInv.appliesEffects?.[0]?.fxTarget === 'item:Objeto encantado'
     && objInv.appliesEffects[0].fxValue === '1' && objInv.appliesEffects[0].fxSustain === 'movement',
     'Invocar (krucigon): o objeto encantado vem para a sua ficha, com +1 nas rolagens com ele (sustentado pelo movimento)');
}

console.log('14) Sistema de 07/12 (12:40): o Efeito Colateral dispara sozinho (Conjuração 12 ou menos com a palavra)');
{
  const colaterais = PACKS.complicacoes.filter((x) => x.name.startsWith('Efeito Colateral'));
  const gatilhos = colaterais.map((x) => [x, x.system.actions.filter((a) => a.rollTrigger?.enabled)]);
  const palavra = (x) => x.name.match(/\[(.+)\]/)[1];
  ok(colaterais.length === 28 && gatilhos.every(([x, l]) => l.length === 1 && l[0].rollTrigger.word === palavra(x)
     && l[0].rollTrigger.attr === 'conjuracao' && l[0].rollTrigger.op === 'lte' && l[0].rollTrigger.value === '12'
     && l[0].rollTrigger.magicOnly === true && l[0].rollTrigger.anyItem === true),
     'as 28 complicações: UMA ação à espreita — Conjuração 12 ou menos, numa magia com a palavra dela (a rolagem vem da magia, não da complicação)');
  ok(gatilhos.every(([, l]) => ['self', 'none'].includes(l[0].targetMode) && l[0].actionCost === 'none' && !l[0].canRoll),
     'a que dispara não depende de mira nem de área (em você ou um aviso), não gasta ação e não rola (não acorda o gatilho de novo)');
  const em = (p) => colaterais.find((x) => palavra(x) === p).system.actions;
  const [enVoce, enAdj] = em('energio');
  ok(enVoce.targetMode === 'self' && enVoce.damage === '1' && enVoce.damageType === 'final'
     && enAdj.targetMode === 'aura' && !enAdj.includeSelf && !enAdj.rollTrigger && enAdj.damage === '1',
     'Explosão de Mana: o dano em você dispara sozinho; nas criaturas adjacentes, a aura fica para usar na hora (sem você de novo)');
  const [soVoce, soAdj] = em('sonigu');
  ok(soVoce.appliesEffects[0].fxTarget === 'surdo' && soAdj.targetMode === 'aura' && soAdj.appliesEffects[0].fxTarget === 'surdo', 'Explosão Sônica: o mesmo, com a surdez');
  const ex = em('exitium')[0];
  ok(ex.targetMode === 'self' && ex.damage === '1' && ex.damageType === 'final' && /o Narrador escolhe/.test(ex.label),
     'Destruição e Estilhaços: o dano final de perfuração em você sai sozinho; qual objeto, o Narrador escolhe');
  ok(colaterais.every((x) => x.system.actions.every((a) => !/Concede \d+ de XP/.test(a.label))),
     'o nome da ação é o efeito (sem a nota do XP de criação, que aparecia no chat)');
  // Como o sistema confere (helpers/roll-trigger.mjs — gatilhoCasa — e
  // effects.mjs — arcaneWordsOf: as palavras do círculo da magia).
  const norm = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const POR_CIRCULO = { Menor: 1, 'Intermediária': 2, Maior: 3 };
  const palavrasDa = (m) => [m.system.wordId, m.system.wordId2, m.system.wordId3].slice(0, POR_CIRCULO[m.system.tier] ?? 1).filter(Boolean);
  const LADO = { lte: (a, b) => a <= b, lt: (a, b) => a < b, gte: (a, b) => a >= b, gt: (a, b) => a > b, eq: (a, b) => a === b };
  const casa = (g, c) => g.enabled && (g.anyItem || c.mesmoItem) && (!g.magicOnly || c.magia) && (!g.attr || norm(g.attr) === norm(c.attr))
    && (!g.word || c.palavras.some((w) => norm(w) === norm(g.word))) && LADO[g.op](c.total, Number(g.value));
  const gIgnis = em('ignis')[0].rollTrigger, gKreo = em('kreo')[0].rollTrigger;
  const esfera = doc('magias', 'Esfera Ígnea');
  const ctx = (total, magia = esfera) => ({ total, attr: magia.system.actions[0].rollAttr, magia: true, palavras: palavrasDa(magia), mesmoItem: false });
  ok(esfera.system.wordId === 'ignis' && casa(gIgnis, ctx(12)) && casa(gIgnis, ctx(7)) && !casa(gIgnis, ctx(13)) && !casa(gKreo, ctx(9))
     && !casa(gIgnis, { ...ctx(9), magia: false, palavras: [] }),
     'como o sistema confere: a Esfera Ígnea (ignis) com Conjuração 12 ou 7 acorda o Efeito Colateral [ignis]; com 13, não; o de kreo, nunca; rolagem que não é de magia, nunca');
  const criada = { system: { tier: 'Intermediária', wordId: 'ignis', wordId2: 'kreo', wordId3: 'sangon', actions: [{ rollAttr: 'conjuracao' }] } };
  ok(casa(gIgnis, ctx(11, criada)) && casa(gKreo, ctx(11, criada)) && !casa(em('sangon')[0].rollTrigger, ctx(11, criada)),
     'uma magia criada de Círculo Intermediário (ignis + kreo): as duas palavras acordam o colateral; a terceira palavra gravada não conta no Intermediário');
}

console.log('11) Tudo isso passa no validador do schema do sistema');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'efeitos-'));
fs.mkdirSync(`${tmp}/packs-source/criadas`, { recursive: true });
let n = 0;
const guardar = (x) => fs.writeFileSync(`${tmp}/packs-source/criadas/${String(n++).padStart(4, '0')}.json`, JSON.stringify(x));
for (const b of magias) {
  for (const escolha2 of [{}, { quem: 'voce' }]) {
    guardar(await sf.construirMagia({ base: b, tier: 'Intermediária', nome: '', palavra1: b.system.wordId, palavra2: 'sangon', meta2: MM, escolha2,
      pecs: [], ajuste: 0, formas: [{ uuid: lobo.uuid, name: 'Lobo' }] }, { animar: false }));
  }
}
guardar(await criar('Transmutar Criatura', 'Maior', [/aumenta em \+4/, /sem ter que perder/], { formas: [{ uuid: urso.uuid, name: 'Urso' }] }));
guardar(await criar('Restaurar', 'Maior', [/todas as condições/]));
guardar(await criar('Aumento Arcano', 'Maior', [/três efeitos/]));
guardar(encantada);
for (const x of criadasSaec) guardar(x);
for (const nome of ['Teletransporte', 'Aumentar', 'Diminuir', 'Curar']) {
  for (const tier of ['Menor', 'Intermediária', 'Maior']) {
    const efetivo = sf.tierEfetivo(tier);
    guardar(await sf.construirMagia({ base: base(nome), tier, nome: '', palavra1: base(nome).system.wordId,
      pecs: sf.parsePeculiaridades(base(nome)).filter((p) => p.circulos.has(efetivo)), ajuste: 0,
      ...(tier !== 'Menor' ? { palavra2: 'majesto', meta2: sf.METAMAGIAS.majesto.find((m) => m.name === 'Magia Dimensional'), escolha2: { dimensional: 'alvo' } } : {}),
      ...(tier === 'Maior' ? { palavra3: 'pluribus', meta3: sf.METAMAGIAS.pluribus.find((m) => m.name === 'Magia Múltipla'), escolha3: {} } : {}) }, { animar: false }));
  }
}
let saida = '';
let codigo = 0;
try { saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmp)}))`], { encoding: 'utf8' }); }
catch (e) { codigo = e.status; saida = `${e.stdout}${e.stderr}`; }
ok(codigo === 0, `${n} documentos (cada magia com a Metamórfica no alvo e em você, transmutações, Restaurar, Aumento Arcano, arma encantada, as de saeculorum): ${saida.trim().split('\n')[0]}`);
if (codigo) console.log(saida.split('\n').slice(0, 15).join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
// E o validador recusa o contínuo acima de 1.
const tmp3 = fs.mkdtempSync(path.join(os.tmpdir(), 'efeitos-tick-'));
fs.mkdirSync(`${tmp3}/packs-source/criadas`, { recursive: true });
const forte = JSON.parse(JSON.stringify(doc('magias', 'Esfera Ígnea')));
forte.system.actions[0].appliesEffects[0].tickAmount = '2';
fs.writeFileSync(`${tmp3}/packs-source/criadas/0.json`, JSON.stringify(forte));
saida = ''; codigo = 0;
try { saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmp3)}))`], { encoding: 'utf8' }); }
catch (e) { codigo = e.status; saida = `${e.stdout}${e.stderr}`; }
ok(codigo === 1 && /contínuo é sempre 1 por turno/.test(saida), 'o validador recusa dano contínuo de 2 por turno');
fs.rmSync(tmp3, { recursive: true, force: true });
// E o validador recusa a ação que pede as duas.
const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'efeitos-cd-'));
fs.mkdirSync(`${tmp2}/packs-source/criadas`, { recursive: true });
const ruim = JSON.parse(JSON.stringify(doc('magias', 'Curar')));
ruim.system.actions[0].canRoll = true;
fs.writeFileSync(`${tmp2}/packs-source/criadas/0.json`, JSON.stringify(ruim));
saida = ''; codigo = 0;
try { saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmp2)}))`], { encoding: 'utf8' }); }
catch (e) { codigo = e.status; saida = `${e.stdout}${e.stderr}`; }
ok(codigo === 1 && /CD fixa que também rola a defesa/.test(saida), 'o validador recusa a ação contra CD fixa que também rola a defesa do alvo');
fs.rmSync(tmp2, { recursive: true, force: true });

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
