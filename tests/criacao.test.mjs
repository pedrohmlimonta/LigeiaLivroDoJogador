// Testes da Criação Rápida de Personagem: node tests/criacao.test.mjs
// (depois de python3 scripts/generate.py).
//   - o catálogo (raças, vocações, heranças, nações, habilidades, complicações,
//     equipamentos e magias) lido dos compêndios;
//   - os atributos (15 pontos, 2 a 5) e o dado de melhoria da raça;
//   - o preço das habilidades em cada bolso — a conta do sistema build 38 (os
//     níveis somam: Básico 10 + Avançado 30 = 40), com um bolso por nível;
//   - a compra já no Avançado e a habilidade-chave de escolha (Escola Arcana);
//   - os bolsos (XP de criação com a complicação e a herança; XP de raça);
//   - as complicações possíveis e as magias menores das palavras;
//   - a loja (100 PO, com o troco);
//   - a janela, passo a passo, e o que ela grava na ficha;
//   - o gancho que põe as magias menores ao ganhar a Palavra Arcana (e a
//     palavra emprestada pelo Pacto, que leva as magias junto);
//   - as chaves de escolha ao arrastar (chaves.mjs) e o Pacto Avançado
//     (concessoes.mjs);
//   - os subgrupos do compêndio: Aspectos, Escolas Arcanas, Presas de Caça e
//     o ritual do Pacto com os benefícios concedidos;
//   - a ficha de NPC: a criação livre (atributos de 0 para cima, digitados;
//     o preço de referência sem barrar; a loja sem cobrar, a bolsa intocada;
//     os avisos à parte; "Criar NPC").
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
const indice = (docs) => docs.map((d) => ({ _id: d._id, name: d.name, type: d.type, img: d.img, uuid: d.uuid,
  system: { descBasic: d.system.descBasic } }));
