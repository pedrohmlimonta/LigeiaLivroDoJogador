// O ATRIBUTO DO NÍVEL (pedido de 27/12, 11:57): node tests/nivel.test.mjs — com LIGEIA_SISTEMA=<pasta do sistema>,
// o nível vem do levelForXp do sistema de verdade.
//   - a conta: um aumento por nível ganho pelo XP; o XP que desce tira os aumentos não usados; a ficha de antes desta
//     versão conta a partir do nível dela; o nível corrigido à mão (sem o XP) não dá aumento; NPC, não;
//   - o gancho preUpdateActor na mesma atualização, antes ou depois do do sistema (o nível é o que o XP dá);
//   - quem escolhe: o jogador dono conectado (o da ficha como personagem, primeiro), ninguém com o dono fora, o
//     Mestre na ficha sem jogador dono;
//   - a caixa: um rádio por atributo, o 5 apagado, +1 e o aumento gasto numa atualização, a mensagem no chat; dois
//     níveis, duas caixas; "Agora não" guarda; todos em 5, o aumento se perde (com o aviso);
//   - o gancho updateActor só na tela de quem escolhe; a entrada no mundo; o botão ↑ na ficha com o número.
import fs from 'fs';

const avisos = [];
const mensagens = [];
globalThis.foundry = { utils: {}, applications: { api: {} } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]) } };
globalThis.CONFIG = { LIGEIA: { skillCost: { B: 20, A: 40, E: 80 }, offListMultiplier: 2, xpTable: { 1: 0, 2: 100, 3: 210, 4: 330, 5: 460, 6: 600 },
  conditions: {}, damageTypes: {}, sizes: {}, arcaneWords: [] } };
globalThis.ChatMessage = { create: async (d) => { mensagens.push(d); return d; }, getSpeaker: ({ actor }) => ({ alias: actor?.name }) };
globalThis.game = { settings: { get: () => { throw new Error('sem configuração'); } }, modules: { get: () => null } };

// Uma pagina mínima para o botão da ficha.
class No {
  constructor(tag = 'div', classe = '') { this.tagName = tag.toUpperCase(); this.className = classe; this.filhos = []; this.pai = null; this.ouvintes = {}; this.style = {}; }
  get classes() { return String(this.className).split(/\s+/).filter(Boolean); }
  appendChild(n) { n.pai = this; this.filhos.push(n); return n; }
  insertBefore(n, ref) { n.pai = this; const i = this.filhos.indexOf(ref); this.filhos.splice(i < 0 ? this.filhos.length : i, 0, n); return n; }
  remove() { if (this.pai) this.pai.filhos = this.pai.filhos.filter((x) => x !== this); this.pai = null; }
  addEventListener(t, f) { this.ouvintes[t] = f; }
  todos() { return this.filhos.flatMap((f) => [f, ...f.todos()]); }
  querySelector(sel) {
    const alvos = sel.split(',').map((x) => x.trim());
    const bate = (n, s) => (s.startsWith('.') ? n.classes.includes(s.slice(1)) : s.startsWith('[') ? false : n.tagName === s.toUpperCase());
    for (const s of alvos) { const achado = this.todos().find((n) => bate(n, s)); if (achado) return achado; }
    return null;
  }
  closest() { return null; }
}
globalThis.document = { createElement: (t) => new No(t) };

const N = await import('../esmodules/nivel.mjs');
const SIS = process.env.LIGEIA_SISTEMA ?? '';
const X = SIS && fs.existsSync(`${SIS}/module/helpers/xp.mjs`) ? await import(`${SIS}/module/helpers/xp.mjs`) : null;
const nivelPeloXp = X ? X.levelForXp : N.nivelDoXp;

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };

/** O gancho preUpdateActor do sistema (module/ligeia.mjs, "NÍVEL PELO XP DE PROGRESSO"), refeito aqui. */
function ganchoDoSistema(actor, changes, gm = false) {
  if (actor?.type !== 'personagem') return;
  const tem = (c, p) => p.split('.').reduce((x, k) => x?.[k], c) !== undefined;
  const ler = (c, p) => p.split('.').reduce((x, k) => x?.[k], c);
  const mexeuNoXp = tem(changes, 'system.details.xp');
  const mexeuNoNivel = tem(changes, 'system.details.level');
  if (!mexeuNoXp && !mexeuNoNivel) return;
  const devido = nivelPeloXp(mexeuNoXp ? ler(changes, 'system.details.xp') : actor.system?.details?.xp);
  const nivelAtual = Number(actor.system?.details?.level) || 1;
  const nivelPedido = mexeuNoNivel ? (Number(ler(changes, 'system.details.level')) || 1) : nivelAtual;
  const mandouOutroNivel = mexeuNoNivel && nivelPedido !== nivelAtual;
  if (mexeuNoXp) {
    if (mandouOutroNivel && gm) return;
    if (nivelAtual !== devido || mexeuNoNivel) { changes.system.details.level = devido; }
  }
}

/** Uma ficha de mentira: update aplica as mudanças (com os ganchos, como o Foundry) e guarda cada uma. */
let seq = 0;
function fichaDe({ xp = 0, nivel = 1, attrs = {}, tipo = 'personagem', flag = undefined, ownership = { default: 0 } } = {}) {
  const ator = {
    id: `a${++seq}`, uuid: `Actor.a${seq}`, name: `Herói ${seq}`, type: tipo, documentName: 'Actor', isOwner: true, ownership,
    system: { details: { xp, level: nivel }, attributes: Object.fromEntries(['forca', 'agilidade', 'vigor', 'mente', 'percepcao'].map((k) => [k, { value: attrs[k] ?? 3, dice: 0 }])) },
    flags: flag ? { 'ligeia-livro-do-jogador': { atributosDoNivel: flag } } : {},
    atualizacoes: [],
    ganchos: true, gm: false, ordemInvertida: false,
    async update(mudancas) {
      // Como o Foundry: as chaves com ponto viram objeto; os ganchos de antes; aplica; os de depois.
      const changes = {};
      for (const [k, v] of Object.entries(mudancas)) {
        const partes = k.split('.');
        let alvo = changes;
        for (const p of partes.slice(0, -1)) alvo = alvo[p] ??= {};
        alvo[partes.at(-1)] = v;
      }
      if (this.ganchos) {
        if (this.ordemInvertida) { N.marcarNaMudanca(this, changes); ganchoDoSistema(this, changes, this.gm); }
        else { ganchoDoSistema(this, changes, this.gm); N.marcarNaMudanca(this, changes); }
      }
      const aplicar = (alvo, origem) => {
        for (const [k, v] of Object.entries(origem)) {
          if (v && typeof v === 'object' && !Array.isArray(v) && !(k === 'atributosDoNivel')) aplicar(alvo[k] ??= {}, v);
          else alvo[k] = v;
        }
      };
      aplicar(this, changes);
      this.atualizacoes.push(changes);
      for (const f of depoisDoUpdate) await f(this, changes);
      return this;
    },
  };
  return ator;
}
const depoisDoUpdate = [];
const marca = (a) => N.marcaDoNivel(a);

console.log(`0) O nível pelo XP: ${X ? `o levelForXp do sistema (${SIS})` : 'a tabela do módulo (sem LIGEIA_SISTEMA)'}`);
ok([0, 99, 100, 209, 210, 330, 460, 599, 600, 5000].map((x) => N.nivelDoXp(x)).join() === '1,1,2,2,3,4,5,5,6,6',
   'a tabela: 100, 210, 330, 460, 600 — e o nível para no 6');
if (X) ok([0, 99, 100, 210, 330, 460, 600, 5000].every((x) => N.nivelDoXp(x) === X.levelForXp(x)), 'igual ao levelForXp do sistema');

