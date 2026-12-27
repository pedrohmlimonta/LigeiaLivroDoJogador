// AS ESCOLAS ARCANAS A MAIS E O PREÇO DA CHAVE (pedido de 27/12): node tests/escolas-arcanas.test.mjs — com
// LIGEIA_SISTEMA=<pasta do sistema>, confere também contra o helpers/xp.mjs de verdade (computeXpSpent e
// skillStepCosts); sem ela, essa parte pula.
//   - a Escola Arcana é a única chave que se compra várias vezes: a do Mago (a chave) com o Básico de graça; as
//     outras, da lista do Mago, pelo preço normal (20 no Básico) — na Criação Rápida e na Evolução;
//   - a chave da vocação (o sistema de 27/12): só o Básico é de graça; o Avançado e o Épico, o preço de uma
//     habilidade da lista (a chave conta como da lista, nunca dobra por "fora");
//   - cada Escola Arcana pede a Palavra Arcana dela (na ficha, nas escolhidas ou na mesma compra): o personagem
//     não sai sem ela; no NPC, só o aviso;
//   - o Pacto, o Primeiro Aspecto, o Juramento e a Presa de Caça, uma vez só — também o "[Qualquer]" do livro:
//     a segunda opção some das listas e não entra na compra;
//   - a chave já no Avançado na Criação Rápida (27/12, 11:25): o Avançado pelo preço da lista, do XP de criação ou
//     do de raça (o que não cabe não entra), a escolha que muda e leva o Avançado junto, outra vocação que o tira,
//     o Resumo, a ficha criada (conferida com o sistema), o NPC e a chave que a ficha já tem (sobe na Evolução).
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
globalThis.CONFIG = { LIGEIA: { skillCost: { B: 20, A: 40, E: 80 }, offListMultiplier: 2, xpTable: { 1: 0, 2: 100, 3: 210, 4: 330, 5: 460, 6: 600 },
  conditions: {}, damageTypes: {}, sizes: {}, arcaneWords: [] } };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const src = path.join(raiz, 'packs-source');
const pack = (p) => fs.readdirSync(path.join(src, p)).map((f) => JSON.parse(fs.readFileSync(path.join(src, p, f), 'utf8')));
const comoDoc = (p, d) => ({ ...d, uuid: `Compendium.${MOD}.${p}.Item.${d._id}`, toObject: () => JSON.parse(JSON.stringify(d)) });
const PACKS = {};
for (const p of ['racas', 'herancas', 'vocacoes', 'organizacoes', 'habilidades', 'complicacoes', 'equipamentos', 'magias']) {
  PACKS[p] = pack(p).map((d) => comoDoc(p, d));
}
const indice = (docs) => docs.map((d) => ({ _id: d._id, name: d.name, type: d.type, img: d.img, uuid: d.uuid, system: { descBasic: d.system.descBasic } }));
const jogo = {
  packs: new Map(Object.entries(PACKS).map(([p, docs]) => [`${MOD}.${p}`, { getDocuments: async () => docs, getIndex: async () => indice(docs) }])),
  items: [], user: { id: 'u1' }, settings: { get: () => { throw new Error('sem configuração'); } }, modules: { get: () => null },
};
globalThis.game = jogo;

const C = await import('../esmodules/criacao.mjs');
const E = await import('../esmodules/evolucao.mjs');
const K = await import('../esmodules/chaves.mjs');

// O sistema de verdade (helpers/xp.mjs), se veio a pasta.
const SIS = process.env.LIGEIA_SISTEMA ?? '';
const X = SIS && fs.existsSync(`${SIS}/module/helpers/xp.mjs`) ? await import(`${SIS}/module/helpers/xp.mjs`) : null;

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };

const cat = await C.carregarCatalogo(jogo);
const doCat = (lista, nome) => cat[lista].find((x) => x.name === nome);
const ch = (lista, nome) => doCat(lista, nome)?.chave;
const H = (nome) => doCat('habilidades', nome);
const copia = (x) => JSON.parse(JSON.stringify(x));