const jogo = {
  packs: new Map(Object.entries(PACKS).map(([p, docs]) => [`${MOD}.${p}`, { getDocuments: async () => docs, getIndex: async () => indice(docs) }])),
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
ok(cat.habilidades.length === PACKS.habilidades.length && cat.complicacoes.length === 50 && cat.magias.length === 73,
   `${cat.habilidades.length} habilidades, 50 complicações e 73 magias (a Controlar a Água e a Controlar o Ar, de devena, desde a 0.25.0)`);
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

console.log('3) O preço das habilidades (a conta do sistema build 38)');
let s = estado({ raca: ch('racas', 'Anão das Montanhas'), vocacao: ch('vocacoes', 'Bárbaro') });
let b = C.bolsosDaCriacao(s, cat);
const custo = (nome, bolso, nivel = 'B', bolsoA = null) => C.custoDaHabilidade(hab(nome), b.ctx, bolso, nivel, bolsoA);
ok(custo('Acrobacia', 'creation') === 10 && custo('Acrobacia', 'creation', 'A') === 40,
   'Acrobacia (inicial do Bárbaro, 10/30): 10 no Básico e 40 no Avançado — os níveis somam (10 + 30)');
ok(custo('Contragolpe', 'creation') === 40 && custo('Contragolpe', 'creation', 'A') === 120,
   'Contragolpe (progressão, 20/40) no XP de criação: o dobro em cada nível — 40, e 40 + 80 = 120 no Avançado');
ok(custo('Contragolpe', 'race', 'A', 'creation') === 20 + 80 && custo('Magia Silenciosa', 'race', 'A', 'creation') === 10 + 60,
   'um bolso por nível: o Básico pelo XP de raça (sem o dobro) e o Avançado pelo de criação (com o dobro) — 20 + 80; fora das listas, 10 + 60');
ok(custo('Vigor de Aço', 'creation') === 20 && custo('Vigor de Aço', 'creation', 'A') === 20 + 40 && !b.ctx.progressao.has('vigor de aco'),
   'Vigor de Aço (progressão do Bárbaro, mas também na lista inicial do anão): o preço normal na criação — 20, e 60 no Avançado');
const humanoBarbaro = C.bolsosDaCriacao(estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Bárbaro') }), cat);
ok(C.custoDaHabilidade(hab('Vigor de Aço'), humanoBarbaro.ctx, 'creation') === 40,
   'o mesmo Vigor de Aço num Humano Bárbaro (só na progressão): o dobro na criação, 40');
ok(custo('Magia Silenciosa', 'creation') === 20 && custo('Fúria', 'creation') === 0, 'fora das listas: o dobro; a chave (Fúria): de graça');
ok(b.criacao.max === 60 && b.criacao.resta === 60 && b.raca.max === 0, 'XP de criação 60; o anão não tem XP de raça');
s = estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Mago'), heranca: ch('herancas', 'Draconiano'), complicacoes: [ch('complicacoes', 'Cegueira')] });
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
ok(html.includes('XP de raça:</b> 20') && html.includes('data-escolher-chave="1"') && html.includes('Habilidade-chave — Escola Arcana')
   && html.includes('XP de raça</b> 20') && !html.includes('Escola Arcana [Único] (de graça)'),
   'a raça mostra o XP de raça; a vocação pergunta a chave de escolha (a Escola Arcana); a barra mostra o bolso da raça');
ok(C.problemasDaCriacao(app.criacao, cat).some((p) => p.includes('habilidade-chave de Mago: Escola Arcana')), 'sem a escolha, a criação não sai');
await app.escolherChave(ch('habilidades', 'Escola Arcana [ignis]'));
html = app.element.filho.innerHTML;
ok(C.chaveDeEscolha(app.criacao, cat).escolhida?.name === 'Escola Arcana [ignis]' && html.includes('Pede a <b>Palavra Arcana [ignis]</b>')
   && html.includes('Palavra escolhida: ignis.') && !html.includes('cr-dica">Escolha uma habilidade Palavra Arcana'),
   'Escola Arcana [ignis] escolhida — a janela mostra o que é dela (não o texto que as 28 repetem) e lembra a palavra que ela pede');
const textosPacto = cat.habilidades.filter((h) => h.name.startsWith('Pacto [')).map((h) => h.system.descBasic.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
ok(C.parteEspecifica(textosPacto.find((t) => t.includes('Umbra')), textosPacto).startsWith('Patronos — Um pacto forjado com uma entidade da Umbra'),
   'do Pacto [Sombrio], a parte própria: os patronos e os benefícios');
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
   && /Escola Arcana \[ignis\] <span class="tag chave"[^>]*>chave<\/span>[\s\S]*?<b>0<\/b> <small>\(chave, de graça\)<\/small>/.test(html) && html.includes('(dobro)') && html.includes('+ raça')
   && html.includes('Comprar no nível:'),
   'passo 3: as três colunas, a chave escolhida de graça, o dobro fora das listas, o XP de raça e o nível da compra');
const linhaKreo = /Escola Arcana \[kreo\]<\/span>[\s\S]*?\+ criação <b>(\d+)<\/b>/.exec(html);
ok(linhaKreo?.[1] === '20' && !/Escola Arcana \[ignis\]<\/span>/.test(html) && !html.includes('Escola Arcana [Único]'),
   'a Escola Arcana se compra de novo (27/12): as outras escolas ficam nas listas, pelo preço normal (Escola Arcana [kreo]: 20); a chave (ignis) e a genérica, não');
const ignis = ch('habilidades', 'Palavra Arcana [ignis]');
const lumo = ch('habilidades', 'Palavra Arcana [lumo]');
const silenciosa = ch('habilidades', 'Magia Silenciosa');
const daEscolha = (k) => app.criacao.habilidades.find((h) => h.chave === k);
/** O valor escolhido no seletor <select data-{attr}="{chave}"> da tabela das escolhidas. */
const seletor = (html, attr, chave) => html.match(new RegExp(`<select data-${attr}="${chave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>([\\s\\S]*?)</select>`))?.[1] ?? null;
const selecionado = (html, attr, chave) => seletor(html, attr, chave)?.match(/<option value="([^"]*)" selected/)?.[1] ?? null;
await app.adicionarHabilidade(ignis, 'creation');
await app.mudarNivelDaCompra('A');
html = app.element.filho.innerHTML;
ok(html.includes('aria-pressed="true">Avançado') && html.includes('data-nivel="A"') && html.includes('os níveis somam'),
   'no Avançado, os botões compram os dois níveis de uma vez');
await app.adicionarHabilidade(lumo, 'creation');
b = C.bolsosDaCriacao(app.criacao, cat);
ok(daEscolha(lumo).nivel === 'A' && b.criacao.resta === 10, 'Palavra Arcana [lumo] já no Avançado: 10 + 30 = 40 do XP de criação (ignis 10; restam 10)');
await app.adicionarHabilidade(silenciosa, 'race');
ok(!daEscolha(silenciosa) && avisos.at(-1)[1].includes('Magia Silenciosa (Avançado) custa 40') && avisos.at(-1)[1].includes('restam 20'),
   'Magia Silenciosa no Avançado (40 de raça) não cabe nos 20 — não entra, e avisa');
await app.mudarNivelDaCompra('B');
await app.adicionarHabilidade(silenciosa, 'race');
b = C.bolsosDaCriacao(app.criacao, cat);
ok(daEscolha(silenciosa)?.nivel === 'B' && b.raca.resta === 10, 'no Básico: fora das listas, 10 de raça (sem o dobro) — restam 10');
await app.mudarNivel(ignis, 'A');
ok(daEscolha(ignis).nivel === 'B' && daEscolha(ignis).bolsoA === null
   && avisos.at(-1)[1] === 'Nenhum XP dá conta do Avançado de Palavra Arcana [ignis]: 30 do XP de criação (restam 10) ou 30 do XP de raça (restam 10).',
   'ignis no Avançado: os 30 não cabem nos 10 do XP de criação nem nos 10 do de raça — fica no Básico, e avisa os dois');
await app.escolherComplicacao(ch('complicacoes', 'Efeito Colateral [ignis]'));
await app.escolherComplicacao(ch('complicacoes', 'Mudo'));
b = C.bolsosDaCriacao(app.criacao, cat);
html = app.element.filho.innerHTML;
ok(app.criacao.complicacoes.length === 2 && b.criacao.complicacao === 20 && b.criacao.resta === 30
   && html.includes('+ 20 (2 complicações)') && (html.match(/class="cr-linha marcada"/g) || []).length === 2,
   'várias complicações: o Efeito Colateral [ignis] e Mudo, +10 cada — o XP de criação soma (restam 30)');
await app.escolherComplicacao(ch('complicacoes', 'Efeito Colateral [ignis]'));
b = C.bolsosDaCriacao(app.criacao, cat);
ok(app.criacao.complicacoes.join() === ch('complicacoes', 'Mudo') && b.criacao.resta === 20,
   'clicar de novo desmarca: fica o Mudo (+10; restam 20)');
await app.mudarBolso(lumo, 'race', 'B');
b = C.bolsosDaCriacao(app.criacao, cat);
html = app.element.filho.innerHTML;
ok(daEscolha(lumo).bolso === 'race' && daEscolha(lumo).bolsoA === 'creation' && b.raca.resta === 0 && b.criacao.resta === 30
   && selecionado(html, 'bolso', lumo) === 'race' && selecionado(html, 'avancado', lumo) === 'creation',
   'um bolso por nível: o Básico de lumo vai para o XP de raça (10) e o Avançado fica no de criação (30)');
await app.mudarNivel(ignis, 'A');
b = C.bolsosDaCriacao(app.criacao, cat);
ok(daEscolha(ignis).nivel === 'A' && b.criacao.resta === 0, 'agora o Avançado de ignis cabe: +30 — chega a 0');
await app.adicionarHabilidade(ch('habilidades', 'Preparação Arcana'), 'creation');
ok(!daEscolha(ch('habilidades', 'Preparação Arcana')) && avisos.at(-1)[1].includes('custa 40') && avisos.at(-1)[1].includes('restam 0'),
   'Preparação Arcana (progressão: 40 na criação) não cabe — não entra, e avisa');
await app.mudarBolso(silenciosa, 'creation');
ok(daEscolha(silenciosa).bolso === 'race', 'trocar para um bolso que não dá conta: fica onde estava');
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
const vocCriada = itens.find((i) => i.type === 'vocacao');
ok(daHab('Escola Arcana [ignis]') && !daHab('Escola Arcana [Único]') && vocCriada.system.keySkills.map((k) => k.name).join() === 'Escola Arcana [ignis]'
   && vocCriada.system.keySkills[0].sourceUuid === ch('habilidades', 'Escola Arcana [ignis]')
   && daHab('Escola Arcana [ignis]')._stats?.compendiumSource === ch('habilidades', 'Escola Arcana [ignis]'),
   'a chave escolhida entra no lugar da genérica, e a vocação a guarda como chave (é o que a deixa de graça)');
ok(daHab('Palavra Arcana [ignis]').system.level === 'A' && daHab('Palavra Arcana [ignis]').system.xpSource === 'creation'
   && daHab('Palavra Arcana [ignis]').system.xpSourceA === 'inherit'
   && daHab('Palavra Arcana [lumo]').system.level === 'A' && daHab('Palavra Arcana [lumo]').system.xpSource === 'race'
   && daHab('Palavra Arcana [lumo]').system.xpSourceA === 'creation'
   && daHab('Magia Silenciosa').system.xpSource === 'race' && !daHab('Preparação Arcana'),
   'as habilidades com o nível e o bolso de cada nível (xpSource e xpSourceA)');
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

console.log('7b) Subir para o Avançado com outro XP');
{
  const criados2 = [];
  const ator2 = {
    name: 'Bram', type: 'personagem', documentName: 'Actor', items: [],
    system: { resources: { hp: { max: 0 }, mp: { max: 0 }, heroic: { max: 0 } } },
    async update() {},
    async createEmbeddedDocuments(t, arr, opts) { criados2.push({ arr, opts }); arr.forEach((x, i) => this.items.push({ ...x, id: `m${this.items.length + i}` })); return arr; },
    async deleteEmbeddedDocuments(t, ids) { this.items = this.items.filter((i) => !ids.includes(i.id)); },
    sheet: { render() {} },
  };
  const app2 = new C.CriacaoPersonagemApp(ator2, { catalogo: cat });
  await app2.render();
  await app2.escolher('raca', ch('racas', 'Humano'));
  await app2.escolher('vocacao', ch('vocacoes', 'Guerreiro'));
  const atletismo = ch('habilidades', 'Atletismo');
  const acrobacia = ch('habilidades', 'Acrobacia');
  const daEscolha2 = (k) => app2.criacao.habilidades.find((h) => h.chave === k);
  const restos = () => { const x = C.bolsosDaCriacao(app2.criacao, cat); return `${x.criacao.resta}/${x.raca.resta}`; };
  await app2.irPara(3);
  await app2.adicionarHabilidade(atletismo, 'race');
  let h2 = app2.element.filho.innerHTML;
  ok(daEscolha2(atletismo).nivel === 'B' && restos() === '60/10' && selecionado(h2, 'bolso', atletismo) === 'race'
     && selecionado(h2, 'avancado', atletismo) === ''
     && seletor(h2, 'avancado', atletismo).includes('XP de criação (+30)') && seletor(h2, 'avancado', atletismo).includes('XP de raça (+30)'),
     'Atletismo no Básico pelo XP de raça (10; criação 60, raça 10) — o seletor do Avançado oferece os dois XP, com o preço da subida');
  await app2.mudarNivel(atletismo, 'A');
  h2 = app2.element.filho.innerHTML;
  ok(daEscolha2(atletismo).nivel === 'A' && daEscolha2(atletismo).bolso === 'race' && daEscolha2(atletismo).bolsoA === 'creation'
     && restos() === '30/10' && selecionado(h2, 'avancado', atletismo) === 'creation' && h2.includes('B 10 + A 30'),
     'subir sem dizer o XP: o de raça não dá conta dos 30, então a subida sai do de criação — o Básico continua no de raça');
  await app2.mudarAvancado(atletismo, 'race');
  ok(daEscolha2(atletismo).bolsoA === 'creation' && restos() === '30/10'
     && avisos.at(-1)[1] === 'O XP de raça não dá conta do Avançado de Atletismo (30 a mais; restam 10).',
     'pedir a subida pelo XP de raça (30 em 10): fica onde estava, e avisa');
  await app2.mudarAvancado(atletismo, '');
  ok(daEscolha2(atletismo).nivel === 'B' && daEscolha2(atletismo).bolsoA === null && restos() === '60/10',
     '"só o Básico" desce de novo: os 30 voltam ao XP de criação');
  await app2.adicionarHabilidade(acrobacia, 'race');
  h2 = app2.element.filho.innerHTML;
  ok(restos() === '60/0' && seletor(h2, 'avancado', acrobacia).includes('XP de criação (+60, dobro)')
     && seletor(h2, 'avancado', acrobacia).includes('XP de raça (+30)'),
     'Acrobacia (só na progressão do Guerreiro) no Básico pelo XP de raça, sem o dobro — a subida pelo de criação mostra o dobro (+60)');
  await app2.mudarAvancado(acrobacia, 'creation');
  b = C.bolsosDaCriacao(app2.criacao, cat);
  ok(daEscolha2(acrobacia).nivel === 'A' && daEscolha2(acrobacia).bolsoA === 'creation' && restos() === '0/0'
     && b.linhas.find((l) => l.chave === acrobacia).passos.map((p) => `${p.nivel}:${p.bolso}:${p.total}`).join() === 'B:race:10,A:creation:60',
     'Acrobacia sobe pelo XP de criação: Básico 10 de raça + Avançado 60 de criação (o dobro só no nível pago com ele) — os dois bolsos chegam a 0');
  await app2.mudarNivel(atletismo, 'A');
  ok(daEscolha2(atletismo).nivel === 'B'
     && avisos.at(-1)[1] === 'Nenhum XP dá conta do Avançado de Atletismo: 30 do XP de raça (restam 0) ou 30 do XP de criação (restam 0).',
     'sem XP em nenhum bolso, a subida não entra — e o aviso diz o preço em cada um');
  await app2.removerHabilidade(atletismo);
  await app2.mudarAvancado(acrobacia, '');
  const medicina = ch('habilidades', 'Medicina');
  await app2.mudarNivelDaCompra('A');
  await app2.adicionarHabilidade(medicina, 'race');
  ok(!daEscolha2(medicina) && restos() === '60/10' && avisos.at(-1)[1].startsWith('Medicina (Avançado) custa 40 de XP de raça e restam 10.')
     && avisos.at(-1)[1].includes('Compre no Básico e suba o Avançado com o outro XP'),
     'comprar já no Avançado (40) com os 10 do XP de raça: não entra — e o aviso ensina a separar os níveis');
  await app2.mudarNivelDaCompra('B');
  await app2.adicionarHabilidade(medicina, 'race');
  await app2.mudarAvancado(medicina, 'creation');
  ok(restos() === '30/0' && daEscolha2(medicina).nivel === 'A' && daEscolha2(medicina).bolsoA === 'creation',
     'Medicina como o aviso disse: o Básico pelo XP de raça (10) e a subida pelo de criação (30)');
  await app2.mudarAvancado(acrobacia, 'creation');
  ok(daEscolha2(acrobacia).nivel === 'B' && restos() === '30/0', 'a Acrobacia não sobe com 30 (a subida pelo XP de criação custa 60)');
  await app2.mudarBolso(medicina, 'creation', 'B');
  ok(daEscolha2(medicina).bolso === 'creation' && daEscolha2(medicina).bolsoA === null && restos() === '20/10',
     'trocar o Básico da Medicina para o XP de criação: o Avançado já estava nele — a habilidade inteira sai dele (40)');
  await app2.adicionarHabilidade(atletismo, 'race');
  await app2.mudarAvancado(acrobacia, 'race');
  ok(daEscolha2(acrobacia).nivel === 'B' && avisos.at(-1)[1] === 'O XP de raça não dá conta do Avançado de Acrobacia (30 a mais; restam 0).',
     'a subida pelo XP de raça (30) com 0 nele: não entra');
  for (const [k, n] of [['forca', 3], ['vigor', 2]]) for (let i = 0; i < n; i++) await app2.mudarAtributo(k, 1);
  await app2.escolherDado('forca');
  await app2.irPara(5);
  h2 = app2.element.filho.innerHTML;
  ok(h2.includes('Tudo certo') && h2.includes('Acrobacia — 10 de XP de raça') && h2.includes('Atletismo — 10 de XP de raça')
     && h2.includes('Medicina (Avançado) — 40 de XP de criação'),
     'o resumo diz de qual XP saiu cada uma');
  await app2.mudarBolso(medicina, 'race', 'B');
  ok(restos() === '20/0' && daEscolha2(medicina).bolso === 'creation', 'o XP de raça (0) não dá conta do Básico da Medicina agora: fica no de criação');
  await app2.removerHabilidade(atletismo);
  await app2.mudarBolso(medicina, 'race', 'B');
  ok(restos() === '30/0' && daEscolha2(medicina).bolso === 'race' && daEscolha2(medicina).bolsoA === 'creation',
     'com o Atletismo fora, o Básico da Medicina volta ao XP de raça — e o Avançado fica no de criação');
  await app2.escolherComplicacao(ch('complicacoes', 'Cegueira'));
  await app2.escolherComplicacao(ch('complicacoes', 'Mudo'));
  await app2.mudarAvancado(acrobacia, 'creation');
  await app2.irPara(5);
  h2 = app2.element.filho.innerHTML;
  ok(restos() === '0/0' && h2.includes('Tudo certo')
     && h2.includes('Medicina (Avançado) — Básico 10 de XP de raça + Avançado 30 de XP de criação')
     && h2.includes('Acrobacia (Avançado) — Básico 10 de XP de raça + Avançado 60 de XP de criação'),
     'com a Cegueira e o Mudo (+30), a Acrobacia sobe pelo XP de criação — o resumo diz de qual XP saiu cada nível');
  await app2.criar();
  const habs2 = criados2[0].arr.filter((i) => i.type === 'habilidade');
  const daHab2 = (n) => habs2.find((x) => x.name === n)?.system;
  ok(daHab2('Acrobacia')?.level === 'A' && daHab2('Acrobacia').xpSource === 'race' && daHab2('Acrobacia').xpSourceA === 'creation'
     && daHab2('Medicina')?.level === 'A' && daHab2('Medicina').xpSource === 'race' && daHab2('Medicina').xpSourceA === 'creation'
     && !daHab2('Atletismo'),
     'na ficha: o Básico com xpSource "race" e o Avançado com xpSourceA "creation" — o sistema cobra cada nível do XP certo');
}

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
const bruxoVelho = { ...ator, items: [{ id: 'v1', type: 'vocacao', name: 'Paladino' }, { id: 'v2', type: 'habilidade', name: 'Juramento [Qualquer]' },
  { id: 'v3', type: 'habilidade', name: 'Primeiro Aspecto' }, { id: 'v4', type: 'habilidade', name: 'Carisma' }], async update() {},
  async deleteEmbeddedDocuments(t, ids) { this.apagados = ids; this.items = this.items.filter((i) => !ids.includes(i.id)); },
  async createEmbeddedDocuments(t, arr) { this.criados = arr; return arr; } };
await C.aplicarCriacao(bruxoVelho, { ...C.estadoInicial(), limpar: false, raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Bruxo'),
  chaveEscolhida: ch('habilidades', 'Pacto [Infernal]'), atributos: { forca: 3, agilidade: 3, vigor: 3, mente: 4, percepcao: 2 }, dadoDeMelhoria: 'mente' }, cat);
ok(bruxoVelho.apagados.join() === 'v1,v2' && bruxoVelho.criados.some((i) => i.name === 'Pacto [Infernal]'),
   'sem começar do zero, trocando a vocação: a chave genérica que esperava a escolha sai junto (a "Primeiro Aspecto" antiga é de outra família e fica)');
const ruim = estado({ raca: ch('racas', 'Anão das Montanhas'), vocacao: ch('vocacoes', 'Bárbaro'), complicacoes: [ch('complicacoes', 'Efeito Colateral [ignis]'), ch('complicacoes', 'Cegueira')],
  equipamentos: [{ chave: ch('equipamentos', 'Cavalo de Guerra'), qtd: 1 }] });
const probs = C.problemasDaCriacao(ruim, cat);
ok(probs.some((p) => p.includes('faltam 5')) && probs.some((p) => p.includes('dado de melhoria')) && probs.some((p) => p.includes('Palavra Arcana [ignis]'))
   && probs.some((p) => p.includes('passam do dinheiro')), 'problemas: atributos por distribuir, o dado de melhoria, a palavra da complicação, o dinheiro');

const semPalavra = estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Mago'), chaveEscolhida: ch('habilidades', 'Escola Arcana [kreo]') });
ok(C.problemasDaCriacao(semPalavra, cat).some((p) => p.includes('Escola Arcana [kreo] pede a Palavra Arcana [kreo]'))
   && !C.problemasDaCriacao({ ...semPalavra, habilidades: [{ chave: ch('habilidades', 'Palavra Arcana [kreo]'), bolso: 'creation', nivel: 'B' }] }, cat)
     .some((p) => p.includes('pede a Palavra')),
   'a Escola Arcana pede a Palavra Arcana dela');
const escolhaVelha = C.estadoInicial({ items: [{ type: 'vocacao', name: 'Bruxo', system: { keySkills: [{ name: 'Pacto [Sombrio]' }] } }] }, cat);
ok(escolhaVelha.vocacao === ch('vocacoes', 'Bruxo') && escolhaVelha.chaveEscolhida === ch('habilidades', 'Pacto [Sombrio]'),
   'a ficha que já escolheu o Pacto: a janela começa com ele');

const antiga = C.bolsosDaCriacao({ ...estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Mago') }), complicacao: ch('complicacoes', 'Mudo'),
  complicacoes: [ch('complicacoes', 'Mudo'), ch('complicacoes', 'Cegueira')] }, cat);
ok(antiga.criacao.complicacao === 30 && antiga.complicacoes.length === 2, 'a mesma complicação não conta duas vezes (e o campo de antes, complicacao, ainda vale)');
const varias = C.montarCriacao(estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Guerreiro'),
  complicacoes: [ch('complicacoes', 'Cegueira'), ch('complicacoes', 'Mudo'), ch('complicacoes', 'Fraco')] }), cat);
