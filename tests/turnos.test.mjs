// Testes das ações extras e da duração em turnos (sistema de 14/12): node tests/turnos.test.mjs
// (após python3 scripts/generate.py). Confere no compêndio o que vale "neste turno" (1 turno, não 1
// rodada), as ações a mais (do próprio turno: 1 turno; a reação: 1 rodada), o Inspirado que atravessa o
// turno do aliado (2 rodadas), o Replicar que devolve a ação padrão (Recuperação de recurso), a Criação
// de Magias (o turno na escada da Duradoura, o bônus do Replicar e do Simular) e a migração das fichas.
import fs from 'fs';

class ApplicationV2 { constructor(o = {}) { this.options = o; } }
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };

const raiz = new URL('..', import.meta.url).pathname;
const todos = [];
for (const pack of fs.readdirSync(`${raiz}/packs-source`)) {
  for (const f of fs.readdirSync(`${raiz}/packs-source/${pack}`)) {
    if (f.endsWith('.json')) todos.push({ pack, doc: JSON.parse(fs.readFileSync(`${raiz}/packs-source/${pack}/${f}`, 'utf8')) });
  }
}
const doc = (pack, nome) => {
  const d = todos.find((x) => x.pack === pack && x.doc.name === nome)?.doc;
  if (!d) throw new Error(`${pack}: ${nome}`);
  return JSON.parse(JSON.stringify(d));
};
const magias = todos.filter((x) => x.pack === 'magias').map((x) => x.doc)
  .map((raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
    toObject() { return JSON.parse(JSON.stringify({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} })); } }));
globalThis.game = { packs: new Map([['ligeia-livro-do-jogador.magias', { getDocuments: async () => magias }]]), items: [], actors: [] };

const sf = await import(new URL('../esmodules/spellforge.mjs', import.meta.url).href);
// Os efeitos de uma ação com os vinculados no degrau 0 (vinculos.mjs) de volta à parte.
const { desvincularEfeitos } = await import(new URL('../esmodules/vinculos.mjs', import.meta.url).href);
const fxDe = (aps) => desvincularEfeitos(aps ?? []);
const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
/** Todas as ações de um documento, com as das habilidades-chave de uma vocação. */
const acoesDe = (d) => [...(d.system?.actions ?? []), ...(d.system?.keySkills ?? []).flatMap((k) => k.system?.actions ?? [])];
/** Os efeitos aplicados de todo o compêndio (com o documento, o item de onde vêm — a habilidade-chave, numa vocação — e a ação). */
const efeitos = todos.flatMap(({ pack, doc: d }) => [d, ...(d.system?.keySkills ?? [])]
  .flatMap((it) => (it.system?.actions ?? []).flatMap((a) => fxDe(a.appliesEffects).map((e) => ({ pack, d, it, a, e })))));
const umTurno = (e) => e.durationMode === 'turns' && String(e.durationRounds) === '1';
const umaRodada = (e) => e.durationMode === 'rounds' && String(e.durationRounds) === '1';

console.log('1) O que vale "neste turno" dura 1 turno');
// Os efeitos levam o nome do item (nomes.mjs): achados pelo item e pela ação que os aplica.
const mirando = efeitos.filter((x) => /^Mirar com /.test(x.a.label) || /^(Exímio Atirador|Atirador em Movimento)\b.*\bmirar\b/i.test(x.a.label));
ok(mirando.length > 30 && mirando.every((x) => umTurno(x.e) && x.e.label === x.it.name),
   `os ${mirando.length} Mirar (armas, itens mágicos, Atirador em Movimento, Exímio Atirador) duram 1 turno — o ataque deste turno, não as reações até a sua vez voltar (o efeito com o nome do item)`);