/** Uma ficha de mentira: itens com id e update; criar acrescenta; apagar tira. */
let seq = 0;
function itemDe(e, extra = {}) {
  return { id: `i${++seq}`, name: e.name, type: e.type, img: e.img, system: { ...copia(e.system ?? {}), ...extra },
    async update(mudancas) {
      for (const [k, v] of Object.entries(mudancas)) {
        const partes = k.split('.');
        let alvo = this;
        for (const p of partes.slice(0, -1)) alvo = alvo[p] ??= {};
        alvo[partes.at(-1)] = v;
      }
      return this;
    } };
}
function fichaDe(defs, habilidades, { xp = 150, tipo = 'personagem' } = {}) {
  return {
    name: 'Ilsa', type: tipo, documentName: 'Actor',
    system: { details: { xp, level: 2 }, resources: { hp: { max: 0 }, mp: { max: 0 }, heroic: { max: 0 } } },
    items: [...defs.map((d) => itemDe(d)), ...habilidades.map(([nome, extra]) => itemDe(H(nome), extra))],
    async update() {},
    async createEmbeddedDocuments(t, lista) { const novos = lista.map((d) => itemDe(d)); this.items.push(...novos); return novos; },
    async deleteEmbeddedDocuments(t, ids) { this.items = this.items.filter((i) => !ids.includes(i.id)); },
    sheet: { render() {} },
  };
}
/** O Mago com a chave já escolhida (a vocação guarda a escola escolhida no lugar da genérica). */
const magoCom = (escola) => {
  const m = copia({ name: 'Mago', type: 'vocacao', img: doCat('vocacoes', 'Mago').img, system: doCat('vocacoes', 'Mago').system });
  m.system.keySkills = [{ ...copia(H(escola)), name: escola }];
  return m;
};
const humano = doCat('racas', 'Humano');
/** O que a ficha gastou, bolso a bolso, na conta do módulo e na do sistema. */
const gastos = (ator) => {
  const mod = E.gastoDaFicha(ator, E.contextoDaFicha(ator));
  const sis = X ? X.computeXpSpent(ator).porBolso : null;
  return { mod, sis, iguais: !sis || ['', 'creation', 'race'].every((b) => (mod[b] ?? 0) === (sis[b] ?? 0)) };
};

console.log(`0) O sistema de verdade: ${X ? SIS : 'sem LIGEIA_SISTEMA — as comparações com ele pulam'}`);

console.log('1) A regra das chaves de escolha');
ok(!K.escolhaUnica('Escola Arcana [Único]') && K.escolhaUnica('Pacto [Único]') && K.escolhaUnica('Juramento [Qualquer]') && K.escolhaUnica('Presa de Caça [Qualquer]')
   && K.escolhaUnica('Primeiro Aspecto [Único]'),
   'a Escola Arcana se repete; Pacto, Primeiro Aspecto, Juramento e Presa de Caça, uma vez só');
