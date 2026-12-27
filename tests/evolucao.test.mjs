// Testes da Evolução (comprar habilidades com o XP de progresso): node tests/evolucao.test.mjs
// (depois de python3 scripts/generate.py).
//   - as listas da ficha (a inicial e a de progressão dão acesso), as chaves;
//   - o XP de progresso que as habilidades da ficha já tiraram (um bolso por
//     degrau, como o computeXpSpent do sistema) e o que resta;
//   - o preço de comprar (Básico, Avançado, Épico; os níveis somam; fora das
//     listas o dobro; a de progressão, preço normal) e de subir;
//   - o que a janela oferece (sem o que a ficha tem, sem outra opção de uma
//     família de uma só, sem repetir aspecto);
//   - a janela: o carrinho, os limites do XP, "Comprar" e o que vai para a
//     ficha (xpSource "" no que é novo; o degrau novo da subida com o bolso
//     de progresso e sem a pergunta do sistema);
//   - a chave por escolher, a janela que acompanha a ficha e a ficha de NPC
//     (sem XP: os preços como referência, nada barrado).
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
globalThis.CONFIG = { LIGEIA: { skillCost: { B: 20, A: 40, E: 80 }, offListMultiplier: 2, xpTable: { 1: 0, 2: 100, 3: 210, 4: 330, 5: 460, 6: 600 } } };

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
const E = await import('../esmodules/evolucao.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };

const cat = await C.carregarCatalogo(jogo);
const doCat = (pack, nome) => cat[pack].find((x) => x.name === nome);
const chave = (nome) => doCat('habilidades', nome)?.chave;

/** Uma ficha de mentira: itens com id, update que aplica as chaves com ponto, criação que acrescenta. */
let seq = 0;
function itemDe(e, extra = {}) {
  const item = { id: `i${++seq}`, name: e.name, type: e.type, img: e.img, system: { ...JSON.parse(JSON.stringify(e.system)), ...extra },
    atualizacoes: [],
    async update(mudancas, options = {}) {
      this.atualizacoes.push({ mudancas, options });
      for (const [k, v] of Object.entries(mudancas)) {
        const partes = k.split('.');
        let alvo = this;
        for (const p of partes.slice(0, -1)) alvo = alvo[p] ??= {};
        alvo[partes.at(-1)] = v;
      }
      return this;
    } };
  return item;
}
function fichaDe(defs, habilidades, xp = 150) {
  const ator = {
    name: 'Brenna', type: 'personagem', documentName: 'Actor',
    system: { details: { xp, level: 2 } },
    items: [...defs.map((d) => itemDe(d)), ...habilidades.map(([nome, extra]) => itemDe(doCat('habilidades', nome), extra))],
    criados: [], opcoesDaCriacao: null, apagados: [],
    async createEmbeddedDocuments(tipo, lista, options = {}) {
      this.criados.push(...lista); this.opcoesDaCriacao = options;
      const novos = lista.map((d) => itemDe(d, {}));
      this.items.push(...novos);
      return novos;
    },
    async deleteEmbeddedDocuments(tipo, ids, options = {}) {
      this.apagados.push(...ids);
      this.items = this.items.filter((i) => !ids.includes(i.id));
    },
  };
  return ator;
}
/** Uma ficha com a chave por escolher: a vocação guarda a genérica, e ela está na ficha (o sistema a cria junto). */
function fichaComGenerica(voc, outras = [], xp = 150) {
  const ator = fichaDe([humano, voc], outras, xp);
  const k = voc.system.keySkills.find((x) => /\[(Único|Qualquer)\]/.test(x.name));
  ator.items.push(itemDe({ name: k.name, type: 'habilidade', img: k.img, system: k.system }, { level: 'B', xpSource: '' }));
  return ator;
}

const humano = doCat('racas', 'Humano');
const guerreiro = doCat('vocacoes', 'Guerreiro');
const habsDaFicha = [
  ['Impulso de Combate', { level: 'B', xpSource: 'creation' }], // a chave: de graça
  ['Atletismo', { level: 'B', xpSource: 'creation' }], // 10 de criação
  ['Medicina', { level: 'A', xpSource: 'race', xpSourceA: '' }], // B 10 de raça, A 30 de progresso
  ['Sobrevivência', { level: 'B', xpSource: '' }], // 10 de progresso (lista do Humano)
  ['Magia Silenciosa', { level: 'B', xpSource: '' }], // fora das listas: 20 de progresso
  ['Contragolpe', { level: 'B', xpSource: '', granted: { enabled: true, source: 'Bênção' } }], // concedida: nada
];

console.log('1) As listas da ficha e o XP de progresso');
let ator = fichaDe([humano, guerreiro], habsDaFicha);
let ctx = E.contextoDaFicha(ator);
ok(ctx.acesso.has('atletismo') && ctx.acesso.has('acrobacia') && ctx.acesso.has('sobrevivencia') && !ctx.acesso.has('magia silenciosa'),
   'o acesso: a lista do Humano, a do Guerreiro e a Lista de Progressão dele (Acrobacia); Magia Silenciosa fica de fora');
ok(ctx.chaves.has('impulso de combate') && ctx.progressao.has('acrobacia') && (ctx.origem.get('acrobacia') ?? []).join() === 'Guerreiro · progressão',
   'a chave (Impulso de Combate) e de onde vem cada uma (Acrobacia: Guerreiro · progressão)');
const gasto = E.gastoDaFicha(ator, ctx);
ok(gasto[''] === 60 && gasto.creation === 10 && gasto.race === 10,
   `o que já saiu de cada bolso, degrau por degrau: progresso 60 (Medicina A 30 + Sobrevivência 10 + Magia Silenciosa 20, o dobro), criação 10, raça 10 — ${JSON.stringify(gasto)}`);
let xp = E.xpDeProgresso(ator, ctx);
ok(xp.total === 150 && xp.gasto === 60 && xp.resta === 90, 'XP de progresso: 150 na ficha, 60 gastos, restam 90');
ok(E.proximoNivel(150)?.nivel === 3 && E.proximoNivel(150).falta === 60 && E.proximoNivel(700) === null, 'o próximo nível pela tabela do sistema (nível 3 com 210; no 6, nenhum)');

console.log('2) O preço de comprar e de subir, no XP de progresso');
const H = (n) => doCat('habilidades', n);
ok(E.custoDaCompra(H('Acrobacia'), ctx, 'B').total === 10 && E.custoDaCompra(H('Acrobacia'), ctx, 'A').total === 40,
   'Acrobacia (só na Lista de Progressão): preço normal com o XP de progresso — 10 no Básico, 40 no Avançado (os níveis somam)');
ok(E.custoDaCompra(H('Lidar com Venenos'), ctx, 'E').total === 280 && E.niveisDe(H('Lidar com Venenos')).join() === 'B,A,E',
   'Lidar com Venenos (fora das listas) até o Épico: (20 + 40 + 80) × 2 = 280');
ok(E.niveisDe(H('Mestre Conjurador')).join() === 'E' && E.custoDaCompra(H('Mestre Conjurador'), ctx, 'E').total === 160,
   'Mestre Conjurador (só Épico, das carreiras): 80 × 2 = 160');
ok(E.niveisDe(H('Atletismo')).join() === 'B,A' && E.nivelDaCompraPara(H('Atletismo'), 'E') === 'A' && E.nivelDaCompraPara(H('Mestre Conjurador'), 'B') === 'E',
   'os níveis de cada uma: o botão no Épico compra o Atletismo até o Avançado; o Mestre Conjurador só no Épico');
const naFicha = (nome) => ator.items.find((i) => i.name === nome);
ok(E.custoDaSubida(naFicha('Atletismo'), ctx, 'A').total === 30 && E.custoDaSubida(naFicha('Magia Silenciosa'), ctx, 'A').total === 60,
   'subir: Atletismo ao Avançado 30; Magia Silenciosa (fora das listas) 60');
const subidaDaChave = E.custoDaSubida(naFicha('Impulso de Combate'), ctx, 'A');
ok(subidaDaChave.total === 40 && subidaDaChave.passos.length === 1 && subidaDaChave.passos[0].mult === 1 && !subidaDaChave.passos[0].motivo,
   'subir a chave da vocação (27/12): só o Básico é de graça — o Avançado, o preço de uma habilidade da lista (40), nunca o dobro');
ok(E.precoDoDegrau(H('Impulso de Combate'), ctx, 'B', 'creation').total === 0 && E.precoDoDegrau(H('Impulso de Combate'), ctx, 'B', 'creation').motivo === 'chave'
   && E.precoDoDegrau(H('Impulso de Combate'), ctx, 'E', '').total === 80,
   'a chave degrau por degrau: Básico 0 ("chave"); Épico 80 (o preço cheio, da lista)');
ok(E.proximosNiveis(naFicha('Medicina')).length === 0 && E.proximosNiveis(naFicha('Contragolpe')).length === 0
   && E.proximosNiveis(naFicha('Atletismo')).join() === 'A',
   'Medicina já no Avançado (não tem Épico) e Contragolpe concedido: não sobem; o Atletismo sobe ao Avançado');

console.log('3) O que a janela oferece');
let oferta = E.habilidadesParaEvoluir(ator, cat, E.estadoDaEvolucao(), ctx);
const nomes = (l) => new Set(l.map((h) => h.name));
ok(nomes(oferta.listas).has('Acrobacia') && !nomes(oferta.listas).has('Atletismo') && !nomes(oferta.listas).has('Impulso de Combate')
   && nomes(oferta.fora).has('Lidar com Venenos') && !nomes(oferta.fora).has('Magia Silenciosa'),
   'das listas: a Acrobacia (progressão) sim; o Atletismo (na ficha) e a chave, não; fora: Lidar com Venenos, sem a Magia Silenciosa (na ficha)');
const bruxa = fichaDe([humano, doCat('vocacoes', 'Bruxo')], [['Pacto [Abissal]', { level: 'B', xpSource: 'creation' }], ['Primeiro Aspecto [Fogo]', { level: 'B', xpSource: 'creation' }]]);
oferta = E.habilidadesParaEvoluir(bruxa, cat, E.estadoDaEvolucao());
const todas = new Set([...oferta.listas, ...oferta.fora].map((h) => h.name));
ok(![...todas].some((n) => /^Pacto \[/.test(n)) && ![...todas].some((n) => /^Primeiro Aspecto \[/.test(n))
   && !todas.has('Segundo Aspecto [Fogo]') && todas.has('Segundo Aspecto [Água]'),
   'com o Pacto [Abissal] e o Primeiro Aspecto [Fogo]: nenhum outro Pacto nem outro Primeiro Aspecto; o Segundo Aspecto não repete o Fogo');

console.log('4) A janela');
avisos.length = 0;
ator = fichaDe([humano, guerreiro], habsDaFicha);
const app = new E.EvolucaoApp(ator, { catalogo: cat });
await app.render();
let html = app.element.filho.innerHTML;
ok(html.includes('<b>XP de progresso</b> 150 · gasto 60 · resta <b class="">90</b>') && html.includes('Na sua ficha <small>(6)</small>')
   && html.includes('Das suas listas') && html.includes('Fora das listas') && !/[Cc]omplica/.test(html),
   'a janela: o XP de progresso (150, gasto 60, resta 90), a ficha, as listas e fora delas — sem complicações');
ok(/data-acao="subir" data-item="[^"]+" data-valor="A"[^>]*>↑ Avançado <b>30<\/b>/.test(html) && html.includes('concedida por um efeito'),
   'na ficha: o Atletismo sobe ao Avançado por 30; o Contragolpe concedido não se compra nem sobe');
ok(html.includes('Acrobacia <span class="tag">progressão</span>') && /data-chave="[^"]+" data-nivel="B"\s*title="Comprar com o XP de progresso">\+ <b>10<\/b>/.test(html),
   'nas listas: a Acrobacia, com a marca de progressão, por 10 (preço normal)');
await app.comprar(chave('Acrobacia'));
await app.mudarNivel(chave('Acrobacia'), 'A');
await app.subir(naFicha('Atletismo').id);
let conta = E.contaDaEvolucao(ator, cat, app.evolucao);
ok(conta.total === 70 && conta.resta === 20 && app.element.filho.innerHTML.includes('Comprar — 2 por 70 de XP'),
   'Acrobacia até o Avançado (40) e o Atletismo ao Avançado (30): 70, sobram 20 — o botão diz o total');
await app.comprar(chave('Lidar com Venenos'), 'E');
ok(app.evolucao.compras.length === 1 && avisos.at(-1)?.[1].includes('não dá conta (restam 20)'),
   'Lidar com Venenos no Épico (280) não cabe nos 20 que sobram: não entra, e avisa');
await app.mudarNivelDaCompra('E');
html = app.element.filho.innerHTML;
ok(html.includes('Medicina') && /Atletismo|Baluarte/.test(html) && html.includes('até o Avançado') && html.includes('só Épico'),
   'comprando no Épico: as que não têm Épico mostram "até o Avançado"; as das carreiras, "só Épico"');
await app.confirmar();
const atl = naFicha('Atletismo');
ok(atl.system.level === 'A' && atl.system.xpSourceA === '' && atl.atualizacoes[0]?.options?.ligeiaEvolucao === true,
   'Comprar: o Atletismo sobe ao Avançado com o degrau novo no XP de progresso (xpSourceA ""), e o aviso ao sistema de que o bolso já foi escolhido');
const acro = ator.criados.find((d) => d.name === 'Acrobacia');
ok(acro?.system.level === 'A' && acro.system.xpSource === '' && acro.system.xpSourceA === 'inherit' && ator.opcoesDaCriacao?.ligeiaEvolucao === true,
   'a Acrobacia entra no Avançado, paga com o XP de progresso nos dois níveis (xpSource "", o Avançado herda)');
xp = E.xpDeProgresso(ator);
ok(xp.gasto === 130 && xp.resta === 20 && !app.evolucao.compras.length && !app.evolucao.subidas.length
   && app.element.filho.innerHTML.includes('resta <b class="">20</b>') && avisos.at(-1)?.[1].includes('restam 20'),
   'depois: a ficha gastou 130 do XP de progresso (resta 20), a lista esvaziou e a janela continua aberta');
ok(E.problemasDaEvolucao(ator, cat, E.estadoDaEvolucao())[0] === 'Escolha o que comprar ou subir.', 'sem nada na lista, "Comprar" fica desligado');

console.log('5) A pergunta do bolso do sistema');
let opcoes = { ligeiaEvolucao: true, ligeiaNivelAntes: 'B' };
E.dispensarPerguntaDoBolso({}, {}, opcoes);
ok(!('ligeiaNivelAntes' in opcoes), 'a subida da janela desarma a pergunta de bolso que o sistema faria (ligeiaNivelAntes sai)');
opcoes = { ligeiaNivelAntes: 'B' };
E.dispensarPerguntaDoBolso({}, {}, opcoes);
ok(opcoes.ligeiaNivelAntes === 'B', 'subir na ficha, sem a janela: o sistema pergunta, como sempre');

console.log('6) A chave por escolher (a vocação ainda guarda "Pacto [Único]")');
avisos.length = 0;
const bruxo = doCat('vocacoes', 'Bruxo');
let aberta = fichaComGenerica(bruxo);
ctx = E.contextoDaFicha(aberta);
ok([...ctx.abertas].join() === 'Pacto' && E.chaveAbertaDe(H('Pacto [Abissal]'), ctx) === 'Pacto' && E.chaveAbertaDe(H('Atletismo'), ctx) === '',
   'a família da chave por escolher (Pacto) e as opções dela');
ok(E.custoDaCompra(H('Pacto [Abissal]'), ctx, 'A', { comoChave: true }).total === 40 && E.custoDaCompra(H('Pacto [Abissal]'), ctx, 'B', { comoChave: true }).total === 0
   && E.custoDaCompra(H('Pacto [Abissal]'), ctx, 'A').total === 60,
   'a opção que vira a chave: o Básico de graça, o Avançado pelo preço da lista — 0 + 40 (sem virar a chave, 20 + 40)');
ok(E.proximosNiveis(aberta.items.find((i) => i.name === 'Pacto [Único]')).length === 0, 'a genérica na ficha não sobe (é só o lugar da escolha)');
let appA = new E.EvolucaoApp(aberta, { catalogo: cat });
await appA.render();
html = appA.element.filho.innerHTML;
ok(html.includes('Pacto [Único] <span class="tag nv-B">Básico</span> <span class="tag chave">por escolher</span>')
   && html.includes('compre uma opção de Pacto nas listas: ela vira a chave, o Básico de graça'),
   'na ficha: a genérica, "por escolher", com a dica de comprar uma opção');
ok(/Pacto \[Abissal\] <span class="tag chave"[^>]*>vira a chave<\/span>[\s\S]*?\+ <b>0<\/b>/.test(html),
   'nas listas: cada Pacto marcado "vira a chave", por 0');
await appA.comprar(chave('Pacto [Abissal]'), 'A');
conta = E.contaDaEvolucao(aberta, cat, appA.evolucao);
ok(conta.total === 40 && conta.compras[0].viraChave === 'Pacto' && conta.compras[0].passos.map((p) => p.total).join() === '0,40'
   && !/Pacto \[Celestial\]/.test(appA.element.filho.innerHTML),
   'o Pacto [Abissal] até o Avançado na compra: 0 + 40 (vira a chave: o Básico de graça); os outros Pactos saem (é Único)');
await appA.comprar(chave('Atletismo'));
await appA.confirmar();
const voc = aberta.items.find((i) => i.type === 'vocacao');
ok(aberta.opcoesDaCriacao?.ligeiaChaveEscolhida === true && voc.system.keySkills.some((k) => k.name === 'Pacto [Abissal]')
   && !voc.system.keySkills.some((k) => k.name === 'Pacto [Único]') && !aberta.items.some((i) => i.name === 'Pacto [Único]'),
   'Comprar: o Pacto [Abissal] vira a chave do Bruxo (no lugar da genérica, que sai da ficha) — sem o gancho trocar duas vezes');
xp = E.xpDeProgresso(aberta);
ok(xp.gasto === 60 && avisos.at(-1)?.[1].includes('Pacto [Abissal] (Avançado) — a chave da vocação'),
   `depois: o Atletismo (fora das listas do Bruxo e do Humano: 20) e o Avançado do Pacto (40) saíram do XP de progresso; o Básico, a chave, não (gasto ${xp.gasto})`);
// Juramento [Qualquer] (27/12): uma vez só — a primeira opção vira a chave; a segunda não se compra.
const paladino = doCat('vocacoes', 'Paladino');
aberta = fichaComGenerica(paladino);
appA = new E.EvolucaoApp(aberta, { catalogo: cat });
await appA.render();
const juramentos = cat.habilidades.filter((h) => /^Juramento \[/.test(h.name) && !/Qualquer/.test(h.name)).slice(0, 2);
ok(E.habilidadesParaEvoluir(aberta, cat, appA.evolucao).listas.filter((h) => /^Juramento \[/.test(h.name)).length === 3,
   'antes: os três Juramentos nas listas do Paladino');
avisos.length = 0;
for (const j of juramentos) await appA.comprar(j.chave);
conta = E.contaDaEvolucao(aberta, cat, appA.evolucao);
ok(conta.compras.length === 1 && conta.compras[0].total === 0 && conta.compras[0].viraChave === 'Juramento'
   && avisos.some(([t, m]) => t === 'warn' && m.includes(`${juramentos[1].name}: Juramento é uma só`))
   && !E.habilidadesParaEvoluir(aberta, cat, appA.evolucao).listas.some((h) => /^Juramento \[/.test(h.name)),
   `um Juramento só: o primeiro (${juramentos[0].name}) vira a chave, de graça; o segundo não entra na compra (aviso) e os outros saem das listas`);
await appA.confirmar();
const vocP = aberta.items.find((i) => i.type === 'vocacao');
ok(vocP.system.keySkills.filter((k) => /^Juramento \[/.test(k.name)).map((k) => k.name).join() === juramentos[0].name
   && aberta.items.filter((i) => /^Juramento \[/.test(i.name)).length === 1,
   'a chave do Paladino é o Juramento comprado — e é o único na ficha');

console.log('7) A janela acompanha a ficha');
const appB = new E.EvolucaoApp(ator, { catalogo: cat });
await appB.render();
let desenhos = 0;
const desenhar = appB.render.bind(appB);
appB.render = async (...a) => { desenhos++; return desenhar(...a); };
ator.system.details.xp = 400;
E.aoMudarFicha(ator);
E.aoMudarFicha(ator);
await new Promise((r) => setTimeout(r, 120));
ok(desenhos === 1 && appB.element.filho.innerHTML.includes('<b>XP de progresso</b> 400'),
   'o Mestre dá XP na ficha: a janela aberta redesenha (uma vez só) com o XP novo');
await appB.close();
E.aoMudarFicha(ator);
await new Promise((r) => setTimeout(r, 120));
ok(desenhos === 1, 'fechada, não redesenha mais');

console.log('8) A ficha de NPC: sem XP, sem limite');
avisos.length = 0;
const npcE = fichaDe([humano, guerreiro], habsDaFicha);
npcE.type = 'npc';
npcE.name = 'Capitão Vorn';
npcE.system.details = { level: 7 }; // o NPC não tem o campo de XP
const daNpc = (nome) => npcE.items.find((i) => i.name === nome);
ok(E.valorDasHabilidades(npcE) === 80, 'as habilidades da ficha valem 80 (60 de progresso + 10 de criação + 10 de raça; a chave e a concedida, nada)');
const appN = new E.EvolucaoApp(npcE, { catalogo: cat });
await appN.render();
html = appN.element.filho.innerHTML;
ok(appN.title === 'Evolução (NPC) — Capitão Vorn' && html.includes('<b>NPC</b> · sem XP — os preços são referência')
   && html.includes('<b>As habilidades da ficha</b> valem 80') && html.includes('<b>Nível</b> 7') && !html.includes('<b>XP de progresso</b>')
   && !/data-acao="(comprar|subir)"[^>]*disabled/.test(html),
   'a janela do NPC: sem XP, o valor das habilidades e o nível; nenhum botão apagado');
ok(html.includes('Básico 10 + Avançado 30') && !html.includes('(criação)') && !html.includes('(raça)'),
   'na ficha do NPC, o valor de cada nível, sem os bolsos');
await appN.comprar(chave('Lidar com Venenos'), 'E');
await appN.comprar(chave('Mestre Conjurador'));
await appN.subir(daNpc('Atletismo').id);
conta = E.contaDaEvolucao(npcE, cat, appN.evolucao);
html = appN.element.filho.innerHTML;
ok(appN.evolucao.compras.length === 2 && appN.evolucao.subidas.length === 1 && conta.total === 280 + 160 + 30
   && !avisos.some(([t]) => t === 'warn') && !E.problemasDaEvolucao(npcE, cat, appN.evolucao).length
   && html.includes('Pôr no NPC — 3 (referência: 470 de XP)') && !/data-acao="confirmar"[^>]*disabled/.test(html),
   'Lidar com Venenos no Épico (280), Mestre Conjurador (160) e o Atletismo ao Avançado (30): tudo entra, sem XP nenhum — 470 de referência');
await appN.confirmar();
ok(npcE.criados.length === 2 && npcE.criados.every((d) => d.system.xpSource === '') && npcE.criados.find((d) => d.name === 'Lidar com Venenos')?.system.level === 'E'
   && daNpc('Atletismo').system.level === 'A' && npcE.opcoesDaCriacao?.ligeiaEvolucao === true
   && avisos.at(-1)?.[1] === 'Capitão Vorn (NPC): Lidar com Venenos (Épico), Mestre Conjurador (Épico), Atletismo → Avançado — custo de referência 470 de XP.',
   '"Pôr no NPC": as duas novas e a subida na ficha (ligeiaEvolucao: a Palavra Arcana traria as magias menores) — e o aviso com o custo de referência');
ok(E.valorDasHabilidades(npcE) === 80 + 470 && appN.element.filho.innerHTML.includes('valem 550'), 'depois, as habilidades do NPC valem 550');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
