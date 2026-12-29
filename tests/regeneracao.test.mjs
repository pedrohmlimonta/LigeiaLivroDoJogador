// A REGENERAÇÃO DO SISTEMA (sistema de 29/12; pedido de 29/12, 17:43): tudo o que regenera PV ou PM usa o efeito
// "regen" do sistema — 1 ponto do recurso no começo de cada turno de quem o carrega, sem acumular:
//   1) regeneracao.mjs: os campos, o texto, a regeneração de antes reconhecida (e só ela);
//   2) a Criação de Magias: a Magia Regeneradora, o Curar, a Duradoura numa cura — e na Barreira Arcana;
//   3) o Encantamento: a Regeneração Arcana (a regeneração de 1 PM e o lembrete do movimento; no lendário, nos
//      efeitos do item) e a Regeneração (vitae);
//   4) o compêndio: nenhuma regeneração de antes; as do livro com o recurso certo;
//   5) a Criação de Criatura: a condição Regeneração (Constante: sempre; Circunstancial: ligável);
//   6) a migração 0.61.0 (fichas e mundo): cada uma das de antes vira a de agora, como a nova sairia; uma vez só;
//   7) o validador.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

class ApplicationV2 {
  #state = 0;
  constructor(options = {}) { this.options = Object.freeze({ ...this.constructor.DEFAULT_OPTIONS, ...options }); }
  get state() { return this.#state; }
  async render() { this.#state = 2; return this; }
  async close() { this.#state = -1; }
}
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(m), warn() {} } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const lerPack = (nome) => fs.readdirSync(path.join(raiz, 'packs-source', nome)).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(raiz, 'packs-source', nome, f), 'utf8')));
const PACKS = Object.fromEntries(fs.readdirSync(path.join(raiz, 'packs-source'))
  .filter((p) => fs.statSync(path.join(raiz, 'packs-source', p)).isDirectory()).map((p) => [p, lerPack(p)]));
const comoDoc = (raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
  toObject() { return JSON.parse(JSON.stringify({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} })); } });
const todas = PACKS.magias.map(comoDoc);
globalThis.game = { user: { isGM: false }, packs: new Map([[`${MOD}.magias`, { getDocuments: async () => todas }]]), items: [] };