console.log('1) A conta: um aumento por nível ganho pelo XP');
let a = fichaDe({ xp: 50, nivel: 1 });
await a.update({ 'system.details.xp': 120 });
ok(a.system.details.level === 2 && marca(a)?.nivel === 2 && marca(a)?.pendentes === 1 && a.atualizacoes.length === 1,
   '50 → 120 de XP: nível 2, um aumento por escolher — na mesma atualização');
await a.update({ 'system.details.xp': 150 });
ok(marca(a).pendentes === 1 && marca(a).nivel === 2, '120 → 150 (o mesmo nível): nada muda');
await a.update({ 'system.details.xp': 470 });
ok(a.system.details.level === 5 && marca(a).nivel === 5 && marca(a).pendentes === 4, '150 → 470: do 2 ao 5 — mais três (quatro por escolher)');
await a.update({ 'system.details.xp': 340 });
ok(a.system.details.level === 4 && marca(a).nivel === 4 && marca(a).pendentes === 3, 'o XP desceu (470 → 340, nível 4): sai o aumento não usado do nível 5');
// Usou dois; o XP desce até o nível 2: sai o que sobra sem usar, os usados ficam contados.
a.flags['ligeia-livro-do-jogador'].atributosDoNivel = { nivel: 4, pendentes: 1 };
await a.update({ 'system.details.xp': 120 });
ok(a.system.details.level === 2 && marca(a).nivel === 3 && marca(a).pendentes === 0,
   'com dois aumentos usados e um por usar, o XP desce ao nível 2: sai o por usar; a marca fica no 3 (os usados contam)');
await a.update({ 'system.details.xp': 340 });
ok(marca(a).nivel === 4 && marca(a).pendentes === 1, 'de volta ao nível 4: só o nível 4 dá aumento (o 3 já foi dado)');

let velha = fichaDe({ xp: 220, nivel: 3 });
await velha.update({ 'system.details.xp': 340 });
ok(marca(velha)?.nivel === 4 && marca(velha).pendentes === 1, 'a ficha de antes desta versão (nível 3, sem a marca): sobe ao 4 — só o 4 dá aumento');
velha = fichaDe({ xp: 220, nivel: 3 });
await velha.update({ 'system.details.xp': 120 });
ok(marca(velha)?.nivel === 3 && marca(velha).pendentes === 0, 'sem a marca, o XP desce: a marca guarda o 3 (subir de novo até ele não dá aumento)');
await velha.update({ 'system.details.xp': 230 });
ok(marca(velha).pendentes === 0, '… e de volta ao 3: nada');

let gm = fichaDe({ xp: 120, nivel: 2 });
gm.gm = true;
await gm.update({ 'system.details.level': 3 });
ok(gm.system.details.level === 3 && !marca(gm), 'o Mestre corrige o nível à mão (sem o XP): nenhum aumento');
await gm.update({ 'system.details.xp': 120, 'system.details.level': 2 });
ok(!marca(gm), 'a ficha manda o formulário inteiro (o XP igual) e o Mestre desfaz a correção: nada');
await gm.update({ 'system.details.xp': 215 });
ok(marca(gm)?.nivel === 3 && marca(gm).pendentes === 1, 'depois, o XP chega ao nível 3 de verdade: o aumento vem (a correção à mão não contou)');
const npc = fichaDe({ xp: 0, nivel: 1, tipo: 'npc' });
await npc.update({ 'system.details.xp': 500 });
ok(!marca(npc), 'NPC: nada');
const invertida = fichaDe({ xp: 0, nivel: 1 });
invertida.ordemInvertida = true;
await invertida.update({ 'system.details.xp': 215 });
ok(marca(invertida)?.nivel === 3 && marca(invertida).pendentes === 2, 'se o gancho do módulo rodasse antes do do sistema: o nível pelo XP (0 → 215: dois aumentos)');