ok(varias.itens.filter((i) => i.type === 'complicacao').map((i) => i.name).join() === 'Cegueira,Mudo,Fraco',
   'as três complicações vão para a ficha');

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

const bruxa = { type: 'personagem', documentName: 'Actor', name: 'Zed', items: [],
  async createEmbeddedDocuments(t, arr) { this.novas = arr; arr.forEach((x) => this.items.push(x)); return arr; } };
novas = await C.magiasDaPalavraNova({ id: 'pal1', type: 'habilidade', name: 'Palavra Arcana [mortis]', parent: bruxa,
  system: { granted: { enabled: true, source: 'Zed' } } }, {}, 'u1', jogo);
const Cs = await import(new URL('../esmodules/concessoes.mjs', import.meta.url).href);
ok(novas.length === 3 && bruxa.novas.every((m) => m.system.granted?.enabled && m.flags?.[MOD]?.daPalavra === 'pal1')
   && Cs.magiasDaPalavraConcedida(bruxa, 'pal1').length === 3 && !Cs.magiasDaPalavraConcedida(bruxa, 'outra').length,
   'Palavra Arcana emprestada (o Pacto): as magias vêm concedidas, marcadas com ela — e saem junto');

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

const clerigo = PACKS.vocacoes.find((v) => v.name === 'Clérigo').system;
const clerigoVelho = { type: 'vocacao', name: 'Clérigo', system: { skillList: ['Primeiro Aspecto', 'Carisma', 'Minha Casa'],
  progressionList: ['Segundo Aspecto', 'Guerra Santa'] } };
