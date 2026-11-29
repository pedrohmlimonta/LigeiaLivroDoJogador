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
const aplica = (d) => d.system.actions.flatMap((a) => a.appliesEffects ?? []);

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
   && cls.polaridadeAplicavel(ap('bonus', 'all', '0', { tickHealAmount: '1' })) === 'positive',
   'dano contínuo é negativo; regeneração é positiva');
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
    for (const e of a.appliesEffects ?? []) {
      totalFx++;
      if (!['magical', 'natural'].includes(e.fxNature) || (!['positive', 'negative'].includes(e.fxPolarity) && e.fxType !== 'areaFilter')) semClasse.push(`${onde}: ${e.label}`);
      if (tipo === 'magia' && e.fxNature !== 'magical') magiaNatural.push(`${onde}: ${e.label}`);
      if (e.fxType === 'condition' && e.fxPolarity !== (cls.COND_POSITIVAS.has(e.fxTarget) ? 'positive' : 'negative')) condErrada.push(`${onde}: ${e.label}`);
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
ok(!condErrada.length, `condição ruim é negativa; Invisível, Oculto, Intangível e as coberturas, positivas${condErrada.length ? ` (${condErrada.slice(0, 4).join('; ')})` : ''}`);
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
ok(cm.system.actions.length === 2 && cm.system.actions.every((a) => anula(a).join() === 'all:|any|magical|pergunta|')
   && cm.system.actions[0].canRoll && cm.system.actions[0].defenseAttr === 'conjuracao' && !cm.system.actions[1].canRoll,
   'Cancelar Magia: os efeitos MÁGICOS do alvo, à escolha (Conjuração vs Conjuração; num aliado, sem rolagem)');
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
ok(base0.fxNature === 'natural' && combinada?.appliesEffects.find((e) => /Envenenado/.test(e.label))?.fxNature === 'natural'
   && combinada?.appliesEffects.filter((e) => !/Envenenado/.test(e.label)).every((e) => e.fxNature === 'magical' && e.fxPolarity === 'negative')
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
   && acao(doc('habilidades', 'Reação Furiosa'), /Avançado/).appliesEffects.some((e) => e.conditional?.enabled && e.fxType === 'crit'),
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
   && imp.appliesEffects.every((e) => e.fxType === 'action' && e.fxTarget === 'acao:standard' && e.fxValue === '1' && e.durationMode === 'rounds' && e.durationRounds === '1'),
   'Impulso de Combate: marque quantos ataques extras — cada um, +1 ação padrão nesta rodada');
const deja = doc('complicacoes', 'Efeito Colateral [pluribus]').system.actions[0];
ok(deja.targetMode === 'target' && deja.appliesEffects[0].fxTarget === 'acao:turno' && deja.appliesEffects[0].durationMode === 'rounds',
   'Efeito Colateral [pluribus] (Déjà vu): o inimigo sorteado ganha um turno inteiro a mais');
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

console.log('9) CD fixa OU a defesa do alvo — uma rolagem só');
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
ok(comCD.length >= 13 && comCD.every(([, a]) => !a.canRoll),
   `${comCD.length} ações contra CD fixa (Curar, Reparar, Criar, Transmutar Matéria, a sobrevida do Aumento Arcano, Medicina, Kit, Insanidades, Moldar Energia): nenhuma rola também a defesa`);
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
ok(d.system.actions[0].rollBonus === '0' && d.system.actions[1].rollBonus === '1' && !d.system.actions[1].canRoll,
   '…na ação que rola (a sobrevida do Aumento Arcano), não na que não rola');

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

console.log('10) Alvo involuntário: Vigor contra a Conjuração (Vigor anula)');
const tp = doc('magias', 'Teletransporte').system.actions;
ok(tp.length === 3 && tp[0].targetMode === 'self' && !tp[0].canRoll && tp[0].movement.who === 'self',
   'Teletransporte em você: sem rolagem');
ok(tp[1].targetMode === 'target' && tp[1].isMelee && !tp[1].canRoll && !tp[1].vsDifficulty && tp[1].movement.who === 'targets' && tp[1].movement.kind === 'teleport',
   'num alvo voluntário (toque): sem rolagem, leva a criatura ou o objeto');
ok(tp[2].canRoll && tp[2].rollAttr === 'conjuracao' && tp[2].defenseAttr === 'vigor' && !tp[2].defenseAttr2 && !tp[2].vsDifficulty
   && tp[2].movement.who === 'targets' && tp.every((a) => a.costMp === '1' && a.actionCost === 'movement'),
   'num alvo involuntário: Conjuração contra o Vigor dele, sem CD fixa — só quem falha é teleportado (1 PM, movimento)');
for (const [nome, n] of [['Aumentar', 3], ['Diminuir', 2]]) {
  const [vol, inv] = doc('magias', nome).system.actions;
  ok(!vol.canRoll && vol.appliesEffects.every((e) => !e.resist && e.fxPolarity === 'positive')
     && inv.canRoll && inv.defenseAttr === 'vigor' && inv.appliesEffects.length === n
     && inv.appliesEffects.every((e) => e.resist && e.resistAttr === 'vigor' && e.resistVsCast && /\(Vigor anula\)$/.test(e.label) && e.fxPolarity === 'negative'),
     `${nome}: no alvo que aceita, como antes; no involuntário, Conjuração contra Vigor e cada efeito com Vigor anula — negativo para ele (Restaurar o encerra)`);
}
ok(cls.polaridadeAplicavel({ fxType: 'dice', fxTarget: 'forca', fxValue: '1', resist: true }) === 'negative',
   'regra da classe: o que o alvo resiste ("X anula") atrapalha quem recebe');
d = await sf.construirMagia({ base: base('Teletransporte'), tier: 'Intermediária', nome: '', palavra1: 'krucigon', palavra2: 'majesto',
  meta2: sf.METAMAGIAS.majesto.find((m) => m.name === 'Magia Dimensional'), escolha2: {}, pecs: [], ajuste: 0 }, { animar: false });
ok(d.system.actions[2].canRoll && d.system.actions[2].defenseAttr === 'vigor' && d.system.actions[2].range === '6*@nivel'
   && d.system.actions[0].movement.distance === '2*(20*@nivel)',
   'Teletransporte + Magia Dimensional: o toque do involuntário passa a ter alcance (6m × Nível) e continua contra o Vigor');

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
ok(codigo === 0, `${n} documentos (cada magia com a Metamórfica no alvo e em você, transmutações, Restaurar, Aumento Arcano, arma encantada): ${saida.trim().split('\n')[0]}`);
if (codigo) console.log(saida.split('\n').slice(0, 15).join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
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