console.log('2) Quem escolhe');
const mestre = { id: 'g', isGM: true, active: true };
const ana = { id: 'u1', isGM: false, active: true };
const bia = { id: 'u2', isGM: false, active: true };
let f = fichaDe({ ownership: { default: 0, u1: 3, u2: 3 } });
bia.character = f;
ok(N.quemEscolhe(f, [mestre, ana, bia])?.id === 'u2', 'dois jogadores donos conectados: quem tem a ficha como personagem (Bia)');
ok(N.quemEscolhe(f, [mestre, { ...ana, active: false }, { ...bia, active: false }]) === null, 'os jogadores donos fora: ninguém agora (a caixa espera)');
ok(N.quemEscolhe(f, [mestre, { ...ana, active: false }, { ...bia, active: false, character: f }], { eu: 'u2' })?.id === 'u2',
   'na entrada no mundo, a marca de conectado ainda não chegou: quem está na tela (Bia) conta como conectado');
f = fichaDe({ ownership: { default: 0 } });
ok(N.quemEscolhe(f, [{ ...mestre, active: false }, { id: 'g2', isGM: true, active: true }, ana])?.id === 'g2', 'ficha sem jogador dono: o Mestre conectado');

console.log('3) A caixa');
const caixas = [];
let resposta = [];
const Dialogo = { wait: async (cfg) => { caixas.push(cfg); const r = resposta.shift(); return typeof r === 'function' ? r(cfg) : r ?? null; } };
const primeiroLivre = (cfg) => /name="atributo" value="(\w+)"  checked/.exec(cfg.content)?.[1] ?? null;
let h = fichaDe({ xp: 120, nivel: 2, attrs: { forca: 5, mente: 4 }, flag: { nivel: 2, pendentes: 1 } });
resposta = ['mente'];
mensagens.length = 0;
let r = await N.perguntarAtributo(h, { DialogV2: Dialogo });
const conteudo = caixas[0].content;
ok((conteudo.match(/type="radio" name="atributo"/g) || []).length === 5 && /value="forca" disabled/.test(conteudo) && conteudo.includes('5 <small>(no máximo)</small>')
   && conteudo.includes('4 → <b>5</b>') && /value="agilidade"  checked/.test(conteudo) && conteudo.includes('nível 2'),
   'cinco atributos; a Força (em 5) apagada; a Mente 4 → 5; o primeiro que sobe marcado');
ok(r?.k === 'mente' && h.system.attributes.mente.value === 5 && marca(h).pendentes === 0 && marca(h).nivel === 2 && h.atualizacoes.length === 1
   && mensagens[0]?.content.includes('subiu para o <b>nível 2</b>: Mente 4 → <b>5</b>'),
   'Subir a Mente: 4 → 5 e o aumento gasto, numa atualização só; a mensagem no chat');
resposta = ['forca'];
h.flags['ligeia-livro-do-jogador'].atributosDoNivel.pendentes = 1;
r = await N.perguntarAtributo(h, { DialogV2: Dialogo });
ok(r === null && h.system.attributes.forca.value === 5 && marca(h).pendentes === 1, 'a Força em 5 não passa: nada muda, o aumento fica');
resposta = [null];
r = await N.perguntarAtributo(h, { DialogV2: Dialogo });
ok(r === null && marca(h).pendentes === 1, '"Agora não": o aumento fica guardado');
const cheio = fichaDe({ attrs: { forca: 5, agilidade: 5, vigor: 5, mente: 5, percepcao: 5 }, flag: { nivel: 3, pendentes: 1 } });
const antes = caixas.length;
avisos.length = 0;
r = await N.perguntarAtributo(cheio, { DialogV2: Dialogo });
ok(r === null && caixas.length === antes && marca(cheio).pendentes === 0 && avisos.some(([t, m]) => t === 'warn' && m.includes('todos os atributos já estão em 5')),
   'todos em 5: a caixa nem abre; o aumento se perde, com o aviso');