const sub = mig.acrescentarSubgrupos(clerigoVelho, clerigo);
ok(sub && sub['system.skillList'].length === 3 + 26 && sub['system.skillList'].slice(0, 3).join() === 'Primeiro Aspecto,Carisma,Minha Casa'
   && sub['system.progressionList'].filter((n) => n.startsWith('Segundo Aspecto [')).length === 26
   && !sub['system.skillList'].includes('Primeiro Aspecto [Único]') && sub[`flags.${MOD}.subgrupos`] === '0.12.0'
   && mig.acrescentarSubgrupos({ ...clerigoVelho, flags: { [MOD]: { subgrupos: '0.12.0' } } }, clerigo) === null
   && mig.acrescentarSubgrupos({ type: 'vocacao', system: clerigo }, clerigo) === null,
   'migração 0.12.0: a vocação do mundo recebe os 26 Primeiros e Segundos Aspectos nas listas — sem tirar nada, sem a genérica, uma vez só');
const sacerdote = pack('carreiras').find((c) => c.name === 'Sacerdote').system;
ok(mig.acrescentarSubgrupos({ type: 'carreira', system: { skillList: ['Autoridade Divina', 'Terceiro Aspecto'] } }, sacerdote)?.['system.skillList']
     .filter((n) => n.startsWith('Terceiro Aspecto [')).length === 26,
   'e a carreira do Sacerdote, os 26 Terceiros Aspectos');