const porAcao = (item, acao) => efeitos.filter((x) => (item instanceof RegExp ? item.test(x.it.name) : x.it.name === item) && acao.test(x.a.label ?? ''));
const casos = [
  [['Atirador', /^Atirador — usar o movimento/], 'Atirador (sem reações de ataque neste turno)'],
  [['Atirador', /^Atirador \(A\) — usar o movimento/], 'Atirador (A): +1 dado neste turno'],
  [['Desengajar', /^Desengajar \(A\)/], 'Desengajar: sem reações de ataque neste movimento'],
  [['Ferocidade Primitiva', /^Investida feroz/], 'Investida feroz: o ataque logo depois do deslocamento'],
  [['Guia Divino', /^Guia Divino/], 'Guia Divino: a nova rolagem'],
  [['Caçada de Sangue', /^Caçada de Sangue/], 'Caçada de Sangue: o ataque contra a criatura ferida'],
  [[/^(Primeiro|Segundo|Terceiro) Aspecto \[Destruição\]$/, /^Sentido Divino \(Destruição\)/], 'Sentido Divino (Destruição): a próxima Conjuração'],
  [['Asas', /^Asas \(A\)/], 'Asas (A): voar o dobro neste movimento'],
];
for (const [[item, acao], nome] of casos) {
  const l = porAcao(item, acao);
  ok(l.length > 0 && l.every((x) => umTurno(x.e)), `${nome} — 1 turno (${l.length})`);
}
const manobras = efeitos.filter((x) => /^Manobra: /.test(x.a.label));
ok(manobras.length >= 20 && manobras.every((x) => umTurno(x.e)),
   `as ${manobras.length} Manobras com armas: o bônus vale no ataque que vem logo depois — 1 turno (na de reação, o turno de quem provocou)`);
// O que é de rodada continua de rodada.
const incauto = porAcao('Guerreiro Incauto', /^Postura incauta/).filter((x) => x.e.fxTarget === 'indefeso');
const espiritos = porAcao(/^Espírito Guardião \[/, /1 rodada/);
const finta = porAcao('Furtividade', /^Finta \(A\)/).filter((x) => x.e.fxTarget === 'indefeso');
ok(incauto.length === 2 && espiritos.length >= 10 && finta.length === 1
   && [...incauto, ...espiritos, ...finta].every((x) => umaRodada(x.e)),
   'o que o livro diz "até o começo do seu próximo turno" ou "por uma rodada" continua 1 rodada (Guerreiro Incauto, Espírito Guardião, a Finta)');
const inspirado = porAcao('Inspirar', /^Inspirar/);
ok(inspirado.length >= 4 && inspirado.every((x) => x.e.durationMode === 'rounds' && String(x.e.durationRounds) === '2'),
   'Inspirado: 2 rodadas — a rodada desce no começo do turno de quem carrega; com 1, acabava justo quando o turno do aliado começava');

console.log('2) Ações a mais: as do turno duram o turno; a reação, a rodada');
const impulso = efeitos.filter((x) => /^Impulso de Combate: \+1 ação padrão/.test(x.e.label));
ok(impulso.length === 10 && impulso.every((x) => x.e.fxType === 'action' && x.e.fxTarget === 'acao:standard' && umTurno(x.e) && /neste turno/.test(x.e.label)),
   'Impulso de Combate (habilidade e chave do Guerreiro): cada ataque extra é +1 ação padrão neste turno');
const itemFx = (nome) => doc('itens-magicos', nome).system.actions.flatMap((a) => fxDe(a.appliesEffects)).filter((e) => e.fxType === 'action');
const veloz = itemFx('Arco Longo Veloz (Intermediário)');
ok(veloz.length === 1 && veloz[0].fxTarget === 'acao:standard' && umTurno(veloz[0]), 'Veloz: o ataque adicional — +1 ação padrão neste turno');
const botas = itemFx('Botas de Movimento Rápido (Intermediário)');
ok(botas.length === 1 && botas[0].fxTarget === 'acao:movement' && umTurno(botas[0]), 'Movimento Rápido: +1 movimento neste turno');
const cinto = itemFx('Cinto de Reflexos Rápidos (Intermediário)');
ok(cinto.length === 1 && cinto[0].fxTarget === 'acao:reaction' && umaRodada(cinto[0]), 'Reflexos Rápidos: +1 reação nesta rodada (a reação é no turno dos outros)');
const anel = itemFx('Anel de Aceleração (Maior)');
ok(anel.length === 4 && ['standard', 'movement', 'simple'].every((t) => anel.some((e) => e.fxTarget === `acao:${t}` && umTurno(e)))
   && anel.some((e) => e.fxTarget === 'acao:reaction' && umaRodada(e)),
   'Aceleração (um turno adicional): +1 padrão, +1 movimento e +1 rápida neste turno, e +1 reação nesta rodada');
const rapidez = itemFx('Poção de Rapidez (Ação)');
ok(rapidez.length === 1 && rapidez[0].durationMode === 'scene', 'Rapidez: +1 ação por turno, até o fim da cena (não muda)');
const vel = doc('magias', 'Velocidade').system.actions[0].appliesEffects[0];
const lent = fxDe(doc('magias', 'Lentidão').system.actions[0].appliesEffects).find((e) => e.fxType === 'action');
ok(vel.fxTarget === 'acao:movement' && vel.durationMode === 'scene' && lent.fxTarget === 'acao:reaction' && lent.fxValue === '-1',
   'Velocidade (+1 movimento por turno) e Lentidão (sem reações) continuam "Ações por rodada" pela cena');
const replicar = doc('magias', 'Replicar').system.actions[0];
const devolve = replicar.appliesEffects.find((e) => e.fxType === 'restore');
ok(devolve?.fxTarget === 'standard' && devolve.fxValue === '1' && replicar.actionCost === 'reaction' && /ação padrão que ela gastou volta/.test(replicar.label),
   'Replicar: a criatura repete a ação — a Recuperação de recurso devolve a ação padrão que ela gastou (na ficha de outro, pelo Mestre)');
ok(replicar.aaConfig?.metaData?.chave && !/healing/.test(replicar.aaConfig.metaData.chave),
   'Replicar: devolver a ação não é cura — a animação é a do pluribus, não a do Cure Wounds');

console.log('3) Criação de Magias');
ok(sf.modoDaDuracao('Um turno') === 'turns' && sf.modoDaDuracao('Uma rodada') === 'rounds' && sf.degrau('turns') === 'rounds'
   && sf.TEXTO_DURACAO.turns === 'Um turno' && sf.ESCADA_DURACAO[0] === 'turns',
   'a escada da Duradoura começa no turno: um turno → uma rodada → uma cena…');
const base = (n) => magias.find((m) => m.name === n);
const pecsDe = (nome, re) => sf.parsePeculiaridades(base(nome)).filter((p) => re.test(p.texto));
const cria = (nome, tier, { pecs = [], palavras = [], metas = [] } = {}) => {
  const st = { base: base(nome), tier, nome: '', palavra1: base(nome).system.wordId, pecs, ajuste: 0 };
  palavras.forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: sf.METAMAGIAS[w].find((m) => m.name === metas[i]), [`escolha${i + 2}`]: {} }));
  return sf.construirMagia(st, { animar: false });
};
const rep = await cria('Replicar', 'Menor', { pecs: pecsDe('Replicar', /\+1 para rolagens/) });
const repFx = rep.system.actions[0].appliesEffects;
ok(repFx.some((e) => e.fxType === 'restore' && e.fxTarget === 'standard') && repFx.some((e) => e.fxType !== 'restore' && e.label === rep.name && umTurno(e)),
   'Replicar criado: devolve a ação padrão, e o +1 na ação repetida dura 1 turno');