const R = await import('../esmodules/regeneracao.mjs');
const sf = await import('../esmodules/spellforge.mjs');
const B = await import('../esmodules/barreiras.mjs');
const E = await import('../esmodules/encantamento.mjs');
const K = await import('../esmodules/criaturas.mjs');
const V = await import('../esmodules/vinculos.mjs');
const mig = await import('../esmodules/migracoes.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const canon = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
const igual = (a, b) => canon(a) === canon(b);
const aplicar = (raw, u) => {
  for (const [k, v] of Object.entries(u)) {
    const partes = k.split('.');
    let o = raw;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = copia(v);
  }
};
const doc = (pack, nome) => {
  const d = PACKS[pack].find((x) => x.name === nome);
  if (!d) throw new Error(`${pack}/${nome}`);
  return copia(d);
};
const efeitos = (acoes) => (acoes ?? []).flatMap((a) => V.desvincularEfeitos(a.appliesEffects ?? []));
const regens = (acoes) => efeitos(acoes).filter((e) => e.fxType === 'regen');
const antigasEm = (acoes) => efeitos(acoes).filter((e) => Number(e.tickHealAmount) > 0);

/** O validador do compêndio sobre documentos soltos (no pack dado): [código, saída]. */
function validar(pack, docs) {
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'regeneracao-'));
  fs.mkdirSync(path.join(tmpd, 'packs-source', pack), { recursive: true });
  docs.forEach((d, i) => fs.writeFileSync(path.join(tmpd, 'packs-source', pack, `${String(i).padStart(5, '0')}.json`), JSON.stringify(d)));
  let saida = '';
  let cod = 0;
  try {
    saida = execFileSync('python3', ['-I', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' });
  } catch (err) { cod = err.status; saida = `${err.stdout}${err.stderr}`; }
  fs.rmSync(tmpd, { recursive: true, force: true });
  return [cod, saida];
}

/** A regeneração de antes (até a 0.60.0) a partir da de agora: o bônus 0 com 1 de regeneração por rodada. */
const comoAntes = (e) => ({ ...e, fxType: 'bonus', fxTarget: 'all', fxValue: '0', tickHealAmount: '1', tickHealResource: e.fxTarget });

console.log('1) regeneracao.mjs');
{
  ok(R.textoDaRegeneracao('mp') === 'regeneração (1 PM por rodada, não acumula)' && R.rotuloDaRegeneracao() === 'Regeneração (1 PV por rodada, não acumula)'
     && R.textoDaRegeneracao('heroic') === 'regeneração (1 PH por rodada, não acumula)',
     'o texto: 1 do recurso por rodada, não acumula');
  const c = R.camposDaRegeneracao('mp');
  ok(c.fxType === 'regen' && c.fxTarget === 'mp' && c.fxValue === '1' && c.tickHealAmount === '0' && c.fxAll === false && R.camposDaRegeneracao('xx').fxTarget === 'hp',
     'os campos do efeito aplicado: "regen" no recurso, sem a regeneração por rodada de antes (somaria) — recurso desconhecido vira PV');
  const it = R.efeitoDeRegeneracao('hp', 'Teste');
  ok(it.type === 'regen' && it.target === 'hp' && it.value === '1' && it.enabled && it.level === 'all' && it.label === 'Teste', 'o efeito de item');
  const antiga = { label: 'Fluxo Arcano', fxType: 'bonus', fxTarget: 'all', fxValue: '0', fxAll: false, tickAmount: '0', tickHealAmount: '1',
    tickHealResource: 'mp', durationMode: 'scene', fxPolarity: 'positive', escalation: [{ type: 'info', label: 'x', failure: '0', fromEscalation: 'vinculo' }] };
  const nova = R.paraRegeneracaoNova(antiga);
  ok(R.regeneracaoAntiga(antiga) === 'mp' && R.ehRegeneracao(antiga) && R.ehRegeneracao({ fxType: 'regen' }) && !R.ehRegeneracao({ fxType: 'bonus' }),
     'a de antes (o bônus 0 com 1 de regeneração por rodada) é reconhecida, com o recurso');
  ok(nova.fxType === 'regen' && nova.fxTarget === 'mp' && nova.fxValue === '1' && nova.tickHealAmount === '0' && nova.label === 'Fluxo Arcano'
     && nova.durationMode === 'scene' && nova.fxPolarity === 'positive' && igual(nova.escalation, antiga.escalation) && antiga.fxType === 'bonus',
     'vira a nova: o nome, a duração, a classe e os vinculados ficam (e a de antes não é mexida)');
  ok([{ tickHealAmount: '2' }, { fxValue: '1' }, { tickAmount: '1' }, { fxType: 'dice' }, { fxAll: true }, { grants: [{ itemName: 'x' }] }, { tickHealAmount: '@nivel' }]
    .every((m) => R.regeneracaoAntiga({ ...antiga, ...m }) === null),
     'o que foi feito à mão (2 por rodada, fórmula, com bônus de verdade, dano contínuo, outro tipo, concedendo itens): não é ela — fica');
  const entrada = [{ appliesEffects: [antiga, { fxType: 'dice' }] }, { appliesEffects: [] }, {}];
  const { acoes, n } = R.regeneracaoNasAcoes(entrada);
  ok(n === 1 && acoes[0].appliesEffects[0].fxType === 'regen' && acoes[0].appliesEffects[1] === entrada[0].appliesEffects[1]
     && acoes[1] === entrada[1] && acoes[2] === entrada[2] && entrada[0].appliesEffects[0].fxType === 'bonus',
     'nas ações: só a de antes muda (as outras ações e efeitos ficam os mesmos)');
}

console.log('2) A Criação de Magias');
const base = (nome) => todas.find((d) => d.name === nome);
const M = sf.METAMAGIAS;
const meta = (nome) => { const [p, l] = Object.entries(M).find(([, x]) => x.some((m) => m.name === nome)); return [l.find((m) => m.name === nome), p]; };
const forjar = (nome, tier, metas = [], res = [], extra = {}) => {
  const b = base(nome);
  const st = { base: b, tier, nome: extra.nome ?? '', palavra1: b.system.wordId, pecs: sf.parsePeculiaridades(b).filter((p) => res.some((r) => r.test(p.texto))),
    ajuste: 0, ...extra };
  metas.forEach(([m, e], i) => { const [mm, p] = meta(m); Object.assign(st, { [`palavra${i + 2}`]: p, [`meta${i + 2}`]: mm, [`escolha${i + 2}`]: e ?? {} }); });
  return sf.construirMagia(st, { animar: false });
};
{
  const [REGEN] = meta('Magia Regeneradora');
  ok(REGEN.buff === 'regen' && /1 PV no começo de cada turno dele, sem acumular/.test(REGEN.desc), 'a Magia Regeneradora diz o que a regeneração faz');
  let d = await forjar('Curar', 'Maior', [['Magia Regeneradora']]);
  let rs = regens(d.system.actions);
  ok(rs.length === 1 && rs[0].fxTarget === 'hp' && rs[0].durationMode === 'scene' && rs[0].fxPolarity === 'positive' && rs[0].label === d.name
     && !antigasEm(d.system.actions).length,
     'Curar + Regeneradora: a regeneração do sistema (1 PV por rodada) até o fim da cena, com o nome da magia — nada da de antes');
  d = await forjar('Curar', 'Maior', [], [/regeneração/]);
  rs = regens(d.system.actions);
  ok(rs.length === 1 && rs[0].fxTarget === 'hp' && rs[0].durationMode === 'scene' && /recebe regeneração \(1 PV por rodada, não acumula\) até o fim da cena/.test(d.system.description),
     'Curar com a peculiaridade da regeneração: a do sistema, e a descrição diz que não acumula');
  d = await forjar('Curar', 'Maior', [['Magia Regeneradora'], ['Magia Duradoura']]);
  rs = regens(d.system.actions);
  ok(rs.length === 1 && rs[0].durationMode === 'hour',
     'Curar + Regeneradora + Duradoura: a Duradoura estende a regeneração (uma hora) e não põe outra por cima');
  d = await forjar('Curar', 'Intermediária', [['Magia Duradoura']]);
  rs = regens(d.system.actions);
  ok(rs.length === 1 && rs[0].durationMode === 'scene' && rs[0].label === d.name && sf.ROTULO_REGENERACAO_DA_DURADOURA === R.rotuloDaRegeneracao('hp'),
     'Curar + Duradoura: a cura de agora e a regeneração do sistema por uma cena');
  ok(/ganha regeneração \(1 PV por rodada, não acumula\)/.test(meta('Magia Duradoura')[0].desc), 'a Magia Duradoura conta isso na descrição');
  // Na Barreira Arcana (as áreas gêmeas da 0.58.0).
  d = await forjar('Barreira Arcana', 'Maior', [['Magia Regeneradora', { quem: 'aliados' }]]);
  const g = d.system.actions.find(B.vemComABarreira);
  rs = regens([g]);
  ok(B.ehGemeaDaBarreira(g) && String(g.heal ?? '') === '' && g.persistTrigger === 'enter' && !g.includeSelf && rs.length === 1
     && rs[0].label === `${d.name} (na barreira)` && rs[0].durationMode === 'scene'
     && g.label.endsWith(`: regeneração até o fim da cena — ${sf.QUANDO_NA_BARREIRA.dura}`),
     'Barreira + Regeneradora nos aliados: a regeneração até o fim da cena em quem entra (renova — e não acumula)');
}

console.log('3) O Encantamento');
const P = (id) => E.PROPRIEDADES.find((x) => x.id === id);
const sintetico = (nome) => ({
  _id: 'sint', name: nome, type: 'equipamento', img: 'icons/svg/item-bag.svg', flags: {},
  system: { category: '', tags: [], tagsExtra: '', qty: 1, weight: 0, price: '10 Vo', notes: '', description: '', actions: [], enchantments: [],
    costsCumulative: false, noEnchant: false, fxFile: '', fxScale: '1', fxAaConfig: null, fxAaName: '', fxAaPersist: true, animOnActivate: true,
    mode: 'passive', active: false, effects: [], costs: [] },
});
const encantar = (item, ids, extra = {}) => E.construirEncantamento(item, { nivel: 'Maior', escolhas: ids.map((id) => ({ prop: P(id), palavra: P(id).palavra })), ...extra },
  { animar: true });
const RA = 'energio-regeneracao-arcana';
{
  const regra = E.regraDe(P(RA));
  ok(regra.efeitos?.[0]?.type === 'regen' && regra.efeitos[0].target === 'mp' && regra.info === R.NOTA_DA_REGENERACAO_ARCANA && E.automatizada(regra),
     'Regeneração Arcana: a regeneração de 1 PM (automatizada) e o lembrete do "no turno em que você não se mover"');
  const d = encantar(sintetico('Faixa'), [RA]);
  const at = d.system.actions.find((a) => a.label === '✦ Ativar Regeneração Arcana (3 PM, até o fim da cena)');
  const [ef] = at?.appliesEffects ?? [];
  ok(at?.appliesEffects.length === 1 && ef.fxType === 'regen' && ef.fxTarget === 'mp' && ef.durationMode === 'scene' && ef.label === d.name
     && ef.escalation?.length === 1 && ef.escalation[0].type === 'info' && ef.escalation[0].label === R.NOTA_DA_REGENERACAO_ARCANA,
     'ativar (3 PM, até o fim da cena): a regeneração de 1 PM com o lembrete do movimento vinculado (um efeito só na ficha)');
  ok(!/sem automação/.test(d.system.description) && d.system.description.includes(R.OBS_DA_REGENERACAO_ARCANA),
     'a descrição perde o "sem automação" e ganha a observação');
  const lend = encantar(sintetico('Faixa'), [RA], { lendario: true });
  ok(lend.system.effects.length === 2 && lend.system.effects[0].type === 'regen' && lend.system.effects[0].target === 'mp'
     && lend.system.effects[0].label === '✦ Regeneração Arcana: regenera 1 PM por rodada (não acumula)' && lend.system.effects[1].type === 'info'
     && lend.system.effects[1].label === `✦ Regeneração Arcana: ${R.NOTA_DA_REGENERACAO_ARCANA}`,
     'lendária: a regeneração de 1 PM e o lembrete nos efeitos do item (sempre valendo, sem mana)');
  const anel = encantar(sintetico('Anel'), ['vitae-regeneracao']);
  const ar = anel.system.actions.find((a) => /Regeneração — regeneração \(com metade dos PV ou menos\)/.test(a.label));
  ok(ar && ar.appliesEffects.length === 1 && ar.appliesEffects[0].fxType === 'regen' && ar.appliesEffects[0].fxTarget === 'hp'
     && ar.appliesEffects[0].durationMode === 'scene' && !antigasEm([ar]).length,
     'Regeneração (vitae, o anel): ao perder metade dos PV, a regeneração do sistema até o fim da cena');
}

console.log('4) O compêndio');
{
  const todasAcoes = Object.values(PACKS).flat().flatMap((d) => d.system?.actions ?? []);
  ok(todasAcoes.length > 1500 && !antigasEm(todasAcoes).length, 'nenhuma regeneração de antes (o tickHeal) no compêndio');
  const lista = Object.values(PACKS).flat().flatMap((d) => regens(d.system?.actions ?? []).map((e) => `${d.name}:${e.fxTarget}`));
  const conta = (re, recurso) => lista.filter((x) => re.test(x) && x.endsWith(`:${recurso}`)).length;
  ok(conta(/^Fluxo Arcano:/, 'mp') === 1 && conta(/^Manifestação Divina:/, 'hp') === 1 && conta(/Aspecto \[Caos\]:/, 'hp') === 3
     && conta(/Aspecto \[Magia\]:/, 'mp') === 6 && conta(/Aspecto \[Vida\]:/, 'hp') === 3 && conta(/^Anel de Regeneração/, 'hp') >= 1
     && conta(/^Faixa de Regeneração Arcana/, 'mp') >= 1,
     `as do livro: Fluxo Arcano e a Recuperação Arcana (Aspecto da Magia) em PM; Manifestação Divina, Aura do Caos e Forma Divina (Vida) em PV; os itens (${lista.length} no todo)`);
  ok(Object.values(PACKS).flat().every((d) => (d.system?.effects ?? []).every((e) => e.type !== 'regen' || ['hp', 'mp', 'heroic'].includes(e.target))),
     'efeitos de item com regeneração: só nos recursos');
}

console.log('5) A Criação de Criatura');
{
  const tr = (id, condicao, extra = {}) => K.itemDoTraco({ uid: 'a', id, nivel: 3, condicao, ...extra }, { nivel: 4 }, {});
  let t = tr('condicao-constante', 'regeneracao');
  ok(t.name === 'Condição Constante (Regeneração)' && t.system.mode === 'passive' && t.system.effects.length === 1 && t.system.effects[0].type === 'regen'
     && t.system.effects[0].target === 'hp' && t.system.effects[0].polarity === 'positive' && t.system.effects[0].nature === 'natural',
     'Condição Constante: Regeneração — a criatura regenera 1 PV por rodada, sempre (o efeito do sistema no traço)');
  t = tr('condicao-circunstancial', 'regeneracao', { situacao: 'debaixo d’água' });
  ok(t.system.mode === 'active' && t.system.active === false && t.system.effects[0]?.type === 'regen',
     'Condição Circunstancial: Regeneração — o traço é ligável (desligado): ligue quando a situação acontecer');
  t = tr('condicao-constante', 'invisivel');
  ok(t.system.mode === 'passive' && !t.system.effects.some((e) => e.type === 'regen'), 'as outras condições: como eram');
}

console.log('6) A migração 0.61.0');
{
  ok(sf.VERSAO_REGENERACAO === '0.61.0', 'a versão');
  // a) Uma habilidade do compêndio na ficha, como a 0.60.0 a deixava.
  const fluxo = doc('habilidades', 'Fluxo Arcano');
  const velho = copia(fluxo);
  velho.system.actions[0].appliesEffects = velho.system.actions[0].appliesEffects.map(comoAntes);
  let upd = sf.acertarRegeneracao(velho);
  ok(upd && igual(upd['system.actions'], fluxo.system.actions) && upd[`flags.${MOD}.regeneracao`] === '0.61.0' && Object.keys(upd).length === 2,
     'o Fluxo Arcano da ficha: a regeneração de antes vira a do sistema — igual à do compêndio novo');
  const migrado = copia(velho);
  aplicar(migrado, upd);
  ok(sf.acertarRegeneracao(migrado) === null, 'uma vez só (a marca)');
  delete migrado.flags[MOD].regeneracao;
  ok(sf.acertarRegeneracao(migrado) === null && sf.acertarRegeneracao(doc('habilidades', 'Golpe de Sorte')) === null,
     'e, mesmo sem a marca, a que já está em dia (ou não tem regeneração) fica');
  const aspecto = doc('habilidades', 'Segundo Aspecto [Magia]');
  const velhoAsp = copia(aspecto);
  for (const a of velhoAsp.system.actions) a.appliesEffects = (a.appliesEffects ?? []).map((e) => (e.fxType === 'regen' ? comoAntes(e) : e));
  upd = sf.acertarRegeneracao(velhoAsp);
  ok(upd && igual(upd['system.actions'], aspecto.system.actions), 'o Aspecto da Magia (Sentido e Forma Divina): igual ao novo');
  // b) A mão: outra quantidade fica.
  const mao = copia(velho);
  mao.system.actions[0].appliesEffects[0].tickHealAmount = '2';
  ok(sf.acertarRegeneracao(mao) === null, 'a regeneração feita à mão com 2 por rodada: fica como está');

  // c) A Regeneração Arcana de antes (o lembrete sem automação), como a 0.60.0 a fazia.
  const faixa = doc('itens-magicos', 'Faixa de Regeneração Arcana (Maior)');
  const velha = copia(faixa);
  const [ativ] = velha.system.actions;
  const nova0 = ativ.appliesEffects[0];
  ativ.appliesEffects = [{ ...nova0, fxType: 'bonus', fxTarget: 'all', fxValue: '0', escalation: [],
    label: `${faixa.name}: ${R.REGENERACAO_ARCANA_ANTES}` }];
  velha.system.description = faixa.system.description.replace(`<br><em>${R.OBS_DA_REGENERACAO_ARCANA}</em>`, '')
    .replace('<b>3 PM por uso</b>)', '<b>3 PM por uso</b>) <em>(sem automação: aplique pela descrição)</em>');
  ok(velha.system.description !== faixa.system.description && /sem automação/.test(velha.system.description), '(a de antes, montada)');
  upd = sf.acertarRegeneracao(velha);
  ok(upd && igual(upd['system.actions'][0].appliesEffects, faixa.system.actions[0].appliesEffects),
     'a Faixa de Regeneração Arcana da ficha: a ativação ganha a regeneração de 1 PM com o lembrete do movimento — igual à nova');
  ok(upd?.['system.description'] === faixa.system.description, 'e a descrição perde o "sem automação" e ganha a observação, como a nova');
  // d) O "✦ Ativar todas" (com outra constante): o lembrete estava vinculado dentro de outro efeito.
  const combo = encantar(sintetico('Faixa'), [RA, 'iluzio-deslocamento']);
  const comoAntesDoCombo = copia(combo);
  V.desvincularItem(comoAntesDoCombo);
  for (const a of comoAntesDoCombo.system.actions) {
    const i = (a.appliesEffects ?? []).findIndex((e) => e.fxType === 'regen');
    if (i < 0) continue;
    const reg = a.appliesEffects[i];
    a.appliesEffects.splice(i, 2, { ...reg, fxType: 'bonus', fxTarget: 'all', fxValue: '0', escalation: [], label: `✦ Regeneração Arcana: ${R.REGENERACAO_ARCANA_ANTES}` });
  }
  V.vincularItem(comoAntesDoCombo);
  const todasAtiv = comoAntesDoCombo.system.actions.find((a) => /^✦ Ativar todas:/.test(a.label));
  ok(todasAtiv && !regens([todasAtiv]).length && efeitos([todasAtiv]).some((e) => String(e.label).endsWith(R.REGENERACAO_ARCANA_ANTES)), '(o combo de antes, montado)');
  upd = sf.acertarRegeneracao(comoAntesDoCombo);
  ok(upd && igual(upd['system.actions'].map((a) => a.appliesEffects), combo.system.actions.map((a) => a.appliesEffects)),
     'o "✦ Ativar todas: Regeneração Arcana + Deslocamento": desvincula, troca e vincula de novo — igual ao novo');
  // e) A lendária: o lembrete nos efeitos do item.
  const lend = encantar(sintetico('Faixa'), [RA], { lendario: true });
  const lendVelha = copia(lend);
  lendVelha.system.effects = [{ ...lend.system.effects[1], label: `✦ Regeneração Arcana: ${R.REGENERACAO_ARCANA_ANTES}` }];
  upd = sf.acertarRegeneracao(lendVelha);
  ok(upd && igual(upd['system.effects'], lend.system.effects), 'a lendária: o lembrete nos efeitos do item vira a regeneração e o lembrete novo — igual à nova');

  // f) A Regeneradora nas áreas gêmeas da 0.58.0 até a 0.60.0 (1 PV a cada disparo).
  for (const quem of ['aliados', 'voce', 'soVoce']) {
    const nova = await forjar('Barreira Arcana', 'Maior', [['Magia Regeneradora', { quem }]], [], { nome: 'Muralha Viva' });
    const velhaB = copia({ ...nova, type: 'magia' });
    const barreira = velhaB.system.actions.find((a) => B.ehAcaoDeBarreira(a) && !B.vemComABarreira(a));
    let g = velhaB.system.actions.find(B.vemComABarreira);
    if (quem === 'soVoce') {
      // A da 0.58.0 era a área gêmea pequena, no seu centro, a cada começo de turno seu.
      const i = velhaB.system.actions.indexOf(g);
      g = { ...g, ...sf.camposDaGemea(barreira, 'soVoce', true), label: g.label.replace(/ — uma vez, ao conjurar$/, ` — ${sf.QUANDO_NA_BARREIRA.soVoce}`) };
      velhaB.system.actions[i] = g;
    } else {
      Object.assign(g, sf.camposDaGemea(barreira, quem, true));
      g.label = g.label.replace(` — ${sf.QUANDO_NA_BARREIRA.dura}`, ` — ${sf.QUANDO_NA_BARREIRA.cura}`);
    }
    g.label = g.label.replace(': regeneração até o fim da cena — ', ': regenera 1 PV — ');
    g.appliesEffects = g.appliesEffects.filter((e) => e.fxType !== 'regen');
    g.heal = '1';
    upd = sf.acertarRegeneracao(velhaB);
    const gm = upd?.['system.actions']?.find(B.vemComABarreira);
    const gn = nova.system.actions.find(B.vemComABarreira);
    const r0 = regens([gm])[0];
    if (quem === 'soVoce') {
      ok(gm && String(gm.heal) === '' && gm.persistTrigger === 'both' && r0?.label === 'Muralha Viva (na barreira)' && r0.fxTarget === 'hp'
         && gm.label.endsWith(`: regeneração até o fim da cena — ${sf.QUANDO_NA_BARREIRA.soVoce}`),
         '"só em você" (a área pequena no seu centro): a regeneração em você a cada começo de turno seu, renovando — nada de 1 PV a mais');
    } else {
      ok(gm && igual(gm, gn), `"${quem}": a área gêmea vira a de agora — a regeneração até o fim da cena em quem entra (igual à nova)`);
    }
  }

  // g) A condição Regeneração das criaturas feitas antes.
  const novaT = K.itemDoTraco({ uid: 'a', id: 'condicao-constante', nivel: 3, condicao: 'regeneracao' }, { nivel: 4 }, {});
  const velhaT = copia(novaT);
  velhaT.system.effects = [];
  upd = sf.acertarRegeneracao(velhaT);
  ok(upd && igual(upd['system.effects'], novaT.system.effects) && !('system.mode' in upd), 'Condição Constante (Regeneração) de antes: ganha a regeneração, igual à nova');
  const novaC = K.itemDoTraco({ uid: 'a', id: 'condicao-circunstancial', nivel: 3, condicao: 'regeneracao', situacao: 'no fogo' }, { nivel: 4 }, {});
  const velhaC = copia(novaC);
  Object.assign(velhaC.system, { effects: [], mode: 'passive' });
  upd = sf.acertarRegeneracao(velhaC);
  ok(upd && igual(upd['system.effects'], novaC.system.effects) && upd['system.mode'] === 'active' && upd['system.active'] === false,
     'Condição Circunstancial (Regeneração — no fogo): a regeneração e o traço ligável (desligado)');
  const outra = K.itemDoTraco({ uid: 'a', id: 'condicao-constante', nivel: 3, condicao: 'invisivel' }, { nivel: 4 }, {});
  ok(sf.acertarRegeneracao(outra) === null, 'outra condição: nada');

  // h) No mundo: a migração registrada roda nos itens do módulo das fichas.
  const docFicha = (raw, ator) => ({
    raw, parent: ator, updates: [], get id() { return raw._id; }, get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; }, toObject() { return copia(raw); },
    async update(u) { this.updates.push(u); aplicar(raw, u); },
  });
  const ficha = { name: 'Lia', items: [] };
  const fluxoNaFicha = docFicha({ ...copia(velho), _id: 'fluxo0000000001', type: 'habilidade',
    _stats: { compendiumSource: `Compendium.${MOD}.habilidades.Item.${fluxo._id}` } }, ficha);
  const faixaNaFicha = docFicha({ ...copia(velha), _id: 'faixa0000000001', type: 'equipamento', flags: { [MOD]: { encantamentos: [] } } }, ficha);
  ficha.items.push(fluxoNaFicha, faixaNaFicha);
  const pacote = (nome) => ({ metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.${nome}`,
    getIndex: async () => PACKS[nome].map((x) => ({ _id: x._id, name: x.name, type: x.type })),
    async getDocument(id) { return { toObject: () => copia(PACKS[nome].find((x) => x._id === id)) }; } });
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha],
    packs: [pacote('habilidades'), pacote('itens-magicos'), pacote('magias')] };
  avisos.length = 0;
  await mig.migrarMundo(mundo);
  ok(regens(fluxoNaFicha.raw.system.actions).length === 1 && !antigasEm(fluxoNaFicha.raw.system.actions).length
     && fluxoNaFicha.raw.flags?.[MOD]?.regeneracao === '0.61.0',
     'no mundo: o Fluxo Arcano da ficha passa a usar a regeneração do sistema');
  ok(regens(faixaNaFicha.raw.system.actions).length === 1 && faixaNaFicha.raw.system.description === faixa.system.description,
     'e a Faixa de Regeneração Arcana também');
  ok(avisos.some((m) => /regeneração do sistema/.test(m)), `o Mestre é avisado: ${avisos.find((m) => /regeneração do sistema/.test(m)) ?? '(nenhum aviso)'}`);
}

console.log('7) O validador');
{
  let [cod, saida] = validar('habilidades', [doc('habilidades', 'Fluxo Arcano'), doc('habilidades', 'Terceiro Aspecto [Magia]')]);
  ok(cod === 0, `as do compêndio passam: ${saida.trim().split('\n')[0]}`);
  const velho = doc('habilidades', 'Fluxo Arcano');
  velho.system.actions[0].appliesEffects = velho.system.actions[0].appliesEffects.map(comoAntes);
  [cod, saida] = validar('habilidades', [velho]);
  ok(cod !== 0 && /a regeneração é o efeito "regen" do sistema/.test(saida), 'a regeneração de antes (o tickHeal) no compêndio: erro');
  const alvoRuim = doc('habilidades', 'Fluxo Arcano');
  alvoRuim.system.actions[0].appliesEffects[0].fxTarget = 'all';
  [cod, saida] = validar('habilidades', [alvoRuim]);
  ok(cod !== 0 && /applies regen com alvo 'all'/.test(saida), 'regeneração sem recurso (PV, PM ou PH): erro');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