console.log('10b) A Lista de Progressão só dobra quando é a única (progressao.mjs)');
const Pg = await import(new URL('../esmodules/progressao.mjs', import.meta.url).href);
const barbaro = PACKS.vocacoes.find((v) => v.name === 'Bárbaro');
const anao = PACKS.racas.find((r) => r.name === 'Anão das Montanhas');
const humanoR = PACKS.racas.find((r) => r.name === 'Humano');
let ef = Pg.progressaoEfetiva(barbaro, [anao]);
ok(ef.mudou && ef.tiradas.includes('Vigor de Aço') && !ef.progressao.includes('Vigor de Aço')
   && ef.progressao.length + ef.tiradas.length === barbaro.system.progressionList.length
   && ef.tiradas.every((n) => anao.system.skillList.includes(n)),
   `Anão das Montanhas Bárbaro: sai da progressão o que está na lista do anão (${ef.tiradas.join(', ')})`);
const vocNaFicha = { ...barbaro, system: { ...barbaro.system, progressionList: ef.progressao },
  flags: { [MOD]: { foraDaProgressao: ef.tiradas } } };
const deVolta = Pg.progressaoEfetiva(vocNaFicha, [humanoR]);
ok(deVolta.mudou && deVolta.tiradas.length === 0 && deVolta.progressao.includes('Vigor de Aço')
   && deVolta.progressao.length === barbaro.system.progressionList.length,
   'trocou para Humano: o que a lista do anão segurava volta para a Lista de Progressão (e volta a dobrar na criação)');
ok(!Pg.progressaoEfetiva(vocNaFicha, [anao]).mudou && !Pg.progressaoEfetiva(barbaro, [humanoR]).mudou,
   'nada a mudar: a conta é a mesma de novo (e a vocação de um Humano fica como no compêndio)');
const atualizados = [];
const fichaAnao = { documentName: 'Actor', type: 'personagem', name: 'Thrain', items: [
  { ...anao }, { ...barbaro, async update(u, o) { atualizados.push([u, o]); } }] };
ok(await Pg.sincronizarProgressao(fichaAnao) === 1 && atualizados[0][1]?.ligeiaProgressao
   && !atualizados[0][0]['system.progressionList'].includes('Vigor de Aço')
   && atualizados[0][0][`flags.${MOD}.foraDaProgressao`].includes('Vigor de Aço'),
   'na ficha: a vocação embutida é atualizada (o que o sistema lê para dobrar), marcada para o gancho não repetir');
const guerreiro = PACKS.vocacoes.find((v) => v.name === 'Guerreiro');
const legionario = pack('carreiras').find((c) => c.name === 'Legionário');
let updCarreira = null;
const fichaCarreira = { documentName: 'Actor', type: 'personagem', items: [{ ...humanoR }, { ...legionario },
  { ...guerreiro, async update(u) { updCarreira = u; } }] };
await Pg.sincronizarProgressao(fichaCarreira);
const progCarreira = updCarreira?.['system.progressionList'] ?? guerreiro.system.progressionList;
ok(guerreiro.system.progressionList.includes('Velocidade de Ataque') && legionario.system.skillList.includes('Velocidade de Ataque')
   && progCarreira.includes('Velocidade de Ataque') && !(updCarreira?.[`flags.${MOD}.foraDaProgressao`] ?? []).includes('Velocidade de Ataque'),
   'a lista da carreira não conta (o sistema não a lê): a Velocidade de Ataque fica na progressão do Guerreiro Legionário');
const planoAnao = C.montarCriacao({ ...estado({ raca: ch('racas', 'Anão das Montanhas'), vocacao: ch('vocacoes', 'Bárbaro') }) }, cat);
const vocPlano = planoAnao.itens.find((i) => i.type === 'vocacao');
ok(!vocPlano.system.progressionList.includes('Vigor de Aço') && vocPlano.flags?.[MOD]?.foraDaProgressao?.includes('Vigor de Aço'),
   'a Criação Rápida já cria a vocação com a Lista de Progressão acertada');

console.log('11) Chaves de escolha ao arrastar (chaves.mjs)');
const K = await import(new URL('../esmodules/chaves.mjs', import.meta.url).href);
ok(K.familiaDaChave('Pacto [Único]') === 'Pacto' && K.familiaDaChave('Juramento [Qualquer]') === 'Juramento'
   && K.familiaDaChave('Primeiro Aspecto') === 'Primeiro Aspecto' && K.familiaDaChave('Escola Arcana [Único]') === 'Escola Arcana'
   && K.familiaDaChave('Pacto [Abissal]') === '' && K.familiaDaChave('Fúria') === '',
   'a família da chave genérica ("[Único]", "[Qualquer]" e as da 0.11.0, sem marca); uma opção não é genérica');
ok(K.escolhaUnica('Pacto [Único]') && K.escolhaUnica('Primeiro Aspecto') && K.escolhaUnica('Juramento [Qualquer]') && K.escolhaUnica('Presa de Caça [Qualquer]')
   && !K.escolhaUnica('Escola Arcana [Único]') && !K.escolhaUnica('Escola Arcana') && !K.escolhaUnica('Escola Arcana [ignis]') && !K.escolhaUnica('Fúria'),
   'uma vez só (27/12): Pacto, Primeiro Aspecto, Juramento e Presa de Caça — o "[Qualquer]" do livro também; a Escola Arcana se repete (uma por palavra)');
ok(K.familiaQueSeRepete('Escola Arcana') && !K.familiaQueSeRepete('Juramento') && K.CHAVES_QUE_SE_REPETEM.join() === 'Escola Arcana',
   'a única família que se repete: a Escola Arcana');
const deUmaSo = K.familiasDeUmaSo(cat.vocacoes);
ok(['Pacto', 'Juramento', 'Presa de Caça', 'Primeiro Aspecto', 'Segundo Aspecto', 'Terceiro Aspecto'].every((f) => deUmaSo.has(f)) && !deUmaSo.has('Escola Arcana')
   && K.familiaJaTomada('Juramento [Vingança]', ['Juramento [Devoção]'], deUmaSo) === 'Juramento' && K.familiaJaTomada('Juramento [Vingança]', ['Juramento [Vingança]'], deUmaSo) === ''
   && K.familiaJaTomada('Escola Arcana [ignis]', ['Escola Arcana [kreo]'], deUmaSo) === '',
   'as famílias de uma só (das vocações do compêndio e os três Aspectos) e a segunda opção que repetiria uma delas — a Escola Arcana nunca');