console.log('4) Dois níveis de uma vez: duas caixas');
globalThis.game = { users: [mestre, ana], user: ana, actors: [] };
let dois = fichaDe({ xp: 50, nivel: 1, attrs: { vigor: 4 }, ownership: { default: 0, u1: 3 } });
resposta = [primeiroLivre, (cfg) => (cfg.content.includes('value="vigor" disabled') ? 'mente' : 'vigor')];
const caixasAntes = caixas.length;
depoisDoUpdate.push(async (ator, changes) => { await N.aoAtualizarFicha(ator, changes, { ...globalThis.game, DialogV2: Dialogo }); });
// A tela de quem escolhe (Ana): o gancho abre a caixa.
globalThis.foundry.applications.api.DialogV2 = Dialogo;
await dois.update({ 'system.details.xp': 215 });
await new Promise((ok) => setTimeout(ok, 0));
ok(caixas.length - caixasAntes === 2 && caixas[caixasAntes].content.includes('2 aumentos por escolher') && dois.system.attributes.forca.value === 4
   && dois.system.attributes.vigor.value === 5 && marca(dois).pendentes === 0,
   'XP 50 → 215 (do 1 ao 3): na tela da Ana, a caixa abre duas vezes — Força 3 → 4 e Vigor 4 → 5; nenhum aumento sobra');

console.log('5) Só a tela de quem escolhe');
globalThis.game = { users: [mestre, ana], user: mestre, actors: [] };
let doJogador = fichaDe({ xp: 50, nivel: 1, ownership: { default: 0, u1: 3 } });
const c0 = caixas.length;
await doJogador.update({ 'system.details.xp': 120 });
await new Promise((ok) => setTimeout(ok, 0));
ok(caixas.length === c0 && marca(doJogador).pendentes === 1, 'o Mestre dá o XP à ficha da Ana: na tela do Mestre, nada abre (o aumento espera a Ana)');
globalThis.game = { users: [mestre, ana], user: ana, actors: [doJogador] };
resposta = ['percepcao'];
const feitos = await N.aoEntrarNoMundo(globalThis.game);
ok(feitos === 1 && doJogador.system.attributes.percepcao.value === 4 && marca(doJogador).pendentes === 0, 'a Ana entra no mundo: a caixa abre, Percepção 3 → 4');
depoisDoUpdate.length = 0;

console.log('6) O botão ↑ na ficha');
const janela = new No('div', 'application');
const cabecalho = janela.appendChild(new No('header', 'window-header'));
cabecalho.appendChild(new No('button', 'ligeia-evolucao-btn'));
const comAumento = fichaDe({ flag: { nivel: 3, pendentes: 2 } });
let botao = N.inserirBotaoDoNivel({ actor: comAumento, element: janela }, janela);
ok(botao && botao.innerHTML.includes('fa-circle-up') && botao.innerHTML.includes('2') && cabecalho.filhos[0] === botao && botao.title.includes('2 aumentos de atributo'),
   'com 2 aumentos: o botão ↑ 2 na barra, antes do da Evolução');
comAumento.flags['ligeia-livro-do-jogador'].atributosDoNivel.pendentes = 0;
botao = N.inserirBotaoDoNivel({ actor: comAumento, element: janela }, janela);
ok(!botao && !cabecalho.filhos.some((n) => n.classes.includes('ligeia-nivel-btn')), 'sem aumento: o botão sai');
ok(!N.inserirBotaoDoNivel({ actor: fichaDe({ tipo: 'npc', flag: { nivel: 2, pendentes: 1 } }), element: janela }, janela), 'NPC: nenhum botão');
comAumento.flags['ligeia-livro-do-jogador'].atributosDoNivel.pendentes = 1;
botao = N.inserirBotaoDoNivel({ actor: comAumento, element: janela }, janela);
resposta = ['agilidade'];
await botao.ouvintes.click({ preventDefault() {} });
await new Promise((ok) => setTimeout(ok, 0));
ok(comAumento.system.attributes.agilidade.value === 4 && marca(comAumento).pendentes === 0, 'o clique abre a caixa (para quem clicou): Agilidade 3 → 4');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