const sim = await cria('Simular', 'Menor', { pecs: pecsDe('Simular', /\+1 para a rolagem/) });
ok(sim.system.actions.flatMap((a) => a.appliesEffects ?? []).some((e) => e.label === sim.name && umTurno(e) && Number(e.fxValue) === 1),
   'Simular criado: o +1 na ação copiada dura 1 turno');
const repDur = await cria('Replicar', 'Intermediária', { palavras: ['saeculorum'], metas: ['Magia Duradoura'] });
ok(repDur.system.actions[0].appliesEffects.every((e) => e.fxType !== 'restore' || e.durationMode === 'turns'),
   'a Duradoura não "prolonga" a ação que volta (a Recuperação é instantânea)');
const velT = await cria('Velocidade', 'Maior', { pecs: pecsDe('Velocidade', /recebe um turno adicional/) });
const velFx = velT.system.actions.flatMap((a) => a.appliesEffects ?? []).filter((e) => e.fxType === 'action');
ok(velFx.length === 1 && velFx[0].fxTarget === 'acao:turno' && velFx[0].durationMode === 'scene',
   'Velocidade com "um turno adicional": +1 de cada ação por rodada, pela cena');

console.log('4) As fichas de antes: a migração acerta as durações uma vez');
// Uma ficha antiga: as durações de antes (1 rodada) e os rótulos de antes (o nome do que o efeito
// faz — o do item é da 0.39.0).
const voltar = (d, fn) => { for (const a of acoesDe(d)) for (const e of a.appliesEffects ?? []) fn(a, e); return d; };
const MIRANDO = 'Mirando (+1 no próximo ataque à distância)';
const arcoVelho = voltar(doc('equipamentos', 'Arco Longo'), (a, e) => { if (/^Mirar com /.test(a.label)) { e.label = MIRANDO; e.durationMode = 'rounds'; e.durationRounds = '1'; } });
let upd = mig.acertarTurnos(arcoVelho);
ok(upd && upd['system.actions'].flatMap((a) => a.appliesEffects ?? []).filter((e) => /^Mirando/.test(e.label)).every(umTurno)
   && upd['flags.ligeia-livro-do-jogador.turnos'] === mig.VERSAO_TURNOS, 'o Mirar de um Arco Longo antigo passa a 1 turno (e fica marcado)');