const opcoes = (f) => K.variantesDaFamilia(f, cat.habilidades).length;
ok(opcoes('Pacto') === 6 && opcoes('Juramento') === 3 && opcoes('Primeiro Aspecto') === 26 && opcoes('Escola Arcana') === 28
   && opcoes('Presa de Caça') === 19, 'as opções: 6 pactos, 3 juramentos, 26 aspectos, 28 escolas, 19 presas de caça');
const vocBruxo = { type: 'vocacao', name: 'Bruxo', system: { keySkills: [{ name: 'Pacto [Único]', system: {} }] },
  async update(u) { this.system = { ...this.system, keySkills: u['system.keySkills'] }; } };
const fichaBruxo = { documentName: 'Actor', name: 'Zed', items: [vocBruxo, { id: 'g1', type: 'habilidade', name: 'Pacto [Único]' }],
  async createEmbeddedDocuments() { throw new Error('não devia criar'); },
  async deleteEmbeddedDocuments(t, ids) { this.apagados = ids; this.items = this.items.filter((i) => !ids.includes(i.id)); } };
const docAbissal = PACKS.habilidades.find((h) => h.name === 'Pacto [Abissal]');
const arrastada = { id: 'n1', type: 'habilidade', name: 'Pacto [Abissal]', parent: fichaBruxo, img: docAbissal.img,
  system: JSON.parse(JSON.stringify(docAbissal.system)), _stats: { compendiumSource: docAbissal.uuid },
  uuid: 'Actor.zed.Item.n1', toObject() { return { name: this.name, img: this.img, system: this.system, _stats: this._stats }; } };
fichaBruxo.items.push(arrastada);
let snap = await K.aoCriarHabilidade(arrastada, {}, 'u1', jogo);
ok(snap?.name === 'Pacto [Abissal]' && vocBruxo.system.keySkills.map((k) => k.name).join() === 'Pacto [Abissal]'
   && vocBruxo.system.keySkills[0].sourceUuid === docAbissal.uuid && fichaBruxo.apagados.join() === 'g1',
   'a opção arrastada para a ficha cuja vocação ainda espera a escolha vira a chave (de graça) e a genérica sai');
globalThis.foundry.applications.api.DialogV2 = { wait: async () => 2 };
globalThis.fromUuid = async (u) => PACKS.habilidades.find((h) => h.uuid === u);
const vocPal = { type: 'vocacao', name: 'Paladino', system: { keySkills: [{ name: 'Juramento [Qualquer]', system: {} }] },
  async update(u) { this.system = { ...this.system, keySkills: u['system.keySkills'] }; } };
const lugarPal = { id: 'g2', type: 'habilidade', name: 'Juramento [Qualquer]', system: {} };
const fichaPal = { documentName: 'Actor', name: 'Lia', items: [vocPal, lugarPal],
  async createEmbeddedDocuments(t, arr, opts) { this.criadas = arr; this.opts = opts; arr.forEach((x, i) => this.items.push({ ...x, id: `c${i}` })); return arr; },
  async deleteEmbeddedDocuments(t, ids) { this.apagados = ids; this.items = this.items.filter((i) => !ids.includes(i.id)); } };
lugarPal.parent = fichaPal;
snap = await K.aoCriarHabilidade(lugarPal, {}, 'u1', jogo);
ok(snap?.name === 'Juramento [Vingança]' && vocPal.system.keySkills[0].name === 'Juramento [Vingança]'
   && fichaPal.criadas?.[0]?.name === 'Juramento [Vingança]' && fichaPal.opts?.ligeiaChaveEscolhida && fichaPal.apagados.join() === 'g2',
   'a vocação arrastada: a pergunta escolhe o Juramento, que entra no lugar do genérico e vira a chave');
ok((await K.aoCriarHabilidade(lugarPal, { ligeiaCriacao: true }, 'u1', jogo)) === null
   && (await K.aoCriarHabilidade(lugarPal, {}, 'outro', jogo)) === null,
   'a Criação Rápida (que já escolheu) e os outros usuários não perguntam');

console.log('12) O Pacto Avançado (concessoes.mjs)');
const pactoA = (nivel) => ({ items: [{ type: 'habilidade', name: 'Pacto [Abissal]', system: { ...docAbissal.system, level: nivel } }] });
const mortis = PACKS.habilidades.find((h) => h.name === 'Palavra Arcana [mortis]');
const concedida = (nome, granted = true) => ({ type: 'habilidade', name: nome, system: { ...mortis.system, granted: { enabled: granted } } });
ok(Cs.deveNascerAvancada(pactoA('A'), concedida('Palavra Arcana [mortis]')) && Cs.deveNascerAvancada(pactoA('E'), concedida('Palavra Arcana [majesto]'))
   && !Cs.deveNascerAvancada(pactoA('B'), concedida('Palavra Arcana [mortis]'))
   && !Cs.deveNascerAvancada(pactoA('A'), concedida('Palavra Arcana [mortis]', false))
   && !Cs.deveNascerAvancada(pactoA('A'), concedida('Palavra Arcana [ignis]')),
   'no Pacto Avançado, a habilidade concedida da lista do pacto nasce no Avançado (e a majesto/exitium do ritual de 2 PV); no Básico, não; nem a comprada, nem a de fora da lista');

console.log('13) Os subgrupos do compêndio');
const H = (n) => PACKS.habilidades.find((h) => h.name === n);
const fogo = H('Primeiro Aspecto [Fogo]').system;
ok(fogo.effects.some((e) => e.type === 'reroll1' && e.target === 'conjuracao:ignis' && e.rerollAll && e.level === 'B')
   && fogo.effects.some((e) => e.type === 'rollDice' && e.target === 'arma:martelos' && e.level === 'A')
   && fogo.actions.some((a) => a.label.startsWith('Arma Divina (Fogo) — 1 PH') && a.level === 'A' && a.costHeroic === '1')
   && fogo.actions.filter((a) => a.label.startsWith('Aura Divina (Fogo, Guerreiro da Fé)')).length === 3
   && fogo.actions.some((a) => a.label.startsWith('Forma Divina (Fogo') && a.costHeroic === '3')
   && fogo.actions.some((a) => a.label.startsWith('Ira Divina (Fogo') && a.level === 'A' && a.variableCost?.enabled),
   'Primeiro Aspecto [Fogo]: Magia Divina (re-rola os 1 de ignis), Arma Divina (1D com Martelos; 1 PH de dano), Aura, Forma e Ira');
