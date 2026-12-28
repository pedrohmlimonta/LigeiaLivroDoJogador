// Testes da Criação de Criatura (Guia de Criação de Monstros): node tests/criaturas.test.mjs
// (depois de python3 scripts/generate.py).
//   - as tabelas do guia: o desafio (1 a 25), os tamanhos, as armas naturais,
//     os tipos (PV, PM e os traços de graça), as origens e os 61 traços;
//   - as contas: os pontos de atributo, de habilidade (o triplo do humanoide
//     fora da vocação; as Aptidões Inferiores) e de traço (o tamanho e as
//     desvantagens dão pontos), os PV e PM, o tesouro;
//   - os problemas (o que falta escolher, o que passa dos pontos, proteção e
//     vulnerabilidade ao mesmo tipo, o vínculo arcano repetido);
//   - o que vai para a ficha: os atributos, o nível (o desafio 1, nível 0 no
//     guia), o tipo de criatura, os traços com os efeitos do sistema, os
//     ataques como EQUIPAMENTOS (28/12: as armas naturais com as tipagens
//     Naturais, Desarmado e Corpo a Corpo; o do Ataque Especial sem tipagem;
//     e o que os traços vinculados mudam neles), a vocação do humanoide, as
//     habilidades e as magias das palavras — com LIGEIA_SISTEMA, a Usar
//     Armas [Naturais] conferida nas Garras pelo effects.mjs do sistema;
//   - as fichas de antes da 0.53.0: os ataques-traço viram equipamentos;
//   - a janela, passo a passo, numa ficha de NPC.
import fs from 'fs';
import path from 'path';

class ApplicationV2 {
  #element = null;
  options;
  constructor(options = {}) { this.options = { ...this.constructor.DEFAULT_OPTIONS, ...options }; }
  get element() { return this.#element; }
  async render() {
    const conteudo = { filho: null, replaceChildren(x) { this.filho = x; } };
    this.#element = conteudo;
    this._replaceHTML(await this._renderHTML(), conteudo);
    return this;
  }
  async close() { this.fechada = true; }
}
const avisos = [];
globalThis.foundry = { utils: {}, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]) } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };
globalThis.CONFIG = { LIGEIA: { skillCost: { B: 20, A: 40, E: 80 }, offListMultiplier: 2 } };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const src = path.join(raiz, 'packs-source');
const pack = (p) => fs.readdirSync(path.join(src, p)).map((f) => JSON.parse(fs.readFileSync(path.join(src, p, f), 'utf8')));
const comoDoc = (p, d) => ({ ...d, uuid: `Compendium.${MOD}.${p}.Item.${d._id}`, toObject: () => JSON.parse(JSON.stringify(d)) });
const PACKS = {};
for (const p of ['racas', 'herancas', 'vocacoes', 'organizacoes', 'habilidades', 'complicacoes', 'equipamentos', 'magias']) {
  PACKS[p] = pack(p).map((d) => comoDoc(p, d));
}
const jogo = {
  packs: new Map(Object.entries(PACKS).map(([p, docs]) => [`${MOD}.${p}`, { getDocuments: async () => docs }])),
  items: [], user: { id: 'u1' }, settings: { get: () => { throw new Error('sem configuração'); } },
};
globalThis.game = jogo;