ok(mig.acertarTurnos({ ...arcoVelho, flags: { 'ligeia-livro-do-jogador': { turnos: '0.25.0' } } }) === null, 'uma vez só por item');
const arcoMexido = voltar(doc('equipamentos', 'Arco Longo'), (a, e) => { if (/^Mirar com /.test(a.label)) { e.label = MIRANDO; e.durationMode = 'rounds'; e.durationRounds = '2'; } });
ok(mig.acertarTurnos(arcoMexido) === null, 'o Mirar que você mudou à mão (2 rodadas) fica como está');
const guerreiro = voltar(doc('vocacoes', 'Guerreiro'), (a, e) => {
  if (/^Impulso de Combate/.test(e.label)) { e.label = e.label.replace('(neste turno)', '(nesta rodada)'); e.durationMode = 'rounds'; e.durationRounds = '1'; }
});
for (const a of acoesDe(guerreiro)) a.label = a.label.replace('ataques extras neste turno', 'ataques extras nesta rodada');
upd = mig.acertarTurnos(guerreiro);
const impNovo = (upd?.['system.keySkills'] ?? []).flatMap((k) => k.system?.actions ?? []).filter((a) => /^Impulso de Combate/.test(a.label));
ok(impNovo.length === 1 && /neste turno/.test(impNovo[0].label) && impNovo[0].appliesEffects.every((e) => umTurno(e) && /neste turno/.test(e.label)),
   'a chave do Guerreiro (Impulso de Combate) numa vocação antiga: neste turno');
const anelVelho = doc('itens-magicos', 'Anel de Aceleração (Maior)');
anelVelho.system.actions[0].appliesEffects = [{ ...anelVelho.system.actions[0].appliesEffects[0], label: 'Aceleração: +1 turno (+1 de cada ação) nesta rodada',
  fxTarget: 'acao:turno', durationMode: 'rounds', durationRounds: '1' }];
upd = mig.acertarTurnos(anelVelho);
const acelNova = upd?.['system.actions'][0].appliesEffects ?? [];
ok(acelNova.length === 4 && acelNova.filter(umTurno).length === 3 && acelNova.filter(umaRodada).length === 1,
   'a Aceleração antiga (+1 turno nesta rodada) vira as três ações do turno e a reação da rodada');
const repVelho = doc('magias', 'Replicar');
repVelho.system.actions[0].label = 'Replicar (reação — a criatura repete a ação que engatilhou a magia; você paga os custos dela)';
repVelho.system.actions[0].appliesEffects = [];
upd = mig.acertarTurnos(repVelho);
ok(upd?.['system.actions'][0].appliesEffects.some((e) => e.fxType === 'restore' && e.fxTarget === 'standard')
   && /ação padrão que ela gastou volta/.test(upd['system.actions'][0].label), 'o Replicar antigo passa a devolver a ação padrão');
const bardo = voltar(doc('habilidades', 'Inspirar'), (a, e) => { if (/^Inspirar/.test(a.label)) { e.label = 'Inspirado: 1D em uma rolagem'; e.durationRounds = '1'; } });
upd = mig.acertarTurnos(bardo);
ok(upd?.['system.actions'].flatMap((a) => a.appliesEffects ?? []).every((e) => !/^Inspirado/.test(e.label) || String(e.durationRounds) === '2'),
   'o Inspirado antigo (1 rodada) passa a 2');
ok(mig.acertarTurnos(doc('magias', 'Esfera Ígnea')) === null, 'o que não tem nada disso não muda');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