const mago = doCat('vocacoes', 'Mago');
ok(mago.system.keySkills.map((k) => k.name).join() === 'Escola Arcana [Único]' && mago.system.skillList.filter((n) => /^Escola Arcana \[/.test(n) && !/Único/.test(n)).length === 28,
   'o Mago: a chave genérica e as 28 escolas na lista dele (as a mais são da lista: preço normal)');

console.log('2) Criação Rápida: escolas a mais, pelo preço normal');
const comChave = (extra = {}) => ({ ...C.estadoInicial(), limpar: false, raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Mago'),
  chaveEscolhida: ch('habilidades', 'Escola Arcana [exitium]'), atributos: { forca: 2, agilidade: 3, vigor: 3, mente: 5, percepcao: 2 }, dadoDeMelhoria: 'mente',
  habilidades: [{ chave: ch('habilidades', 'Palavra Arcana [exitium]'), bolso: 'creation', nivel: 'B', bolsoA: null }], ...extra });
let e = comChave();
let disp = C.habilidadesDisponiveis(e, cat);
const escolasNasListas = disp.listas.filter((h) => /^Escola Arcana \[/.test(h.name)).map((h) => h.name);
ok(escolasNasListas.length === 27 && escolasNasListas.includes('Escola Arcana [energio]') && !escolasNasListas.includes('Escola Arcana [exitium]')
   && !disp.fora.some((h) => /^Escola Arcana \[/.test(h.name)),
   'com a chave Escola Arcana [exitium]: as outras 27 escolas nas listas do Mago (a chave, não)');
let ctx = C.bolsosDaCriacao(e, cat).ctx;
ok(C.custoDaHabilidade(H('Escola Arcana [energio]'), ctx, 'creation', 'B') === 20 && C.custoDaHabilidade(H('Escola Arcana [energio]'), ctx, 'creation', 'A') === 60
   && C.custoDaHabilidade(H('Escola Arcana [energio]'), ctx, 'race', 'B') === 20,
   'a segunda escola: 20 no Básico (20 + 40 no Avançado), com o XP de criação ou o de raça — sem dobrar');
const passosChave = C.passosDeCusto(H('Escola Arcana [exitium]'), ctx, 'creation', 'A');
ok(passosChave.map((p) => `${p.nivel}:${p.total}:${p.motivo}`).join() === 'B:0:chave,A:40:',
   `a chave no Avançado: o Básico de graça, o Avançado 40 — o preço da lista (${passosChave.map((p) => `${p.nivel} ${p.total}`).join(' + ')})`);
e = comChave({ habilidades: [...comChave().habilidades, { chave: ch('habilidades', 'Escola Arcana [energio]'), bolso: 'creation', nivel: 'B', bolsoA: null }] });
let b = C.bolsosDaCriacao(e, cat);
ok(b.criacao.habilidades === C.custoDaHabilidade(H('Palavra Arcana [exitium]'), b.ctx, 'creation', 'B') + 20,
   `a palavra da chave e a Escola Arcana [energio] saem do XP de criação (${b.criacao.habilidades}); a chave, nada`);
let probs = C.problemasDaCriacao(e, cat);
ok(probs.some((p) => p.includes('Escola Arcana [energio] pede a Palavra Arcana [energio]')) && !probs.some((p) => p.includes('[exitium] pede')),
   'a escola a mais sem a palavra dela: a criação não sai (a da chave tem a dela)');
disp = C.habilidadesDisponiveis(e, cat);
ok(disp.listas.some((h) => h.name === 'Escola Arcana [ignis]') && !disp.listas.some((h) => h.name === 'Escola Arcana [energio]'),
   'escolhida a segunda escola, a terceira continua à venda (a Escola Arcana se repete)');
e.habilidades.push({ chave: ch('habilidades', 'Palavra Arcana [energio]'), bolso: 'race', nivel: 'B', bolsoA: null });
probs = C.problemasDaCriacao(e, cat);
ok(!probs.some((p) => p.includes('pede a Palavra')), 'com a Palavra Arcana [energio] (paga com o XP de raça), nada pede palavra');
ok(!probs.length, `e a criação sai (${probs.join(' | ') || 'sem problemas'})`);

// A janela.
const atorC = fichaDe([], []);
const appC = new C.CriacaoPersonagemApp(atorC, { catalogo: cat });
await appC.render();
await appC.escolher('raca', ch('racas', 'Humano'));
await appC.escolher('vocacao', ch('vocacoes', 'Mago'));
await appC.escolherChave(ch('habilidades', 'Escola Arcana [exitium]'));
let html = appC.element.filho.innerHTML;
ok(html.includes('Outras escolas (de outras palavras) se compram no passo 3, pelo preço normal'), 'passo 1: a dica das outras escolas, pelo preço normal');
await appC.irPara(3);
await appC.adicionarHabilidade(ch('habilidades', 'Palavra Arcana [exitium]'), 'creation');
await appC.adicionarHabilidade(ch('habilidades', 'Escola Arcana [energio]'), 'creation');
html = appC.element.filho.innerHTML;
ok(appC.criacao.habilidades.some((x) => x.chave === ch('habilidades', 'Escola Arcana [energio]'))
   && /Escola Arcana \[exitium\] <span class="tag chave"[^>]*>chave<\/span>[\s\S]*?<b>0<\/b> <small>\(chave, de graça\)<\/small>/.test(html)
   && /Escola Arcana \[ignis\]<\/span>[\s\S]*?\+ criação <b>20<\/b>/.test(html),
   'passo 3: a Escola Arcana [energio] comprada; a chave segue de graça; a [ignis] à venda por 20');
ok(C.problemasDaCriacao(appC.criacao, cat).some((p) => p.includes('Escola Arcana [energio] pede a Palavra Arcana [energio]'))
   && /Escola Arcana \[energio\] <span class="tag falta"[^>]*>pede a Palavra Arcana \[energio\]<\/span>/.test(html) && !html.includes('pede a Palavra Arcana [exitium]</span>'),
   'a janela: falta a palavra da segunda escola — a linha dela marcada (a da chave, comprada, não)');
await appC.adicionarHabilidade(ch('habilidades', 'Palavra Arcana [energio]'), 'race');
ok(!appC.element.filho.innerHTML.includes('pede a Palavra Arcana [energio]</span>'), 'com a palavra comprada, a marca sai');
// Trocar a chave para a escola comprada: ela sai das compradas (a chave não se paga).
await appC.escolherChave(ch('habilidades', 'Escola Arcana [energio]'));
ok(!appC.criacao.habilidades.some((x) => x.chave === ch('habilidades', 'Escola Arcana [energio]'))
   && C.habilidadesDisponiveis(appC.criacao, cat).listas.some((h) => h.name === 'Escola Arcana [exitium]'),
   'a escola comprada que vira a chave sai das compradas; a antiga chave (exitium) volta à venda');
await appC.escolherChave(ch('habilidades', 'Escola Arcana [exitium]'));
await appC.adicionarHabilidade(ch('habilidades', 'Escola Arcana [energio]'), 'creation');
await C.aplicarCriacao(atorC, { ...appC.criacao, atributos: { forca: 2, agilidade: 3, vigor: 3, mente: 5, percepcao: 2 }, dadoDeMelhoria: 'mente' }, cat);
const vocC = atorC.items.find((i) => i.type === 'vocacao');
const escolasC = atorC.items.filter((i) => /^Escola Arcana \[/.test(i.name));
ok(vocC.system.keySkills.map((k) => k.name).join() === 'Escola Arcana [exitium]' && escolasC.map((i) => i.name).sort().join() === 'Escola Arcana [energio],Escola Arcana [exitium]'
   && escolasC.find((i) => i.name === 'Escola Arcana [energio]').system.xpSource === 'creation',
   'Criar: a chave (exitium) na vocação; as duas escolas na ficha — a energio paga com o XP de criação');
let g = gastos(atorC);
const bC = C.bolsosDaCriacao(appC.criacao, cat);
ok(g.mod.creation === bC.criacao.habilidades && g.mod.race === bC.raca.gasto && g.iguais,
   `a ficha criada gasta o que a janela mostrou: criação ${g.mod.creation}, raça ${g.mod.race}${X ? ` — e o sistema conta igual (${JSON.stringify(g.sis)})` : ''}`);

console.log('3) Criação Rápida: uma vez só (Juramento, Presa de Caça)');
const paladino = (j) => ({ ...C.estadoInicial(), limpar: false, raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Paladino'), chaveEscolhida: ch('habilidades', j) });
disp = C.habilidadesDisponiveis(paladino('Juramento [Vingança]'), cat);
ok(![...disp.listas, ...disp.fora].some((h) => /^Juramento \[/.test(h.name)), 'o Paladino com o Juramento [Vingança]: nenhum outro Juramento à venda');
const guerreiro = { ...C.estadoInicial(), limpar: false, raca: ch('racas', 'Humano'), vocacao: ch('vocacoes', 'Guerreiro'),
  habilidades: [{ chave: ch('habilidades', 'Presa de Caça [Mortos-vivos]'), bolso: 'creation', nivel: 'B', bolsoA: null }] };
disp = C.habilidadesDisponiveis(guerreiro, cat);
ok(![...disp.listas, ...disp.fora].some((h) => /^Presa de Caça \[/.test(h.name)), 'o Guerreiro que comprou uma Presa de Caça (fora das listas): as outras somem');
const atorG = fichaDe([], []);
const appG = new C.CriacaoPersonagemApp(atorG, { catalogo: cat });
await appG.render();
await appG.escolher('raca', ch('racas', 'Humano'));
await appG.escolher('vocacao', ch('vocacoes', 'Guerreiro'));
await appG.irPara(3);
await appG.adicionarHabilidade(ch('habilidades', 'Presa de Caça [Mortos-vivos]'), 'race');
avisos.length = 0;
const outraPresa = cat.habilidades.find((h) => /^Presa de Caça \[/.test(h.name) && h.name !== 'Presa de Caça [Mortos-vivos]');
await appG.adicionarHabilidade(outraPresa.chave, 'creation');
ok(appG.criacao.habilidades.filter((x) => /^Presa de Caça \[/.test(cat.porChave.get(x.chave)?.name ?? '')).length === 1
   && avisos.some(([t, m]) => t === 'warn' && m.includes(`${outraPresa.name}: Presa de Caça é uma só`)),
   `a segunda Presa de Caça (${outraPresa.name}) não entra — o aviso diz que é uma só`);

console.log('4) Evolução: escolas a mais, pelo preço normal, com a palavra');
const magoExitium = () => fichaDe([humano, magoCom('Escola Arcana [exitium]')], [
  ['Escola Arcana [exitium]', { level: 'B', xpSource: 'creation' }],
  ['Palavra Arcana [exitium]', { level: 'B', xpSource: 'creation' }],
]);
let ator = magoExitium();
ctx = E.contextoDaFicha(ator);
let ev = E.habilidadesParaEvoluir(ator, cat, E.estadoDaEvolucao(), ctx);
ok(ev.listas.filter((h) => /^Escola Arcana \[/.test(h.name)).length === 27 && !ev.listas.some((h) => h.name === 'Escola Arcana [exitium]'),
   'na Evolução: as outras 27 escolas nas listas (a da ficha, a chave, não)');
ok(E.custoDaCompra(H('Escola Arcana [energio]'), ctx, 'B').total === 20 && E.custoDaCompra(H('Escola Arcana [energio]'), ctx, 'A').total === 60,
   'a segunda escola com o XP de progresso: 20 no Básico, 20 + 40 no Avançado');
const exitium = ator.items.find((i) => i.name === 'Escola Arcana [exitium]');
ok(E.custoDaSubida(exitium, ctx, 'A').total === 40 && E.custoDaSubida(exitium, ctx, 'A').passos[0].mult === 1,
   'subir a chave (exitium) ao Avançado: 40, o preço da lista (o sistema de 27/12)');
if (X) {
  const sis = X.skillStepCosts({ ...exitium, system: { ...exitium.system, level: 'A', xpSourceA: '' } }, X.collectAccessLists(ator), X.collectKeySkills(ator), X.collectProgressionLists(ator));
  const energioSis = X.skillStepCosts({ name: 'Escola Arcana [energio]', system: { ...H('Escola Arcana [energio]').system, level: 'A', xpSource: '' } },
    X.collectAccessLists(ator), X.collectKeySkills(ator), X.collectProgressionLists(ator));
  ok(sis.map((p) => p.total).join() === '0,40' && energioSis.map((p) => p.total).join() === '20,40',
     'o sistema (skillStepCosts) cobra igual: a chave 0 + 40; a segunda escola 20 + 40');
}
const appE = new E.EvolucaoApp(ator, { catalogo: cat });
await appE.render();
await appE.comprar(ch('habilidades', 'Escola Arcana [energio]'), 'B');
let conta = E.contaDaEvolucao(ator, cat, appE.evolucao);
html = appE.element.filho.innerHTML;
ok(conta.total === 20 && conta.compras[0].passos[0].mult === 1 && !conta.compras[0].viraChave, 'na compra: a Escola Arcana [energio] por 20 (não vira a chave: o Mago já tem a dele)');
ok(E.problemasDaEvolucao(ator, cat, appE.evolucao).some((p) => p.includes('Escola Arcana [energio] pede a Palavra Arcana [energio]'))
   && html.includes('pede a Palavra Arcana [energio]</span>') && /data-acao="confirmar" disabled/.test(html),
   'sem a Palavra Arcana [energio]: a linha marcada, o aviso em vermelho e o "Comprar" desligado');
avisos.length = 0;
await appE.confirmar();
ok(!ator.items.some((i) => i.name === 'Escola Arcana [energio]') && avisos.some(([t, m]) => t === 'warn' && m.includes('pede a Palavra Arcana [energio]')),
   'Comprar à força: nada entra, e o aviso diz o que falta');
await appE.comprar(ch('habilidades', 'Palavra Arcana [energio]'), 'B');
ok(!E.problemasDaEvolucao(ator, cat, appE.evolucao).length && !appE.element.filho.innerHTML.includes('pede a Palavra Arcana [energio]</span>'),
   'com a palavra na mesma compra: pode comprar');
const precoPalavra = E.custoDaCompra(H('Palavra Arcana [energio]'), ctx, 'B').total;
await appE.subir(exitium.id, 'A');
conta = E.contaDaEvolucao(ator, cat, appE.evolucao);
ok(conta.total === 20 + precoPalavra + 40, `a compra: a escola 20 + a palavra ${precoPalavra} + a chave ao Avançado 40 = ${conta.total}`);
await appE.confirmar();
let xp = E.xpDeProgresso(ator);
g = gastos(ator);
ok(ator.items.some((i) => i.name === 'Escola Arcana [energio]') && ator.items.some((i) => i.name === 'Palavra Arcana [energio]') && exitium.system.level === 'A'
   && xp.gasto === 60 + precoPalavra && g.iguais,
   `depois: as duas na ficha, a chave no Avançado; o XP de progresso gastou ${xp.gasto}${X ? ` — e o sistema conta igual (${JSON.stringify(g.sis)})` : ''}`);
ev = E.habilidadesParaEvoluir(ator, cat, E.estadoDaEvolucao());
ok(ev.listas.filter((h) => /^Escola Arcana \[/.test(h.name)).length === 26, 'e as outras 26 escolas seguem à venda');

console.log('5) Evolução: a chave por escolher (o Mago ainda com a genérica)');
const magoGenerico = copia({ name: 'Mago', type: 'vocacao', img: mago.img, system: mago.system });
ator = fichaDe([humano, magoGenerico], [['Palavra Arcana [ignis]', { level: 'B', xpSource: 'creation' }], ['Palavra Arcana [kreo]', { level: 'B', xpSource: 'creation' }]]);
const generica = mago.system.keySkills[0];
ator.items.push(itemDe({ name: generica.name, type: 'habilidade', img: generica.img, system: generica.system }, { level: 'B', xpSource: '' }));
const appM = new E.EvolucaoApp(ator, { catalogo: cat });
await appM.render();
await appM.comprar(ch('habilidades', 'Escola Arcana [ignis]'), 'B');
await appM.comprar(ch('habilidades', 'Escola Arcana [kreo]'), 'B');
conta = E.contaDaEvolucao(ator, cat, appM.evolucao);
ok(conta.compras.length === 2 && conta.compras[0].viraChave === 'Escola Arcana' && conta.compras[0].total === 0 && !conta.compras[1].viraChave && conta.compras[1].total === 20
   && !E.problemasDaEvolucao(ator, cat, appM.evolucao).length,
   'duas escolas de uma vez: a primeira (ignis) vira a chave, de graça; a segunda (kreo) paga 20 — as duas com a palavra na ficha');
await appM.confirmar();
const vocM = ator.items.find((i) => i.type === 'vocacao');
g = gastos(ator);
ok(vocM.system.keySkills.map((k) => k.name).join() === 'Escola Arcana [ignis]' && !ator.items.some((i) => i.name === 'Escola Arcana [Único]')
   && ator.items.some((i) => i.name === 'Escola Arcana [kreo]') && g.mod[''] === 20 && g.iguais,
   `Comprar: a ignis vira a chave do Mago (a genérica sai), a kreo fica como comprada; o progresso gastou ${g.mod['']}${X ? ' — o sistema conta igual' : ''}`);

console.log('6) Evolução: uma vez só (Juramento, Presa de Caça)');
const palComJuramento = copia({ name: 'Paladino', type: 'vocacao', img: doCat('vocacoes', 'Paladino').img, system: doCat('vocacoes', 'Paladino').system });
palComJuramento.system.keySkills = [{ ...copia(H('Juramento [Vingança]')), name: 'Juramento [Vingança]' }];
ator = fichaDe([humano, palComJuramento], [['Juramento [Vingança]', { level: 'B', xpSource: 'creation' }], ['Presa de Caça [Mortos-vivos]', { level: 'B', xpSource: '' }]]);
ev = E.habilidadesParaEvoluir(ator, cat, E.estadoDaEvolucao());
ok(![...ev.listas, ...ev.fora].some((h) => /^(Juramento|Presa de Caça) \[/.test(h.name)), 'com um Juramento e uma Presa de Caça na ficha: nenhum outro à venda');
const appP = new E.EvolucaoApp(ator, { catalogo: cat });
await appP.render();
avisos.length = 0;
const outroJuramento = cat.habilidades.find((h) => /^Juramento \[/.test(h.name) && h.name !== 'Juramento [Vingança]');
await appP.comprar(outroJuramento.chave);
await appP.comprar(outraPresa.chave);
ok(!appP.evolucao.compras.length && avisos.filter(([t, m]) => t === 'warn' && /é uma só/.test(m)).length === 2,
   `${outroJuramento.name} e ${outraPresa.name}: não entram na compra (é uma só) — dois avisos`);
ok(E.habilidadesParaEvoluir(ator, cat, E.estadoDaEvolucao()).listas.some((h) => /^Escola Arcana \[/.test(h.name)) === false
   && E.habilidadesParaEvoluir(ator, cat, E.estadoDaEvolucao()).fora.filter((h) => /^Escola Arcana \[/.test(h.name)).length === 28,
   'o Paladino: as 28 escolas fora das listas dele (o dobro), todas à venda — a Escola Arcana se repete');

console.log('7) NPC: a palavra que falta é só aviso');
const npc = fichaDe([humano, magoCom('Escola Arcana [exitium]')], [['Escola Arcana [exitium]', { level: 'B', xpSource: 'creation' }]], { xp: 0, tipo: 'npc' });
const appN = new E.EvolucaoApp(npc, { catalogo: cat });
await appN.render();
await appN.comprar(ch('habilidades', 'Escola Arcana [energio]'), 'B');
html = appN.element.filho.innerHTML;
ok(!E.problemasDaEvolucao(npc, cat, appN.evolucao).length && E.avisosDaEvolucao(npc, cat, appN.evolucao).some((a) => a.includes('Escola Arcana [energio] pede a Palavra Arcana [energio]'))
   && html.includes('(No NPC, só o aviso.)') && !/data-acao="confirmar" disabled/.test(html),
   'no NPC: a Escola Arcana [energio] sem a palavra (e sem a da chave) — aviso, não impedimento; "Pôr no NPC" ligado');
await appN.confirmar();
ok(npc.items.some((i) => i.name === 'Escola Arcana [energio]'), 'e entra na ficha do NPC');
const npcCriacao = { ...comChave({ livre: true }), habilidades: [{ chave: ch('habilidades', 'Escola Arcana [energio]'), bolso: 'creation', nivel: 'B', bolsoA: null }] };
ok(!C.problemasDaCriacao(npcCriacao, cat).some((p) => p.includes('pede a Palavra'))
   && C.avisosDaCriacao(npcCriacao, cat).some((a) => a.includes('Escola Arcana [energio] pede a Palavra Arcana [energio]')),
   'na Criação Rápida do NPC: a escola a mais sem a palavra — aviso, não impedimento');

console.log('8) Criação Rápida: a chave já no Avançado');
const atorB = fichaDe([], []);
const appB = new C.CriacaoPersonagemApp(atorB, { catalogo: cat });
await appB.render();
await appB.escolher('raca', ch('racas', 'Humano'));
await appB.escolher('vocacao', ch('vocacoes', 'Bárbaro'));
await appB.irPara(3);
html = appB.element.filho.innerHTML;
ok(/Fúria <span class="tag chave"[^>]*>chave<\/span>[\s\S]*?<select data-chave-avancado="Fúria">[\s\S]*?XP de criação \(\+40\)[\s\S]*?XP de raça \(\+40\)/.test(html)
   && /<b>0<\/b> <small>\(chave, de graça\)<\/small>/.test(html),
   'passo 3: a Fúria na primeira linha da tabela — o Básico de graça e o Avançado à venda por 40, no XP de criação ou no de raça');
await appB.mudarChaveNoAvancado('Fúria', 'creation');
let bB = C.bolsosDaCriacao(appB.criacao, cat);
html = appB.element.filho.innerHTML;
ok(bB.chavesNoAvancado.length === 1 && bB.chavesNoAvancado[0].total === 40 && bB.criacao.habilidades === 40 && bB.criacao.resta === 20
   && /<small class="cr-conta">B 0 \+ A 40<\/small> <b>40<\/b>/.test(html) && /<option value="creation" selected>/.test(html),
   'a Fúria no Avançado com o XP de criação: 0 + 40 — restam 20 dos 60');
avisos.length = 0;
await appB.mudarChaveNoAvancado('Fúria', 'race');
ok(appB.criacao.chavesNoAvancado.furia === 'creation' && avisos.some(([t, m]) => t === 'warn' && m.includes('O XP de raça não dá conta do Avançado de Fúria (40; restam 20)')),
   'no XP de raça (os 20 do Humano) não cabe: fica no de criação, com o aviso');
await appB.mudarChaveNoAvancado('Fúria', '');
ok(!Object.keys(appB.criacao.chavesNoAvancado).length && C.bolsosDaCriacao(appB.criacao, cat).criacao.resta === 60, '"só o Básico": a chave volta a sair de graça, com os 60 inteiros');
await appB.mudarChaveNoAvancado('Fúria', 'creation');
appB.criacao.atributos = { forca: 5, agilidade: 3, vigor: 3, mente: 2, percepcao: 2 };
appB.criacao.dadoDeMelhoria = C.dadosDeMelhoria(humano)[0] ?? '';
await appB.irPara(5);
html = appB.element.filho.innerHTML;
ok(html.includes('Fúria (chave, Avançado) — 40 de XP de criação; o Básico de graça') && !C.problemasDaCriacao(appB.criacao, cat).length,
   'o Resumo: a Fúria (chave, Avançado), 40 do XP de criação — e nada impede criar');
await C.aplicarCriacao(atorB, appB.criacao, cat);
const furia = atorB.items.find((i) => i.name === 'Fúria');
g = gastos(atorB);
ok(furia?.system.level === 'A' && furia.system.xpSourceA === 'creation' && atorB.items.filter((i) => i.name === 'Fúria').length === 1
   && g.mod.creation === 40 && g.mod[''] === 0 && g.iguais,
   `Criar: a Fúria entra uma vez, no Avançado, com a subida paga pelo XP de criação (${g.mod.creation})${X ? ` — e o sistema conta igual (${JSON.stringify(g.sis)})` : ''}`);
const furiaVoc = atorB.items.find((i) => i.type === 'vocacao');
const appEB = new E.EvolucaoApp(atorB, { catalogo: cat });
await appEB.render();
ok(furiaVoc.system.keySkills.map((k) => k.name).join() === 'Fúria' && appEB.element.filho.innerHTML.includes('Básico de graça (chave da vocação) + Avançado 40 (criação)'),
   'a vocação segue com a Fúria como chave; na Evolução, a linha dela: o Básico de graça e o Avançado 40 pago com o XP de criação');

// A chave de escolha: o Avançado vai junto quando a escolha muda; outra vocação o tira.
const atorM2 = fichaDe([], []);
const appM2 = new C.CriacaoPersonagemApp(atorM2, { catalogo: cat });
await appM2.render();
await appM2.escolher('raca', ch('racas', 'Humano'));
await appM2.escolher('vocacao', ch('vocacoes', 'Mago'));
await appM2.escolherChave(ch('habilidades', 'Escola Arcana [exitium]'));
await appM2.irPara(3);
await appM2.mudarChaveNoAvancado('Escola Arcana [exitium]', 'creation');
await appM2.escolherChave(ch('habilidades', 'Escola Arcana [energio]'));
let bM = C.bolsosDaCriacao(appM2.criacao, cat);
ok(bM.chavesNoAvancado.map((x) => x.nome).join() === 'Escola Arcana [energio]' && bM.criacao.habilidades === 40,
   'o Mago troca a escola da chave (exitium → energio): o Avançado comprado vai junto (40)');
await appM2.escolher('vocacao', ch('vocacoes', 'Guerreiro'));
ok(!Object.keys(appM2.criacao.chavesNoAvancado).length && C.bolsosDaCriacao(appM2.criacao, cat).criacao.habilidades === 0,
   'outra vocação: o Avançado da chave de antes sai (o Impulso de Combate começa no Básico)');

// O NPC: Básico ou Avançado, de referência.
const npcC = fichaDe([], [], { tipo: 'npc' });
const appNC = new C.CriacaoPersonagemApp(npcC, { catalogo: cat });
await appNC.render();
await appNC.escolher('raca', ch('racas', 'Humano'));
await appNC.escolher('vocacao', ch('vocacoes', 'Bárbaro'));
await appNC.irPara(3);
html = appNC.element.filho.innerHTML;
ok(/<select data-chave-avancado="Fúria"><option value="" selected>Básico \(0\)<\/option>\s*<option value="creation" >Avançado \(40\)<\/option>/.test(html),
   'no NPC: a Fúria no Básico (0) ou no Avançado (40), de referência');
await appNC.mudarChaveNoAvancado('Fúria', 'race');
ok(appNC.criacao.chavesNoAvancado.furia === 'creation' && C.referenciaDaCriacao(appNC.criacao, cat).habilidades === 40,
   'no NPC, a Fúria no Avançado: 40 no custo de referência (sem bolso a escolher)');
await C.aplicarCriacao(npcC, appNC.criacao, cat);
ok(npcC.items.find((i) => i.name === 'Fúria')?.system.level === 'A', 'e o NPC nasce com a Fúria no Avançado');

// A ficha que já tem a chave, sem começar do zero: ela fica como está (sobe na Evolução).
const velhoB = fichaDe([humano, doCat('vocacoes', 'Bárbaro')], [['Fúria', { level: 'B', xpSource: '' }]]);
const appV = new C.CriacaoPersonagemApp(velhoB, { catalogo: cat });
await appV.render();
appV.criacao.limpar = true;
await appV.irPara(3);
await appV.mudarChaveNoAvancado('Fúria', 'creation');
const marcada = appV.criacao.chavesNoAvancado.furia === 'creation';
appV.criacao.limpar = false;
await appV.render();
html = appV.element.filho.innerHTML;
avisos.length = 0;
await appV.mudarChaveNoAvancado('Fúria', 'creation');
ok(marcada && !Object.keys(appV.criacao.chavesNoAvancado).length && html.includes('a ficha já tem — suba-a na Evolução')
   && avisos.some(([t, m]) => t === 'warn' && m.includes('A ficha já tem Fúria')),
   'começar do zero desmarcado: a Fúria que a ficha já tem fica como está — o Avançado marcado antes sai, e o aviso manda para a Evolução');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