const C = await import('../esmodules/criacao.mjs');
const D = await import('../esmodules/criaturas-dados.mjs');
const K = await import('../esmodules/criaturas.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const cat = await C.carregarCatalogo(jogo);
const chave = (nome) => cat.habilidades.find((h) => h.name === nome)?.chave;
const H = (nome) => cat.habilidades.find((h) => h.name === nome);
/** Um estado com o que se pede por cima do novo. */
const estado = (extra = {}) => ({ ...K.estadoDaCriatura(), limpar: false, ...extra });
/** Um traço escolhido. */
let seq = 0;
const traco = (id, nivel = 0, escolhas = {}) => ({ uid: `t${++seq}`, id, nivel, ...escolhas });

console.log('1) As tabelas do guia');
ok(D.DESAFIOS.length === 25 && D.DESAFIOS.every(([d], i) => d === i + 1), 'o desafio vai de 1 a 25');
const l1 = D.linhaDoDesafio(1); const l6 = D.linhaDoDesafio(6); const l11 = D.linhaDoDesafio(11); const l25 = D.linhaDoDesafio(25);
ok(l1.atributos === 12 && l1.max === 4 && l1.nivel === 0 && l1.habilidades === 30 && l1.tracos === 1
   && l6.atributos === 24 && l6.max === 8 && l6.nivel === 3 && l6.habilidades === 270 && l6.tracos === 6
   && l11.nivel === 6 && l11.habilidades === 590 && l25.atributos === 62 && l25.max === 18 && l25.habilidades === 2060 && l25.tracos === 25,
   'as linhas da tabela (1: 12 pts, máx. 4, nível 0, 30, 1; 6: 24, 8, 3, 270, 6; 11: nível 6; 25: 62, 18, 6, 2.060, 25)');
ok(D.linhaDoDesafio(0).desafio === 1 && D.linhaDoDesafio(40).desafio === 25 && D.linhaDoDesafio('7').desafio === 7, 'fora de 1–25, o mais perto');
const t = D.TAMANHOS;
ok(Object.keys(t).length === 10 && t.minusculo.custo === -4 && t.grande.custo === 2 && t.continental.custo === 10
   && t.medio.bipede === 5 && t.medio.quadrupede === 7 && t.continental.quadrupede === 30 && t.imenso.pv === 10 && t.colossal.armas === 4 && t.enorme.alcance === 2,
   'os 10 tamanhos com o custo, o deslocamento bípede/quadrúpede, os PV, as armas e o alcance');
ok(D.ARMAS_NATURAIS.garras.dano.grande === 2 && D.ARMAS_NATURAIS.presas.dano.continental === 7 && D.ARMAS_NATURAIS.ferroes.dano.miudo === -2
   && D.ARMAS_NATURAIS.punhos.tipo === 'concussao' && D.ARMAS_NATURAIS.presas.tipo === 'perfuracao',
   'as armas naturais por tamanho (Garras Grande +2; Presas Continental +7; Ferrões Miúdo −2)');
const sistemaTipos = ['aberracao', 'besta', 'construto', 'dragao', 'extraplanar', 'fada', 'fera', 'inseto', 'gigante', 'humanoide', 'morto_vivo', 'planta'];
ok(Object.keys(D.TIPOS).sort().join() === [...sistemaTipos].sort().join() && D.TIPOS.dragao.pv === 4 && D.TIPOS.dragao.pm === 3
   && D.TIPOS.construto.pv === 3 && D.TIPOS.fada.pm === 3 && D.TIPOS.morto_vivo.pv === 4,
   'os 12 tipos com os ids do sistema e os PV/PM do guia');
const gratis = Object.values(D.TIPOS).flatMap((tp) => tp.tracos('fogo'));
ok(gratis.every((g) => D.TRACO[g.id] && g.nivel < D.TRACO[g.id].niveis.length) && D.TIPOS.construto.tracos().length === 10 && D.TIPOS.morto_vivo.tracos().length === 8,
   'os traços de graça dos tipos existem no catálogo (o constructo tem 10; o morto-vivo, 8)');
ok(Object.keys(D.ORIGENS).length === 13 && D.TRACOS.length === 61 && D.TRACOS.every((tr) => tr.niveis.every((n) => Number.isInteger(n.custo) && n.texto)),
   '13 origens e 61 traços, cada nível com o custo e o texto');
ok(D.poderDoValor(5).poder === 'Alto' && D.poderDoValor(0).poder === 'Nulo' && D.poderDoValor(14).poder === 'Lendário', 'o valor dos atributos (5: Alto; 0: Nulo; 14: Lendário)');

console.log('2) Os pontos de traço, de atributo e de habilidade');
let e = estado({ desafio: 6, tamanho: 'grande' });
ok(K.contaDosTracos(e).resta === 4, 'desafio 6 (6 pts) com o tamanho Grande (2): restam 4');
e.tracos = [traco('vulnerabilidade', 0, { danos: ['fogo'] }), traco('voar', 1)];
ok(K.contaDosTracos(e).resta === 3, 'a Vulnerabilidade (−1) dá 1; o Voar no nível 2 tira 2: restam 3');
ok(K.contaDosTracos(estado({ desafio: 1, tamanho: 'minusculo' })).resta === 5, 'Minúsculo dá 4 pontos: o desafio 1 fica com 5');
e = estado({ desafio: 6, atributos: { forca: 8, agilidade: 3, vigor: 7, mente: 3, percepcao: 3 } });
ok(K.contaDosAtributos(e).resta === 0 && K.contaDosAtributos(e).max === 8, 'os 24 pontos do desafio 6 distribuídos (máximo 8)');
ok(K.mudarAtributoDaCriatura(e.atributos, 'forca', 1, 8).forca === 8 && K.mudarAtributoDaCriatura({ forca: 0 }, 'forca', -1, 8).forca === 0
   && K.definirAtributoDaCriatura(e.atributos, 'mente', '9', 8) === e.atributos && K.definirAtributoDaCriatura(e.atributos, 'mente', '6', 8).mente === 6,
   'cada atributo de 0 ao máximo (o + para no 8; o − no 0; o 9 digitado não entra)');
e.tracos = [traco('atributos-inferiores', 2, { atributo: 'forca' }), traco('atributos-inferiores', 0, { atributo: 'percepcao' })];
ok(K.atributosFinais(e).forca === 6 && K.atributosFinais(e).percepcao === 1 && K.contaDosTracos(e).resta === 10,
   'Atributos Inferiores: −2 na Força (−3 pts) e na Percepção (−1 pt), depois de distribuídos — e dão 4 pontos de traço');
e = estado({ desafio: 6, tipo: 'dragao', habilidades: [{ chave: chave('Lidar com Venenos'), nivel: 'E' }, { chave: chave('Mestre Conjurador'), nivel: 'E' }] });
let hb = K.contaDasHabilidades(e, cat);
ok(hb.total === 270 && hb.gasto === 140 + 80 && hb.resta === 50, 'uma criatura paga o preço normal: Lidar com Venenos no Épico 20+40+80 = 140, Mestre Conjurador 80 — restam 50 de 270');
e.tracos = [traco('aptidoes-inferiores'), traco('aptidoes-inferiores')];
ok(K.contaDasHabilidades(e, cat).total === 210, 'duas Aptidões Inferiores: −60 pontos de habilidade');
const guerreiro = cat.vocacoes.find((v) => v.name === 'Guerreiro');
e = estado({ desafio: 4, tipo: 'humanoide', vocacao: guerreiro.chave, habilidades: [{ chave: chave('Atletismo'), nivel: 'B' }, { chave: chave('Lidar com Venenos'), nivel: 'B' }] });
hb = K.contaDasHabilidades(e, cat);
ok(hb.linhas[0].total === 10 && hb.linhas[1].total === 60 && hb.ctxH.chaves.has('impulso de combate'),
   'o humanoide (Guerreiro): Atletismo, da vocação, 10; Lidar com Venenos, fora, o triplo (60); a chave é de graça');
const oferta = K.habilidadesParaCriatura(e, cat);
ok(oferta.listas.some((h) => h.name === 'Acrobacia') && oferta.fora.some((h) => h.name === 'Magia Silenciosa')
   && ![...oferta.listas, ...oferta.fora].some((h) => h.name === 'Impulso de Combate' || h.name === 'Atletismo'),
   'a janela do humanoide: as da vocação (com a progressão) e as de fora; sem a chave e as já escolhidas');

console.log('3) PV, PM e tesouro');
e = estado({ desafio: 6, tipo: 'dragao', tamanho: 'grande', atributos: { forca: 8, agilidade: 3, vigor: 7, mente: 3, percepcao: 3 } });
let rec = K.recursosDaCriatura(e, cat);
ok(rec.pv === 7 + 2 + 4 + 3 && rec.pm === 3 + 3 + 3 && rec.ph === 3, 'PV = Vigor 7 + 2 (Grande) + 4 (dragão) + 3 (nível) = 16; PM = Mente 3 + 3 + 3 = 9; PH = 3');
let tes = K.tesouroDaCriatura(e, cat);
ok(tes.quarto === 6 && tes.porAtributos.join() === 'Bens,Consumíveis Mágicos' && tes.doTipo.length === 3,
   'tesouro: acima de 6 (um quarto de 24), o Vigor 7 dá Bens e a Força 8, Consumíveis Mágicos; o dragão, mais três rolagens');
rec = K.recursosDaCriatura(estado({ desafio: 4, tipo: 'humanoide', vocacao: guerreiro.chave, atributos: { forca: 6, agilidade: 4, vigor: 5, mente: 2, percepcao: 3 } }), cat);
ok(rec.pv === 5 + 0 + C.valorDe(guerreiro.system.hpBonus) + 2, `o humanoide: os PV da vocação (Guerreiro +${guerreiro.system.hpBonus})`);

console.log('4) Os problemas');
let probs = K.problemasDaCriatura(estado(), cat);
ok(probs.some((p) => p.startsWith('Escolha o tipo')) && probs.some((p) => p.startsWith('Escolha a origem')) && probs.some((p) => p.startsWith('Distribua os 12')),
   'sem nada: o tipo, a origem e os 12 pontos de atributo');
e = estado({ desafio: 6, tipo: 'dragao', origem: 'aagn', atributos: { forca: 8, agilidade: 3, vigor: 7, mente: 3, percepcao: 3 } });
ok(K.problemasDaCriatura(e, cat).join() === 'Escolha o elemento do dragão (passo 1).', 'o dragão pede o elemento');
e.escolhaDoTipo = 'fogo';
e.tracos = [traco('imunidade-dano', 0), traco('protecao-natural', 0, { danos: ['frio'] }), traco('vulnerabilidade', 0, { danos: ['frio'] }), traco('vinculo-arcano', 0, { palavra: 'ignis' })];
probs = K.problemasDaCriatura(e, cat);
ok(probs.some((p) => p.startsWith('Imunidade a Dano: escolha tipos de dano')) && probs.some((p) => p.includes('Proteção e Vulnerabilidade ao mesmo tipo de dano (Frio)'))
   && probs.some((p) => p.includes('palavra arcana diferente')),
   'a imunidade sem o tipo, proteção e vulnerabilidade ao Frio, e o vínculo com ignis repetido (o do dragão de fogo)');
e.tracos = [traco('imunidade-dano', 2, { danos: ['frio', 'acido', 'raio'] }), traco('armadura-natural', 2), traco('voar', 1)];
probs = K.problemasDaCriatura(e, cat);
ok(probs.length === 1 && probs[0] === 'O tamanho e os traços passam dos pontos de traço em 4.', 'traços de 10 pontos com 6: passa em 4');

console.log('5) O que vai para a ficha');
const garras = { uid: 'a1', arma: 'garras', nome: 'Garras', atributo: 'forca' };
const mordida = { uid: 'a2', arma: 'presas', nome: 'Mordida', atributo: 'forca' };
e = estado({
  desafio: 6, tipo: 'dragao', origem: 'aagn', escolhaDoTipo: 'fogo', tamanho: 'grande', locomocao: 'quadrupede',
  atributos: { forca: 8, agilidade: 3, vigor: 7, mente: 3, percepcao: 3 },
  habilidades: [{ chave: chave('Palavra Arcana [ignis]'), nivel: 'B' }, { chave: chave('Atletismo'), nivel: 'A' }],
  ataques: [garras, mordida],
  tracos: [traco('voar', 1), traco('dano-adicional', 0, { dano: 'fogo', ataque: 'a1' }), traco('ataque-especial', 1, { nomeAtaque: 'Sopro', atributo: 'vigor', dano: 'fogo' }),
    traco('vulnerabilidade', 0, { danos: ['frio'] })],
});
ok(!K.problemasDaCriatura(e, cat).length, 'o dragão de fogo Grande quadrúpede, desafio 6, sem problemas');
let plano = K.montarCriatura(e, cat);
const at = plano.atualizacao;
ok(at['system.details.level'] === 3 && at['system.details.creatureType'] === 'dragao' && at['system.attributes.forca.value'] === 8
   && at['system.attributes.vigor.dice'] === 0 && at['system.magic.knownWords'].join() === 'ignis',
   'a ficha: nível 3, tipo de criatura dragão (o da Presa de Caça), os atributos e a palavra do vínculo arcano');
const item = (nome) => plano.itens.find((i) => i.name === nome);
const efeitosDe = (nome) => item(nome)?.system?.effects ?? [];
ok(efeitosDe('Dragão (desafio 6)').map((x) => `${x.type}:${x.target}:${x.value}`).join() === 'stat:hp:4,stat:mp:3'
   && item('Dragão (desafio 6)').system.description.includes('Origem:</b> Aagn') && item('Dragão (desafio 6)').system.description.includes('+1 rolagem de Bens'),
   'o traço do tipo: +4 PV e +3 PM, a origem e o tesouro');
ok(efeitosDe('Tamanho: Grande (quadrúpede)').map((x) => `${x.type}:${x.target}:${x.value}`).join() === 'size:grande:0,stat:deslocamento:2',
   'o traço do tamanho: a categoria Grande (o sistema tira dela os PV, o alcance e o bônus de arma) e +2 de deslocamento do quadrúpede (9 − 7)');
ok(efeitosDe('Imunidade a Dano (Fogo)')[0]?.target === 'dano:fogo' && efeitosDe('Imunidade a Condição (Paralisado)')[0]?.target === 'condicao:paralisado'
   && efeitosDe('Armadura Natural (Proteção 3)').map((x) => `${x.type}:${x.damageType}:${x.value}`).join() === 'rd:corte:3,rd:concussao:3,rd:perfuracao:3'
   && item('Vínculo Arcano (ignis)') && item('Visão no Escuro (20m)') && item('Proteção Contra Magia')?.system.effects[0]?.target === 'defenseMagia',
   'os traços do dragão: imune a fogo e a Paralisado, Proteção 3 contra os três físicos, vínculo com ignis, visão no escuro 20m, + o nível nas defesas contra magia');
ok(efeitosDe('Vulnerabilidade (Frio)')[0]?.type === 'vuln' && efeitosDe('Vulnerabilidade (Frio)')[0]?.value === '4-floor(@nivel/2)'
   && efeitosDe('Vulnerabilidade (Frio)')[0]?.polarity === 'negative' && efeitosDe('Imunidade a Dano (Fogo)')[0]?.nature === 'natural',
   'a vulnerabilidade: 4 − metade do nível, negativa; os efeitos são naturais');
ok(item('Voar (21m)')?.system.description.includes('Deslocamento de voo: 21m (2 × 9 do quadrúpede Grande + Agilidade 3)'),
   'Voar no nível 2: o dobro do quadrúpede do tamanho (9) + Agilidade 3 = 21m');
ok(item('Garras')?.type === 'equipamento' && item('Garras').system.category === 'Arma Natural' && item('Garras').system.tags.join() === 'naturais,desarmado,corpo_a_corpo'
   && item('Garras').system.mode === 'passive' && item('Garras').system.qty === 1 && item('Garras').system.weight === 0
   && Object.values(item('Garras').system.cost).every((v) => v === 0) && item('Garras').flags[MOD].criatura.arma === 'garras'
   && item('Mordida')?.type === 'equipamento' && item('Mordida').system.tags.includes('naturais'),
   'as armas naturais vão como EQUIPAMENTO (28/12): Arma Natural, tipagens Naturais, Desarmado e Corpo a Corpo (as do compêndio), passivas, de graça');
ok(!plano.itens.some((i) => i.type === 'traco' && (i.system.actions ?? []).some((a) => a.canRoll && /^Ataque\b/.test(a.label))),
   'nenhum traço carrega ataque');
const acaoGarras = item('Garras').system.actions[0];
ok(acaoGarras.damage === '2' && acaoGarras.damageType === 'corte' && acaoGarras.isWeapon === false && acaoGarras.isMelee === true
   && acaoGarras.extraDamage?.[0]?.formula === '1' && acaoGarras.extraDamage[0].type === 'fogo' && acaoGarras.rollAttr === 'forca',
   'as Garras (Grande): Corte +2, corpo a corpo, sem o bônus de arma do tamanho (já está na tabela) — e o Dano Adicional de fogo vinculado');
ok(item('Mordida').system.actions[0].damage === '3' && item('Mordida').system.actions[0].damageType === 'perfuracao', 'a Mordida (Grande): Perfuração +3');
const sopro = item('Sopro')?.system.actions[0];
ok(item('Sopro')?.type === 'equipamento' && item('Sopro').system.category === 'Ataque Especial' && !item('Sopro').system.tags.length
   && sopro?.damage === 'ceil(@nivel/2)' && sopro.rollAttr === 'vigor' && sopro.damageType === 'fogo' && sopro.isMelee === false && sopro.range === '5'
   && item('Sopro').flags[MOD].criatura.ataque === 'especial',
   'o Ataque Especial (Sopro) também é equipamento, sem tipagem de arma (o guia: não é arma comum nem natural): Vigor, fogo, metade do nível para cima, 5m');
const tracoSopro = item('Ataque Especial (Sopro, 5m)');
ok(tracoSopro?.type === 'traco' && tracoSopro.system.actions.length === 1 && tracoSopro.system.actions[0].canRoll === false
   && tracoSopro.system.actions[0].label.includes('o ataque (Sopro) está nos equipamentos') && tracoSopro.system.isWeapon === false
   && tracoSopro.system.description.includes('está nos equipamentos da ficha: <b>Sopro</b>') && tracoSopro.flags[MOD].criatura.traco === 'ataque-especial',
   'o traço Ataque Especial fica (o custo, o texto), com a ação de texto apontando o equipamento');
const SIS = process.env.LIGEIA_SISTEMA ?? '';
if (SIS && fs.existsSync(`${SIS}/module/helpers/effects.mjs`)) {
  globalThis.game.modules ??= { get: () => null };
  Object.assign(globalThis.CONFIG.LIGEIA, { conditions: {}, damageTypes: {}, sizes: {}, arcaneWords: [] });
  const FX = await import(`${SIS}/module/helpers/effects.mjs`);
  const usar = { type: 'habilidade', name: 'Usar Armas [Naturais]', system: { ...cat.habilidades.find((h) => h.name === 'Usar Armas [Naturais]').system, level: 'B' } };
  const mods = FX.aggregateEffectModifiers({ items: [usar, item('Garras')], system: { appliedEffects: [] } });
  ok(FX.weaponTagsOf(item('Garras')).join() === 'naturais,desarmado,corpo_a_corpo' && mods.weapon.naturais?.bonus === 1
     && !FX.weaponTagsOf(item('Sopro')).length && !FX.weaponTagsOf({ type: 'traco', system: {} }).length,
     'o sistema (effects.mjs): a Usar Armas [Naturais] dá +1 nas Garras (as tipagens do equipamento); o Sopro, sem tipagem, não — um traço nunca teve');
}
ok(item('Palavra Arcana [ignis]')?.system.level === 'B' && item('Atletismo')?.system.level === 'A'
   && plano.magias.map((m) => m.name).sort().join() === 'Combustão,Esfera Ígnea',
   'as habilidades (Atletismo no Avançado) e as magias menores de ignis (Combustão e Esfera Ígnea)');
// O desafio 1: nível 0 no guia.
e = estado({ desafio: 1, tipo: 'fera', origem: 'natural', atributos: { forca: 3, agilidade: 3, vigor: 3, mente: 1, percepcao: 2 } });
plano = K.montarCriatura(e, cat);
ok(plano.atualizacao['system.details.level'] === 1 && plano.itens[0].system.effects.map((x) => `${x.target}:${x.value}`).join() === 'hp:3,hp:-1,mp:-1,heroic:-1'
   && plano.itens[0].system.description.includes('incapazes de falar'),
   'o desafio 1 (nível 0): a ficha fica no 1, com −1 PV, PM e PH; a Mente 1 não fala idiomas');
// Condição Constante e o humanoide.
e = estado({ desafio: 4, tipo: 'humanoide', origem: 'gobel', vocacao: guerreiro.chave, atributos: { forca: 6, agilidade: 4, vigor: 5, mente: 2, percepcao: 3 },
  tracos: [traco('condicao-constante', 2, { condicao: 'invisivel' })] });
plano = K.montarCriatura(e, cat);
ok(plano.atualizacao['system.conditions']?.join() === 'invisivel' && plano.itens.some((i) => i.type === 'vocacao' && i.name === 'Guerreiro')
   && plano.itens.some((i) => i.type === 'habilidade' && i.name === 'Impulso de Combate') && !plano.itens[0].system.effects.length,
   'o humanoide: a vocação e a chave na ficha (os PV e PM vêm dela, o traço do tipo não soma nada); a Condição Constante marca Invisível');
const bruxo = cat.vocacoes.find((v) => v.name === 'Bruxo');
e = estado({ desafio: 4, tipo: 'humanoide', origem: 'abissal', vocacao: bruxo.chave, chaveEscolhida: chave('Pacto [Abissal]'), atributos: { forca: 2, agilidade: 4, vigor: 4, mente: 7, percepcao: 3 } });
plano = K.montarCriatura(e, cat);
const voc = plano.itens.find((i) => i.type === 'vocacao');
ok(voc?.system.keySkills.some((k) => k.name === 'Pacto [Abissal]') && plano.itens.some((i) => i.name === 'Pacto [Abissal]') && !K.problemasDaCriatura(e, cat).length,
   'o humanoide Bruxo: o Pacto [Abissal] escolhido vira a chave da vocação');

console.log('6) A janela, numa ficha de NPC');
avisos.length = 0;
const criados = [];
const atualizacoes = [];
const npc = {
  name: 'Wyrm', type: 'npc', documentName: 'Actor', items: [], system: { resources: { hp: { max: 0 }, mp: { max: 0 }, heroic: { max: 0 } } },
  async update(u) { atualizacoes.push(u); },
  async createEmbeddedDocuments(tp, arr, opts) { criados.push({ arr, opts }); this.system.resources = { hp: { max: 16 }, mp: { max: 9 }, heroic: { max: 3 } }; return arr; },
  async deleteEmbeddedDocuments() {}, sheet: { render() {} },
};
const app = new K.CriacaoCriaturaApp(npc, { catalogo: cat });
await app.render();
let html = app.element.filho.innerHTML;
ok(html.includes('1 · Desafio e natureza') && html.includes('6 · Resumo') && html.includes('data-escolher="tipo"') && html.includes('nível 1 ≈ desafio 2 (zumbi, lobo, gnoll)'),
   'abre no passo 1: o desafio, o tipo, o tamanho e a origem; a tabela de desafio por nível');
for (let i = 0; i < 5; i++) await app.mudarDesafio(1);
await app.escolher('tipo', 'construto');
ok(app.criatura.desafio === 6 && app.criatura.origem === 'artificial' && app.element.filho.innerHTML.includes('Todos os constructos são de origem Artificial'),
   'desafio 6; o constructo fica de origem Artificial');
await app.escolher('origem', 'aagn');
ok(app.criatura.origem === 'artificial', 'e a origem do constructo não muda');
await app.escolher('tipo', 'dragao');
await app.escolher('origem', 'aagn');
await app.escolher('escolhaDoTipo', 'fogo');
await app.escolher('tamanho', 'grande');
await app.escolher('locomocao', 'quadrupede');
html = app.element.filho.innerHTML;
ok(html.includes('Imunidade a Dano (Fogo)') && html.includes('Vínculo Arcano (ignis)') && html.includes('Deslocamento +9m') && html.includes('<b>Traços</b> resta <b>4</b>'),
   'o dragão de fogo, Grande quadrúpede: os traços de graça, o deslocamento +9 e 4 pontos de traço');
await app.irPara(2);
for (const [k, n] of [['forca', 8], ['agilidade', 3], ['vigor', 7], ['mente', 3], ['percepcao', 3]]) await app.definirAtributo(k, String(n));
await app.definirAtributo('mente', '9');
html = app.element.filho.innerHTML;
ok(app.criatura.atributos.mente === 3 && avisos.at(-1)?.[1].includes('de 0 a 8') && html.includes('Pontos restantes: <b>0</b> de 24')
   && html.includes('Extraordinário, a força de troll'),
   'passo 2: os 24 pontos (a Mente 9 não passa do 8); o valor de cada atributo ("Extraordinário, a força de troll")');
await app.irPara(3);
await app.comprarHabilidade(chave('Palavra Arcana [ignis]'));
await app.mudarNivelDaCompra('E');
await app.comprarHabilidade(chave('Lidar com Venenos'));
html = app.element.filho.innerHTML;
ok(app.criatura.habilidades.length === 2 && app.criatura.habilidades[1].nivel === 'E' && html.includes('<b>Habilidades</b> resta <b>120</b>'),
   'passo 3: Palavra Arcana [ignis] (10) e Lidar com Venenos no Épico (140): restam 120 de 270');
await app.irPara(4);
await app.adicionarAtaque('garras');
await app.adicionarAtaque('presas');
await app.mudarAtaque(app.criatura.ataques[1].uid, 'nome', 'Mordida');
html = app.element.filho.innerHTML;
ok(app.criatura.ataques.map((a) => a.nome).join() === 'Garras,Mordida' && html.includes('Corte +2') && html.includes('Perfuração +3'),
   'passo 4: Garras (Corte +2) e Mordida (Perfuração +3), no tamanho Grande');
await app.irPara(5);
await app.adicionarTraco('voar', 1);
await app.adicionarTraco('dano-adicional', 0);
const da = app.criatura.tracos[1];
await app.definirEscolha(da.uid, 'dano', 'fogo');
await app.definirEscolha(da.uid, 'ataque', app.criatura.ataques[0].uid);
await app.adicionarTraco('imunidade-condicao', 0);
ok(app.criatura.tracos.length === 2 && avisos.at(-1)?.[1].includes('Imunidade a Condição (1 ponto): os pontos de traço não dão conta (restam 0)'),
   'com Voar (2) e Dano Adicional (2), os 4 pontos acabaram: a Imunidade a Condição não entra');
await app.adicionarTraco('vulnerabilidade', 0);
await app.marcarEscolha(app.criatura.tracos[2].uid, 'danos', 'frio', true);
await app.adicionarTraco('imunidade-condicao', 0);
const ic = app.criatura.tracos[3];
await app.mudarNivelDoTraco(ic.uid, 2);
ok(app.criatura.tracos[3].nivel === 0 && avisos.at(-1)?.[1].includes('os pontos de traço não dão conta'), 'a Vulnerabilidade dá 1 ponto: a Imunidade a Condição entra no de 1 — no de 3, não cabe');
await app.marcarEscolha(ic.uid, 'condicoes', 'cego', true);
await app.marcarEscolha(ic.uid, 'condicoes', 'surdo', true);
ok(app.criatura.tracos[3].condicoes.join() === 'cego' && avisos.at(-1)?.[1].includes('até 1'), 'no nível de 1 ponto, uma condição só');
html = app.element.filho.innerHTML;
ok(K.contaDosTracos(app.criatura).resta === 0 && html.includes('Voar (21m)') && html.includes('Dano Adicional (+1 fogo)') && html.includes('<b>Traços</b> resta <b>0</b>'),
   'passo 5: Voar (2), Dano Adicional (2) nas Garras, Imunidade a Condição (1) e a Vulnerabilidade (dá 1): resta 0');
await app.irPara(6);
html = app.element.filho.innerHTML;
ok(html.includes('Tudo certo: é só criar.') && html.includes('Combustão, Esfera Ígnea') && !/data-acao="criar"[^>]*disabled/.test(html),
   'passo 6: pronto — e as magias menores de ignis');
await app.criar();
const itens = criados[0]?.arr ?? [];
ok(atualizacoes[0]?.['system.details.level'] === 3 && atualizacoes[0]?.['system.details.creatureType'] === 'dragao'
   && itens.some((i) => i.name === 'Garras' && i.system.actions[0].extraDamage.length === 1) && itens.some((i) => i.name === 'Imunidade a Condição (Cego)')
   && criados[0].opts.ligeiaCriacao === true && atualizacoes.at(-1)?.['system.resources.hp.value'] === 16 && app.fechada,
   'Criar criatura: o nível, o tipo, as garras com o fogo a mais, os traços; PV cheios; a janela fecha');
const garrasCriadas = itens.find((i) => i.name === 'Garras');
const mordidaCriada = itens.find((i) => i.name === 'Mordida');
ok(garrasCriadas?.type === 'equipamento' && mordidaCriada?.type === 'equipamento'
   && garrasCriadas.system.actions[0].aaConfig?.primary?.video?.animation === 'claw' && mordidaCriada.system.actions[0].aaConfig?.primary?.video?.animation === 'bite',
   'as Garras e a Mordida entram na ficha como equipamentos, com a animação de criatura de antes (a garra, a mordida)');

console.log('7) Todo traço em todo nível, todo tipo e todo tamanho passam no validador');
const os = await import('os');
const { execFileSync } = await import('child_process');
const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'criaturas-'));
fs.mkdirSync(`${tmpd}/packs-source/criadas`, { recursive: true });
let nDocs = 0;
let nEquip = 0;
const guardar = (plano) => {
  for (const d of plano.itens) {
    // Os traços e os ataques (equipamentos, 28/12); as habilidades, a vocação e as magias são as do compêndio.
    if (!['traco', 'equipamento'].includes(d.type)) continue;
    if (d.type === 'equipamento') nEquip++;
    const doc = { _id: `cri${String(nDocs).padStart(13, '0')}`, ...JSON.parse(JSON.stringify(d)) };
    fs.writeFileSync(`${tmpd}/packs-source/criadas/${String(nDocs++).padStart(5, '0')}.json`, JSON.stringify(doc));
  }
};
/** Um traço com escolhas válidas em todos os campos. */
const completo = (def, nivel, ataque) => {
  const nv = K.nivelDoTraco(def, nivel);
  const sel = { uid: `v${++seq}`, id: def.id, nivel };
  for (const esc of def.escolhas ?? []) {
    const lista = K.listaDaEscolha(esc, nv);
    if (esc.tipo === 'multi') sel[esc.campo] = lista.slice(0, K.limiteDaEscolha(esc, nv));
    else if (esc.tipo === 'um') sel[esc.campo] = lista[0];
    else if (esc.tipo === 'ataque') sel[esc.campo] = ataque;
    else sel[esc.campo] = 'teste';
  }
  return sel;
};
const base = (extra) => estado({ desafio: 8, origem: 'aagn', atributos: { forca: 6, agilidade: 6, vigor: 6, mente: 5, percepcao: 5 },
  ataques: [{ uid: 'n1', arma: 'garras', nome: 'Garras', atributo: 'forca' }, { uid: 'n2', arma: 'presas', nome: 'Mordida', atributo: 'agilidade' }], ...extra });
