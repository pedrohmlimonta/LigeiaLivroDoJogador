// Testes da Criação Rápida de Personagem: node tests/criacao.test.mjs
// (depois de python3 scripts/generate.py).
//   - o catálogo (raças, vocações, heranças, nações, habilidades, complicações,
//     equipamentos e magias) lido dos compêndios;
//   - os atributos (15 pontos, 2 a 5) e o dado de melhoria da raça;
//   - o preço das habilidades em cada bolso — a conta do sistema build 37;
//   - os bolsos (XP de criação com a complicação e a herança; XP de raça);
//   - as complicações possíveis e as magias menores das palavras;
//   - a loja (100 PO, com o troco);
//   - a janela, passo a passo, e o que ela grava na ficha;
//   - o gancho que põe as magias menores ao ganhar a Palavra Arcana.
import fs from 'fs';
import path from 'path';

class ApplicationV2 {
  #state = 0;
  #element = null;
  options;
  constructor(options = {}) { this.options = { ...this.constructor.DEFAULT_OPTIONS, ...options }; }
  get element() { return this.#element; }
  get rendered() { return this.#state === 2; }
  async render() {
    const conteudo = { filho: null, replaceChildren(x) { this.filho = x; } };
    this.#element = conteudo;
    this._replaceHTML(await this._renderHTML(), conteudo);
    this.#state = 2;
    return this;
  }
  async close() { this.#state = -1; this.fechada = true; }
}
const avisos = [];
globalThis.foundry = { utils: {}, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]) } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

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

const C = await import(new URL('../esmodules/criacao.mjs', import.meta.url).href);
const { emCobre } = await import(new URL('../esmodules/moedas.mjs', import.meta.url).href);
let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ok' : 'FALHA'} — ${msg}`); if (!cond) falhas++; };

const cat = await C.carregarCatalogo(jogo);
const ch = (lista, nome) => {
  const e = cat[lista].find((x) => x.name === nome);
  if (!e) throw new Error(`${lista}/${nome}`);
  return e.chave;
};
const hab = (nome) => cat.porChave.get(ch('habilidades', nome));
const estado = (extra = {}) => ({ ...C.estadoInicial(), limpar: false, ...extra });

console.log('1) O catálogo dos compêndios');
ok(cat.racas.length === 15 && cat.vocacoes.length === 12 && cat.herancas.length === 5 && cat.organizacoes.length === 14,
   '15 raças, 12 vocações, 5 heranças e 14 nações');
ok(cat.habilidades.length === PACKS.habilidades.length && cat.complicacoes.length === 50 && cat.magias.length === 70,
   `${cat.habilidades.length} habilidades, 50 complicações e 70 magias`);
ok(cat.porChave.get(ch('racas', 'Humano')).chave === `Compendium.${MOD}.racas.Item.${PACKS.racas.find((r) => r.name === 'Humano')._id}`,
   'cada entrada pela uuid do compêndio');
jogo.items = [{ ...PACKS.racas.find((r) => r.name === 'Humano'), name: 'Humano', uuid: 'Item.casa', type: 'raca', toObject() { return { ...PACKS.racas.find((r) => r.name === 'Humano').toObject(), system: { ...PACKS.racas.find((r) => r.name === 'Humano').system, creationXp: '30' } }; } }];
const comMundo = await C.carregarCatalogo(jogo);
ok(comMundo.racas.length === 15 && comMundo.racas.find((r) => r.name === 'Humano').origem === 'mundo'
   && C.xpDaRaca(comMundo.racas.find((r) => r.name === 'Humano')) === 30, 'a raça do mundo com o mesmo nome vale no lugar da do compêndio');
jogo.items = [];

console.log('2) Atributos: 15 pontos, de 2 a 5, e o dado de melhoria');
let at = C.atributosIniciais();
ok(Object.values(at).every((v) => v === 2) && C.pontosRestantes(at) === 5, 'todos começam em 2 — restam 5 dos 15');
at = C.mudarAtributo(at, 'forca', -1);
ok(at.forca === 2, 'nunca abaixo de 2');
for (let i = 0; i < 5; i++) at = C.mudarAtributo(at, 'forca', 1);
ok(at.forca === 5 && C.pontosRestantes(at) === 2, 'nunca acima de 5');
at = C.mudarAtributo(C.mudarAtributo(at, 'mente', 1), 'mente', 1);
ok(C.pontosRestantes(at) === 0 && C.mudarAtributo(at, 'vigor', 1).vigor === 2, 'sem pontos restantes, o + não sobe');
ok(C.dadosDeMelhoria(cat.porChave.get(ch('racas', 'Anão das Montanhas'))).join() === 'vigor,forca'
   && C.dadosDeMelhoria(cat.porChave.get(ch('racas', 'Humano'))).length === 5,
   'o dado de melhoria da raça: Anão das Montanhas, Vigor ou Força; Humano, qualquer um');
const semMarca = { ...cat.porChave.get(ch('racas', 'Meio-elfo')), flags: {} };
ok(C.dadosDeMelhoria(semMarca).join() === 'agilidade,percepcao,mente', 'sem a marca (raça do mundo), lido da descrição');

console.log('3) O preço das habilidades (a conta do sistema build 37)');
let s = estado({ raca: ch('racas', 'Anão das Montanhas'), vocacao: ch('vocacoes', 'Bárbaro') });
let b = C.bolsosDaCriacao(s, cat);
const custo = (nome, bolso, nivel = 'B') => C.custoDaHabilidade(hab(nome), b.ctx, bolso, nivel);
ok(custo('Acrobacia', 'creation') === 10 && custo('Acrobacia', 'creation', 'A') === 30,
   'Acrobacia (inicial do Bárbaro, 10/30): 10 no Básico, 30 no Avançado (10 + a diferença de 20)');
ok(custo('Contragolpe', 'creation') === 40 && custo('Contragolpe', 'creation', 'A') === 80,
   'Contragolpe (progressão, 20/40) no XP de criação: o dobro — 40, e 80 no Avançado');
ok(custo('Vigor de Aço', 'creation') === 40, 'Vigor de Aço (lista do anão e progressão do Bárbaro): o dobro na criação, como no sistema');
ok(custo('Magia Silenciosa', 'creation') === 20 && custo('Fúria', 'creation') === 0, 'fora das listas: o dobro; a chave (Fúria): de graça');
ok(b.criacao.max === 60 && b.criacao.resta === 60 && b.raca.max === 0, 'XP de criação 60; o anão não tem XP de raça');
s = estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Mago'), heranca: ch('herancas', 'Draconiano'), complicacao: ch('complicacoes', 'Cegueira') });
b = C.bolsosDaCriacao(s, cat);
ok(b.criacao.max === 80 && b.criacao.heranca === 30 && b.criacao.resta === 50 && b.raca.max === 20,
   'Humano Mago Draconiano com Cegueira: 60 + 20 − 30 = 50 de XP de criação; 20 de XP de raça');
ok(custo('Magia Silenciosa', 'race') === 10 && custo('Preparação Arcana', 'race') === 20 && custo('Preparação Arcana', 'creation') === 40,
   'no XP de raça nada dobra: Magia Silenciosa 10, Preparação Arcana 20 (e 40 no de criação)');
ok(custo('Sopro de Dragão [Fogo]', 'creation') === C.custoDoNivel(hab('Sopro de Dragão [Fogo]'), 'B'), 'a lista da herança também dá acesso (Sopro de Dragão [Fogo])');

console.log('4) As habilidades oferecidas');
s = estado({ raca: ch('racas', 'Anão das Montanhas'), vocacao: ch('vocacoes', 'Bárbaro'),
  habilidades: [{ chave: ch('habilidades', 'Acrobacia'), bolso: 'creation', nivel: 'B' }] });
let disp = C.habilidadesDisponiveis(s, cat);
const nomes = (l) => l.map((h) => h.name);
ok(nomes(disp.listas).includes('Contragolpe') && nomes(disp.listas).includes('Vigor de Aço') && !nomes(disp.listas).includes('Fúria')
   && !nomes(disp.listas).includes('Acrobacia'), 'das listas: as do Bárbaro e do anão, sem a chave e sem a já escolhida');
ok(nomes(disp.fora).includes('Magia Silenciosa') && !nomes(disp.fora).includes('Fluxo Arcano') && !nomes(disp.fora).includes('Golpe Letal'),
   'fora das listas: o resto, sem as só Épicas das carreiras (Fluxo Arcano, Golpe Letal)');
ok(C.temAvancado(hab('Acrobacia')) && !C.temAvancado(hab('Melhorar Atributo [Força]')) && !C.temAvancado(hab('Idioma Adicional [Élfico]')),
   'o Avançado só onde ele existe (Melhorar Atributo e Idioma Adicional não têm)');

console.log('5) Complicações e magias das palavras');
s = estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Mago') });
let possiveis = C.complicacoesPossiveis(s, cat).map((c) => c.name);
ok(possiveis.length === 22 && !possiveis.some((n) => n.startsWith('Efeito Colateral')), '22 sem palavra: as 12 avulsas e as 10 Insanidades');
s.habilidades.push({ chave: ch('habilidades', 'Palavra Arcana [ignis]'), bolso: 'creation', nivel: 'B' });
possiveis = C.complicacoesPossiveis(s, cat).map((c) => c.name);
ok(possiveis.includes('Efeito Colateral [ignis]') && possiveis.filter((n) => n.startsWith('Efeito Colateral')).length === 1,
   'com a Palavra Arcana [ignis], o Efeito Colateral [ignis] fica possível');
ok(C.xpDaComplicacao(cat.porChave.get(ch('complicacoes', 'Cegueira'))) === 20 && C.xpDaComplicacao(cat.porChave.get(ch('complicacoes', 'Mudo'))) === 10,
   'o XP de criação de cada uma (Cegueira 20, Mudo 10)');
ok(C.magiasDasPalavras(C.palavrasDaCriacao(s, cat), cat.magias).map((m) => m.name).join() === 'Combustão,Esfera Ígnea',
   'Palavra Arcana [ignis] traz as magias menores de ignis: Combustão e Esfera Ígnea');

console.log('6) A loja: 100 PO, com o troco');
const loja = C.itensDaLoja(cat);
ok(C.orcamentoEmCobre() === 10000 && loja.length > 80 && !loja.some((e) => e.system.category === 'Serviço' || C.precoEmCobre(e) === 0),
   `orçamento de 100 PO; ${loja.length} itens à venda (sem os serviços nem as armas naturais)`);
s = estado({ equipamentos: [{ chave: ch('equipamentos', 'Armadura de Couro'), qtd: 1 }, { chave: ch('equipamentos', 'Adaga'), qtd: 2 },
  { chave: ch('equipamentos', 'Tocha'), qtd: 3 }] });
ok(C.gastoNaLoja(s, cat) === 2500 + 200 + 15, 'Armadura de Couro 25 PO + 2 Adagas + 3 Tochas (1 Vn = 5 PC cada) = 27 PO e 15 PC');

console.log('7) A janela, passo a passo');
const criados = [];
const atualizacoes = [];
const ator = {
  name: 'Ayla', type: 'personagem', documentName: 'Actor', items: [],
  system: { resources: { hp: { max: 0 }, mp: { max: 0 }, heroic: { max: 0 } } },
  async update(u) { atualizacoes.push(u); },
  async createEmbeddedDocuments(t, arr, opts) { criados.push({ arr, opts }); arr.forEach((x, i) => this.items.push({ ...x, id: `n${this.items.length + i}` }));
    this.system.resources = { hp: { max: 9 }, mp: { max: 8 }, heroic: { max: 1 } }; return arr; },
  async deleteEmbeddedDocuments(t, ids) { this.items = this.items.filter((i) => !ids.includes(i.id)); },
  sheet: { render() {} },
};
const app = new C.CriacaoPersonagemApp(ator, { catalogo: cat });
await app.render();
let html = app.element.filho.innerHTML;
ok(html.includes('1 · Origem') && html.includes('5 · Resumo') && html.includes('data-escolher="raca"') && html.includes('Humano'),
   'abre no passo 1, com as raças');
await app.escolher('raca', ch('racas', 'Humano'));
await app.escolher('vocacao', ch('vocacoes', 'Mago'));
await app.escolher('organizacao', ch('organizacoes', 'Sael'));
html = app.element.filho.innerHTML;
ok(html.includes('XP de raça:</b> 20') && html.includes('Escola Arcana') && html.includes('XP de raça</b> 20'),
   'a raça mostra o XP de raça e a vocação a chave; a barra mostra o bolso da raça');
await app.irPara(2);
html = app.element.filho.innerHTML;
ok(html.includes('Pontos restantes: <b>5</b>') && (html.match(/class="valor">2</g) || []).length === 5, 'passo 2: todos em 2, restam 5');
for (const [k, n] of [['mente', 3], ['agilidade', 1], ['percepcao', 1]]) for (let i = 0; i < n; i++) await app.mudarAtributo(k, 1);
await app.escolherDado('mente');
html = app.element.filho.innerHTML;
ok(html.includes('Pontos restantes: <b>0</b>') && app.criacao.atributos.mente === 5 && html.includes('PM iniciais: <b>10</b>'),
   'Mente 5, Agilidade 3, Percepção 3 — restam 0; PM iniciais 5 + 1D + 3 do Mago + 1 = 10');
await app.irPara(3);
html = app.element.filho.innerHTML;
ok(html.includes('Das suas listas') && html.includes('Complicações') && html.includes('Fora das listas')
   && html.includes('Escola Arcana — chave, de graça') && html.includes('(dobro)') && html.includes('+ raça'),
   'passo 3: as três colunas, a chave de graça, o dobro fora das listas e o botão do XP de raça');
await app.adicionarHabilidade(ch('habilidades', 'Palavra Arcana [ignis]'), 'creation');
await app.adicionarHabilidade(ch('habilidades', 'Palavra Arcana [lumo]'), 'creation');
await app.adicionarHabilidade(ch('habilidades', 'Magia Silenciosa'), 'race');
b = C.bolsosDaCriacao(app.criacao, cat);
ok(b.criacao.resta === 40 && b.raca.resta === 10, 'ignis 10 + lumo 10 de criação (restam 40); Magia Silenciosa fora das listas, 10 de raça (sem o dobro)');
await app.mudarNivel(ch('habilidades', 'Palavra Arcana [ignis]'), 'A');
b = C.bolsosDaCriacao(app.criacao, cat);
ok(app.criacao.habilidades[0].nivel === 'A' && b.criacao.resta === 20, 'ignis no Avançado: +20 do mesmo bolso (restam 20)');
await app.adicionarHabilidade(ch('habilidades', 'Preparação Arcana'), 'creation');
ok(!app.criacao.habilidades.some((h) => h.chave === ch('habilidades', 'Preparação Arcana')) && avisos.at(-1)[1].includes('custa 40')
   && avisos.at(-1)[1].includes('restam 20'), 'Preparação Arcana (progressão: 40 na criação) não cabe nos 20 — não entra, e avisa');
await app.adicionarHabilidade(ch('habilidades', 'Carisma'), 'creation');
ok(C.bolsosDaCriacao(app.criacao, cat).criacao.resta === 0, 'Carisma (progressão do Mago, 10): 20 na criação — chega a 0');
await app.mudarBolso(ch('habilidades', 'Magia Silenciosa'), 'creation');
ok(app.criacao.habilidades.find((h) => h.chave === ch('habilidades', 'Magia Silenciosa')).bolso === 'race', 'trocar para um bolso que não dá conta: fica onde estava');
await app.escolherComplicacao(ch('complicacoes', 'Efeito Colateral [ignis]'));
await app.escolherComplicacao(ch('complicacoes', 'Mudo'));
b = C.bolsosDaCriacao(app.criacao, cat);
ok(app.criacao.complicacao === ch('complicacoes', 'Mudo') && b.criacao.resta === 10, 'uma complicação só: Mudo troca o Efeito Colateral e dá +10');
await app.adicionarHabilidade(ch('habilidades', 'Linguista Arcano'), 'creation');
await app.adicionarHabilidade(ch('habilidades', 'Linguista Arcano'), 'race');
b = C.bolsosDaCriacao(app.criacao, cat);
ok(app.criacao.habilidades.find((h) => h.chave === ch('habilidades', 'Linguista Arcano'))?.bolso === 'race' && b.raca.resta === 0 && b.criacao.resta === 10,
   'Linguista Arcano: 20 na criação não cabe nos 10; pelo XP de raça, 10 — entra');
await app.irPara(4);
html = app.element.filho.innerHTML;
ok(html.includes('Equipamentos') && html.includes('Armadura de Couro') && !html.includes('Serviço: Cerveja') && html.includes('data-busca-de="loja"'),
   'passo 4: a loja do livro, com busca, sem os serviços');
await app.adicionarEquipamento(ch('equipamentos', 'Bolsa de Componentes'));
await app.adicionarEquipamento(ch('equipamentos', 'Varinha'));
await app.adicionarEquipamento(ch('equipamentos', 'Adaga'));
await app.mudarQuantidade(ch('equipamentos', 'Adaga'), 1);
await app.adicionarEquipamento(ch('equipamentos', 'Cavalo de Guerra'));
ok(C.gastoNaLoja(app.criacao, cat) === 4200 && !app.criacao.equipamentos.some((e) => e.chave === ch('equipamentos', 'Cavalo de Guerra')),
   'Bolsa de Componentes 20 + Varinha 20 + 2 Adagas = 42 PO; o Cavalo de Guerra (400 PO) não cabe');
await app.irPara(5);
html = app.element.filho.innerHTML;
ok(html.includes('Tudo certo') && html.includes('Combustão, Esfera Ígnea, Luz, Rajada Cromática') && html.includes('<b>Bolsa:</b> 58 PO')
   && !html.includes('data-action="criar" disabled') && !html.includes('data-acao="criar" disabled'),
   'resumo: pronto, com as magias menores de ignis e lumo e a bolsa de 58 PO');
const plano = await app.criar();
const itens = criados[0].arr;
const doTipo = (t) => itens.filter((i) => i.type === t).map((i) => i.name);
ok(app.fechada && criados.length === 1 && criados[0].opts.ligeiaCriacao && criados[0].opts.ligeiaConfirmedReplace,
   'criar: um lote só, marcado (o gancho das palavras não repete as magias; o sistema não pergunta da troca)');
ok(doTipo('raca').join() === 'Humano' && doTipo('vocacao').join() === 'Mago' && doTipo('organizacao').join() === 'Sael' && !doTipo('heranca').length,
   'a raça, a vocação e a nação');
ok(doTipo('traco').includes('Versátil') && doTipo('traco').includes('Sangue Aagn'), 'os traços da raça, como o arraste dela cria');
const habs = itens.filter((i) => i.type === 'habilidade');
const daHab = (n) => habs.find((h) => h.name === n);
ok(daHab('Escola Arcana') && daHab('Palavra Arcana [ignis]').system.level === 'A' && daHab('Palavra Arcana [ignis]').system.xpSource === 'creation'
   && daHab('Magia Silenciosa').system.xpSource === 'race' && daHab('Linguista Arcano').system.xpSource === 'race'
   && daHab('Carisma').system.xpSourceA === 'inherit' && !daHab('Preparação Arcana'),
   'a chave e as habilidades, cada uma com o bolso e o nível');
ok(habs.every((h) => ['', 'creation', 'race', undefined].includes(h.system.xpSource)), 'todo bolso gravado é um dos do sistema');
ok(doTipo('complicacao').join() === 'Mudo' && doTipo('magia').join() === 'Combustão,Esfera Ígnea,Luz,Rajada Cromática',
   'a complicação e as magias menores das duas palavras');
const eqs = itens.filter((i) => i.type === 'equipamento');
ok(eqs.length === 3 && eqs.find((e) => e.name === 'Adaga').system.qty === 2
   && itens.filter((i) => /^Compendium\./.test(i._stats?.compendiumSource ?? '')).length >= itens.length - doTipo('traco').length - 1,
   'os equipamentos (2 Adagas numa pilha), todos com a origem do compêndio');
const u = atualizacoes[0];
ok(u['system.attributes.mente.value'] === 5 && u['system.attributes.mente.dice'] === 1 && u['system.attributes.forca.dice'] === 0
   && u['system.details.race'] === 'Humano' && u['system.details.nation'] === 'Sael' && emCobre(u['system.coins']) === 5800
   && u['system.coins'].ouro === 58 && u['system.coins'].platina === 0,
   'a ficha: atributos, o dado de melhoria, raça, nação e a bolsa com 58 PO');
ok(atualizacoes.at(-1)['system.resources.hp.value'] === 9 && atualizacoes.at(-1)['system.resources.mp.value'] === 8,
   'e começa com os PV e os PM cheios');
ok(plano.magias.length === 4, 'o plano devolvido diz o que entrou');

console.log('8) Começar do zero e problemas');
const velho = { ...ator, items: [{ id: 'x1', type: 'raca', name: 'Anão das Montanhas' }, { id: 'x2', type: 'traco', name: 'Versátil' }], async update() {},
  async deleteEmbeddedDocuments(t, ids) { this.apagados = ids; this.items = this.items.filter((i) => !ids.includes(i.id)); },
  async createEmbeddedDocuments(t, arr) { this.criados = arr; return arr; } };
let e2 = C.estadoInicial(velho, cat);
ok(e2.limpar && e2.raca === ch('racas', 'Anão das Montanhas'), 'ficha com itens: começa com a raça dela e "começar do zero" marcado');
e2 = { ...e2, limpar: false, raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Guerreiro'),
  atributos: { forca: 5, agilidade: 3, vigor: 3, mente: 2, percepcao: 2 }, dadoDeMelhoria: 'forca' };
ok(!C.problemasDaCriacao(e2, cat, velho).length, 'sem problemas');
await C.aplicarCriacao(velho, e2, cat);
ok(velho.apagados.join() === 'x1' && !velho.criados.some((i) => i.name === 'Versátil') && velho.criados.some((i) => i.name === 'Impulso de Combate'),
   'sem começar do zero: a raça antiga sai, o traço que a ficha já tem não repete, a chave do Guerreiro entra');
const ruim = estado({ raca: ch('racas', 'Anão das Montanhas'), vocacao: ch('vocacoes', 'Bárbaro'), complicacao: ch('complicacoes', 'Efeito Colateral [ignis]'),
  equipamentos: [{ chave: ch('equipamentos', 'Cavalo de Guerra'), qtd: 1 }] });
const probs = C.problemasDaCriacao(ruim, cat);
ok(probs.some((p) => p.includes('faltam 5')) && probs.some((p) => p.includes('dado de melhoria')) && probs.some((p) => p.includes('Palavra Arcana [ignis]'))
   && probs.some((p) => p.includes('passam do dinheiro')), 'problemas: atributos por distribuir, o dado de melhoria, a palavra da complicação, o dinheiro');

console.log('9) A Palavra Arcana traz as magias menores');
const mago = { type: 'personagem', documentName: 'Actor', name: 'Lia', items: [{ type: 'magia', name: 'Luz' }],
  async createEmbeddedDocuments(t, arr, opts) { this.novas = arr; this.opts = opts; arr.forEach((x) => this.items.push(x)); return arr; } };
let novas = await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [lumo]', parent: mago }, {}, 'u1', jogo);
ok(novas.map((m) => m.name).join() === 'Rajada Cromática' && mago.opts.ligeiaMagiasDaPalavra, 'Palavra Arcana [lumo]: entra a Rajada Cromática (a Luz a ficha já tinha)');
novas = await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [lumo]', parent: mago }, {}, 'u1', jogo);
ok(!novas.length, 'de novo: nada repete');
ok(!(await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [vitae]', parent: mago }, { ligeiaCriacao: true }, 'u1', jogo)).length
   && !(await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [vitae]', parent: { ...mago, type: 'npc' } }, {}, 'u1', jogo)).length
   && !(await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [vitae]', parent: mago }, {}, 'outro', jogo)).length
   && !(await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Acrobacia', parent: mago }, {}, 'u1', jogo)).length,
   'não na criação rápida (ela já põe), não em NPC, só para quem criou e só na Palavra Arcana');

console.log('10) Preços em moedas (sistema build 37)');
const eqp = (n) => PACKS.equipamentos.find((x) => x.name === n).system;
ok(eqp('Armadura de Couro').cost.ouro === 25 && eqp('Bordão').cost.prata === 2 && eqp('Tocha').cost.cobre === 5
   && eqp('Martelo de Arremesso').cost.cobre === 15 && eqp('Rifle de Cano Duplo').cost.ouro === 1200
   && PACKS.equipamentos.every((x) => x.system.price === ''),
   'o custo do livro em moedas: 25 Vo, 2 Va, 1 Vn = 5 PC, 3 Vn = 15 PC, 1.200 Vo — e nenhum preço em texto');
ok(emCobre(eqp('Soco').cost) === 0 && emCobre(eqp('Serviço: Reparos nos Equipamentos').cost) === 0
   && eqp('Serviço: Guia').cost.cobre === 5 && /quantos quilômetros/.test(eqp('Serviço: Guia').description),
   'arma natural e Reparos sem custo; o Guia cobra 1 Km por unidade');
ok(PACKS.herancas.map((h) => `${h.name}:${h.system.cost}`).sort().join() === 'Celestial:20,Draconiano:30,Entrópico:20,Infernal:30,Psiônico:30',
   'heranças com o custo em XP de criação (Celestial e Entrópico 20; as outras 30)');
const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);
ok(JSON.stringify(mig.precificarEquipamento({ type: 'equipamento', system: { price: '7.024 Vo', cost: { platina: 0, ouro: 0, prata: 0, cobre: 0 } } }))
   === JSON.stringify({ 'system.cost': { platina: 0, ouro: 7024, prata: 0, cobre: 0 }, 'system.price': '' })
   && mig.precificarEquipamento({ type: 'equipamento', system: { price: '3 Vn' } })['system.cost'].cobre === 15
   && mig.precificarEquipamento({ type: 'equipamento', system: { price: '—' } })['system.price'] === ''
   && mig.precificarEquipamento({ type: 'equipamento', system: { price: '1000' } }) === null
   && mig.precificarEquipamento({ type: 'equipamento', system: { price: '5 Vo', cost: { platina: 0, ouro: 2, prata: 0, cobre: 0 } } }) === null
   && mig.precificarEquipamento({ type: 'equipamento', system: { price: '' } }) === null,
   'migração do mundo: o preço em texto vira custo ("7.024 Vo", "3 Vn"); o "—" sai; sem moeda, ou com custo, fica');
const her = PACKS.herancas.find((h) => h.name === 'Draconiano');
ok(mig.custoDaHeranca({ type: 'heranca', system: {} }, her.system)?.['system.cost'] === '30'
   && mig.custoDaHeranca({ type: 'heranca', system: { cost: '30' } }, her.system) === null
   && mig.custoDaHeranca({ type: 'heranca', system: {}, flags: { [MOD]: { custoHeranca: '0.11.0' } } }, her.system) === null,
   'a herança do mundo sem custo recebe o do compêndio, uma vez só');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