const aspectos = PACKS.habilidades.filter((h) => /^(Primeiro|Segundo|Terceiro) Aspecto \[/.test(h.name));
ok(aspectos.length === 78 && PACKS.habilidades.filter((h) => /^Escola Arcana \[/.test(h.name)).length === 28
   && !H('Primeiro Aspecto') && !H('Segundo Aspecto') && !H('Escola Arcana'),
   '78 aspectos (26 em cada nível) e 28 Escolas Arcanas; as genéricas saíram do compêndio');
ok(H('Escola Arcana [ignis]').system.effects.some((e) => e.type === 'bonus' && e.target === 'conjuracao:ignis' && e.value === 'ceil(@nivel/2)')
   && H('Escola Arcana [ignis]').system.prereq === 'Palavra Arcana [ignis]',
   'Escola Arcana [ignis]: +metade do Nível na Conjuração com ignis; pede a Palavra Arcana [ignis]');
ok(H('Presa de Caça [Mortos-vivos]').system.effects.some((e) => e.type === 'rollDice' && e.target === 'criatura:morto_vivo:')
   && H('Presa de Caça [Humanoides — Elfos]').system.effects.filter((e) => e.target.startsWith('criatura:humanoide:')).length === 5
   && H('Presa de Caça [Mortos-vivos]').system.mode === 'passive',
   'Presa de Caça contra o tipo de criatura (build 38) — e os humanoides por raça, contra todas as sub-raças');
const ritual = docAbissal.system.actions[0];
const uuids = new Set(PACKS.habilidades.map((h) => h.uuid));
ok(ritual.applyAllEffects === false && ritual.costHp === '1' && ritual.appliesEffects.length === 9 && ritual.appliesEffects[0].fxType === 'rd'
   && ritual.appliesEffects.filter((a) => a.fxType === 'granted').every((a) => a.grants.length === 1 && uuids.has(a.grants[0].itemUuid)
     && a.durationMode === 'day' && H(a.grants[0].itemName)),
   'o ritual do Pacto [Abissal]: 9 benefícios à escolha — a Proteção contra necrótico e 8 habilidades concedidas até o próximo descanso');
const voc = (n) => PACKS.vocacoes.find((v) => v.name === n).system;
ok(voc('Bruxo').keySkills[0].name === 'Pacto [Único]' && voc('Clérigo').keySkills[0].name === 'Primeiro Aspecto [Único]'
   && voc('Mago').keySkills[0].name === 'Escola Arcana [Único]' && voc('Clérigo').progressionList.filter((n) => n.startsWith('Segundo Aspecto [')).length === 26
   && voc('Mago').skillList.filter((n) => n.startsWith('Escola Arcana [') && n !== 'Escola Arcana [Único]').length === 28,
   'as vocações de chave de escolha trazem a genérica e as opções nas listas');
ok(H('Guerreiro da Fé').system.actions.filter((a) => a.label.startsWith('Servo Divino (A')).length === 3,
   'o Guerreiro da Fé (Avançado) tem o Servo Divino (1, 3 ou 5 PH)');

console.log('14) A ficha de NPC: a criação livre');
ok(C.estadoInicial({ type: 'npc', items: [] }).livre === true && C.estadoInicial({ type: 'personagem', items: [] }).livre === false && C.ehNpc({ type: 'npc' }),
   'numa ficha de NPC a janela começa livre; na de personagem, não');
let atl = C.atributosIniciais();
for (let i = 0; i < 6; i++) atl = C.mudarAtributo(atl, 'forca', 1, { livre: true });
for (let i = 0; i < 4; i++) atl = C.mudarAtributo(atl, 'mente', -1, { livre: true });
ok(atl.forca === 8 && atl.mente === 0 && C.pontosGastos(atl) === 14, 'livre: a Força passa de 5 (8) e dos 15 pontos; a Mente desce até 0 e para');
ok(C.definirAtributo(atl, 'vigor', '12').vigor === 12 && C.definirAtributo(atl, 'vigor', '-1') === atl && C.definirAtributo(atl, 'vigor', 'x') === atl
   && C.definirAtributo(atl, 'vigor', '') === atl && C.definirAtributo(atl, 'sorte', '3') === atl,
   'o valor digitado: um inteiro de 0 para cima (negativo, texto, vazio e atributo que não existe ficam de fora)');
const livreBase = { ...estado({ raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Guerreiro') }), livre: true };
const caros = ['Lidar com Venenos', 'Alta Arcana', 'Ameaça Invisível', 'Asas', 'Artes Marciais'].map((n) => ({ chave: ch('habilidades', n), bolso: 'creation', nivel: 'A', bolsoA: null }));
const lojaCara = C.itensDaLoja(cat).sort((a, b) => C.precoEmCobre(b) - C.precoEmCobre(a))[0];
const npcCheio = { ...livreBase, atributos: atl, habilidades: caros, equipamentos: [{ chave: lojaCara.chave, qtd: 5 }] };
ok(C.problemasDaCriacao(npcCheio, cat).length === 0 && C.problemasDaCriacao({ ...npcCheio, livre: false }, cat).length >= 3,
   'atributos fora da regra, XP muito acima e a loja estourada: no NPC nada impede criar (no personagem, sim)');
ok(C.problemasDaCriacao({ ...npcCheio, raca: '' }, cat)[0] === 'Escolha a raça.'
   && C.problemasDaCriacao({ ...npcCheio, vocacao: ch('vocacoes', 'Mago') }, cat).some((p) => p.includes('habilidade-chave de Mago')),
   'a raça, a vocação e a chave de escolha continuam obrigatórias no NPC');
let ref = C.referenciaDaCriacao(npcCheio, cat);
const somaRef = caros.reduce((t, e) => t + C.custoDaHabilidade(cat.porChave.get(e.chave), C.bolsosDaCriacao(npcCheio, cat).ctx, 'creation', 'A'), 0);
ok(ref.custo === somaRef && ref.teria === 80, `o custo de referência: o que um personagem pagaria com o XP de criação (${ref.custo}); ele teria 60 + 20 do Humano = 80`);
const avisosNpc = C.avisosDaCriacao(npcCheio, cat);
ok(avisosNpc.some((a) => a.includes('Os atributos somam 14')) && avisosNpc.some((a) => a.includes('fora de 2 a 5'))
   && avisosNpc.some((a) => a.includes(`custariam ${ref.custo} de XP a um personagem`)) && !C.avisosDaCriacao({ ...npcCheio, livre: false }, cat).length,
   'os avisos do NPC: a soma dos atributos, o atributo fora de 2 a 5 e o XP acima do de um personagem (no personagem, nenhum: lá são problemas)');
const escolaSemPalavra = { ...livreBase, vocacao: ch('vocacoes', 'Mago'), chaveEscolhida: ch('habilidades', 'Escola Arcana [kreo]') };
ok(!C.problemasDaCriacao(escolaSemPalavra, cat).length && C.avisosDaCriacao(escolaSemPalavra, cat).some((a) => a.includes('Escola Arcana [kreo] pede a Palavra Arcana [kreo]')),
   'a Escola Arcana sem a palavra: no NPC, aviso, não impedimento');
const planoNpc = C.montarCriacao(npcCheio, cat);
ok(!('system.coins' in planoNpc.atualizacao) && planoNpc.atualizacao['system.attributes.forca.value'] === 8
   && planoNpc.itens.filter((i) => i.type === 'equipamento').length === 1 && planoNpc.itens.find((i) => i.type === 'equipamento').system.qty >= 5,
   'o plano do NPC: os atributos como estão, os equipamentos sem cobrar — e a bolsa fica como está (sem system.coins)');

// A janela numa ficha de NPC.
const criadosNpc = [];
const atualizacoesNpc = [];
const npc = {
  name: 'Capitão Vorn', type: 'npc', documentName: 'Actor', items: [],
  system: { resources: { hp: { max: 0 }, mp: { max: 0 }, heroic: { max: 0 } }, coins: { ouro: 7 } },
  async update(u) { atualizacoesNpc.push(u); },
  async createEmbeddedDocuments(t, arr, opts) { criadosNpc.push({ arr, opts }); arr.forEach((x, i) => this.items.push({ ...x, id: `v${this.items.length + i}` }));
    this.system.resources = { hp: { max: 14 }, mp: { max: 4 }, heroic: { max: 1 } }; return arr; },
  async deleteEmbeddedDocuments(t, ids) { this.items = this.items.filter((i) => !ids.includes(i.id)); },
  sheet: { render() {} },
};
avisos.length = 0;
const appNpc = new C.CriacaoPersonagemApp(npc, { catalogo: cat });
await appNpc.render();
html = appNpc.element.filho.innerHTML;
ok(appNpc.title === 'Criação Rápida de NPC — Capitão Vorn' && html.includes('<b>Ficha de NPC:</b> NPCs não têm XP.')
   && html.includes('<b>NPC</b> · custo de referência') && !html.includes('<b>XP de criação</b>') && !html.includes('<b>Bolsa</b>'),
   'o título, o aviso da ficha de NPC e a barra com o custo de referência (sem os bolsos nem a bolsa)');
await appNpc.escolher('raca', ch('racas', 'Humano'));
await appNpc.escolher('vocacao', ch('vocacoes', 'Guerreiro'));
await appNpc.irPara(2);
html = appNpc.element.filho.innerHTML;
ok(html.includes('Atributos livres — soma <b>10</b>') && (html.match(/data-atributo="/g) || []).length === 5 && html.includes('Sem o dado de melhoria'),
   'passo 2: atributos livres (soma 10), um campo para digitar em cada e a opção de ficar sem o dado de melhoria');
for (let i = 0; i < 5; i++) await appNpc.mudarAtributo('forca', 1);
await appNpc.definirAtributo('vigor', '9');
for (let i = 0; i < 3; i++) await appNpc.mudarAtributo('mente', -1);
await appNpc.escolherDado('forca');
await appNpc.escolherDado('');
html = appNpc.element.filho.innerHTML;
ok(appNpc.criacao.atributos.forca === 7 && appNpc.criacao.atributos.vigor === 9 && appNpc.criacao.atributos.mente === 0
   && appNpc.criacao.dadoDeMelhoria === '' && html.includes('data-atributo="forca" value="7"') && html.includes('Atributos livres — soma <b>20</b>'),
   'Força 7 pelo +, Vigor 9 digitado, Mente 0 (para no 0); o dado de melhoria escolhido e desfeito');
await appNpc.irPara(3);
html = appNpc.element.filho.innerHTML;
ok(!html.includes('+ criação') && !html.includes('+ raça') && !/data-acao="comprar"[^>]*disabled/.test(html)
   && html.includes('Preço de referência: o dobro') && />\s*Escolher<\/button>/.test(html),
   'passo 3: um botão por habilidade, com o preço de referência, nenhum apagado; as complicações com "Escolher"');
for (const e of caros) await appNpc.adicionarHabilidade(e.chave, 'creation', 'A');
ok(appNpc.criacao.habilidades.length === caros.length && appNpc.criacao.habilidades.every((e) => e.nivel === 'A' && e.bolso === 'creation')
   && !avisos.some(([t]) => t === 'warn'),
   `${caros.length} habilidades no Avançado, muito além dos 80 de um personagem: todas entram, sem aviso`);
await appNpc.mudarNivel(caros[0].chave, 'B');
html = appNpc.element.filho.innerHTML;
ok(appNpc.criacao.habilidades[0].nivel === 'B' && html.includes('<th>Nível</th>') && html.includes('XP (referência)')
   && html.includes(`data-nivel-livre="${caros[1].chave}"`) && !html.includes('Básico — pago com'),
   'a tabela das escolhidas do NPC: o nível (Básico ou Avançado) e o XP de referência, sem os bolsos');
await appNpc.escolherComplicacao(ch('complicacoes', cat.complicacoes.find((c) => !C.palavraDoPreRequisito(c)).name));
ok(appNpc.element.filho.innerHTML.includes('✓ Escolhida'), 'a complicação escolhida');
await appNpc.irPara(4);
for (let i = 0; i < 4; i++) await appNpc.adicionarEquipamento(lojaCara.chave);
html = appNpc.element.filho.innerHTML;
ok(appNpc.criacao.equipamentos[0]?.qtd === 4 && C.gastoNaLoja(appNpc.criacao, cat) > C.orcamentoEmCobre()
   && html.includes('Sem limite: o NPC não paga') && !/data-acao="loja"[^>]*disabled/.test(html),
   `passo 4: ${lojaCara.name} ×4, além dos 100 PO — a loja não cobra nem apaga nada`);
await appNpc.irPara(5);
html = appNpc.element.filho.innerHTML;
ok(html.includes('Tudo certo: é só criar.') && html.includes('<b>Para saber</b>') && html.includes('Criar NPC')
   && !/data-acao="criar"[^>]*disabled/.test(html) && html.includes('fica como está (o NPC não paga a loja)'),
   'passo 5: pronto para criar, com os avisos à parte; "Criar NPC"; a bolsa fica como está');
await appNpc.criar();
const plNpc = criadosNpc[0]?.arr ?? [];
ok(!('system.coins' in (atualizacoesNpc[0] ?? {})) && atualizacoesNpc[0]?.['system.attributes.forca.value'] === 7
   && atualizacoesNpc[0]?.['system.attributes.vigor.value'] === 9 && atualizacoesNpc[0]?.['system.attributes.mente.value'] === 0
   && plNpc.filter((i) => i.type === 'habilidade' && caros.some((e) => cat.porChave.get(e.chave).name === i.name)).length === caros.length
   && plNpc.some((i) => i.type === 'equipamento' && i.name === lojaCara.name) && appNpc.fechada
   && avisos.at(-1)?.[1].startsWith('Capitão Vorn (NPC) criado: Humano Guerreiro'),
   'Criar NPC: os atributos (7, 9, 0), as habilidades e o equipamento na ficha; a bolsa intocada; a janela fecha');
const npcMago = { type: 'npc', documentName: 'Actor', name: 'Oráculo', items: [],
  async createEmbeddedDocuments(t, arr, opts) { this.novas = arr; arr.forEach((x) => this.items.push(x)); return arr; } };
ok(!(await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [lumo]', parent: npcMago }, {}, 'u1', jogo)).length
   && (await C.magiasDaPalavraNova({ type: 'habilidade', name: 'Palavra Arcana [lumo]', parent: npcMago }, { ligeiaEvolucao: true }, 'u1', jogo)).length === 2,
   'no NPC, as magias menores vêm com a Palavra Arcana comprada na Evolução (a arrastada, como sempre, não)');

console.log('15) Sistema 0.2.0: a raça traz a visão no escuro de verdade');
{
  const elfo = PACKS.racas.find((d) => d.name === 'Alto Elfo');
  const orc = PACKS.racas.find((d) => d.name === 'Orc');
  const visao = (raca) => C.concedidosPelasDefinicoes({ raca })
    .find((i) => i.type === 'traco' && /^Visão no Escuro/.test(i.name))?.system.effects.find((e) => e.type === 'vision');
  ok(visao(elfo)?.target === 'darkvision' && visao(elfo)?.value === '10' && visao(orc)?.value === '20',
     'o Alto Elfo chega com Visão no Escuro (10m) e o Orc com a de 20m — o token já enxerga no escuro');
}
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