// Cada traço em cada nível (vinculado às garras), num dragão Grande quadrúpede.
for (const def of D.TRACOS) {
  for (let i = 0; i < def.niveis.length; i++) guardar(K.montarCriatura(base({ tipo: 'dragao', escolhaDoTipo: 'raio', tamanho: 'grande', locomocao: 'quadrupede', tracos: [completo(def, i, 'n1')] }), cat));
}
// A Aura de Efeito no mapa (sistema de 20/12): a repulsão e a barreira repulsora.
for (const [nivel, noMapa, atributo] of [[0, 'repulsao', 'forca'], [1, 'repulsao', 'mente'], [1, 'barreira', 'vigor'], [1, 'barreira', '']]) {
  guardar(K.montarCriatura(base({ tipo: 'fera', tracos: [{ uid: `v${++seq}`, id: 'aura-efeito', nivel, efeito: '', noMapa, atributo }] }), cat));
}
// Cada tipo (com cada escolha) e cada tamanho, nos dois jeitos de andar.
for (const [tipo, def] of Object.entries(D.TIPOS)) {
  const escolhas = def.escolha === 'elemento' ? Object.keys(D.ELEMENTOS_DO_DRAGAO) : def.escolha === 'palavra' ? D.PALAVRAS_DA_FADA : [''];
  for (const escolhaDoTipo of escolhas) guardar(K.montarCriatura(base({ tipo, escolhaDoTipo, vocacao: guerreiro.chave }), cat));
}
for (const tam of Object.keys(D.TAMANHOS)) for (const locomocao of ['bipede', 'quadrupede']) guardar(K.montarCriatura(base({ tipo: 'fera', tamanho: tam, locomocao, desafio: 1 }), cat));
let saidaV = '';
let codV = 0;
try { saidaV = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' }); }
catch (err) { codV = err.status; saidaV = `${err.stdout}${err.stderr}`; }
ok(codV === 0 && nDocs > 600 && nEquip > 150, `${nDocs} traços e ataques de criatura (${nEquip} equipamentos de ataque): ${saidaV.trim().split('\n')[0]}`);
if (codV) console.log(saidaV.split('\n').slice(0, 15).join('\n'));
fs.rmSync(tmpd, { recursive: true, force: true });

console.log('8) Sistema 0.2.0: os sentidos da criatura viram visão e luz de verdade no token');
{
  const sentidos = (tracos) => K.montarCriatura(base({ tipo: 'fera', desafio: 2, tracos }), cat).itens.filter((i) => i.type === 'traco');
  const um = (id, nivel = 0) => sentidos([{ uid: `s${++seq}`, id, nivel }]).find((i) => i.system.effects.some((e) => ['vision', 'light'].includes(e.type)));
  let t = um('visao-escuro', 1);
  ok(t?.system.mode === 'passive' && t.system.effects[0].type === 'vision' && t.system.effects[0].target === 'darkvision' && t.system.effects[0].value === '20',
     'Visão no Escuro (20m): o token enxerga no escuro até 20m, sempre');
  t = um('visao-verdade', 0);
  ok(t?.system.effects.map((e) => `${e.type}:${e.target}:${e.value}`).join() === 'vision:darkvision:10,condition:vendo_invisivel:0',
     'Visão da Verdade (10m): enxerga no escuro e vê o invisível');
  t = um('sentido-sismico', 1);
  ok(t?.system.mode === 'active' && !t.system.active && t.system.effects[0].target === 'tremorsense' && t.system.effects[0].value === '2*@percepcao',
     'Sentido Sísmico: ativável — ligado, o token percebe pelo chão até o dobro da Percepção; desligado, volta à visão de antes');
  t = um('luz-propria', 0);
  ok(t?.system.effects[0].type === 'light' && t.system.effects[0].value === '2*@nivel' && t.system.effects[0].polarity === 'positive',
     'Luz Própria: o token emite luz de raio 2 × Nível');
  const dragao = K.montarCriatura(base({ tipo: 'dragao', escolhaDoTipo: 'fogo' }), cat).itens.find((i) => /^Visão no Escuro/.test(i.name));
  ok(dragao?.system.effects.some((e) => e.type === 'vision' && e.target === 'darkvision'), 'o traço gratuito do tipo (o dragão) já vem com a visão no escuro');
}

console.log('9) Sistema de 20/12: a Aura de Efeito no mapa — a repulsão e a barreira repulsora');
{
  const aura = (nivel, extra) => K.montarCriatura(base({ tipo: 'fera', desafio: 4, tracos: [{ uid: `a${++seq}`, id: 'aura-efeito', nivel, ...extra }] }), cat)
    .itens.find((i) => i.flags?.[MOD]?.criatura?.traco === 'aura-efeito');
  const def = D.TRACO['aura-efeito'];
  const escNoMapa = def.escolhas.find((e) => e.campo === 'noMapa');
  ok(K.listaDaEscolha(escNoMapa, def.niveis[0]).join() === 'texto,repulsao' && K.listaDaEscolha(escNoMapa, def.niveis[1]).join() === 'texto,repulsao,barreira',
     'no mapa: o nível de 2 pontos (efeito prejudicial leve) tem a repulsão; o de 3 pontos (benefício para si e os aliados) também a barreira');
  let t = aura(0, { efeito: 'Fedor' });
  ok(t && !t._id && t.name === 'Aura de Efeito (Fedor)' && t.system.actions.length === 1 && t.system.actions[0].canRoll === false,
     'sem escolher no mapa: só o texto, como antes');
  ok(K.faltasDoTraco({ uid: 'x', id: 'aura-efeito', nivel: 0, noMapa: 'repulsao' }).length === 0
     && K.faltasDoTraco({ uid: 'x', id: 'aura-efeito', nivel: 0 }).join() === 'efeito'
     && K.faltasDoTraco({ uid: 'x', id: 'aura-efeito', nivel: 0, noMapa: 'barreira' }).join() === 'efeito',
     'com a aura no mapa, o texto do efeito fica opcional (a barreira no nível de 2 pontos não conta)');
  t = aura(0, { noMapa: 'repulsao' });
  const [r0] = t.system.actions;
  ok(t.name === 'Aura de Efeito (Repulsão)' && t.system.actions.length === 1
     && r0.canRoll && r0.targetMode === 'aura' && r0.area === '2*@nivel' && r0.areaFilter === 'enemies' && !r0.includeSelf
     && r0.persistArea && r0.persistRounds === '0' && r0.persistTrigger === 'both' && r0.rollAttr === 'forca' && r0.defenseAttr === 'forca'
     && r0.defenseAttr2 === '' && r0.actionCost === 'none' && !r0.isBarrier && !r0.chainActions.length,
     'Repulsão: aura de 2 × Nível só dos inimigos, a cena toda; Força contra Força ao erguer, ao entrar e no começo do turno; erguê-la não gasta ação');
  ok(!r0.appliesEffects.length && r0.movement.enabled && r0.movement.kind === 'outOfArea' && r0.movement.who === 'targets' && r0.movement.distance === '0',
     'quem falha é empurrado para fora da aura pelo movimento da ação (encostado na borda)');
  t = aura(0, { noMapa: 'barreira', efeito: 'Vento' });
  ok(t.system.actions.length === 1 && t.system.actions[0].canRoll === false && !/Barreira repulsora/.test(t.system.description),
     'a barreira repulsora no nível de 2 pontos não vale: fica o texto');
  t = aura(1, { noMapa: 'barreira', atributo: 'mente' });
  const [b0] = t.system.actions;
  ok(t.name === 'Aura de Efeito (Barreira Repulsora)' && t.system.actions.length === 1 && b0.rollAttr === 'mente' && b0.defenseAttr === 'mente'
     && b0.areaFilter === 'enemies' && b0.movement.kind === 'outOfArea' && b0.isBarrier === true && b0.barrierAllies === true
     && b0.barrierAll === false && b0.barrierEnemies === false && /precisa superar a rolagem da aura/.test(b0.label),
     'Barreira repulsora: uma ação só — a aura empurra os inimigos (Mente contra Mente) e é a barreira que protege só os aliados (a criatura também)');
  ok(/No mapa:/.test(t.system.description) && /superar a rolagem da aura/.test(t.system.description) && /Mente contra Mente/.test(t.system.description),
     'a descrição explica o que a aura faz no mapa');
  const A = await import('../esmodules/animacoes.mjs');
  const copia = JSON.parse(JSON.stringify(t));
  A.animarItem(copia);
  ok(copia.system.actions[0].aaConfig?.metaData?.cupula === true, 'a animação automática da barreira repulsora é a cúpula (barreiras.mjs)');
}

console.log('10) As fichas de antes da 0.53.0: os ataques-traço viram equipamentos');
{
  // A animação: o ataque de criatura (equipamento) anima como criatura, não como arma comum.
  const A = await import('../esmodules/animacoes.mjs');
  const especialDeCorte = K.itemDoAtaqueEspecial({ uid: 'x', tipo: 'especial', nome: 'Lâmina de Osso', atributo: 'agilidade', dano: 'ceil(@nivel/2)', danoTipo: 'corte', alcance: 0, corpoACorpo: true },
    null, { nivel: 3, tamanho: 'medio' }, []);
  const espadaDaFicha = { name: 'Lâmina de Osso', type: 'equipamento', system: { tags: [], actions: JSON.parse(JSON.stringify(especialDeCorte.system.actions)) }, flags: {} };
  A.animarItem(especialDeCorte);
  A.animarItem(espadaDaFicha);
  ok(especialDeCorte.system.actions[0].aaConfig?.primary?.video?.animation === 'claw' && espadaDaFicha.system.actions[0].aaConfig?.primary?.video?.animation === 'sword',
     'o Ataque Especial de corte anima como a garra (como no traço de antes); o mesmo ataque num equipamento qualquer, como a espada');
  // Um dragão criado na 0.52.0: as Garras e o Sopro eram traços (o Sopro com o ataque no traço do Ataque Especial).
  const ACAO = K.acaoDeAtaque({ label: 'Ataque — Garras', damage: '2', damageType: 'corte' });
  const ACAO_SOPRO = K.acaoDeAtaque({ label: 'Ataque — Sopro', rollAttr: 'vigor', damage: 'ceil(@nivel/2)', damageType: 'fogo', range: '5', isMelee: false });
  ACAO.chainActions = [{ ref: 'action|velhoGarras0000|0|Garras', when: 'crit', targets: 'hitOnly', enabled: true }];
  ACAO.aaConfig = { metaData: { name: 'garra' } };
  const garrasVelha = { _id: 'velhoGarras0000', name: 'Garras', type: 'traco', img: 'icons/svg/sword.svg', sort: 5,
    system: { source: 'other', isWeapon: true, description: '<p><b>Arma natural</b> (Garras)</p>', actions: [ACAO], effects: [{ type: 'bonus', target: 'attack', value: '1' }],
      enchantments: [{ id: 'e1', label: 'Afiadas' }], mode: 'passive', active: false },
    flags: { [MOD]: { criatura: { arma: 'garras' } }, autoanimations: { x: 1 } } };
  const especialVelho = { _id: 'velhoSopro00000', name: 'Ataque Especial (Sopro, 5m)', type: 'traco', img: 'icons/svg/sword.svg',
    system: { source: 'other', isWeapon: true, description: '<p>Ataque Especial</p>', actions: [ACAO_SOPRO], effects: [], enchantments: [], mode: 'passive', active: false },
    flags: { [MOD]: { criatura: { traco: 'ataque-especial', nivel: 1, custo: 1, doTipo: false } } } };
  const voar = { _id: 'voar00000000000', name: 'Voar (21m)', type: 'traco', system: { actions: [K.acaoDeTexto('Voar — ...')] }, flags: { [MOD]: { criatura: { traco: 'voar' } } } };
  const feitoAMao = { _id: 'mao000000000000', name: 'Chifrada', type: 'traco', system: { isWeapon: true, actions: [K.acaoDeAtaque({ label: 'Ataque — Chifrada' })] }, flags: {} };
  let ids = 0;
  const r = K.ataquesParaEquipamentos([garrasVelha, especialVelho, voar, feitoAMao], { novoId: () => `novo${++ids}`.padEnd(16, '0') });
  const [eqG, eqS] = r.criar;
  ok(r.n === 2 && r.tirar.join() === 'velhoGarras0000' && r.atualizar.length === 1 && r.atualizar[0]._id === 'velhoSopro00000',
     'duas conversões: as Garras (o traço sai) e o Sopro (o traço fica); o Voar e a Chifrada feita à mão, não');
  ok(eqG.type === 'equipamento' && eqG.name === 'Garras' && eqG._id === 'novo100000000000' && eqG.system.category === 'Arma Natural'
     && eqG.system.tags.join() === 'naturais,desarmado,corpo_a_corpo' && eqG.system.actions[0].damage === '2' && eqG.system.actions[0].aaConfig?.metaData?.name === 'garra'
     && eqG.system.effects[0]?.target === 'attack' && eqG.system.enchantments[0]?.label === 'Afiadas' && eqG.flags.autoanimations?.x === 1 && eqG.sort === 5
     && !('isWeapon' in eqG.system) && !('source' in eqG.system),
     'as Garras: o equipamento com a categoria e as tipagens, e as ações, as animações, os efeitos e os encantamentos de antes');
  ok(eqG.system.actions[0].chainActions[0].ref === 'action|novo100000000000|0|Garras', 'a cadeia das Garras para ela mesma aponta o id novo');
  ok(eqS.type === 'equipamento' && eqS.name === 'Sopro' && eqS.system.category === 'Ataque Especial' && !eqS.system.tags.length
     && eqS.system.actions[0].rollAttr === 'vigor' && eqS.system.actions[0].range === '5' && eqS.flags[MOD].criatura.ataque === 'especial',
     'o Sopro: o equipamento (sem tipagem) com o ataque do traço');
  const upd = r.atualizar[0];
  ok(upd['system.isWeapon'] === false && upd['system.actions'].length === 1 && upd['system.actions'][0].canRoll === false
     && upd['system.actions'][0].label.includes('o ataque (Sopro) está nos equipamentos') && upd['system.description'].includes('<b>Sopro</b>'),
     'o traço do Ataque Especial fica com a ação de texto');
  // Convertida, a ficha não converte de novo.
  const depois = [voar, { ...especialVelho, system: { ...especialVelho.system, isWeapon: false, actions: upd['system.actions'] } }, eqG, eqS];
  ok(K.ataquesParaEquipamentos(depois).n === 0, 'convertida, nada mais a converter');
  // O Mestre, ao abrir o mundo: cria antes, tira depois.
  const passos = [];
  const ator = { name: 'Wyrm', items: [garrasVelha, especialVelho, voar],
    async createEmbeddedDocuments(t, arr, o) { passos.push(['criar', arr.map((x) => x.name).join(), !!o.keepId]); },
    async updateEmbeddedDocuments(t, arr) { passos.push(['atualizar', arr.length]); },
    async deleteEmbeddedDocuments(t, arr) { passos.push(['tirar', arr.join()]); } };
  avisos.length = 0;
  const n = await K.converterAtaquesDasCriaturas({ user: { id: 'g', isGM: true }, users: { activeGM: { id: 'g' } }, actors: [ator, { name: 'Vazio', items: [voar] }] });
  ok(n === 2 && passos.map((p) => p.join(':')).join(' | ') === 'criar:Garras,Sopro:true | atualizar:1 | tirar:velhoGarras0000'
     && avisos.some(([t, m]) => t === 'info' && m.includes('2 ataque(s) de criatura em 1 ficha(s) viraram equipamentos')),
     'na abertura do mundo (o Mestre): cria os equipamentos (com os ids), acerta o traço, tira o traço velho — e avisa');
  ok(await K.converterAtaquesDasCriaturas({ user: { id: 'p', isGM: false }, users: {}, actors: [ator] }) === 0, 'um jogador não converte nada');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
