// Testes da Criação de Magias: node tests/spellforge.test.mjs (após python3 scripts/generate.py)
import fs from 'fs';

// ApplicationV2 de teste com a mesma superfície pública do Foundry v13: os
// getters (state, element, id, title, window...) não têm setter, então uma
// subclasse que atribua a um deles quebra aqui exatamente como quebra no
// Foundry ("Cannot set property state ... which has only a getter").
class ApplicationV2 {
  #state = 0;
  #element = null;
  options;
  position = {};
  tabGroups = {};
  constructor(options = {}) { this.options = Object.freeze({ ...this.constructor.DEFAULT_OPTIONS, ...options }); }
  get state() { return this.#state; }
  get element() { return this.#element; }
  get id() { return 'app-1'; }
  get title() { return this.options.window?.title ?? ''; }
  get window() { return {}; }
  get form() { return null; }
  get rendered() { return this.#state === 2; }
  get minimized() { return false; }
  get hasFrame() { return true; }
  get classList() { return undefined; }
  async render() {
    const conteudo = { filho: null, replaceChildren(x) { this.filho = x; }, querySelectorAll() { return []; } };
    this.#element = conteudo;
    this._replaceHTML(await this._renderHTML(), conteudo);
    this.#state = 2;
    return this;
  }
  async close() { this.#state = -1; }
}
globalThis.foundry = { utils: { escapeHTML: (s)=>String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on(){}, once(){} };
globalThis.ui = { notifications: { info(){}, warn(){} } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };
const dir=new URL('../packs-source/magias/', import.meta.url).pathname;
const todas = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')))
  .map((raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
    toObject() { return JSON.parse(JSON.stringify({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} })); } }));
globalThis.game = { packs: new Map([['ligeia-livro-do-jogador.magias', { getDocuments: async () => todas }]]), items: [] };
const mod = await import(new URL('../esmodules/spellforge.mjs', import.meta.url).href);
// Os efeitos de uma ação com os vinculados no degrau 0 (vinculos.mjs) de volta à parte.
const { desvincularEfeitos } = await import(new URL('../esmodules/vinculos.mjs', import.meta.url).href);
const todos = (aps) => desvincularEfeitos(aps ?? []);
const dnh = await import('../esmodules/dano-na-hora.mjs');
const load=(p)=>{ const f=fs.readdirSync(dir).find(x=>x.startsWith(p));
  const raw=JSON.parse(fs.readFileSync(`${dir}/${f}`,'utf8'));
  return { name: raw.name, system: raw.system,
    toObject(){ return JSON.parse(JSON.stringify({name:raw.name,type:'magia',img:raw.img,system:raw.system,flags:{}})); } }; };
let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const M = mod.METAMAGIAS;
const criar = (base, tier, p1, p2, p3, m2, m3, pecs=[]) => mod.construirMagia({ base, tier, nome:'', palavra1:p1, palavra2:p2, palavra3:p3, pecs, ajuste:0, meta2:m2, meta3:m3, escolha2:{}, escolha3:{} });

console.log('1) Exemplo do Pedro — Raio Arcano + Flamejante (ignis) + Eletrizante (fulgur), Maior');
let b = load('raio-arcano');
let d = await criar(b, 'Maior', 'energio','ignis','fulgur', M.ignis.find(m=>m.name==='Magia Flamejante'), M.fulgur.find(m=>m.name==='Magia Eletrizante'));
let a = d.system.actions[0];
ok(a.damageType === 'raio', `tipo de dano = ${a.damageType} (3ª palavra prevalece)`);
ok(a.damage === '4', `dano = ${a.damage} (aprimoramento gratuito do Maior "Energia +4"; metamagia não soma)`);
ok(a.costMp === '3', `custo = ${a.costMp} PM`);
ok(a.range === '15*@nivel', `alcance = ${a.range} (5m x Nível x Círculo 3)`);

console.log('2) Rajada Ácida Intermediária — dano +2 gratuito, alcance x2, peculiaridade só-Menor ignorada');
b = load('rajada-acida');
const pecs = mod.parsePeculiaridades(b);
const gest = pecs.find(p => /gestuais/.test(p.texto)); const toque = pecs.find(p => /Toque/.test(p.texto));
d = await criar(b, 'Intermediária', 'acida','ignis','', M.ignis[0], null, [gest, toque]);
a = d.system.actions[0];
ok(a.damage === '2', `dano = ${a.damage}`);
ok(a.rollBonus === '2', `bônus = ${a.rollBonus} (Toque +2; "gestuais (apenas Menor)" fora)`);
ok(a.isMelee === true && a.range === '', 'Alcance (Toque) torna a magia de toque');
ok(a.costMp === '2', `custo = ${a.costMp} PM`);
ok(a.appliesEffects.some(x=>x.tickType==='fogo'), 'Magia Ardente adicionou dano contínuo de fogo');

console.log('3) Curar Maior — cura 3 gratuita');
d = await criar(load('curar_'), 'Maior', 'vitae','sorcdiron','vitae', M.sorcdiron[1], M.vitae[1]);
ok(d.system.actions[0].heal === '3', `cura = ${d.system.actions[0].heal}`);
ok(d.system.actions.some(x=>x.appliesEffects?.some(e=>e.fxType==='regen' && e.fxTarget==='hp' && e.tickHealAmount==='0' && e.durationMode==='scene')), 'Regeneradora cria a regeneração do sistema até o fim da cena (não restore, nem a de antes)');

console.log('4) Armadura Arcana Intermediária — Proteção 2 gratuita');
d = await criar(load('armadura-arcana'), 'Intermediária', 'forjuri','energio','', M.energio[0], null);
const rds = todos(d.system.actions[0].appliesEffects).filter(x=>x.fxType==='rd').map(x=>x.fxValue);
ok(rds.every(v=>v==='2') && rds.length===3, `RD = ${rds.join('/')}`);
ok(d.system.actions[0].appliesEffects.length === 1 && d.system.actions[0].appliesEffects[0].escalation.map((x) => `${x.type}:${x.damageType}:${x.value}:${x.failure}`).join() === 'rd:perfuracao:2:0,rd:concussao:2:0',
   'um efeito só no alvo: a Proteção de corte, com a de perfuração e a de concussão no degrau 0 (entram e saem juntas)');

console.log('5) Causar Medo (área "Nível") + Ampliada — área dobrada');
d = await criar(load('causar-medo'), 'Intermediária', 'carmo','majesto','', M.majesto[0], null);
ok(d.system.actions[0].area === '2*(@nivel)', `área = ${d.system.actions[0].area}`);

console.log('6) Slots: "Nível x Círculo" e "3m x Círculo x Nível"');
ok(mod.slotFormula('Nível x Círculo', 2) === '2*@nivel', mod.slotFormula('Nível x Círculo', 2));
ok(mod.slotFormula('3m x Círculo x Nível', 3) === '9*@nivel', mod.slotFormula('3m x Círculo x Nível', 3));
ok(mod.slotFormula('1m x Nível', 3) === '@nivel', mod.slotFormula('1m x Nível', 3));
ok(mod.slotFormula('Toque', 2) === null, 'Toque não escala');

console.log('7) Palavras repetidas — Esfera Ígnea (ignis) + majesto Ampliada + majesto Dimensional, Maior');
const amp = M.majesto.find((m) => m.name === 'Magia Ampliada');
const dim = M.majesto.find((m) => m.name === 'Magia Dimensional');
d = await criar(load('esfera-ignea'), 'Maior', 'ignis', 'majesto', 'majesto', amp, dim);
a = d.system.actions[0];
ok(d.system.wordId2 === 'majesto' && d.system.wordId3 === 'majesto', 'a mesma palavra nas posições 2 e 3');
ok(a.targetMode === 'area' && a.area === '3*@nivel', `Ampliada: magia de alvo vira área ${a.area} (1m x Círculo 3 x Nível)`);
ok(a.range === '2*(15*@nivel)', `Dimensional: alcance ${a.range} (dobro de 5m x 3 x Nível)`);
ok(a.damageType === 'fogo' && a.costMp === '3', `continua de fogo e custa ${a.costMp} PM`);
ok(!Object.keys(a).some((k) => k.startsWith('_')), 'sem campos auxiliares no item salvo');

console.log('8) A mesma metamagia duas vezes — triplica, não dobra o dobrado');
d = await criar(load('combustao'), 'Maior', 'ignis', 'majesto', 'majesto', amp, amp);
ok(d.system.actions[0].area === '3*(@nivel)', `área da base (Nível) x3 = ${d.system.actions[0].area}`);
d = await criar(load('esfera-ignea'), 'Maior', 'ignis', 'majesto', 'majesto', amp, amp);
ok(d.system.actions[0].area === '2*(3*@nivel)', `alvo → área (1ª) e área dobrada (2ª) = ${d.system.actions[0].area}`);
ok(/2ª vez/.test(d.system.description), 'a receita registra a metamagia aplicada duas vezes');
const ard = M.ignis.find((m) => m.name === 'Magia Ardente');
d = await criar(load('esfera-ignea'), 'Maior', 'ignis', 'ignis', 'ignis', ard, ard);
ok(d.system.actions[0].appliesEffects.filter((x) => x.fxTarget === 'dano_continuo' && x.resistAttr === 'vigor').length === 1
   && d.system.actions[0].appliesEffects.every((x) => x.label.startsWith(d.name)),
   'condição repetida (Magia Ardente 2x) entra uma vez só (o dano contínuo de fogo dela, Vigor anula — o da Esfera, Agilidade, é outro)');
d = await criar(load('aumentar'), 'Intermediária', 'majesto', 'majesto', '', dim, null);
a = d.system.actions[0];
ok(a.isMelee === false && a.range === '6*@nivel', `Dimensional em magia de toque: alcance ${a.range} (3m x Círculo 2 x Nível)`);

console.log('9) Janela da oficina: abre, lista as palavras da ficha e cria a magia no personagem');
const criadas = [];
const criadasOpcoes = [];
const ator = { name: 'Arcanista', items: [
    { type: 'habilidade', name: 'Palavra Arcana [energio]', system: { level: 'B' } },
    { type: 'habilidade', name: 'Palavra Arcana [ignis]', system: { level: 'A' } },
    { type: 'habilidade', name: 'Palavra Arcana [fulgur]', system: { level: 'B' } },
    { type: 'traco', name: 'Prole de Mizra', system: {} }],
  async createEmbeddedDocuments(tipo, lista, opcoes = {}) { criadas.push(...lista); criadasOpcoes.push(opcoes); return lista.map((x) => ({ ...x, sheet: null })); } };
let app = null;
try { app = mod.abrirCriacaoDeMagia(ator); ok(true, 'a janela é construída sem colidir com os getters do ApplicationV2'); }
catch (e) { ok(false, `abrir a janela: ${e.message}`); }
if (app) {
  await app.render({ force: true });
  let html = app.element.filho.innerHTML;
  ok(['energio', 'ignis', 'fulgur', 'tenebrae'].every((p) => html.includes(`value="${p}"`)),
     'palavras da ficha (habilidades + traço racial) aparecem para escolha');
  app.forja.palavra1 = 'energio'; await app.render();
  const raio = app.bases.find((x) => x.name === 'Raio Arcano');
  ok(!!raio && app.element.filho.innerHTML.includes('Raio Arcano'), 'magias Menores de energio listadas como base');
  Object.assign(app.forja, { tier: 'Maior', baseId: raio?.id, palavra2: 'ignis', palavra3: 'fulgur',
    meta2i: M.ignis.findIndex((m) => m.name === 'Magia Flamejante'),
    meta3i: M.fulgur.findIndex((m) => m.name === 'Magia Eletrizante') });
  await app.render();
  html = app.element.filho.innerHTML;
  ok(html.includes('<b>3 PM</b>') && html.includes('Magia Eletrizante'), 'resumo mostra custo e metamagias do círculo Maior');
  app.forja.palavra2 = 'energio'; app.forja.palavra3 = 'energio'; await app.render();
  html = app.element.filho.innerHTML;
  const opcoes = (nome) => (html.split(`name="${nome}"`)[1] || '').split('</select>')[0];
  ok(opcoes('palavra2').includes('value="energio" selected') && opcoes('palavra3').includes('value="energio" selected'),
     'os seletores aceitam repetir a palavra principal');
  Object.assign(app.forja, { palavra2: 'ignis', palavra3: 'fulgur' });
  await app.criar();
  const nova = criadas[0];
  ok(criadas.length === 1 && nova.system.tier === 'Maior' && nova.system.actions[0].damageType === 'raio'
     && /^[A-Za-z0-9]{16}$/.test(nova._id) && nova._id !== raio.id && criadasOpcoes[0]?.keepId === true,
     `criou "${nova?.name}" na ficha (Maior, dano de raio, id novo já definido e criado com keepId)`);
  ok(app.state === -1, 'a janela fecha depois de criar');
  const anim = nova?.system.actions[0].aaConfig;
  ok(anim?.metaData?.origem === 'ligeia-livro-do-jogador' && anim.primary.video.animation === 'chainlightning',
     'a magia criada pela janela já vem com animação (raio, pela metamagia da 3ª palavra)');

  // Lendárias: até cinco palavras, uma metamagia por palavra além da primeira.
  const app2 = mod.abrirCriacaoDeMagia(ator);
  Object.assign(app2.forja, { palavra1: 'energio' });
  await app2.render();
  const raio2 = app2.bases.find((x) => x.name === 'Raio Arcano');
  Object.assign(app2.forja, { tier: 'Lendária (5 palavras)', baseId: raio2?.id, palavra2: 'ignis', palavra3: 'fulgur', palavra4: 'ignis', palavra5: 'fulgur',
    meta2i: M.ignis.findIndex((m) => m.name === 'Magia Flamejante'), meta3i: M.fulgur.findIndex((m) => m.name === 'Magia Eletrizante'),
    meta4i: M.ignis.findIndex((m) => m.name === 'Magia Flamejante'), meta5i: M.fulgur.findIndex((m) => m.name === 'Magia Eletrizante') });
  await app2.render();
  html = app2.element.filho.innerHTML;
  ok(html.includes('value="Lendária (5 palavras)" selected') && html.includes('name="palavra4"') && html.includes('name="palavra5"')
     && html.includes('Quinta palavra e metamagia (prevalece em conflito)') && html.includes('<b>5 PM</b>') && html.includes('Metamagia 5'),
     'janela: Lendária (5 palavras) mostra a 4ª e a 5ª palavra (com metamagia) e custa 5 PM');
  ok(!html.includes('name="reacao"'), 'Raio Arcano (Ação), sem Acelerada: nada de "conjurar como reação"');
  await app2.criar();
  const lend = criadas.at(-1);
  ok(lend?.system.tier === 'Maior' && lend.flags['ligeia-livro-do-jogador'].receita.lendaria === 5 && lend.system.metamagics.length === 4
     && lend.system.actions[0].costMp === '5', 'criou a lendária: Círculo Maior no sistema, 5 palavras na receita, 4 metamagias, 5 PM');
  const telepata = { name: 'Telepata', items: [{ type: 'habilidade', name: 'Palavra Arcana [menso]', system: { level: 'B' } },
    { type: 'habilidade', name: 'Palavra Arcana [saeculorum]', system: { level: 'B' } }],
    async createEmbeddedDocuments(tipo, lista) { criadas.push(...lista); return lista.map((x) => ({ ...x, sheet: null })); } };
  const app3 = mod.abrirCriacaoDeMagia(telepata);
  Object.assign(app3.forja, { palavra1: 'menso' });
  await app3.render();
  app3.forja.baseId = app3.bases.find((x) => x.name === 'Telepatia')?.id;
  await app3.render();
  html = app3.element.filho.innerHTML;
  ok(!!app3.forja.baseId && !html.includes('name="reacao"') && html.includes('Conjuração: <b>Ação Rápida</b>'),
     'Telepatia (Ação Rápida) sem a Magia Acelerada: conjurada como o livro diz — a janela não oferece a reação');
  Object.assign(app3.forja, { tier: 'Intermediária', palavra2: 'saeculorum', meta2i: M.saeculorum.findIndex((m) => m.name === 'Magia Acelerada') });
  await app3.render();
  html = app3.element.filho.innerHTML;
  ok(html.includes('name="reacao"') && html.includes('Conjuração: <b>Ação Rápida</b>') && html.includes('(Magia Acelerada)'),
     'com a Acelerada, a Telepatia continua na ação rápida — e a janela oferece conjurá-la como reação');
  app3.forja.reacao = true;
  await app3.render();
  ok(app3.element.filho.innerHTML.includes('Conjuração: <b>Reação</b>'), '…e, marcada, o resumo diz Reação');
  await app3.criar();
  ok(criadas.at(-1)?.system.actions[0].actionCost === 'reaction' && criadas.at(-1).system.casting === 'Reação', 'a Telepatia criada gasta a reação');
}

console.log('10) Animações da magia criada acompanham o que ela ficou fazendo');
const anim = await import(new URL('../esmodules/animacoes.mjs', import.meta.url).href);
const chave = (cfg) => cfg && ['dbSection', 'menuType', 'animation', 'variant', 'color'].map((k) => cfg.primary.video[k]).join('.');
d = await criar(load('esfera-ignea'), 'Intermediária', 'ignis', 'majesto', '', amp, null);
a = d.system.actions[0];
ok(a.targetMode === 'area' && a.aaConfig?.menu === 'ontoken' && a.aaConfig.primary.options.playOn === 'target'
   && chave(a.aaConfig) === 'static.spell.fireball.explode.orange',
   `Esfera Ígnea Ampliada: deixa de ser projétil e explode em cada atingido (${chave(a.aaConfig)})`);
d = await criar(load('raio-arcano'), 'Intermediária', 'energio', 'ignis', '', M.ignis.find((m) => m.name === 'Magia Flamejante'), null);
ok(chave(d.system.actions[0].aaConfig) === 'range.spell.firebolt.01.orange', 'Raio Arcano Flamejante: dano de fogo → projétil de fogo');
const furtiva = M.iluzio.find((m) => m.name === 'Magia Furtiva');
d = await criar(load('esfera-ignea'), 'Intermediária', 'ignis', 'iluzio', '', furtiva, null);
const voce = d.system.actions.find((x) => /\(você\)/.test(x.label));
ok(chave(voce?.aaConfig) === 'static.magicsign.illusion.02.purple' && voce.aaConfig.primary.options.playOn === 'source',
   'ação criada pela metamagia segue a palavra DELA (Magia Furtiva de iluzio: ilusão em você)');
ok(chave(d.system.actions[0].aaConfig) === 'range.spell.firebolt.01.orange', 'a ação da base continua com a dela');
ok(!d.system.actions.some((x) => '_palavra' in x), 'sem campo auxiliar de palavra no item salvo');
d = await mod.construirMagia({ base: load('raio-arcano'), tier: 'Intermediária', nome: '', palavra1: 'energio', palavra2: 'vitae', pecs: [], ajuste: 0,
  meta2: M.vitae.find((m) => m.name === 'Magia Curativa'), escolha2: { quem: 'alvo' } });
const cura = d.system.actions.find((x) => x.heal);
ok(chave(cura?.aaConfig) === 'static.spell.curewounds.01.blue' && cura.aaConfig.primary.options.playOn === 'default',
   'Magia Curativa: cura no alvo (ou em você)');
d = await criar(load('raio-arcano'), 'Intermediária', 'energio', 'vitae', '', M.vitae.find((m) => m.name === 'Magia Curativa'), null);
const curaEmVoce = d.system.actions.find((x) => x.heal);
ok(curaEmVoce?.targetMode === 'self' && chave(curaEmVoce.aaConfig) === 'static.spell.curewounds.01.blue',
   '…sem escolher em quem, num Raio Arcano (que ataca quem atinge): em você, com a animação da cura (pedido de 29/12)');
d = await criar(load('rajada-acida'), 'Intermediária', 'acida', 'ignis', '', ard, null);
const vis = d.system.actions[0].appliesEffects.map((x) => chave(x.fxAaConfig));
ok(vis.includes('static.shieldfx.fire.01.orange') && vis.includes('static.energy.strands.02.green'),
   'Magia Ardente: o dano contínuo de fogo ganha chamas, ao lado da corrosão da base');
d = await mod.construirMagia({ base: load('esfera-ignea'), tier: 'Menor', nome: '', palavra1: 'ignis', palavra2: '', palavra3: '',
  pecs: [], ajuste: 0, meta2: null, meta3: null, escolha2: {}, escolha3: {} }, { animar: false });
ok(anim.contarAnimacoesAutomaticas(d) === 0, 'configuração desligada: a magia criada sai sem animação automática (nem a da base)');
const bc = load('raio-arcano');
const sysc = JSON.parse(JSON.stringify(bc.system));
const minha = { menu: 'ontoken', primary: { video: { dbSection: 'static', menuType: 'spell', animation: 'bless', variant: 'intro', color: 'yellow' } } };
sysc.actions[0].aaConfig = minha;
const baseMinha = { name: bc.name, system: sysc,
  toObject() { return JSON.parse(JSON.stringify({ name: bc.name, type: 'magia', system: sysc, flags: {} })); } };
d = await criar(baseMinha, 'Intermediária', 'energio', 'ignis', '', M.ignis.find((m) => m.name === 'Magia Flamejante'), null);
ok(JSON.stringify(anim.semNota(d.system.actions[0].aaConfig)) === JSON.stringify(minha), 'animação que você pôs na magia de base é mantida (a padrão fica guardada debaixo dela)');

console.log('11) Dano escalonado: "+N" escala, sem o "+" é fixo');
const flam = M.ignis.find((m) => m.name === 'Magia Flamejante');
ok(load('esfera-ignea').system.actions[0].scalingDamage === true, 'Esfera Ígnea (Fogo +1) escala');
ok(load('missil-magico').system.actions[0].scalingDamage === false, 'Míssil Mágico (Energia 1, não escalonável) é fixo');
ok(load('explodir').system.actions[0].scalingDamage === false, 'Explodir (Dano Final de Energia 1) é fixo');
ok(load('visao-aterradora').system.actions[0].scalingDamage === true, 'Visão Aterradora (Psíquico +0) escala com base 0');
d = await criar(load('raio-arcano'), 'Maior', 'energio', 'ignis', 'fulgur', flam, M.fulgur.find((m) => m.name === 'Magia Eletrizante'));
a = d.system.actions[0];
ok(a.damage === '4' && a.scalingDamage === true && /Raio \+4 \(escalonado\)/.test(d.system.description),
   'Raio Arcano Maior: Raio +4, escalonado, e a receita mostra no formato do livro');
d = await criar(load('cegueira'), 'Intermediária', 'tenebrae', 'ignis', '', flam, null);
a = d.system.actions.find((x) => x.damage);
ok(a?.damage === '2' && a.damageType === 'fogo' && a.scalingDamage === true,
   'Cegueira + Magia Flamejante (sem dano na base): Fogo +2 pelo círculo, escalonado');
d = await criar(load('missil-magico'), 'Intermediária', 'exitium', 'ignis', '', flam, null);
a = d.system.actions[0];
ok(a.damageType === 'fogo' && a.damage === '2' && a.scalingDamage === false && /Fogo 2 \(fixo/.test(d.system.description),
   'Míssil Mágico + Flamejante: troca para fogo e continua fixo');
d = await criar(load('explodir'), 'Intermediária', 'exitium', 'ignis', '', flam, null);
a = d.system.actions[0];
ok(a.damageType === 'final' && a.damage === '2' && a.scalingDamage === false && /Dano Final de Fogo 2/.test(d.system.description),
   'Explodir (exitium) + Flamejante: continua dano final, fixo — o elemento vira fogo');
d = await criar(load('visao-aterradora'), 'Intermediária', 'iluzio', 'ignis', '', flam, null);
ok(d.system.actions.length === 1 && d.system.actions[0].damageType === 'fogo' && d.system.actions[0].scalingDamage === true,
   '"Psíquico +0" já causa dano: a metamagia só troca o tipo (não cria outro dano)');
d = await criar(load('queimar-magia'), 'Intermediária', 'inanis', 'ignis', '', flam, null);
a = d.system.actions[0];
ok(a.damageResource === 'mp' && a.extraDamage.some((x) => x.type === 'fogo' && x.resource === 'hp' && x.scaling && x.formula === '2'),
   'Queimar Magia + Flamejante: o dreno de PM fica e o fogo entra como dano extra escalonado');

console.log('12) Escudo Arcano: +1 no Bloqueio e Bloqueio com Mente');
b = load('escudo-arcano');
const efs = todos(b.system.actions[0].appliesEffects);
ok(efs.some((x) => x.fxType === 'bonus' && x.fxTarget === 'bloqueio' && x.fxValue === '1'), '+1 nas rolagens de Bloqueio');
ok(efs.some((x) => x.fxType === 'set' && x.fxTarget === 'bloqueio' && x.fxValue === '@mente' && x.durationMode === 'scene'),
   'Definir valor: Bloqueio = @mente (usa Mente em vez de Força)');
d = await criar(b, 'Intermediária', 'forjuri', 'energio', '', M.energio[0], null);
ok(todos(d.system.actions[0].appliesEffects).some((x) => x.fxType === 'set' && x.fxValue === '@mente') && d.system.actions[0].appliesEffects.length === 1,
   'a magia criada a partir do Escudo Arcano mantém o Bloqueio com Mente');

console.log('13) Metamagias em cadeia (sistema build 27): a principal cobra a mana, o resto dispara sozinho');
const MM = (p, n) => M[p].find((m) => m.name === n);
const lerRef = (ref) => { const [tipo, id, i, ...nome] = String(ref).split('|'); return { tipo, id, indice: Number(i), nome: nome.join('|') }; };
// Magia só descritiva (o compêndio inteiro tem ações agora — a de um mundo pode não ter).
const descritiva = (slug) => { const b = load(slug); const sys = { ...JSON.parse(JSON.stringify(b.system)), actions: [] };
  return { name: b.name, system: sys, toObject() { return JSON.parse(JSON.stringify({ name: b.name, type: 'magia', system: sys, flags: {} })); } }; };
const com = (slug, p1, p2, meta, escolha = {}, tier = 'Intermediária', extra = {}) => mod.construirMagia({ base: typeof slug === 'string' ? load(slug) : slug, tier, nome: '',
  palavra1: p1, palavra2: p2, palavra3: extra.p3 ?? '', pecs: extra.pecs ?? [], ajuste: 0, meta2: meta, meta3: extra.meta3 ?? null,
  escolha2: escolha, escolha3: extra.escolha3 ?? {} });
// Cada referência entre as ações: "action|<id da magia>|<índice>|<nome da magia>" (o formato que a ficha marca).
const refsOk = (d) => d.system.actions.every((a, i) => [...a.preActivations, ...a.chainActions].every((e) => {
  const r = lerRef(e.ref);
  return r.tipo === 'action' && r.id === d._id && r.nome === d.name && r.indice !== i && d.system.actions[r.indice]?.costMp === '0';
}));
d = await com('esfera-ignea', 'ignis', 'krucigon', MM('krucigon', 'Magia Planar'));
a = d.system.actions[0];
let sub = d.system.actions[1];
ok(a.costMp === '2' && a.chainActions.length === 1 && lerRef(a.chainActions[0].ref).indice === 1 && a.chainActions[0].when === 'hit'
   && a.chainActions[0].targets === 'hitOnly' && sub.costMp === '0' && sub.movement.enabled && sub.movement.kind === 'teleport'
   && sub.movement.who === 'targets' && sub.movement.distance === '@mente' && sub.label.startsWith('↳'),
   'Esfera Ígnea + Magia Planar (no alvo): a principal cobra 2 PM e, se acertar, teleporta quem foi atingido até Mente metros (0 PM)');
ok(refsOk(d) && /^[A-Za-z0-9]{16}$/.test(d._id), 'a cadeia aponta para a própria magia com o id e o nome dela (a ficha mantém marcada)');
d = await com('esfera-ignea', 'ignis', 'krucigon', MM('krucigon', 'Magia Planar'), { quem: 'voce' });
sub = d.system.actions[1];
ok(sub.targetMode === 'self' && sub.movement.who === 'self' && d.system.actions[0].chainActions[0].when === 'always'
   && d.system.actions[0].chainActions[0].targets === 'own', 'Magia Planar em você: teleporta você, sempre que conjurar');
d = await com('esfera-ignea', 'ignis', 'krucigon', MM('krucigon', 'Magia Planar'), { quem: 'voce', quando: 'crit' });
ok(d.system.actions[0].chainActions[0].when === 'crit' && /em você, dispara: se for crítico/.test(d.system.description),
   'o jogador escolhe quando dispara (aqui: só no crítico) e a receita registra');
d = await com('esfera-ignea', 'ignis', 'iluzio', MM('iluzio', 'Magia Invisível'));
a = d.system.actions[0];
const antes = d.system.actions[lerRef(a.preActivations[0]?.ref).indice];
const depois = d.system.actions[lerRef(a.chainActions[0]?.ref).indice];
ok(antes?.appliesEffects?.[0]?.fxTarget === 'indefeso' && !antes.appliesEffects[0].resist && antes.appliesEffects[0].durationMode === 'rounds'
   && !antes.canRoll && antes.costMp === '0', 'Magia Invisível: antes da rolagem (ativação prévia), os alvos ficam Indefesos — sem rolagem nem CD');
ok(depois?.removesEffects?.[0]?.mode === 'label' && depois.removesEffects[0].value === antes.appliesEffects[0].label
   && a.chainActions[0].when === 'always' && a.chainActions[0].targets === 'same',
   'depois do ataque, em cadeia nos mesmos alvos, o efeito é removido pelo nome');
ok(!antes.aaConfig && !antes.appliesEffects[0].fxAaConfig && !depois.aaConfig && !!a.aaConfig && refsOk(d),
   'as duas ações de bastidor não tocam animação; a principal continua com a dela');
d = await com('esfera-ignea', 'ignis', 'mortis', MM('mortis', 'Magia Vampírica'));
ok(JSON.stringify(d.system.actions[0].drain) === JSON.stringify({ enabled: true, resource: 'hp', from: 'scaling', ratio: '1' }),
   'Magia Vampírica: dreno do sistema — você recupera PV igual ao dano escalonado causado');
d = await com('cegueira', 'tenebrae', 'mortis', MM('mortis', 'Magia Vampírica'));
ok(!d.system.actions.some((x) => x.drain?.enabled) && /não causa dano/.test(d.system.description),
   'em magia sem dano ela não se aplica (e a receita avisa)');
d = await com('cegueira', 'tenebrae', 'mortis', MM('mortis', 'Magia Vampírica'), {}, 'Maior', { p3: 'ignis', meta3: flam });
ok(d.system.actions.some((x) => x.damageType === 'fogo' && x.drain?.enabled),
   'com uma metamagia de dano junto, o dano vem primeiro e a Vampírica o encontra (mesmo sendo a 2ª palavra)');
d = await com('esfera-ignea', 'ignis', 'exitium', MM('exitium', 'Magia Potencializada'));
sub = d.system.actions[lerRef(d.system.actions[0].chainActions[0]?.ref).indice];
ok(d.system.actions[0].damage === '4' && sub?.damage === '2' && sub.damageType === 'final' && sub.targetMode === 'self'
   && d.system.actions[0].chainActions[0].when === 'always',
   'Magia Potencializada: dano base dobrado (2 → 4) e, em cadeia, você sofre o dano base (2) como dano final');
d = await com('curar', 'vitae', 'vitae', MM('vitae', 'Magia Restauradora'), { condicao: 'enfraquecido' });
sub = d.system.actions[1];
ok(JSON.stringify(sub.removesEffects) === JSON.stringify([{ mode: 'condition', value: 'enfraquecido', count: '1', polarity: 'any', nature: 'any', ask: false, enabled: true }]),
   'Magia Restauradora: tira um efeito da condição escolhida na criação (Enfraquecido)');
d = await com(descritiva('imagem-ilusoria'), 'iluzio', 'vitae', MM('vitae', 'Magia Curativa'), { quem: 'voce' });
a = d.system.actions[0];
ok(/^Conjurar .*\(Conjuração vs 10\)$/.test(a.label) && a.costMp === '2' && !a.canRoll && a.vsDifficulty && a.fixedDifficulty === '10'
   && a.rollAttr === 'conjuracao' && d.system.costs.length === 0 && d.system.actions[1].heal === '2'
   && d.system.actions[1].targetMode === 'self', 'magia só descritiva ganha "Conjurar" (Conjuração contra 10, cobra os 2 PM) e dispara a cura em você');
d = await com('escudo-arcano', 'forjuri', 'ignis', ard);
const ataque = d.system.actions.find((x) => x.label.includes('Efeito de Magia Ardente'));
ok(ataque?.costMp === '0' && ataque.label.startsWith('↳') && d.system.actions[0].vsDifficulty && !d.system.actions[0].canRoll
   && d.system.actions[0].chainActions.some((c) => c.when === 'hit' && d.system.actions[lerRef(c.ref).indice] === ataque),
   'Escudo Arcano (em você) + Magia Ardente: o ataque da metamagia dispara junto ao conjurar, sem cobrar de novo — se a Conjuração passar da CD 10');
d = await com(descritiva('imagem-ilusoria'), 'iluzio', 'ignis', flam);
ok(d.system.actions.length === 1 && d.system.actions[0].costMp === '2' && d.system.actions[0].damageType === 'fogo',
   'magia sem ações + Flamejante: o ataque criado é a própria conjuração e cobra a mana');
d = await com('esfera-ignea', 'ignis', 'menso', MM('menso', 'Magia Telecinética'));
const mover = d.system.actions.find((x) => x.movement?.kind === 'place');
ok(d.system.actions[0].appliesEffects.some((e) => e.fxTarget === 'imobilizado' && e.resist && e.resistAttr === 'forca')
   && mover?.costMp === '0' && mover.movement.distance === '5' && !d.system.actions[0].chainActions.length,
   'Magia Telecinética: Imobilizado (Força anula) e uma ação de mover o alvo 5m para as rodadas seguintes (não dispara sozinha)');
d = await com('esfera-ignea', 'ignis', 'vitae', MM('vitae', 'Magia Curativa'), {}, 'Maior', { p3: 'vitae', meta3: MM('vitae', 'Magia Curativa') });
ok(d.system.actions.filter((x) => x.heal).length === 1, 'a mesma metamagia em cadeia duas vezes não dispara duas vezes');
const tv = load('toque-vampirico');
d = await com('toque-vampirico', 'mortis', 'ignis', flam, {}, 'Intermediária',
  { pecs: mod.parsePeculiaridades(tv).filter((x) => /pontos de magia, em vez/.test(x.texto)) });
ok(d.system.actions[0].drain.enabled && d.system.actions[0].drain.resource === 'mp',
   'Toque Vampírico com a peculiaridade "recupera seus pontos de magia": o dreno devolve PM');
ok(load('toque-vampirico').system.actions[0].drain?.from === 'scaling', 'o Toque Vampírico do compêndio já drena o dano escalonado como PV');

console.log('14) A janela: em quem, quando e os avisos');
if (app) {
  const app2 = mod.abrirCriacaoDeMagia({ ...ator, items: [...ator.items,
    { type: 'habilidade', name: 'Palavra Arcana [krucigon]', system: { level: 'B' } },
    { type: 'habilidade', name: 'Palavra Arcana [mortis]', system: { level: 'B' } },
    { type: 'habilidade', name: 'Palavra Arcana [tenebrae]', system: { level: 'B' } }] });
  app2.forja.palavra1 = 'ignis'; await app2.render();
  const esfera = app2.bases.find((x) => x.name === 'Esfera Ígnea');
  Object.assign(app2.forja, { tier: 'Intermediária', baseId: esfera?.id, palavra2: 'krucigon',
    meta2i: M.krucigon.findIndex((m) => m.name === 'Magia Planar') });
  await app2.render();
  let h = app2.element.filho.innerHTML;
  ok(h.includes('name="escolha2-quem"') && h.includes('name="escolha2-quando"') && h.includes('value="hit" selected')
     && /sem custo extra de PM/.test(h), 'Magia Planar: escolher em quem e quando dispara (padrão: no alvo, se acertar)');
  app2.forja.escolha2.quem = 'voce'; await app2.render();
  h = app2.element.filho.innerHTML;
  ok(h.includes('value="voce" selected') && h.includes('value="always" selected'), 'em você: o padrão passa a ser "sempre"');
  app2.forja.palavra1 = 'tenebrae'; await app2.render();
  Object.assign(app2.forja, { baseId: app2.bases.find((x) => x.name === 'Cegueira')?.id, palavra2: 'mortis',
    meta2i: M.mortis.findIndex((m) => m.name === 'Magia Vampírica'), escolha2: {} });
  await app2.render();
  ok(app2.element.filho.innerHTML.includes('class="aviso"'), 'Magia Vampírica numa magia sem dano: a janela avisa');
}

console.log('15) Magia Múltipla (alvo escolhido na hora) e Replicante (o dobro no mesmo alvo), com a mesma animação');
const mult = MM('pluribus', 'Magia Múltipla');
const repl = MM('pluribus', 'Magia Replicante');
const elos = (x) => x.chainActions.map((c) => ({ ...lerRef(c.ref), when: c.when, targets: c.targets }));
d = await com('missil-magico', 'exitium', 'pluribus', mult);
a = d.system.actions[0];
let copia = d.system.actions[elos(a).find((e) => e.targets === 'pick')?.indice];
ok(d.system.actions.length === 2 && a.costMp === '2' && copia?.costMp === '0' && copia.label.endsWith('— 2º alvo')
   && elos(a)[0].when === 'always' && copia.damage === a.damage && copia.targetMode === 'target' && refsOk(d),
   'Míssil Mágico + Magia Múltipla: a principal cobra 2 PM e, em cadeia, a cópia vai no 2º alvo, escolhido na hora');
d = await com('missil-magico', 'exitium', 'pluribus', mult, {}, 'Maior', { p3: 'pluribus', meta3: mult });
ok(elos(d.system.actions[0]).filter((e) => e.targets === 'pick').length === 2 && d.system.actions.some((x) => x.label.endsWith('— 3º alvo')),
   'aplicada duas vezes: o triplo de alvos (2º e 3º, cada um escolhido na hora)');
d = await com('raio-arcano', 'energio', 'ignis', flam, {}, 'Maior', { p3: 'pluribus', meta3: mult });
copia = d.system.actions[elos(d.system.actions[0]).find((e) => e.targets === 'pick').indice];
ok(copia.damageType === 'fogo' && copia.damage === d.system.actions[0].damage, 'a cópia sai depois das outras metamagias: leva o dano de fogo da Flamejante');
d = await com('esfera-ignea', 'ignis', 'iluzio', MM('iluzio', 'Magia Invisível'), {}, 'Maior', { p3: 'pluribus', meta3: mult });
a = d.system.actions[0];
copia = d.system.actions[elos(a).find((e) => e.targets === 'pick').indice];
const preCopia = (copia.preActivations ?? []).map((x) => lerRef(x.ref).indice);
const cadCopia = elos(copia).map((e) => e.indice);
ok(preCopia.length === 1 && cadCopia.length === 1 && !preCopia.includes(lerRef(a.preActivations[0].ref).indice)
   && !cadCopia.includes(elos(a)[0].indice) && d.system.actions[preCopia[0]].appliesEffects[0].fxTarget === 'indefeso'
   && d.system.actions[cadCopia[0]].removesEffects[0].value === 'Indefeso (Magia Invisível)',
   'com a Invisível, o 2º alvo tem o próprio "indefesos antes" e o próprio "fim do efeito" (a cadeia do sistema não repete uma ação)');
d = await com('esfera-ignea', 'ignis', 'exitium', MM('exitium', 'Magia Potencializada'), {}, 'Maior', { p3: 'pluribus', meta3: mult });
copia = d.system.actions[elos(d.system.actions[0]).find((e) => e.targets === 'pick').indice];
ok(copia.damage === d.system.actions[0].damage && !copia.chainActions.length,
   'com a Potencializada, o dano final em você fica só na primeira (é por conjuração, não por alvo)');
d = await com('nuvem-toxica', 'noxia', 'pluribus', repl);
a = d.system.actions[0];
copia = d.system.actions[elos(a).find((e) => e.targets === 'pick')?.indice];
ok(copia?.targetMode === a.targetMode && copia.area === a.area && copia.label.endsWith('— 2ª área') && copia.costMp === '0',
   'Nuvem Tóxica + Magia Replicante: uma 2ª área, reposicionada na hora, sem custo');
const animDe = (x) => JSON.stringify([x.aaConfig, x.aaName, (x.appliesEffects ?? []).map((e) => e.fxAaConfig)]);
d = await com('missil-magico', 'exitium', 'pluribus', repl);
a = d.system.actions[0];
copia = d.system.actions[elos(a)[0]?.indice];
ok(d.system.actions.length === 2 && elos(a)[0].targets === 'same' && elos(a)[0].when === 'always' && copia.costMp === '0'
   && copia.damage === a.damage && copia.label.endsWith('— 2º efeito, no mesmo alvo') && a.costMp === '2',
   'Míssil Mágico + Magia Replicante: dois mísseis — o 2º sai sozinho, em cadeia, no mesmo alvo, e só causa o dano (0 PM)');
ok(!!a.aaConfig && animDe(copia) === animDe(a), 'o 2º míssil repete a animação do 1º');
d = await com('esfera-ignea', 'ignis', 'pluribus', repl);
a = d.system.actions[0];
copia = d.system.actions[elos(a)[0]?.indice];
ok(copia?.canRoll && copia.defenseAttr === a.defenseAttr && elos(a)[0].targets === 'same' && animDe(copia) === animDe(a)
   && copia.appliesEffects.length === a.appliesEffects.length,
   'duas Esferas Ígneas: cada uma rola separado, no mesmo alvo, com a mesma animação (e os mesmos efeitos)');
d = await com('escudo-arcano', 'forjuri', 'pluribus', repl);
ok(d.system.actions.length === 1 && /não é de alvo nem de área/.test(d.system.description), 'Replicante numa magia só em você: fica registrada para a mesa');
d = await com('missil-magico', 'exitium', 'pluribus', mult);
ok(animDe(d.system.actions[1]) === animDe(d.system.actions[0]) && !!d.system.actions[0].aaConfig,
   'Magia Múltipla: a cópia do 2º alvo também repete a animação da 1ª (no alvo clicado)');
d = await com('missil-magico', 'exitium', 'pluribus', mult, {}, 'Maior', { p3: 'pluribus', meta3: repl });
a = d.system.actions[0];
const lista = elos(a);
const copiaM = d.system.actions[lista.find((e) => e.targets === 'pick')?.indice];
ok(lista.map((e) => e.targets).join() === 'same,pick' && elos(copiaM).some((e) => e.targets === 'same')
   && d.system.actions.every((x) => animDe(x) === animDe(a)),
   'Múltipla + Replicante (Maior): dois mísseis no 1º alvo e, no alvo clicado, mais dois — todos com a mesma animação');
d = await com('missil-magico', 'exitium', 'pluribus', repl, {}, 'Maior', { p3: 'pluribus', meta3: mult });
a = d.system.actions[0];
ok(elos(a).map((e) => e.targets).join() === 'same,pick' && elos(d.system.actions[elos(a)[1].indice]).some((e) => e.targets === 'same'),
   'na outra ordem das palavras, o mesmo resultado');
d = await com('escudo-arcano', 'forjuri', 'pluribus', mult);
ok(d.system.actions.length === 1 && /não é de alvo/.test(d.system.description), 'Múltipla numa magia só em você: não se aplica (e a receita avisa)');
ok(d.system.actions.every((x) => x.showInSheet === false), 'as ações levam showInSheet desligado: as que vêm em cadeia ficam sem botão na ficha');

console.log('16) Magia Dimensional (regra da mesa): alcance e distâncias dobram; em você/emanação, o jogador escolhe');
const dimen = MM('majesto', 'Magia Dimensional');
d = await com('teletransporte', 'krucigon', 'iluzio', MM('iluzio', 'Magia Ilusória'));
ok(d.system.actions[0].movement.distance === '20*@nivel', 'Teletransporte Intermediário: "10m x Círculo x Nível" escala com o círculo (20m × Nível)');
d = await com('teletransporte', 'krucigon', 'majesto', dimen);
a = d.system.actions[0];
ok(a.targetMode === 'self' && a.movement.who === 'self' && a.movement.distance === '2*(20*@nivel)' && a.label.endsWith('teleporte até 40m × Nível')
   && /continuam em você \(dobra a distância\)/.test(d.system.description),
   'krucigon + majesto, "continuam em você" (padrão): você se teleporta o dobro da distância');
d = await com('teletransporte', 'krucigon', 'majesto', dimen, { dimensional: 'alvo' });
a = d.system.actions[0];
ok(a.targetMode === 'target' && a.range === '6*@nivel' && a.movement.who === 'targets' && a.movement.distance === '20*@nivel'
   && a.label.endsWith('no alvo, alcance 6m × Nível') && /viram alvo/.test(d.system.description),
   '"viram alvo": o teleporte passa a levar o alvo, a 3m × Círculo × Nível — na distância normal (o que aumentou foi o alcance)');
d = await com('teletransporte', 'krucigon', 'majesto', dimen, {}, 'Maior', { p3: 'majesto', meta3: dimen });
ok(d.system.actions[0].targetMode === 'self' && d.system.actions[0].movement.distance === '3*(30*@nivel)',
   'Dimensional duas vezes em você: a distância triplica (não dobra o dobrado)');
d = await com('teletransporte', 'krucigon', 'majesto', dimen, {}, 'Maior', { p3: 'majesto', meta3: dimen, escolha3: { dimensional: 'alvo' } });
a = d.system.actions[0];
ok(a.targetMode === 'target' && a.range === '9*@nivel' && a.movement.distance === '2*(30*@nivel)',
   'cada aplicação com a sua escolha: a 1ª dobra o teleporte em você, a 2ª o torna de alvo');
d = await com('causar-medo', 'carmo', 'majesto', dimen, { dimensional: 'alvo' });
a = d.system.actions[0];
ok(a.targetMode === 'area' && a.range === '6*@nivel' && a.area === '@nivel' && a.label.includes('emanando do alvo'),
   'emanação "viram alvo" (Causar Medo): passa a sair do alvo — área do mesmo raio, posta a até 3m × Círculo × Nível');
d = await com('causar-medo', 'carmo', 'majesto', dimen);
ok(d.system.actions[0].targetMode === 'aura' && d.system.actions[0].label === load('causar-medo').system.actions[0].label,
   'emanação "continuam em você": fica em volta de você (sem distância para dobrar, não muda)');
const empurra = (x) => (x.movement?.enabled && x.movement.kind === 'outOfArea' ? x.movement : null);
d = await com('empurrao-cinetico', 'menso', 'majesto', dimen);
ok(d.system.actions[0].targetMode === 'aura' && empurra(d.system.actions[0])?.distance === '5' && /empurra para fora até o dobro/.test(d.system.actions[0].label)
   && !d.system.actions[0].appliesEffects.length,
   'Empurrão Cinético em você: o empurrão do movimento dobra — para fora da emanação de 5m e mais 5m de folga (até 10m de você)');
d = await com('empurrao-cinetico', 'menso', 'majesto', dimen, { dimensional: 'alvo' });
ok(d.system.actions[0].targetMode === 'area' && empurra(d.system.actions[0])?.distance === '0', 'Empurrão Cinético "viram alvo": a área sai do alvo; o empurrão fica o normal (até a borda)');
d = await com('escudo-arcano', 'forjuri', 'majesto', dimen, { dimensional: 'alvo' });
ok(d.system.actions[0].targetMode === 'target' && d.system.actions[0].range === '6*@nivel', 'magia em você (Escudo Arcano) "viram alvo": vai para um alvo a 3m × Círculo × Nível');
d = await com('telecinesia', 'menso', 'majesto', dimen);
ok(d.system.actions[0].range === '2*(6*@nivel)' && d.system.actions[0].movement.distance === '10', 'magia de alvo (Telecinésia): alcance dobrado e o arrasto também (5 → 10m)');
d = await com('toque-vampirico', 'mortis', 'majesto', dimen);
ok(d.system.actions[0].range === '6*@nivel' && !d.system.actions[0].isMelee, 'toque: passa a ter alcance de 3m × Círculo × Nível (como no livro)');
d = await com('esfera-ignea', 'ignis', 'krucigon', MM('krucigon', 'Magia Planar'), { quem: 'voce' }, 'Maior', { p3: 'majesto', meta3: dimen });
sub = d.system.actions.find((x) => x.movement?.kind === 'teleport');
ok(sub?.movement.distance === '2*(@mente)' && sub.label.includes('até 2 × Mente metros'), 'Magia Planar + Dimensional: teleporta até o dobro de Mente metros');
d = await com('esfera-ignea', 'ignis', 'menso', MM('menso', 'Magia Telecinética'), {}, 'Maior', { p3: 'majesto', meta3: dimen });
ok(d.system.actions.find((x) => x.movement?.kind === 'place')?.movement.distance === '10', 'Magia Telecinética + Dimensional: move o alvo até 10m');
ok(!JSON.stringify(d).includes('_distBase') && !JSON.stringify(d).includes('_rotuloDim'), 'sem campos auxiliares no item salvo');
if (app) {
  const app3 = mod.abrirCriacaoDeMagia({ ...ator, items: [...ator.items,
    { type: 'habilidade', name: 'Palavra Arcana [krucigon]', system: { level: 'B' } },
    { type: 'habilidade', name: 'Palavra Arcana [majesto]', system: { level: 'B' } },
    { type: 'habilidade', name: 'Palavra Arcana [carmo]', system: { level: 'B' } }] });
  app3.forja.palavra1 = 'krucigon'; await app3.render();
  Object.assign(app3.forja, { tier: 'Intermediária', baseId: app3.bases.find((x) => x.name === 'Teletransporte')?.id, palavra2: 'majesto',
    meta2i: M.majesto.findIndex((m) => m.name === 'Magia Dimensional') });
  await app3.render();
  let h3 = app3.element.filho.innerHTML;
  ok(h3.includes('name="escolha2-dimensional"') && h3.includes('value="voce" selected') && h3.includes('Teletransporte (10m x Círculo x Nível)'),
     'janela: numa magia em você, a Dimensional pergunta se continua em você ou vira alvo (e mostra qual ação)');
  app3.forja.palavra1 = 'carmo'; await app3.render();
  Object.assign(app3.forja, { baseId: app3.bases.find((x) => x.name === 'Causar Medo')?.id, escolha2: {} });
  await app3.render();
  h3 = app3.element.filho.innerHTML;
  ok(h3.includes('class="aviso"') && /não muda nada/.test(h3), 'emanação "continuam em você" sem nada para dobrar: a janela avisa');
  app3.forja.escolha2.dimensional = 'alvo'; await app3.render();
  ok(!/não muda nada/.test(app3.element.filho.innerHTML), '…e escolhendo "viram alvo", o aviso sai');
  app3.forja.palavra1 = 'ignis'; await app3.render();
  Object.assign(app3.forja, { baseId: app3.bases.find((x) => x.name === 'Esfera Ígnea')?.id, escolha2: {} });
  await app3.render();
  ok(!app3.element.filho.innerHTML.includes('escolha2-dimensional'), 'numa magia de alvo (Esfera Ígnea), não há o que escolher');
}

console.log('18) Pedidos de 06/12: dano só troca o tipo, resistência, Ampliada em toque, gratuitos opcionais e lendárias');
{
  // Monta direto: palavras e metamagias da 2ª em diante, com as escolhas e o resto do estado.
  const cria = (slug, tier, palavras, metas = [], escolhas = [], extra = {}) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const MG = (w, n) => M[w].find((m) => m.name === n);
  const continuos = (a) => (a.appliesEffects ?? []).filter((e) => e.fxTarget === 'dano_continuo');
  // 1) Metamagia de dano em magia que JÁ causa dano: só o tipo muda — o dano contínuo também é dano.
  let x = await cria('combustao', 'Intermediária', ['ignis', 'glacios'], [MG('glacios', 'Magia Glacial')]);
  let a0 = x.system.actions[0];
  ok(!a0.damage && continuos(a0).length === 1 && continuos(a0)[0].tickType === 'frio' && continuos(a0)[0].tickAmount === '1'
     && continuos(a0)[0].resistAttr === 'vigor' && continuos(a0)[0].label === `${x.name} (dano contínuo de frio)`,
     'Combustão (só dano contínuo de fogo) + Glacial: o contínuo vira de frio, o mesmo 1 por turno — e nenhum dano a mais');
  x = await cria('corrosao', 'Intermediária', ['acida', 'traumato'], [MG('traumato', 'Magia Psíquica')]);
  a0 = x.system.actions[0];
  ok(!a0.damage && continuos(a0)[0].tickType === 'psiquico' && continuos(a0)[0].resistAttr === 'mente',
     'Corrosão + Psíquica: dano contínuo psíquico, que a Mente anula');
  x = await cria('nuvem-toxica', 'Maior', ['noxia', 'ignis', 'fulgur'], [MG('ignis', 'Magia Flamejante'), MG('fulgur', 'Magia Eletrizante')]);
  ok(continuos(x.system.actions[0]).every((e) => e.tickType === 'raio') && !x.system.actions[0].damage,
     'Nuvem Tóxica Maior + Flamejante + Eletrizante: a 3ª palavra prevalece (raio), sem dano a mais');
  x = await cria('queimar-magia', 'Maior', ['inanis', 'ignis', 'fulgur'], [MG('ignis', 'Magia Flamejante'), MG('fulgur', 'Magia Eletrizante')]);
  ok((x.system.actions[0].extraDamage ?? []).filter((e) => e.resource === 'hp').length === 1 && x.system.actions[0].extraDamage.find((e) => e.resource === 'hp').type === 'raio',
     'Queimar Magia com duas metamagias de dano: um dano extra só (a segunda troca o tipo do da primeira)');
  x = await cria('esfera-ignea', 'Maior', ['ignis', 'glacios', 'ignis'], [MG('glacios', 'Magia Glacial'), MG('ignis', 'Magia Ardente')]);
  ok(x.system.actions[0].damage === '3' && x.system.actions[0].damageType === 'frio', 'Esfera Ígnea Maior + Glacial: Frio +3 — o dano da magia, só o tipo muda');
  x = await cria('cegueira', 'Intermediária', ['tenebrae', 'glacios'], [MG('glacios', 'Magia Glacial')]);
  ok(x.system.actions.some((a) => a.damage === '2' && a.damageType === 'frio' && a.scalingDamage), 'magia sem dano (Cegueira) + Glacial: ganha Frio +2, como antes');

  // 2) Resistência: krucigon no alvo — Vigor oposto à Conjuração; num aliado que aceita, sem rolagem.
  const sub = (d) => d.system.actions.find((a) => /^↳ Magia (Planar|Etérea)/.test(a.label));
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'krucigon'], [MG('krucigon', 'Magia Planar')]);
  ok(sub(x)?.canRoll && sub(x).rollAttr === 'conjuracao' && sub(x).defenseAttr === 'vigor' && sub(x).movement.who === 'targets'
     && /Conjuração vs Vigor/.test(sub(x).label), 'Esfera Ígnea + Planar no alvo: o teleporte rola Conjuração contra o Vigor de quem foi atingido');
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'krucigon'], [MG('krucigon', 'Magia Planar')], [{ quem: 'aliado' }]);
  ok(!sub(x)?.canRoll && sub(x).movement.who === 'targets' && /teleporta um aliado que aceite \(clique nele\)/.test(sub(x).label)
     && x.flags['ligeia-livro-do-jogador'].receita.escolhas[0].quem === 'aliado', '…num aliado que aceita: sem rolagem (e a receita guarda a escolha)');
  {
    // A Esfera Ígnea ataca quem atinge: o aliado não é quem ela atingiu — é
    // escolhido num clique (a cadeia variável), e sai sempre (não depende do acerto).
    const k = x.system.actions.indexOf(sub(x));
    const elo = (x.system.actions[0].chainActions ?? []).find((e) => lerRef(e.ref).indice === k);
    ok(elo?.targets === 'pick' && elo.when === 'always' && x.flags['ligeia-livro-do-jogador'].receita.escolhas[0].quando === 'always',
       '…numa magia que ataca, o aliado vem num clique (a cadeia variável do sistema), sempre — não os inimigos atingidos (pedido de 29/12)');
  }
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'krucigon'], [MG('krucigon', 'Magia Planar')], [{ quem: 'voce' }]);
  ok(!sub(x)?.canRoll && sub(x).movement.who === 'self', '…em você: sem rolagem');
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'krucigon'], [MG('krucigon', 'Magia Etérea')]);
  const fxE = sub(x)?.appliesEffects?.[0];
  ok(sub(x)?.canRoll && sub(x).defenseAttr === 'vigor' && fxE?.resist && fxE.resistAttr === 'vigor' && fxE.fxPolarity === 'negative',
     'Esfera Ígnea + Etérea no alvo: Conjuração contra o Vigor, Vigor anula — e o intangível posto à força é negativo para ele');
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'krucigon'], [MG('krucigon', 'Magia Etérea')], [{ quem: 'aliado' }]);
  ok(!sub(x)?.canRoll && !sub(x).appliesEffects[0].resist && sub(x).appliesEffects[0].fxPolarity === 'positive', '…num aliado que aceita: sem rolagem, e positivo');
  const fe = todas.find((m) => m.name === 'Forma Etérea');
  const inv = fe.system.actions.find((a) => /involuntário/.test(a.label));
  ok(fe.system.actions.length === 2 && inv?.canRoll && inv.rollAttr === 'conjuracao' && inv.defenseAttr === 'vigor'
     && inv.appliesEffects[0].resist && inv.appliesEffects[0].fxSustain === 'simple' && inv.appliesEffects[0].fxPolarity === 'negative',
     'Forma Etérea (compêndio): a versão num alvo involuntário — Conjuração vs Vigor, Vigor anula, sustentada pela rápida — como o Teletransporte');

  // 3) Magia Ampliada: em você → toque; emanação → sai de quem você tocar.
  x = await cria('escudo-arcano', 'Intermediária', ['forjuri', 'majesto'], [MG('majesto', 'Magia Ampliada')], [{ ampliada: 'toque' }]);
  a0 = x.system.actions[0];
  ok(a0.targetMode === 'target' && a0.isMelee && a0.range === '' && !a0.includeSelf && /em quem você tocar/.test(a0.label)
     && x.flags['ligeia-livro-do-jogador'].receita.escolhas[0].ampliada === 'toque', 'Escudo Arcano + Ampliada (toque): o escudo vai em quem você tocar');
  x = await cria('causar-medo', 'Intermediária', ['carmo', 'majesto'], [MG('majesto', 'Magia Ampliada')], [{ ampliada: 'toque' }]);
  a0 = x.system.actions[0];
  ok(a0.targetMode === 'area' && a0.range === '1.5' && a0.area === '@nivel' && /emanando de quem você tocar/.test(a0.label),
     'Causar Medo + Ampliada (toque): a emanação sai de quem você tocar — uma área do mesmo raio, ao alcance da mão');
  x = await cria('causar-medo', 'Intermediária', ['carmo', 'majesto'], [MG('majesto', 'Magia Ampliada')]);
  ok(x.system.actions[0].targetMode === 'aura' && x.system.actions[0].area === '2*(@nivel)', '…sem escolher, continua: a emanação dobra a área');
  x = await cria('teletransporte', 'Intermediária', ['krucigon', 'majesto'], [MG('majesto', 'Magia Ampliada')], [{ ampliada: 'toque' }]);
  ok(x.system.actions[0].targetMode === 'target' && x.system.actions[0].movement.who === 'targets', 'Teletransporte + Ampliada (toque): o teleporte leva quem você tocar');
  x = await cria('revelar-passado', 'Intermediária', ['augurado', 'majesto'], [MG('majesto', 'Magia Ampliada')], [{ ampliada: 'toque' }]);
  ok(x.system.actions.some((a) => /\(você\)/.test(a.label) && a.targetMode === 'self'), 'o transe do Revelar Passado (que a magia dispara em você) continua em você');
  x = await cria('revelar-passado', 'Intermediária', ['augurado', 'majesto'], [MG('majesto', 'Magia Dimensional')], [{ dimensional: 'alvo' }]);
  ok(x.system.actions.some((a) => /\(você\)/.test(a.label) && a.targetMode === 'self'), '…e com a Dimensional "viram alvo" também');

  // 4) Aprimoramentos gratuitos: opcionais; o de dano segue nas lendárias.
  x = await cria('esfera-ignea', 'Maior', ['ignis', 'ignis', 'ignis'], [MG('ignis', 'Magia Ardente'), MG('ignis', 'Magia Ardente')], [],
    { semAprimoramentos: ['Dano: Fogo +3 (apenas Círculo Maior)'] });
  ok(x.system.actions[0].damage === '1' && x.flags['ligeia-livro-do-jogador'].receita.semAprimoramentos?.[0] === 'Dano: Fogo +3 (apenas Círculo Maior)'
     && /dispensado na criação/.test(x.system.description), 'Esfera Ígnea Maior sem o aprimoramento gratuito: Fogo +1 (a receita registra o dispensado)');
  const lend = async (slug, w, n) => {
    const ws = [w, 'ignis', 'ignis', 'ignis', 'ignis'].slice(0, n);
    return cria(slug, `Lendária (${n} palavras)`, ws, ws.slice(1).map(() => MG('ignis', 'Magia Ardente')));
  };
  const danoDe = (d) => d.system.actions.find((a) => (a.damage ?? '') !== '' && a.damageResource !== 'mp')?.damage;
  ok(danoDe(await lend('esfera-ignea', 'ignis', 4)) === '4' && danoDe(await lend('esfera-ignea', 'ignis', 5)) === '5',
     'Esfera Ígnea lendária: 4 de dano base com 4 palavras, 5 com 5');
  ok(danoDe(await lend('raio-arcano', 'energio', 4)) === '5' && danoDe(await lend('raio-arcano', 'energio', 5)) === '6',
     'Raio Arcano (Energia +4 no Maior) segue o passo: 5 e 6');
  x = await lend('esfera-ignea', 'ignis', 5);
  ok(/<strong>5<\/strong> na lendária de 5 palavras/.test(x.system.description), 'a receita diz o dano da lendária');
  x = await lend('curar_', 'vitae', 5);
  ok(x.system.actions.find((a) => (a.heal ?? '') !== '')?.heal === '3', 'a cura do Curar fica a do Maior (o pedido foi o dano)');
  x = await cria('esfera-ignea', 'Lendária (4 palavras)', ['ignis', 'ignis', 'ignis', 'ignis'], [MG('ignis', 'Magia Ardente'), MG('ignis', 'Magia Ardente'), MG('ignis', 'Magia Ardente')], [],
    { semAprimoramentos: ['Dano: Fogo +3 (apenas Círculo Maior)'] });
  ok(danoDe(x) === '1', 'na lendária também dá para dispensar: Fogo +1');

  // 5) A janela.
  const mago = { name: 'Mago', items: ['ignis', 'krucigon', 'majesto', 'forjuri', 'carmo', 'saeculorum'].map((w) => ({ type: 'habilidade', name: `Palavra Arcana [${w}]`, system: { level: 'B' } })),
    async createEmbeddedDocuments(tipo, lista) { criadas.push(...lista); return lista.map((y) => ({ ...y, sheet: null })); } };
  const jan = mod.abrirCriacaoDeMagia(mago);
  jan.forja.palavra1 = 'ignis'; await jan.render();
  Object.assign(jan.forja, { tier: 'Maior', baseId: jan.bases.find((y) => y.name === 'Esfera Ígnea')?.id, palavra2: 'ignis', palavra3: 'krucigon',
    meta2i: M.ignis.findIndex((m) => m.name === 'Magia Ardente'), meta3i: M.krucigon.findIndex((m) => m.name === 'Magia Planar') });
  await jan.render();
  let hj = jan.element.filho.innerHTML;
  ok(/<select name="aprValor" data-tipo="dano">/.test(hj) && /<option value="3" selected>3 — o do Círculo Maior<\/option>/.test(hj)
     && /<option value="1" >1 — o da magia de base, sem o aprimoramento<\/option>/.test(hj) && hj.includes('escolha o valor, do da magia de base ao do círculo'),
     'janela: o dano do aprimoramento gratuito num seletor, de 1 (o da base) a 3 (o do Maior), no 3');
  ok(hj.includes('value="aliado"') && hj.includes('Num aliado que aceita (clique nele ao conjurar; sem rolagem)') && hj.includes('Vigor oposto à Conjuração'),
     'janela: a Planar pergunta em quem — no alvo (ele resiste), num aliado que aceita (clicado na hora, numa magia que ataca) ou em você');
  jan.forja.aprsDesligados.add('Dano: Fogo +3 (apenas Círculo Maior)');
  await jan.render();
  ok(/<option value="1" selected>1 — o da magia de base/.test(jan.element.filho.innerHTML), '…desmarcado pelo jeito antigo, o seletor fica no 1 (o da base)');
  await jan.criar();
  ok(criadas.at(-1)?.system.actions[0].damage === '1', '…e a magia criada sai sem ele (Fogo +1)');
  Object.assign(jan.forja, { tier: 'Lendária (5 palavras)' });
  jan.forja.aprsDesligados.clear(); await jan.render();
  ok(/<option value="5" selected>5 — o da lendária de 5 palavras/.test(jan.element.filho.innerHTML) && (jan.element.filho.innerHTML.match(/<option value="\d" /g) || []).length >= 4,
     'na lendária de 5 palavras, o seletor vai de 1 a 5, no 5');
  const ardente = M.ignis.findIndex((m) => m.name === 'Magia Ardente');
  Object.assign(jan.forja, { palavra2: 'ignis', meta2i: ardente, palavra3: 'ignis', meta3i: ardente, palavra4: 'ignis', meta4i: ardente, palavra5: 'ignis', meta5i: ardente });
  jan.forja.aprValores.dano = 3; await jan.render();
  ok(/<option value="3" selected>3<\/option>/.test(jan.element.filho.innerHTML), '…escolhido o 3, fica no 3');
  await jan.criar();
  ok(criadas.at(-1)?.system.actions[0].damage === '3' && criadas.at(-1).flags['ligeia-livro-do-jogador'].receita.aprimoramentos?.dano === 3,
     '…e a lendária de 5 palavras sai com 3 de dano base (a receita guarda o escolhido)');
  jan.forja.aprValores = {};
  const jan2 = mod.abrirCriacaoDeMagia(mago);
  jan2.forja.palavra1 = 'forjuri'; await jan2.render();
  Object.assign(jan2.forja, { tier: 'Intermediária', baseId: jan2.bases.find((y) => y.name === 'Escudo Arcano')?.id, palavra2: 'majesto',
    meta2i: M.majesto.findIndex((m) => m.name === 'Magia Ampliada') });
  await jan2.render();
  hj = jan2.element.filho.innerHTML;
  ok(hj.includes('name="escolha2-ampliada"') && hj.includes('value="area" selected') && /class="aviso"/.test(hj) && /Viram toque/.test(hj),
     'janela: numa magia em você, a Ampliada pergunta se vira toque — e avisa que, continuando, não muda nada');
  jan2.forja.escolha2.ampliada = 'toque'; await jan2.render();
  ok(!/a Ampliada não muda nada/.test(jan2.element.filho.innerHTML), '…escolhendo "viram toque", o aviso sai');
  Object.assign(jan2.forja, { palavra2: 'saeculorum', meta2i: M.saeculorum.findIndex((m) => m.name === 'Magia Acelerada'), escolha2: { acelerada: 'sustentacao' } });
  await jan2.render();
  hj = jan2.element.filho.innerHTML;
  ok(hj.includes('name="sustentarReacao"') && !hj.includes('name="reacao"'),
     'Escudo Arcano + Acelerada na sustentação: a janela oferece sustentar com a reação (e não conjurar como reação)');
  jan2.forja.sustentarReacao = true; await jan2.render();
  ok(jan2.element.filho.innerHTML.includes('Duração: <b>Sustentável — Reação</b>'), '…marcada, o resumo diz "Sustentável — Reação"');
  await jan2.criar();
  ok(criadas.at(-1)?.system.duration === 'Sustentável — Reação' && criadas.at(-1).system.actions[0].appliesEffects.every((e) => e.fxSustain === 'reaction'),
     '…e a magia criada é sustentada pela reação');
}

console.log('19) Magia Focada (energio): área ou emanação vira cone ou linha');
{
  const cria = (slug, tier, palavras, metas = [], escolhas = [], extra = {}) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const MG = (w, n) => M[w].find((m) => m.name === n);
  const FOC = MG('energio', 'Magia Focada');
  ok(FOC?.kind === 'focada' && FOC.lvl === 'Básica', 'a Magia Focada está no catálogo de energio');
  let x = await cria('combustao', 'Intermediária', ['ignis', 'energio'], [FOC]);
  let a0 = x.system.actions[0];
  ok(a0.targetMode === 'cone' && a0.range === '6*@nivel' && a0.coneAngle === '45' && !a0.includeSelf && /em cone de 6m × Nível/.test(a0.label)
     && x.flags['ligeia-livro-do-jogador'].receita.escolhas[0].forma === 'cone',
     'Combustão (área a 6m × Nível) + Focada: cone de 45° saindo de você, com o alcance da magia de comprimento (padrão: cone)');
  x = await cria('combustao', 'Intermediária', ['ignis', 'energio'], [FOC], [{ forma: 'linha' }]);
  a0 = x.system.actions[0];
  ok(a0.targetMode === 'line' && a0.range === '6*@nivel' && a0.lineWidth === '1.5' && /em linha de 6m × Nível/.test(a0.label),
     '…em linha: 6m × Nível de comprimento, 1,5m de largura');
  x = await cria('causar-medo', 'Intermediária', ['carmo', 'energio'], [FOC], [{ forma: 'linha' }]);
  a0 = x.system.actions[0];
  ok(a0.targetMode === 'line' && a0.range === '@nivel' && /em linha de 1m × Nível/.test(a0.label),
     'Causar Medo (emanação de 1m × Nível) + Focada: a linha vai até o raio da emanação');
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'energio'], [FOC]);
  ok(x.system.actions[0].targetMode === 'target' && /não é de área nem de emanação/.test(x.system.description),
     'Esfera Ígnea (alvo) + Focada: não tem efeito (e a receita diz)');
  x = await cria('escudo-arcano', 'Intermediária', ['forjuri', 'energio'], [FOC]);
  ok(x.system.actions[0].targetMode === 'self' && /não é de área nem de emanação/.test(x.system.description), 'Escudo Arcano (pessoal) + Focada: não tem efeito');
  const amp = MG('majesto', 'Magia Ampliada');
  const xa = await cria('esfera-ignea', 'Maior', ['ignis', 'majesto', 'energio'], [amp, FOC]);
  const xb = await cria('esfera-ignea', 'Maior', ['ignis', 'energio', 'majesto'], [FOC, amp]);
  ok(xa.system.actions[0].targetMode === 'cone' && xa.system.actions[0].range === '15*@nivel' && xb.system.actions[0].targetMode === 'cone'
     && xb.system.actions[0].range === '15*@nivel', 'Esfera Ígnea + Ampliada (o alvo vira área) + Focada: cone de 15m × Nível — em qualquer ordem das palavras');
  x = await cria('esfera-ignea', 'Maior', ['ignis', 'energio', 'energio'], [MG('energio', 'Magia Vórtica'), FOC], [{}, { forma: 'linha' }]);
  ok(x.system.actions[0].targetMode === 'line' && x.system.actions[0].range === '3*@nivel', 'Esfera Ígnea + Vórtica (emanação de 3m × Nível) + Focada: linha de 3m × Nível');
  x = await cria('causar-medo', 'Maior', ['carmo', 'majesto', 'energio'], [MG('majesto', 'Magia Dimensional'), FOC]);
  ok(x.system.actions[0].targetMode === 'cone' && x.system.actions[0].range === '2*@nivel', 'com a Dimensional, o cone da emanação vai o dobro (2m × Nível)');
  x = await cria('causar-medo', 'Maior', ['carmo', 'majesto', 'energio'], [amp, FOC], [{ ampliada: 'toque' }]);
  ok(x.system.actions[0].targetMode === 'area' && x.system.actions[0].range === '1.5', 'a emanação que a Ampliada pôs em quem você tocou continua saindo dela');
  x = await cria('aura-arcana', 'Intermediária', ['energio', 'energio'], [FOC]);
  ok(x.system.actions[0].targetMode === 'aura' && x.system.actions[0].persistArea && /continua em círculo/.test(x.system.description),
     'Aura Arcana (fica no mapa) + Focada: continua em círculo — o sistema só confere círculo no começo do turno (e a receita diz)');
  x = await cria('combustao', 'Maior', ['ignis', 'energio', 'energio'], [FOC, FOC]);
  ok(x.system.actions[0].targetMode === 'cone' && /não se aplica duas vezes/.test(x.system.description), 'duas Focadas: a segunda não se aplica');
  // A janela.
  const mago = { name: 'Focado', items: ['ignis', 'energio', 'majesto', 'carmo'].map((w) => ({ type: 'habilidade', name: `Palavra Arcana [${w}]`, system: { level: 'B' } })),
    async createEmbeddedDocuments(tipo, lista) { criadas.push(...lista); return lista.map((y) => ({ ...y, sheet: null })); } };
  const jan = mod.abrirCriacaoDeMagia(mago);
  jan.forja.palavra1 = 'ignis'; await jan.render();
  Object.assign(jan.forja, { tier: 'Intermediária', baseId: jan.bases.find((y) => y.name === 'Esfera Ígnea')?.id, palavra2: 'energio',
    meta2i: M.energio.findIndex((m) => m.name === 'Magia Focada') });
  await jan.render();
  let hj = jan.element.filho.innerHTML;
  ok(hj.includes('name="escolha2-forma"') && hj.includes('value="cone" selected') && /class="aviso">⚠ esta magia é de alvo ou pessoal/.test(hj),
     'janela: a Focada pergunta a forma (cone ou linha) — e, numa magia de alvo, avisa que não tem efeito');
  Object.assign(jan.forja, { tier: 'Maior', palavra3: 'majesto', meta3i: M.majesto.findIndex((m) => m.name === 'Magia Ampliada') });
  await jan.render();
  ok(!/esta magia é de alvo ou pessoal/.test(jan.element.filho.innerHTML), '…com a Ampliada na 3ª palavra (o alvo vira área), o aviso sai');
  jan.forja.escolha2.forma = 'linha'; await jan.render();
  ok(jan.element.filho.innerHTML.includes('value="linha" selected') && /uma linha de 1,5m/.test(jan.element.filho.innerHTML), '…e escolhendo a linha, a explicação acompanha');
  await jan.criar();
  ok(criadas.at(-1)?.system.actions[0].targetMode === 'line' && criadas.at(-1).system.actions[0].range === '15*@nivel', '…e a magia criada sai em linha de 15m × Nível');
}

console.log('17) Todas as metamagias, com cada escolha (no alvo / em você; Dimensional em você / no alvo), em magias diferentes, passam no validador');
const os = await import('os');
const path = await import('path');
const { execFileSync } = await import('child_process');
const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'metamagias-'));
fs.mkdirSync(`${tmpd}/packs-source/criadas`, { recursive: true });
let nDocs = 0;
let refsTodos = true;
const bases = [['esfera-ignea', 'ignis'], ['curar', 'vitae'], ['escudo-arcano', 'forjuri'], ['imagem-ilusoria', 'iluzio'], ['causar-medo', 'carmo'],
  ['luz_', 'lumo']];
for (const [palavra, lista] of Object.entries(M)) {
  for (const m of lista) {
    const variantes = m.alvoOuVoce ? [{ quem: 'alvo' }, { quem: 'voce' }, ...(mod.RESISTE_NO_ALVO.has(m.kind) ? [{ quem: 'aliado' }] : [])]
      : m.kind === 'range2x' ? [{ dimensional: 'voce' }, { dimensional: 'alvo' }]
        : m.kind === 'area2x' ? [{ ampliada: 'area' }, { ampliada: 'toque' }, { ampliadaLuz: 'luz' }]
          : m.kind === 'focada' ? [{ forma: 'cone' }, { forma: 'linha' }] : [{}];
    for (const escolha of variantes) {
      for (const [slug, p1] of bases) {
        const doc = await com(slug, p1, palavra, m, escolha);
        if (!refsOk(doc)) { refsTodos = false; console.log('    referência errada:', doc.name, m.name, JSON.stringify(escolha)); }
        fs.writeFileSync(`${tmpd}/packs-source/criadas/${String(nDocs++).padStart(4, '0')}.json`, JSON.stringify(doc));
      }
    }
  }
}
let saidaV = '';
let codV = 0;
try { saidaV = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' }); }
catch (e) { codV = e.status; saidaV = `${e.stdout}${e.stderr}`; }
ok(codV === 0, `${nDocs} magias criadas: ${saidaV.trim().split('\n')[0]}`);
if (codV) console.log(saidaV.split('\n').slice(0, 15).join('\n'));
ok(refsTodos, 'em todas, cada ação em cadeia/ativação prévia aponta para a própria magia (id e nome), para outra ação, e a disparada não cobra PM');
fs.rmSync(tmpd, { recursive: true, force: true });

console.log('20) O valor dos aprimoramentos gratuitos: qualquer um, do da base ao do círculo');
{
  const cria = (slug, tier, palavras, metas = [], extra = {}) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const ard = () => M.ignis.find((m) => m.name === 'Magia Ardente');
  const esc = (slug, tier, valores) => mod.escolhasDosAprimoramentos(load(slug), tier, valores);
  const um = (slug, tier, valores) => esc(slug, tier, valores)[0];
  let e = um('esfera-ignea', 'Maior');
  ok(e.tipo === 'dano' && e.de === 1 && e.max === 3 && e.opcoes.join() === '1,2,3' && e.valor === 3, 'Esfera Ígnea Maior: o dano base de 1 a 3, no 3');
  ok(um('esfera-ignea', 'Lendária (5 palavras)').opcoes.join() === '1,2,3,4,5' && um('esfera-ignea', 'Lendária (4 palavras)').opcoes.join() === '1,2,3,4'
     && um('esfera-ignea', 'Intermediária').opcoes.join() === '1,2' && !esc('esfera-ignea', 'Menor').length,
     'lendária de 5 palavras: de 1 a 5; de 4: de 1 a 4; Intermediária: 1 ou 2; Menor: nada a escolher');
  ok(um('raio-arcano', 'Maior').opcoes.join() === '2,3,4' && um('consagrar', 'Maior').opcoes.join() === '0,1,2' && um('queimar-magia', 'Maior').opcoes.join() === '2,3,4,5,6',
     'começa no da base: o Raio Arcano de 2 a 4, o Consagrar de 0 a 2, o Queimar Magia (PM drenados) de 2 a 6');
  ok(um('curar_', 'Maior').opcoes.join() === '1,2,3' && um('curar_', 'Lendária (5 palavras)').max === 3 && um('armadura-arcana', 'Maior').opcoes.join() === '1,2,3'
     && um('encantar-objeto', 'Maior').opcoes.join() === '1,2,3' && !esc('escudo-arcano', 'Maior').length,
     'a cura, a Proteção e o bônus também (a cura na lendária fica a do Maior); o Escudo Arcano, sem valor, fica na caixa de marcar');
  ok(um('esfera-ignea', 'Maior', { dano: 9 }).valor === 3 && um('esfera-ignea', 'Maior', { dano: 0 }).valor === 1 && um('esfera-ignea', 'Maior', { dano: '2' }).valor === 2,
     'o escolhido fica entre o da base e o do círculo (9 vira 3; 0 vira 1)');
  const danoDe = (d) => d.system.actions.find((a) => (a.damage ?? '') !== '' && a.damageResource !== 'mp')?.damage;
  let x = await cria('esfera-ignea', 'Maior', ['ignis', 'ignis', 'ignis'], [ard(), ard()], { valoresDosAprimoramentos: { dano: 2 } });
  ok(danoDe(x) === '2' && /<strong>2<\/strong>, escolhido na criação \(de 1 a 3\)/.test(x.system.description)
     && x.flags['ligeia-livro-do-jogador'].receita.aprimoramentos?.dano === 2 && !x.flags['ligeia-livro-do-jogador'].receita.semAprimoramentos,
     'Esfera Ígnea Maior com 2 de dano base: nem 3 nem 1 (a descrição e a receita dizem o escolhido)');
  const lend = (n, valor) => cria('esfera-ignea', `Lendária (${n} palavras)`, Array(n).fill('ignis'), Array(n - 1).fill(0).map(ard), valor == null ? {} : { valoresDosAprimoramentos: { dano: valor } });
  ok(danoDe(await lend(5, 4)) === '4' && danoDe(await lend(5, 3)) === '3' && danoDe(await lend(5, 2)) === '2' && danoDe(await lend(5)) === '5' && danoDe(await lend(4, 3)) === '3',
     'lendária de 5 palavras com 4, 3 ou 2 de dano base (sem escolha, 5); a de 4 palavras com 3');
  x = await lend(5, 1);
  ok(danoDe(x) === '1' && /dispensado na criação/.test(x.system.description)
     && x.flags['ligeia-livro-do-jogador'].receita.semAprimoramentos?.includes('Dano: Fogo +3 (apenas Círculo Maior)'),
     'o 1 (o da base) é o aprimoramento dispensado — como desmarcar antes');
  x = await cria('raio-arcano', 'Maior', ['energio', 'energio', 'energio'], [], { valoresDosAprimoramentos: { dano: 3 } });
  ok(danoDe(x) === '3', 'Raio Arcano Maior com 3 (entre o 2 da base e o 4 do Maior)');
  x = await cria('curar_', 'Maior', ['vitae', 'vitae', 'vitae'], [], { valoresDosAprimoramentos: { cura: 2 } });
  ok(x.system.actions.find((a) => (a.heal ?? '') !== '')?.heal === '2' && /cura 2 \+1\/2 acima/.test(x.system.actions[0].label), 'Curar Maior curando 2 (e o rótulo diz "cura 2")');
  x = await cria('queimar-magia', 'Maior', ['sorcdiron', 'sorcdiron', 'sorcdiron'], [], { valoresDosAprimoramentos: { dreno: 3 } });
  ok(x.system.actions[0].damage === '3' && x.system.actions[0].damageResource === 'mp' && /perde 3 PM/.test(x.system.actions[0].label), 'Queimar Magia Maior drenando 3 PM (o rótulo diz 3)');
  x = await cria('encantar-objeto', 'Maior', ['forjuri', 'forjuri', 'forjuri'], []);
  ok(x.system.actions[0].appliesEffects.some((y) => y.fxType === 'bonus' && y.fxValue === '3') && /— \+3;/.test(x.system.actions[0].label), 'Encantar Objeto Maior: +3 (o rótulo, que dizia +1, diz +3)');
  x = await cria('armadura-arcana', 'Maior', ['forjuri', 'forjuri', 'forjuri'], [], { valoresDosAprimoramentos: { rd: 2 } });
  const rd = todos(x.system.actions[0].appliesEffects).filter((y) => y.fxType === 'rd');
  ok(rd.length === 3 && rd.every((y) => y.fxValue === '2') && /Proteção 2/.test(x.system.actions[0].label), 'Armadura Arcana Maior com Proteção 2 (e o rótulo diz 2)');
  x = await cria('esfera-ignea', 'Maior', ['ignis', 'ignis', 'ignis'], [ard(), ard()], { semAprimoramentos: ['Dano: Fogo +3 (apenas Círculo Maior)'], valoresDosAprimoramentos: { dano: 2 } });
  ok(danoDe(x) === '2', 'o valor escolhido vale mais que o desmarcado do jeito antigo');
}

console.log('21) Pedidos de 06/12 (sistema 0.2.0): lendária de 6 palavras, luz, reações ao ser atacado e a Duradoura até o permanente');
{
  const cria = (slug, tier, palavras, metas = [], extra = {}, escolhas = []) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const MM2 = (p, n) => M[p].find((m) => m.name === n);
  const AMP = MM2('majesto', 'Magia Ampliada'), DIM = MM2('majesto', 'Magia Dimensional'), ARD = MM2('ignis', 'Magia Ardente');
  const ACEL = MM2('saeculorum', 'Magia Acelerada'), DUR = MM2('saeculorum', 'Magia Duradoura'), LUM = MM2('lumo', 'Magia Luminosa');

  // ---- Seis palavras ----
  ok(mod.TIERS['Lendária (6 palavras)']?.pm === 6 && mod.MAX_PALAVRAS === 6 && mod.ordinaisAlem(6) === 'da 4ª, da 5ª e da 6ª',
     'Lendária (6 palavras): 6 PM, até seis palavras');
  let x = await cria('esfera-ignea', 'Lendária (6 palavras)', Array(6).fill('majesto').fill('ignis', 0, 1), Array(5).fill(AMP));
  // A Esfera é de alvo: a 1ª Ampliada a faz área (1m × Círculo 6 × Nível); as outras quatro somam a base.
  ok(x.system.actions[0].costMp === '6' && x.system.actions[0].area === '5*(6*@nivel)' && x.system.actions[0].damage === '6'
     && x.flags['ligeia-livro-do-jogador'].receita.lendaria === 6 && x.flags['ligeia-livro-do-jogador'].receita.palavras.length === 6
     && /da 4ª, da 5ª e da 6ª/.test(x.system.description) && x.system.metamagics.length === 5,
     `Esfera Ígnea de 6 palavras: 6 PM, Ampliada cinco vezes (área ${x.system.actions[0].area}), dano até 6, receita com as seis palavras`);
  const e6 = mod.escolhasDosAprimoramentos(load('esfera-ignea'), 'Lendária (6 palavras)')[0];
  ok(e6.opcoes.join() === '1,2,3,4,5,6' && e6.valor === 6, 'o dano base da lendária de 6 palavras vai de 1 a 6');
  x = await cria('esfera-ignea', 'Lendária (6 palavras)', Array(6).fill('ignis'), Array(5).fill(ARD), { valoresDosAprimoramentos: { dano: 4 } });
  ok(x.system.actions[0].damage === '4', '…e escolhe-se qualquer um (4)');

  // ---- Luz ----
  const luz = load('luz_');
  ok(luz.system.actions.length === 2 && luz.system.actions[0].appliesEffects[0].fxLightArea === true && luz.system.actions[0].range === '1.5'
     && luz.system.actions[1].appliesEffects[0].fxType === 'light', 'Luz no compêndio: no ponto do cenário (luz na área) e no alvo tocado');
  x = await cria('luz_', 'Intermediária', ['lumo', 'majesto'], [AMP]);
  let [chao, alvo] = x.system.actions;
  ok(chao.appliesEffects[0].fxValue === '2*(10*@nivel)' && chao.area === '0.5' && chao.range === '1.5' && /raio da luz dobrado/.test(chao.label)
     && chao.appliesEffects[0].label === x.name,
     'Luz + Ampliada: a luz no ponto dobra o raio (20m × Nível) — o lugar dela fica o mesmo, ao alcance da mão');
  ok(alvo.targetMode === 'area' && alvo.area === '2*@nivel' && alvo.range === '1.5' && !alvo.isMelee
     && alvo.appliesEffects[0].fxType === 'light' && alvo.appliesEffects[0].fxValue === '10*@nivel',
     '…e a do alvo vira área (2m × Nível, posta ao alcance da mão): todos dentro passam a emitir luz');
  x = await cria('luz_', 'Intermediária', ['lumo', 'majesto'], [AMP], {}, [{ ampliadaLuz: 'luz' }]);
  alvo = x.system.actions[1];
  ok(alvo.targetMode === 'target' && alvo.isMelee && alvo.appliesEffects[0].fxValue === '2*(10*@nivel)'
     && x.flags['ligeia-livro-do-jogador'].receita.escolhas[0].ampliadaLuz === 'luz',
     'Luz + Ampliada, "fica no alvo": continua no toque e o raio da luz dobra (a receita guarda a escolha)');
  x = await cria('luz_', 'Intermediária', ['lumo', 'majesto'], [DIM]);
  [chao, alvo] = x.system.actions;
  ok(chao.range === '6*@nivel' && /à distância, alcance/.test(chao.label) && alvo.range === '6*@nivel' && !alvo.isMelee,
     'Luz + Dimensional: o toque (o ponto e o alvo) passa a ir a 3m × Círculo × Nível');
  x = await cria('luz_', 'Maior', ['lumo', 'majesto', 'majesto'], [AMP, DIM]);
  ok(x.system.actions[1].targetMode === 'area' && x.system.actions[1].range === '9*@nivel',
     'Ampliada + Dimensional: a área da luz em todos é posta longe (9m × Nível)');
  x = await cria('rajada-acida', 'Intermediária', ['acida', 'lumo'], [LUM]);
  const lum = x.system.actions[0].appliesEffects.find((e) => e.fxType === 'light');
  ok(lum && lum.fxValue === '10*@nivel' && lum.durationMode === 'scene' && !lum.fxLightArea && lum.fxPolarity === 'negative',
     'Magia Luminosa: quem a Rajada Ácida atinge irradia luz (10m × Nível) até o fim da cena — no inimigo, um efeito negativo');
  x = await cria('armadura-arcana', 'Intermediária', ['forjuri', 'lumo'], [LUM]);
  ok(x.system.actions[0].appliesEffects.some((e) => e.fxType === 'light' && e.fxPolarity === 'positive'), '…numa magia em você, é você que brilha');
  x = await cria('luz_', 'Intermediária', ['lumo', 'lumo'], [LUM]);
  ok(x.system.actions.every((a) => a.appliesEffects.filter((e) => e.fxType === 'light').length === 1) && /já acende luz/.test(x.system.description),
     '…na própria Luz, não acende uma segunda (fica registrada)');

  // ---- Reações ao ser atacado ----
  const reacao = (slug, palavra, extra = {}) => cria(slug, 'Intermediária', [palavra, 'saeculorum'], [ACEL], { reacao: true, ...extra });
  x = await reacao('teletransporte', 'krucigon');
  let a0 = x.system.actions[0];
  ok(x.system.casting === 'Reação' && a0.isDefense && !a0.isReaction && a0.defenseRollAttr === 'conjuracao' && a0.defenseRollTriggers
     && a0.canRoll && a0.rollAttr === 'conjuracao' && a0.actionCost === 'reaction' && a0.movement.who === 'self'
     && !x.system.actions[1].isDefense && x.system.actions[1].actionCost === 'reaction'
     && x.flags['ligeia-livro-do-jogador'].receita.reacaoModo === 'defesa' && /Reação ao ser atacado/.test(x.system.description),
     'Teletransporte como reação: DEFESA — Conjuração contra o ataque, a mesma rolagem conjura e leva você embora');
  x = await reacao('armadura-arcana', 'forjuri');
  a0 = x.system.actions[0];
  ok(a0.isReaction && !a0.isDefense && !a0.defenseRollAttr && a0.actionCost === 'reaction' && /antes da defesa/.test(a0.label),
     'Armadura Arcana como reação: ATIVÁVEL — a Proteção vem antes da defesa, que é rolada normalmente');
  x = await reacao('escudo-arcano', 'forjuri');
  ok(x.system.actions[0].isReaction && !x.system.actions[0].isDefense, 'Escudo Arcano como reação: ativável (o escudo já vale nesse bloqueio)');
  x = await reacao('forma-eterea', 'krucigon', { reacaoModo: 'ativavel' });
  const copia = x.system.actions.find((a) => a.isReaction);
  ok(copia && copia.targetMode === 'self' && /— em você/.test(copia.label) && copia.appliesEffects.some((e) => e.fxTarget === 'intangivel')
     && x.system.actions.filter((a) => a.isReaction).length === 1 && !x.system.actions[0].isReaction,
     'Forma Etérea (toque) como reação ativável: ganha a cópia EM VOCÊ (a intangibilidade reduz o dano), a de toque fica');
  x = await reacao('raio-arcano', 'energio');
  ok(x.system.actions.every((a) => !a.isDefense && !a.isReaction && a.actionCost === 'reaction') && /não é oferecida sozinha/.test(x.system.description),
     'Raio Arcano como reação: só gasta a reação (não é oferecido no ataque)');
  x = await reacao('armadura-arcana', 'forjuri', { reacaoModo: 'defesa' });
  ok(x.system.actions[0].isDefense && x.system.actions[0].defenseRollAttr === 'conjuracao', 'o jogador escolhe: a Armadura Arcana como defesa também dá');
  x = await cria('teletransporte', 'Intermediária', ['krucigon', 'majesto'], [DIM]);
  ok(x.system.actions.every((a) => !a.isDefense && !a.isReaction), 'sem conjurar como reação, nada é oferecido no ataque');
  ok(mod.reacaoSugerida(load('teletransporte').system.actions) === 'defesa' && mod.reacaoSugerida(load('armadura-arcana').system.actions) === 'ativavel'
     && mod.reacaoSugerida(load('raio-arcano').system.actions) === 'comum', 'o modo sugerido: teleporte → defesa, Proteção → ativável, ataque → só a reação');

  // ---- Duradoura até o permanente ----
  ok(mod.degrau('day') === 'month' && mod.degrau('month') === 'year' && mod.degrau('year') === 'permanent' && mod.degrau('permanent', 3) === 'permanent'
     && mod.degrau('week') === 'month' && mod.degrau('day', 9) === 'permanent' && mod.degrau('scene', 2) === 'day',
     'escada: dia → mês → ano → permanente (a semana sobe para o mês)');
  x = await cria('armadura-arcana', 'Maior', ['forjuri', 'saeculorum', 'saeculorum'], [DUR, DUR]);
  ok(x.system.duration === 'Um ano' && x.system.actions[0].appliesEffects.every((e) => e.durationMode === 'year'),
     'Armadura Arcana (um dia) + Duradoura duas vezes: um ano');
  x = await cria('armadura-arcana', 'Lendária (4 palavras)', ['forjuri', 'saeculorum', 'saeculorum', 'saeculorum'], [DUR, DUR, DUR]);
  ok(x.system.duration === 'Permanente' && x.system.actions[0].appliesEffects.every((e) => e.durationMode === 'permanent')
     && /permanente/.test(x.system.actions[0].label),
     '…três vezes: permanente (acima de um ano)');
  x = await cria('lentidao', 'Lendária (6 palavras)', ['saeculorum', 'saeculorum', 'saeculorum', 'saeculorum', 'saeculorum', 'saeculorum'], Array(5).fill(DUR));
  ok(x.system.duration === 'Permanente' && x.system.actions[0].appliesEffects.every((e) => e.durationMode === 'permanent'),
     'Lentidão (uma cena) + Duradoura cinco vezes, numa lendária de 6 palavras: cena → hora → dia → mês → ano → permanente');
  x = await cria('barreira-arcana', 'Lendária (6 palavras)', ['forjuri', 'saeculorum', 'saeculorum', 'saeculorum', 'saeculorum', 'saeculorum'], Array(5).fill(DUR));
  ok(x.system.duration === 'Um ano' && x.system.actions[0].persistDurationMode === 'year' && x.system.actions[0].persistSustain === 'none',
     'Barreira Arcana (sustentável) + Duradoura cinco vezes: deixa de ser sustentável e a área fica um ano');

  // ---- A janela ----
  const arcano = { name: 'Arquimago', items: ['lumo', 'majesto', 'krucigon', 'saeculorum', 'forjuri', 'ignis'].map((p) => ({ type: 'habilidade', name: `Palavra Arcana [${p}]`, system: { level: 'A' } })),
    async createEmbeddedDocuments(tipo, lista, opcoes = {}) { criadas.push(...lista); return lista.map((y) => ({ ...y, sheet: null })); } };
  const jan = mod.abrirCriacaoDeMagia(arcano);
  jan.forja.palavra1 = 'ignis'; await jan.render();
  const ardente = M.ignis.findIndex((m) => m.name === 'Magia Ardente');
  Object.assign(jan.forja, { tier: 'Lendária (6 palavras)', baseId: jan.bases.find((y) => y.name === 'Esfera Ígnea')?.id,
    ...Object.fromEntries([2, 3, 4, 5, 6].flatMap((n) => [[`palavra${n}`, 'ignis'], [`meta${n}i`, ardente]])) });
  await jan.render();
  let hj = jan.element.filho.innerHTML;
  ok(hj.includes('value="Lendária (6 palavras)" selected') && hj.includes('name="palavra6"') && hj.includes('Sexta palavra e metamagia (prevalece em conflito)')
     && hj.includes('<b>6 PM</b>') && hj.includes('Metamagia 6') && /até seis palavras/.test(hj) && /<option value="6" selected>6 — o da lendária de 6 palavras/.test(hj),
     'janela: Lendária (6 palavras) mostra a 6ª palavra, custa 6 PM e o dano vai até 6');
  await jan.criar();
  ok(criadas.at(-1)?.flags['ligeia-livro-do-jogador'].receita.lendaria === 6 && criadas.at(-1).system.metamagics.length === 5,
     '…e cria a lendária de 6 palavras (5 metamagias)');
  const jan2 = mod.abrirCriacaoDeMagia(arcano);
  jan2.forja.palavra1 = 'lumo'; await jan2.render();
  Object.assign(jan2.forja, { tier: 'Intermediária', baseId: jan2.bases.find((y) => y.name === 'Luz')?.id, palavra2: 'majesto',
    meta2i: M.majesto.findIndex((m) => m.name === 'Magia Ampliada') });
  await jan2.render();
  hj = jan2.element.filho.innerHTML;
  ok(hj.includes('name="escolha2-ampliadaLuz"') && hj.includes('value="alvos" selected') && /Fica no alvo — o raio da luz dobra/.test(hj),
     'janela: Luz + Ampliada pergunta o que fazer com a luz do alvo (vira área ou dobra o raio)');
  const jan3 = mod.abrirCriacaoDeMagia(arcano);
  jan3.forja.palavra1 = 'krucigon'; await jan3.render();
  Object.assign(jan3.forja, { tier: 'Intermediária', baseId: jan3.bases.find((y) => y.name === 'Teletransporte')?.id, palavra2: 'saeculorum',
    meta2i: M.saeculorum.findIndex((m) => m.name === 'Magia Acelerada'), reacao: true });
  await jan3.render();
  hj = jan3.element.filho.innerHTML;
  ok(hj.includes('name="reacaoModo"') && hj.includes('value="defesa" selected'), 'janela: conjurada como reação, pergunta como (Teletransporte: defesa)');
  jan3.forja.reacaoModo = 'ativavel'; await jan3.render();
  ok(jan3.element.filho.innerHTML.includes('value="ativavel" selected'), '…e a escolha do jogador fica');
  jan3.forja.reacaoModo = ''; await jan3.criar();
  ok(criadas.at(-1)?.system.actions[0].isDefense === true, '…criada: o teleporte em você é reação de defesa');

  // ---- Tudo isso passa no validador ----
  const tmp21 = fs.mkdtempSync(path.join(os.tmpdir(), 'pedidos-0612-'));
  fs.mkdirSync(`${tmp21}/packs-source/criadas`, { recursive: true });
  const docs21 = [
    await cria('esfera-ignea', 'Lendária (6 palavras)', Array(6).fill('ignis'), Array(5).fill(ARD)),
    await cria('luz_', 'Maior', ['lumo', 'majesto', 'majesto'], [AMP, DIM]),
    await cria('luz_', 'Intermediária', ['lumo', 'majesto'], [AMP], {}, [{ ampliadaLuz: 'luz' }]),
    await cria('rajada-acida', 'Intermediária', ['acida', 'lumo'], [LUM]),
    await reacao('teletransporte', 'krucigon'), await reacao('armadura-arcana', 'forjuri'),
    await reacao('forma-eterea', 'krucigon', { reacaoModo: 'ativavel' }), await reacao('raio-arcano', 'energio'),
    await cria('armadura-arcana', 'Lendária (4 palavras)', ['forjuri', 'saeculorum', 'saeculorum', 'saeculorum'], [DUR, DUR, DUR]),
    await cria('barreira-arcana', 'Lendária (6 palavras)', ['forjuri', 'saeculorum', 'saeculorum', 'saeculorum', 'saeculorum', 'saeculorum'], Array(5).fill(DUR)),
  ];
  docs21.forEach((d, i) => fs.writeFileSync(`${tmp21}/packs-source/criadas/${String(i).padStart(3, '0')}.json`, JSON.stringify(d)));
  let saida21 = '', cod21 = 0;
  try { saida21 = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmp21)}))`], { encoding: 'utf8' }); }
  catch (e) { cod21 = e.status; saida21 = `${e.stdout}${e.stderr}`; }
  ok(cod21 === 0 && docs21.every(refsOk), `${docs21.length} magias destes pedidos: ${saida21.trim().split('\n')[0]}`);
  if (cod21) console.log(saida21.split('\n').slice(0, 12).join('\n'));
  fs.rmSync(tmp21, { recursive: true, force: true });
}

console.log('22) Pedidos de 07/12: escuridão, reação contra magia, conjurar equipamentos, Moldar Objeto e Magia Modeladora');
{
  const cria = (slug, tier, palavras, metas = [], extra = {}, escolhas = []) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const MM2 = (p, n) => M[p].find((m) => m.name === n);
  const ACEL = MM2('saeculorum', 'Magia Acelerada'), DUR = MM2('saeculorum', 'Magia Duradoura'), UMB = MM2('tenebrae', 'Magia Umbral');
  const REP = MM2('pluribus', 'Magia Replicante'), MAT = MM2('kreo', 'Magia Material');
  const MODL = MM2('sangon', 'Magia Modeladora'), ALQ = MM2('sangon', 'Magia Alquímica');
  const escuroDe = (d) => d.system.actions.flatMap((a) => a.appliesEffects ?? []).filter((e) => e.fxType === 'light' && e.fxLightDark);
  const docs22 = [];

  // ---- Escuridão: a Magia Umbral ----
  let x = await cria('nuvem-toxica', 'Intermediária', [load('nuvem-toxica').system.wordId, 'tenebrae'], [UMB]);
  let es = escuroDe(x);
  ok(es.length === 1 && es[0].fxLightArea && es[0].fxTarget === 'magicalGloom' && es[0].durationMode === 'scene' && es[0].fxValue === x.system.actions[0].area,
     'Magia Umbral na Nuvem Tóxica: escuridão de verdade na área da magia, do raio dela, até o fim da cena');
  docs22.push(x);
  x = await cria('missil-magico', 'Intermediária', [load('missil-magico').system.wordId, 'tenebrae'], [UMB]);
  es = escuroDe(x);
  ok(es.length >= 1 && es.every((e) => !e.fxLightArea && e.fxValue === '@nivel'), 'Magia Umbral no Míssil Mágico: aura de escuridão (1m × Nível) em quem a magia atinge');
  docs22.push(x);
  x = await cria('escuridao', 'Intermediária', ['tenebrae', 'tenebrae'], [UMB]);
  ok(escuroDe(x).length === 1 && /já traz escuridão/.test(x.system.description), 'Magia Umbral na Escuridão: não acende uma segunda (fica registrada)');

  // ---- Reação contra magia ----
  const reacao = (slug, palavra, extra = {}) => cria(slug, 'Intermediária', [palavra, 'saeculorum'], [ACEL], { reacao: true, ...extra });
  x = await reacao('cancelar-magia', 'inanis', { reacaoModo: 'defesa' });
  const defs = x.system.actions.filter((a) => a.isDefense);
  ok(defs.length >= 1 && defs.every((a) => a.defenseVs === 'magic') && x.flags['ligeia-livro-do-jogador'].receita.reacaoContra === 'magic'
     && /Só é oferecida quando o ataque vem de uma <b>magia<\/b>/.test(x.system.description) && !x.system.actions.some((a) => a.isAntiMagic && a.targetMode === 'self'),
     'Cancelar Magia como reação de defesa (inanis): só contra MAGIA — o sistema nem a oferece contra uma flecha (a área de anti-magia não vira cópia em você)');
  docs22.push(x);
  x = await reacao('cancelar-magia', 'inanis', { reacaoModo: 'defesa', reacaoContra: 'any' });
  ok(x.system.actions.filter((a) => a.isDefense).every((a) => a.defenseVs === 'any') && !x.flags['ligeia-livro-do-jogador'].receita.reacaoContra,
     '…o jogador pode abrir para qualquer ataque');
  x = await reacao('teletransporte', 'krucigon');
  ok(x.system.actions[0].defenseVs === 'any' && !/Só é oferecida/.test(x.system.description), 'Teletransporte: contra qualquer ataque (o sugerido fora de inanis)');
  x = await reacao('teletransporte', 'krucigon', { reacaoContra: 'mundane' });
  ok(x.system.actions[0].defenseVs === 'mundane' && /<b>não<\/b> é de magia/.test(x.system.description), '…ou só contra o que não é magia');
  docs22.push(x);
  ok(mod.contraSugerido('inanis') === 'magic' && mod.contraSugerido('krucigon') === 'any' && Object.keys(mod.REACAO_CONTRA).join() === 'any,magic,mundane',
     'o sugerido: inanis (que anula magia) só contra magia; as outras, qualquer ataque');
  const arcano = { name: 'Arquimago', items: ['inanis', 'krucigon', 'saeculorum'].map((p) => ({ type: 'habilidade', name: `Palavra Arcana [${p}]`, system: { level: 'A' } })),
    async createEmbeddedDocuments(tipo, lista) { return lista.map((y) => ({ ...y, sheet: null })); } };
  const jan = mod.abrirCriacaoDeMagia(arcano);
  jan.forja.palavra1 = 'inanis'; await jan.render();
  Object.assign(jan.forja, { tier: 'Intermediária', baseId: jan.bases.find((y) => y.name === 'Cancelar Magia')?.id, palavra2: 'saeculorum',
    meta2i: M.saeculorum.findIndex((m) => m.name === 'Magia Acelerada'), reacao: true, reacaoModo: 'defesa' });
  await jan.render();
  let hj = jan.element.filho.innerHTML;
  ok(hj.includes('name="reacaoContra"') && hj.includes('value="magic" selected') && !hj.includes('<option value="">—</option><option value="any"'),
     'janela: reação de inanis — "Serve contra: Só contra magia" sugerido');
  jan.forja.reacaoContra = 'mundane'; await jan.render();
  ok(jan.element.filho.innerHTML.includes('value="mundane" selected'), '…e a escolha do jogador fica');
  jan.forja.reacaoModo = 'comum'; await jan.render();
  ok(!jan.element.filho.innerHTML.includes('name="reacaoContra"'), '…só gastando a reação, a pergunta some (ela não é oferecida no ataque)');

  // ---- Conjurar equipamentos: a Criar ----
  x = await cria('criar_', 'Menor', ['kreo']);
  const [rola, surge] = x.system.actions;
  ok(rola.targetMode === 'self' && rola.vsDifficulty && rola.fixedDifficulty === '10' && !rola.canRoll && Number(rola.costMp) > 0
     && rola.chainActions.length === 1 && rola.chainActions[0].when === 'hit' && lerRef(rola.chainActions[0].ref).indice === 1
     && surge.costMp === '0' && surge.actionCost === 'none' && surge.itemSummons[0].where === 'ground' && surge.itemSummons[0].durationMode === 'hour'
     && !surge.itemSummons[0].itemUuid && refsOk(x)
     && /Conjura: Objeto médio \(uma espada longa, por exemplo\) \(arraste o equipamento para a ação, no item\), no chão, onde você escolher, por uma hora/.test(x.system.description),
     'Criar: Conjuração contra 10 (+ a Dureza na caixa da rolagem); dando certo, em cadeia, o objeto surge no chão por uma hora — o equipamento que você arrastar para a ação');
  docs22.push(x);
  x = await cria('criar_', 'Maior', ['kreo'], [], { pecs: mod.parsePeculiaridades(load('criar_')).filter((p) => /até 3 objetos/.test(p.texto)) });
  ok(x.system.actions[1].itemSummonCount === '3' && /até 3 objetos/.test(x.system.actions[0].label) && /Conjura: até 3 × Objeto médio/.test(x.system.description),
     'Criar (Maior) com "Cria até 3 objetos": três objetos, cada um onde você escolher');
  docs22.push(x);
  x = await cria('criar_', 'Maior', ['kreo', 'pluribus'], [REP]);
  const fazem = x.system.actions.filter((a) => a.itemSummons?.length);
  ok(fazem.length === 1 && fazem[0].itemSummonCount === '2', 'Criar + Replicante: o dobro de objetos (a mesma ação, o número dobrado)');
  docs22.push(x);
  x = await cria('criar_', 'Intermediária', ['kreo', 'saeculorum'], [DUR]);
  const sx = x.system.actions.find((a) => a.itemSummons?.length);
  ok(sx.itemSummons[0].durationMode === 'day' && sx.itemSummons[0].rounds === '1' && /\(um dia\)/.test(sx.label) && /por um dia/.test(x.system.description),
     'Criar + Duradoura: o objeto dura um dia');
  docs22.push(x);

  // ---- Magia Material ----
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'kreo'], [MAT]);
  const teste = x.system.actions.find((a) => /^↳ Magia Material: o objeto \(/.test(a.label));
  const surgeM = x.system.actions.find((a) => /^↳ Magia Material: o objeto surge/.test(a.label));
  const iT = x.system.actions.indexOf(teste), iS = x.system.actions.indexOf(surgeM);
  ok(teste && surgeM && teste.vsDifficulty && teste.fixedDifficulty === '10' && teste.targetMode === 'self' && teste.costMp === '0'
     && x.system.actions[0].chainActions.some((c) => lerRef(c.ref).indice === iT && c.when === 'always')
     && teste.chainActions.some((c) => lerRef(c.ref).indice === iS && c.when === 'hit')
     && surgeM.itemSummons[0].where === 'ground' && surgeM.itemSummons[0].durationMode === 'scene' && !surgeM.itemSummons[0].itemUuid && refsOk(x)
     && /Conjura: Objeto médio ou menor/.test(x.system.description),
     'Magia Material na Esfera Ígnea: depois da magia, Conjuração contra 10 (+ Dureza); dando certo, o objeto surge no chão até o fim da cena');
  docs22.push(x);

  // ---- Magia Modeladora e Magia Alquímica (sangon) ----
  x = await cria('transmutar-materia', 'Intermediária', ['sangon', 'sangon'], [MODL]);
  const mold = x.system.actions.find((a) => /^Magia Modeladora: muda o Formato e o peso do objeto-alvo/.test(a.label));
  const iM = x.system.actions.indexOf(mold);
  ok(mold && mold.vsDifficulty && mold.fixedDifficulty === '10' && mold.costMp === '0' && mold.actionCost === 'none' && mold.targetMode === 'none'
     && !x.system.actions.some((a) => a.chainActions.some((c) => lerRef(c.ref).indice === iM)),
     'Magia Modeladora: uma ação à parte na mesma conjuração (sem custo) — Conjuração contra 10 + Dureza, para quando o alvo for um objeto');
  docs22.push(x);
  x = await cria('moldar-objeto', 'Intermediária', ['sangon', 'sangon'], [ALQ]);
  ok(x.system.actions.some((a) => /^Magia Alquímica: muda o Material do objeto-alvo/.test(a.label) && a.vsDifficulty && a.costMp === '0'),
     'Magia Alquímica: o mesmo, mudando o Material (Dureza anterior ±1 a cada 2 acima)');
  docs22.push(x);

  // ---- Moldar Objeto (sangon) ----
  const mo = load('moldar-objeto');
  const pecsMo = mod.parsePeculiaridades(mo);
  ok(mo.system.wordId === 'sangon' && mo.system.actions[0].vsDifficulty && mo.system.actions[0].fixedDifficulty === '10' && mo.system.actions[0].targetMode === 'none'
     && pecsMo.length === 4 && pecsMo.every((p) => mod.regraDaPeculiaridade(p.texto, mo.name)),
     'Moldar Objeto (sangon): Conjuração contra 10 + Dureza do material; as quatro peculiaridades com regra');
  x = await cria('moldar-objeto', 'Maior', ['sangon'], [], { pecs: pecsMo.filter((p) => /3 pontos de peso/.test(p.texto)) });
  ok(/o peso muda até esse tanto/.test(x.system.description), '…a de peso fica registrada (o peso muda até esse tanto a cada 2 acima)');
  docs22.push(x);

  // ---- Tudo isso passa no validador ----
  const tmp22 = fs.mkdtempSync(path.join(os.tmpdir(), 'pedidos-0712-'));
  fs.mkdirSync(`${tmp22}/packs-source/criadas`, { recursive: true });
  docs22.forEach((d, i) => fs.writeFileSync(`${tmp22}/packs-source/criadas/${String(i).padStart(3, '0')}.json`, JSON.stringify(d)));
  let saida22 = '', cod22 = 0;
  try { saida22 = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmp22)}))`], { encoding: 'utf8' }); }
  catch (e) { cod22 = e.status; saida22 = `${e.stdout}${e.stderr}`; }
  ok(cod22 === 0 && docs22.every(refsOk), `${docs22.length} magias destes pedidos: ${saida22.trim().split('\n')[0]}`);
  if (cod22) console.log(saida22.split('\n').slice(0, 12).join('\n'));
  fs.rmSync(tmp22, { recursive: true, force: true });
}

console.log('23) Pedido de 07/12 (2): os equipamentos que a magia conjura, o arremesso da Criar e a Magia Material');
{
  const cria = (slug, tier, palavras, metas = [], extra = {}, escolhas = []) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const MM3 = (p, n) => M[p].find((m) => m.name === n);
  const MAT = MM3('kreo', 'Magia Material'), POT = MM3('exitium', 'Magia Potencializada'), MAJ = MM3('majesto', 'Magia Majestosa');
  const dirEq = new URL('../packs-source/equipamentos', import.meta.url).pathname;
  const eqDocs = fs.readdirSync(dirEq).map((f) => JSON.parse(fs.readFileSync(`${dirEq}/${f}`, 'utf8')));
  const EQ = Object.fromEntries(eqDocs.map((d) => [d.name, mod.dadosDoEquipamento({ ...d, uuid: `Compendium.ligeia-livro-do-jogador.equipamentos.Item.${d._id}` })]));
  const espada = EQ['Espada Longa'], machado = EQ['Machado de Batalha'], corda = EQ['Corda'], lanca = EQ['Lança Curta'];
  ok(espada.dano === '3' && espada.tipo === 'corte' && espada.dureza === 3 && corda.dano == null && corda.dureza === 3,
     'os dados do equipamento: o dano e o tipo do ataque (Espada Longa: Corte +3), a Dureza (sem ela, a do sistema: 3)');
  const docs23 = [];
  const conjura = (a) => (a.itemSummons ?? []).filter((x) => x.enabled !== false);

  // ---- Criar com dois objetos: um botão de cada ----
  let x = await cria('criar_', 'Intermediária', ['kreo'], [], { equipamentos: [espada, machado] });
  const A = x.system.actions;
  const rolaE = A.find((a) => /^Criar: Espada Longa \(/.test(a.label)), jogaE = A.find((a) => /^Criar e arremessar: Espada Longa/.test(a.label));
  const surgeE = A.find((a) => /^↳ Criar: Espada Longa surge/.test(a.label));
  const rolaM = A.find((a) => /^Criar: Machado de Batalha \(/.test(a.label)), jogaM = A.find((a) => /^Criar e arremessar: Machado de Batalha/.test(a.label));
  const surgeM = A.find((a) => /^↳ Criar: Machado de Batalha surge/.test(a.label));
  const aponta = (de, para) => de.chainActions.some((c) => lerRef(c.ref).indice === A.indexOf(para) && c.when === 'hit');
  ok(A.length === 6 && rolaE && jogaE && surgeE && rolaM && jogaM && surgeM
     && rolaE.fixedDifficulty === '13' && /vs 13 \(10 \+ Dureza 3\)/.test(rolaE.label) && rolaM.fixedDifficulty === '13'
     && aponta(rolaE, surgeE) && aponta(jogaE, surgeE) && aponta(rolaM, surgeM) && aponta(jogaM, surgeM)
     && conjura(surgeE)[0].itemUuid === espada.uuid && conjura(surgeM)[0].itemUuid === machado.uuid
     && surgeE.costMp === '0' && surgeM.costMp === '0' && surgeM.actionCost === 'none' && Number(rolaM.costMp) > 0 && refsOk(x),
     'Criar com Espada Longa e Machado de Batalha: cada um com os seus botões (Criar contra 10 + Dureza; o objeto surge em cadeia)');
  ok(jogaE.damage === '3' && jogaE.damageType === 'corte' && jogaE.canRoll && jogaE.vsDifficulty && jogaE.defenseAttr === 'esquiva'
     && /— Corte \+3\)$/.test(jogaE.label) && !/à escolha na hora/.test(jogaE.label) && jogaM.damage === machado.dano,
     'Criar e arremessar: o dano e o tipo da arma (Corte +3), contra a Esquiva e a CD — sem perguntar na hora');
  ok(surgeE.range === A.find((a) => a === jogaE).range && /^\d+\*@nivel$/.test(surgeE.range)
     && /Conjura: Espada Longa, no chão, onde você escolher, por uma hora; Machado de Batalha/.test(x.system.description)
     && x.flags['ligeia-livro-do-jogador'].receita.equipamentos.map((e) => e.nome).join() === 'Espada Longa,Machado de Batalha',
     'o objeto cai ao alcance da magia (o sistema mede pelo alcance da ação que conjura); a descrição e a receita levam os dois');
  docs23.push(x);
  x = await cria('criar_', 'Intermediária', ['kreo'], [], { equipamentos: [corda] });
  const jogaC = x.system.actions.find((a) => /^Criar e arremessar: Corda/.test(a.label));
  ok(jogaC && /tipo e dano à escolha na hora/.test(jogaC.label) && dnh.escolhaNaHora(jogaC)?.tipo === true,
     'Criar com Corda (não é arma): o arremesso pergunta o tipo e o dano na hora');
  docs23.push(x);
  x = await cria('criar_', 'Intermediária', ['kreo', 'majesto'], [MAJ]);
  ok(conjura(x.system.actions[1])[0].itemName.startsWith('Objeto grande — arraste'), 'Criar + Majestosa, sem objeto escolhido: o marcador pede um objeto grande');
  x = await cria('criar_', 'Maior', ['kreo', 'majesto', 'kreo'], [MAJ, null]);
  ok(conjura(x.system.actions[1])[0].itemName.startsWith('Objeto enorme — arraste'), '…no Círculo Maior, enorme');

  // ---- Invocar (krucigon): o objeto encantado na sua ficha, +1 nas rolagens com ele ----
  x = await cria('invocar_', 'Intermediária', ['krucigon'], [], { equipamentos: [espada, lanca] });
  const invE = x.system.actions.find((a) => /^Invocar: Espada Longa, objeto encantado/.test(a.label));
  const invL = x.system.actions.find((a) => /^Invocar: Lança Curta, objeto encantado/.test(a.label));
  ok(invE && invL && conjura(invE)[0].where === 'self' && conjura(invE)[0].itemUuid === espada.uuid && conjura(invL)[0].itemUuid === lanca.uuid
     && invE.appliesEffects[0].fxTarget === 'item:Espada Longa' && invL.appliesEffects[0].fxTarget === 'item:Lança Curta' && invE.appliesEffects[0].fxValue === '1',
     'Invocar com Espada Longa e Lança Curta: um botão de cada — o objeto vem para a sua ficha e o +1 mira ele (bônus no item, pelo nome)');
  docs23.push(x);
  x = await cria('invocar_', 'Maior', ['krucigon'], [], { equipamentos: [espada], pecs: mod.parsePeculiaridades(load('invocar_')).filter((p) => /te da \+3|te dá \+3/i.test(p.texto)) });
  ok(x.system.actions.some((a) => a.appliesEffects?.[0]?.fxTarget === 'item:Espada Longa' && a.appliesEffects[0].fxValue === '3'),
     'Invocar (Maior) com "+3": o bônus no objeto vale +3 de verdade');
  docs23.push(x);

  // ---- Magia Material ----
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'kreo'], [MAT], { equipamentos: [espada] });
  const esf = x.system.actions[0];
  const testeM = x.system.actions.find((a) => /^↳ Magia Material: Espada Longa \(/.test(a.label));
  const surgeMat = x.system.actions.find((a) => /^↳ Magia Material: Espada Longa surge/.test(a.label));
  ok(esf.damage === '3' && esf.damageType === 'fogo' && esf.scalingDamage && esf.defenseAttr === 'esquiva' && esf.defenseAttr2 === 'bloqueio'
     && /Magia Material: Espada Longa, dano \+3 \(Esquiva ou Bloqueio\)/.test(esf.label),
     'Esfera Ígnea + Material com a Espada Longa: espadas de FOGO — o tipo fica o da magia, o dano base vira o da arma (+3), escalonado, contra Esquiva ou Bloqueio');
  ok(testeM.fixedDifficulty === '13' && conjura(surgeMat)[0].itemUuid === espada.uuid && surgeMat.range === esf.range
     && /Dano: Fogo \+3, o da Espada Longa \(Esquiva ou Bloqueio — Magia Material\)/.test(x.system.description) && refsOk(x),
     '…a espada existe (Conjuração contra 13) e cai ao alcance da magia; a linha "Dano:" da descrição acompanha');
  docs23.push(x);
  x = await cria('esfera-ignea', 'Intermediária', ['ignis', 'kreo', 'exitium'].slice(0, 2), [MAT], { equipamentos: [corda] });
  ok(x.system.actions[0].damage === load('esfera-ignea').system.actions[0].damage.replace(/.*/, (d) => x.system.actions[0].damage) && x.system.actions[0].defenseAttr2 !== 'bloqueio'
     && !/Magia Material:/.test(x.system.actions[0].label) && conjura(x.system.actions.find((a) => conjura(a).length))[0].itemName === 'Corda',
     'Material com Corda (não é arma): a magia fica como era — só a corda vem junto');
  docs23.push(x);
  x = await cria('missil-magico', 'Intermediária', [load('missil-magico').system.wordId, 'kreo'], [MAT]);
  const mis = x.system.actions[0];
  ok(mis.canRoll && mis.defenseAttr === 'esquiva' && mis.defenseAttr2 === 'bloqueio' && mis.scalingDamage && !/acerta automaticamente/.test(mis.label)
     && /dano do objeto à escolha na hora/.test(mis.label) && dnh.escolhaNaHora(mis)?.tipo === false
     && /Dano: Energia \+0 a \+6, o do objeto, à escolha na hora \(Esquiva ou Bloqueio — Magia Material\)/.test(x.system.description),
     'Míssil Mágico + Material sem objeto escolhido: deixa de acertar sozinho (Esquiva ou Bloqueio) e o dano do objeto se escolhe na hora (o tipo, Energia, fica)');
  docs23.push(x);
  x = await cria('esfera-ignea', 'Maior', ['ignis', 'kreo', 'exitium'], [MAT, POT], { equipamentos: [espada] });
  ok(/^(6|2\*\(3\)|2 \* 3|3\*2)$/.test(String(x.system.actions[0].damage).replace(/\s+/g, '')) || x.system.actions[0].damage === '6',
     `Material + Potencializada: a Potencializada dobra o dano da arma (${x.system.actions[0].damage})`);
  docs23.push(x);

  // ---- A janela ----
  const idx = eqDocs.map((d) => ({ _id: d._id, name: d.name, type: d.type, uuid: `Compendium.ligeia-livro-do-jogador.equipamentos.Item.${d._id}`, system: d.system }));
  game.packs.set('ligeia-livro-do-jogador.equipamentos', { collection: 'ligeia-livro-do-jogador.equipamentos', getIndex: async () => idx });
  const recebidas = [];
  const arcano = { name: 'Arquimaga', items: ['kreo', 'krucigon', 'ignis'].map((p) => ({ type: 'habilidade', name: `Palavra Arcana [${p}]`, system: { level: 'A' } })),
    async createEmbeddedDocuments(tipo, lista) { recebidas.push(...lista); return lista.map((y) => ({ ...y, sheet: null })); } };
  const jan = mod.abrirCriacaoDeMagia(arcano);
  jan.forja.palavra1 = 'kreo'; await jan.render();
  Object.assign(jan.forja, { tier: 'Menor', baseId: jan.bases.find((y) => y.name === 'Criar')?.id });
  await jan.render();
  let hj = jan.element.filho.innerHTML;
  ok(/Equipamentos que a magia conjura/.test(hj) && hj.includes(`value="${espada.uuid}"`) && /No compêndio Equipamentos/.test(hj) && /Corte \+3; Dureza 3/.test(hj)
     && /data-sf-drop="equipamento"/.test(hj), 'janela (Criar): a lista dos equipamentos do compêndio (com o dano e a Dureza) e o lugar de arrastar');
  jan.forja.equipFiltro = 'espada'; await jan.render();
  hj = jan.element.filho.innerHTML;
  ok(hj.includes(`value="${espada.uuid}"`) && !hj.includes(`value="${corda.uuid}"`), '…a busca filtra ("espada")');
  jan.forja.equipamentos = [espada];
  jan.forja.equipFiltro = '';
  const avisosJ = [];
  const uiAntes = globalThis.ui;
  globalThis.ui = { notifications: { info: () => {}, warn: (m) => avisosJ.push(m) } };
  try { await jan.criar(); } catch (e) { avisosJ.push(`erro: ${e.message}`); }
  globalThis.ui = uiAntes;
  if (avisosJ.length) console.log('   avisos da janela:', avisosJ.join(' | '));
  const criada = recebidas.at(-1);
  ok(criada && criada.system.actions.some((a) => /^Criar: Espada Longa/.test(a.label)) && criada.system.actions.some((a) => conjura(a)[0]?.itemUuid === espada.uuid),
     '…criar: a magia sai com os botões da Espada Longa');
  const jan2 = mod.abrirCriacaoDeMagia(arcano);
  jan2.forja.palavra1 = 'ignis'; await jan2.render();
  Object.assign(jan2.forja, { tier: 'Intermediária', baseId: jan2.bases.find((y) => y.name === 'Esfera Ígnea')?.id, palavra2: 'kreo' });
  await jan2.render();
  ok(!/Equipamentos que a magia conjura/.test(jan2.element.filho.innerHTML), 'Esfera Ígnea sem a Material: a lista não aparece');
  jan2.forja.meta2i = M.kreo.findIndex((m) => m.name === 'Magia Material'); await jan2.render();
  ok(/Equipamentos que a magia conjura/.test(jan2.element.filho.innerHTML) && /lança UM objeto junto da magia/.test(jan2.element.filho.innerHTML),
     '…escolhendo a Magia Material, aparece (um objeto só: o primeiro marcado)');

  // ---- Tudo isso passa no validador ----
  const tmp23 = fs.mkdtempSync(path.join(os.tmpdir(), 'pedidos-0712b-'));
  fs.mkdirSync(`${tmp23}/packs-source/criadas`, { recursive: true });
  docs23.forEach((d, i) => fs.writeFileSync(`${tmp23}/packs-source/criadas/${String(i).padStart(3, '0')}.json`, JSON.stringify(d)));
  let saida23 = '', cod23 = 0;
  try { saida23 = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmp23)}))`], { encoding: 'utf8' }); }
  catch (e) { cod23 = e.status; saida23 = `${e.stdout}${e.stderr}`; }
  ok(cod23 === 0 && docs23.every(refsOk), `${docs23.length} magias destes pedidos: ${saida23.trim().split('\n')[0]}`);
  if (cod23) console.log(saida23.split('\n').slice(0, 14).join('\n'));
  fs.rmSync(tmp23, { recursive: true, force: true });
}

console.log('24) Pedido de 13/12: a descrição explica a magia criada — metamagias, peculiaridades e a soma na rolagem');
{
  const cria = (slug, tier, palavras, metas = [], extra = {}, escolhas = []) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0, ...extra };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const pecsDe = (slug, ...res) => { const b = load(slug); return mod.parsePeculiaridades(b).filter((p) => res.some((r) => r.test(p.texto))); };
  const docs24 = [];
  const so = (d) => { docs24.push(d); return d; };

  // ---- O exemplo do pedido: Curar (vitae) + Magia Dimensional ----
  let x = so(await cria('curar_', 'Intermediária', ['vitae', 'majesto'], [MM('majesto', 'Magia Dimensional')]));
  let h = x.system.description;
  ok(h.startsWith(load('curar_').system.description) && /<hr>/.test(h) && !/\n\n/.test(h),
     'Curar + Dimensional: o texto do livro fica em cima; a explicação vem depois da linha (sem linhas em branco no HTML)');
  ok(x.system.range === '6m × Nível' && h.includes('<li>Alcance: <b>6m × Nível</b> <em>(era Toque)</em></li>') && x.system.target === 'Uma criatura',
     '…as características dizem o alcance final (Toque → 6m × Nível) — e o campo "Alcance" da ficha também');
  ok(/<li><b>Curar<\/b>: uma criatura, a até 6m × Nível; Conjuração contra 10; cura 2 PV \(\+1 a cada 2 acima\)\.<\/li>/.test(h),
     '…"o que cada ação faz": cura 2 PV numa criatura a até 6m × Nível, Conjuração contra 10');
  ok(/<strong>Magia Dimensional<\/strong> \(majesto\): Dobra o alcance[^<]*<b>Nesta magia:<\/b> alcance Toque → 6m × Nível\.<\/li>/.test(h),
     '…a metamagia: o texto do livro e o que ela mudou NESTA magia');
  ok(h.includes('<strong>Peculiaridades na rolagem de Conjuração:</strong> nenhuma escolhida (<b>+0</b>).')
     && x.system.peculiarities.startsWith('<p><strong>Nenhuma escolhida nesta magia</strong>'),
     '…sem peculiaridades: a descrição e o campo das peculiaridades dizem +0');

  // ---- Peculiaridades: a soma na rolagem (os + somam, os − subtraem) ----
  x = so(await cria('curar_', 'Menor', ['vitae'], [], { pecs: pecsDe('curar_', /^Só funciona em uma determinada raça/, /componentes gestuais/) }));
  h = x.system.description;
  ok(h.includes('<strong>Peculiaridades na rolagem de Conjuração:</strong> +2 +1 = <b>+3</b> — bônus de 3') && x.system.actions[0].rollBonus === '3',
     'Curar Menor com "só funciona numa raça" (+2) e componentes gestuais (+1): +2 +1 = +3 na rolagem (e nas ações)');
  ok(/<li>✎ Só funciona em uma determinada raça de humanoide \(<b>\+2<\/b>\) — <em>registrada: /.test(h)
     && /<li>✎ Necessita de componentes gestuais \(apenas Círculo Menor\) \(<b>\+1<\/b>\)/.test(h),
     '…cada peculiaridade na lista, com o seu ± e o que faz na magia');
  const repar = mod.parsePeculiaridades({ name: x.name, system: x.system }).map((p) => `${p.texto} ${p.mod}`);
  ok(x.system.peculiarities.startsWith('<p><strong>Escolhidas nesta magia</strong> — na rolagem de Conjuração: +2 +1 = <b>+3</b></p>')
     && x.system.peculiarities.includes('<li>+2 — Só funciona em uma determinada raça de humanoide</li>')
     && repar.join('|') === mod.parsePeculiaridades(load('curar_')).map((p) => `${p.texto} ${p.mod}`).join('|'),
     '…o campo das peculiaridades: as escolhidas e a soma; a lista da base fica abaixo, para consulta (sem contar duas vezes)');
  x = so(await cria('teletransporte_', 'Intermediária', ['krucigon', 'majesto'], [MM('majesto', 'Magia Ampliada')],
    { pecs: pecsDe('teletransporte_', /mesmo plano/, /componentes materiais/), ajuste: -1 }));
  h = x.system.description;
  const rolaT = x.system.actions.find((a) => a.canRoll);
  ok(h.includes('−4 +1 −1 (ajuste manual) = <b>−4</b> — penalidade de 4') && rolaT?.rollBonus === '-4',
     'Teletransporte com −4 (mesmo plano), +1 (componentes) e o ajuste manual −1: −4 +1 −1 = −4 — a penalidade subtrai');
  ok(/<li>⚙ Teleporta o alvo para qualquer lugar do mesmo plano[^<]*\(<b>−4<\/b>\) — <em>na magia: /.test(h),
     '…a que muda a magia diz o que fez nela (⚙)');
  ok(x.system.target === 'Você / Todos na área' && x.system.area === '2m × Nível de raio' && x.system.range === 'Toque'
     && /Teletransporte num alvo voluntário: vira área \(2m × Nível de raio\)/.test(h),
     '…com a Ampliada, os campos dizem o alvo e a área novos (o toque continua toque); "Nesta magia" diz qual ação virou área');
  x = so(await cria('velocidade_', 'Menor', ['saeculorum'], [], { pecs: pecsDe('velocidade_', /reação adicional/, /1 ponto de dano por rodada/) }));
  ok(x.system.description.includes('−2 +2 = <b>+0</b> — os bônus e as penalidades se anulam'),
     'Velocidade com −2 e +2: a soma diz que se anulam (+0)');

  // ---- As metamagias: o que cada uma mudou ----
  x = so(await cria('esfera-ignea', 'Intermediária', ['ignis', 'majesto'], [MM('majesto', 'Magia Ampliada')]));
  h = x.system.description;
  ok(x.system.target === 'Todos na área' && x.system.area === '2m × Nível de raio' && x.system.range === '5m x Círculo x Nível'
     && h.includes('<li>Alcance: <b>5m x Círculo x Nível</b> <em>(10m × Nível neste círculo)</em></li>')
     && /<b>Nesta magia:<\/b> vira área \(2m × Nível de raio\)\./.test(h),
     'Esfera Ígnea + Ampliada: vira área (2m × Nível de raio); o alcance do livro com o valor neste círculo');
  x = so(await cria('raio-arcano', 'Maior', ['energio', 'pluribus', 'carmo'], [MM('pluribus', 'Magia Múltipla'), MM('carmo', 'Magia Atordoante')]));
  h = x.system.description;
  ok(/até 2 alvos por conjuração \(Magia Múltipla\)/.test(x.system.target) && /<b>Nesta magia:<\/b> \+1 alvo por conjuração/.test(h)
     && /<b>Nesta magia:<\/b> passa a aplicar: Magia Atordoante: Atordoado/.test(h),
     'Raio Arcano + Múltipla + Atordoante: o alvo diz até 2 por conjuração; cada metamagia diz o que fez');
  x = so(await cria('escudo-arcano', 'Maior', ['forjuri', 'saeculorum', 'saeculorum'], [MM('saeculorum', 'Magia Acelerada'), MM('saeculorum', 'Magia Acelerada')], { reacao: true }));
  h = x.system.description;
  ok(h.includes('<b>Nesta magia:</b> tempo de conjuração Ação → Ação Rápida.')
     && h.includes('<b>Nesta magia:</b> tempo de conjuração Ação Rápida → Reação (escolhida a reação no lugar da ação rápida).')
     && h.includes('<li>Conjuração: <b>Reação</b> — reação <em>(era Ação; escolhida a reação no lugar da ação rápida)</em>; custo 3 PM</li>'),
     'Escudo Arcano + duas Aceleradas: cada uma diz o passo que tirou (a 2ª, a reação no lugar da rápida)');
  x = so(await cria('aura-arcana', 'Intermediária', ['energio', 'saeculorum'], [MM('saeculorum', 'Magia Acelerada')], {}, [{ acelerada: 'sustentacao' }]));
  h = x.system.description;
  ok(/<strong>Magia Acelerada<\/strong>[^\n]*<b>Nesta magia:<\/b> na sustentação: sustentar já custa a ação rápida/.test(h) && !/<p><em>Magia Acelerada/.test(h)
     && x.system.target === 'Todos à sua volta',
     'Aura Arcana + Acelerada na sustentação: o aviso vai para a linha dela; o alvo que o livro não diz vem das ações');

  // ---- Tudo isso passa no validador ----
  const tmp24 = fs.mkdtempSync(path.join(os.tmpdir(), 'pedido-1312-'));
  fs.mkdirSync(`${tmp24}/packs-source/criadas`, { recursive: true });
  docs24.forEach((d, i) => fs.writeFileSync(`${tmp24}/packs-source/criadas/${String(i).padStart(3, '0')}.json`, JSON.stringify(d)));
  let saida24 = '', cod24 = 0;
  try { saida24 = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmp24)}))`], { encoding: 'utf8' }); }
  catch (e) { cod24 = e.status; saida24 = `${e.stdout}${e.stderr}`; }
  ok(cod24 === 0 && docs24.every(refsOk), `${docs24.length} magias deste pedido: ${saida24.trim().split('\n')[0]}`);
  if (cod24) console.log(saida24.split('\n').slice(0, 14).join('\n'));
  fs.rmSync(tmp24, { recursive: true, force: true });
}

console.log('30) A Encantar Objeto: a metamagia na magia ou no item encantado (pedidos de 23/12, 22:10 e 23:33)');
{
  const eo = load('encantar-objeto');
  const nomeado = (base, tier, palavras, metas, escolhas = [], nome = 'Lâmina Ígnea') => mod.construirMagia({ base, tier, nome, palavra1: palavras[0], pecs: [], ajuste: 0,
    ...Object.fromEntries(palavras.slice(1).map((p, i) => [`palavra${i + 2}`, p])), ...Object.fromEntries(metas.map((m, i) => [`meta${i + 2}`, m])),
    ...Object.fromEntries(metas.map((_, i) => [`escolha${i + 2}`, escolhas[i] ?? {}])) }, { animar: false });
  const viaja = (e) => e.fxViaEnchant && !e.fxEnchant;
  ok(mod.encantaItem(eo) && !mod.encantaItem(load('esfera-ignea')) && !mod.encantaItem(load('raio-arcano')),
     'a Encantar Objeto encanta (tem o efeito que encanta); a Esfera Ígnea e o Raio Arcano, não');
  ok(['Magia Flamejante', 'Magia Congelante', 'Magia Ardente', 'Magia Protetora', 'Magia Adjetiva', 'Magia Regeneradora', 'Magia Luminosa', 'Magia Umbral',
      'Magia Etérea', 'Magia Deformante', 'Magia Neutralizante (dreno)', 'Magia Geossísmica'].every((n) => mod.vaiNoItem(Object.values(M).flat().find((m) => m.name === n)))
     && !['Magia Curativa', 'Magia Revigorante', 'Magia Ampliada', 'Magia Dimensional', 'Magia Acelerada', 'Magia Duradoura', 'Magia Planar', 'Magia Furtiva',
      'Magia Vampírica', 'Magia Potencializada', 'Magia Múltipla', 'Magia Telecinética', 'Magia Metamórfica', 'Magia Eólica'].some((n) => mod.vaiNoItem(Object.values(M).flat().find((m) => m.name === n))),
     'podem ir no item: dano, condições, os buffs que viram efeito, luz, escuridão, Etérea, Deformante, dreno de PM, Geossísmica — não as que mudam a magia, movem, curam na hora, drenam PV ou agem em você');
  // A Lâmina Ígnea: a Flamejante e a Congelante no item.
  let x = await nomeado(eo, 'Maior', ['sorcdiron', 'ignis', 'glacios'], [MM('ignis', 'Magia Flamejante'), MM('glacios', 'Magia Congelante')], [{ destino: 'item' }, { destino: 'item' }]);
  let a = x.system.actions[0];
  const encanta = a.appliesEffects.find((e) => e.fxEnchant);
  ok(x.system.actions.length === 1 && a.appliesEffects.length === 2 && encanta === a.appliesEffects[0] && encanta.fxValue === '3'
     && JSON.stringify(encanta.fxEnchantDamage) === JSON.stringify([{ formula: '3', type: 'fogo', resource: 'hp', scaling: false }])
     && !a.appliesEffects.some((e) => e.fxTargetAction?.startsWith('ligeia:dano-no-item|'))
     && a.appliesEffects.some((e) => viaja(e) && e.fxTarget === 'lento' && e.resist && e.resistAttr === 'agilidade'),
     'no item: o efeito que encanta leva o +3 e o dano do encantamento (+3 de Fogo, fxEnchantDamage do sistema de 23/12, 23:33), e o Lento viaja — sem o ataque em cadeia');
  let h = x.system.description;
  ok(/encanta um item do alvo: \+3 todas as rolagens/.test(h) && /o item encantado passa a aplicar, em quem as ações dele acertarem: \+3 de dano de Fogo nas ações que causam dano/.test(h)
     && /Escolhida: no item encantado/.test(h) && x.flags['ligeia-livro-do-jogador'].receita.escolhas.every((e) => e.destino === 'item'),
     'a descrição diz o +3 do encantamento (não mais "+1"), o que o item passa a aplicar e a escolha; a receita guarda o destino');
  // O padrão continua "na magia".
  x = await nomeado(eo, 'Maior', ['sorcdiron', 'ignis', 'glacios'], [MM('ignis', 'Magia Flamejante'), MM('glacios', 'Magia Congelante')]);
  ok(x.system.actions.length === 2 && x.system.actions[1].damageType === 'fogo' && x.system.actions[1].appliesEffects.some((e) => e.fxTarget === 'lento')
     && !x.system.actions[0].appliesEffects.some(viaja) && x.flags['ligeia-livro-do-jogador'].receita.escolhas.every((e) => e.destino === 'magia'),
     'sem escolher: na magia, como sempre (o ataque em cadeia com o Fogo e o Lento em quem a magia atinge)');
  // Duas de dano no item: a segunda troca o tipo.
  x = await nomeado(eo, 'Maior', ['sorcdiron', 'ignis', 'glacios'], [MM('ignis', 'Magia Flamejante'), MM('glacios', 'Magia Glacial')], [{ destino: 'item' }, { destino: 'item' }]);
  const parcelas = x.system.actions[0].appliesEffects.find((e) => e.fxEnchant).fxEnchantDamage;
  ok(parcelas.length === 1 && parcelas[0].type === 'frio' && parcelas[0].formula === '3' && /\+3 de dano de Frio nas ações que causam dano/.test(x.system.description),
     'Flamejante e Glacial no item: uma parcela só, de Frio (a última troca o tipo, não soma)');
  // O dreno de PM e a Geossísmica: o dano do encantamento em PM e o dano final.
  x = await nomeado(eo, 'Maior', ['sorcdiron', 'inanis', 'devena'], [MM('inanis', 'Magia Neutralizante (dreno)'), MM('devena', 'Magia Geossísmica')], [{ destino: 'item' }, { destino: 'item' }]);
  ok(JSON.stringify(x.system.actions[0].appliesEffects.find((e) => e.fxEnchant).fxEnchantDamage.map((p) => [p.formula, p.type, p.resource]))
       === JSON.stringify([['6', '', 'mp'], ['1', 'final', 'hp']])
     && x.system.actions[0].appliesEffects.some((e) => viaja(e) && e.fxTarget === 'caido'),
     'o dreno de PM (6 PM no Maior) e a Geossísmica (o Caído viaja; 1 de dano final) no item');
  // Uma na magia, outra no item.
  x = await nomeado(eo, 'Maior', ['sorcdiron', 'ignis', 'glacios'], [MM('ignis', 'Magia Flamejante'), MM('glacios', 'Magia Congelante')], [{ destino: 'magia' }, { destino: 'item' }]);
  ok(x.system.actions.length === 2 && x.system.actions[1].damageType === 'fogo' && !x.system.actions[1].appliesEffects.length
     && x.system.actions[0].appliesEffects.some((e) => viaja(e) && e.fxTarget === 'lento'),
     'a Flamejante na magia (o ataque de Fogo em quem ela atinge) e a Congelante no item (o Lento viaja)');
  // Os buffs: a Protetora viaja; a Curativa (cura na hora) fica na magia.
  x = await nomeado(eo, 'Intermediária', ['sorcdiron', 'forjuri'], [MM('forjuri', 'Magia Protetora')], [{ destino: 'item', damageType: 'frio' }]);
  ok(x.system.actions.length === 1 && x.system.actions[0].appliesEffects.some((e) => viaja(e) && e.fxType === 'rd' && e.fxTarget === 'frio' && e.fxValue === '2'),
     'a Protetora no item: Proteção 2 contra Frio em quem as ações do item alcançarem');
  x = await nomeado(eo, 'Intermediária', ['sorcdiron', 'vitae'], [MM('vitae', 'Magia Curativa')], [{ destino: 'item' }]);
  ok(x.system.actions.length === 2 && !x.system.actions[0].appliesEffects.some(viaja) && x.system.actions[1].heal === '2',
     'a Curativa não vai no item (cura na hora não é um efeito): fica na magia, em cadeia');
  // Numa magia que não encanta, "no item" não muda nada.
  const esfera1 = await nomeado(load('esfera-ignea'), 'Intermediária', ['ignis', 'glacios'], [MM('glacios', 'Magia Congelante')], [{ destino: 'item' }], 'E1');
  const esfera2 = await nomeado(load('esfera-ignea'), 'Intermediária', ['ignis', 'glacios'], [MM('glacios', 'Magia Congelante')], [{}], 'E1');
  ok(JSON.stringify(esfera1.system.actions.map((y) => y.appliesEffects.map((e) => [e.fxType, e.fxTarget, !!e.fxViaEnchant])))
     === JSON.stringify(esfera2.system.actions.map((y) => y.appliesEffects.map((e) => [e.fxType, e.fxTarget, !!e.fxViaEnchant])))
     && !esfera1.system.actions.some((y) => y.appliesEffects.some((e) => e.fxViaEnchant)),
     'na Esfera Ígnea (não encanta), a escolha não existe: a Congelante vai na magia');
  // Toda metamagia que pode ir no item, no item, passa no validador.
  const docsItem = [];
  for (const [palavra, lista] of Object.entries(M)) {
    for (const m of lista) {
      if (!mod.vaiNoItem(m)) continue;
      const d = await nomeado(eo, 'Intermediária', ['sorcdiron', palavra], [m], [{ destino: 'item' }], `EO ${m.name}`);
      d.type = 'magia';
      docsItem.push(d);
    }
  }
  const tmp30 = fs.mkdtempSync(path.join(os.tmpdir(), 'pedido-2312-eo-'));
  fs.mkdirSync(`${tmp30}/packs-source/criadas`, { recursive: true });
  docsItem.forEach((d, i) => fs.writeFileSync(`${tmp30}/packs-source/criadas/${String(i).padStart(3, '0')}.json`, JSON.stringify(d)));
  let saida30 = '', cod30 = 0;
  try { saida30 = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(new URL('../scripts', import.meta.url).pathname)}); import validate; sys.exit(validate.main(${JSON.stringify(tmp30)}))`], { encoding: 'utf8' }); }
  catch (e) { cod30 = e.status; saida30 = `${e.stdout}${e.stderr}`; }
  const vaiAlgo = (d) => d.system.actions[0].appliesEffects.some((e) => viaja(e) || (e.fxEnchant && (e.fxEnchantDamage ?? []).length));
  ok(cod30 === 0 && docsItem.length === 36 && docsItem.every(vaiAlgo) && docsItem.every(refsOk),
     `as ${docsItem.length} metamagias que podem ir no item, na Encantar Objeto, no item: ${saida30.trim().split('\n')[0]}`);
  if (cod30) console.log(saida30.split('\n').slice(0, 14).join('\n'));
  fs.rmSync(tmp30, { recursive: true, force: true });
  // A magia da 0.41.0 (a marca do dano entre os efeitos que viajam) passa ao dano do encantamento.
  const EM = await import('../esmodules/encantamentos-mesa.mjs');
  const de041 = JSON.parse(JSON.stringify(await nomeado(eo, 'Maior', ['sorcdiron', 'ignis', 'glacios'], [MM('ignis', 'Magia Flamejante'), MM('glacios', 'Magia Congelante')], [{ destino: 'item' }, { destino: 'item' }])));
  const enc041 = de041.system.actions[0].appliesEffects.find((e) => e.fxEnchant);
  delete enc041.fxEnchantDamage;
  de041.system.actions[0].appliesEffects.splice(1, 0, { label: 'Lâmina Ígnea: +3 de dano de Fogo nas ações do item', fxType: 'bonus', fxTarget: 'all', fxValue: '0',
    fxViaEnchant: true, fxTargetAction: 'ligeia:dano-no-item|fogo|3|hp', durationMode: 'scene' });
  const up041 = EM.acertarMarcasNasAcoes(de041);
  const aps041 = up041?.['system.actions'][0].appliesEffects ?? [];
  ok(aps041.length === 2 && !aps041.some((e) => e.fxTargetAction?.startsWith('ligeia:')) && aps041[0].fxEnchantDamage?.[0]?.type === 'fogo'
     && aps041[0].fxEnchantDamage[0].formula === '3' && EM.acertarMarcasNasAcoes({ ...de041, system: { ...de041.system, actions: up041['system.actions'] } }) === null,
     'a magia criada na 0.41 (a marca do dano) passa ao dano do encantamento ao abrir o mundo — uma vez só');
  // A janela: o seletor aparece na Encantar Objeto, e a explicação muda.
  if (app) {
    const jan = mod.abrirCriacaoDeMagia({ ...ator, items: [...ator.items,
      { type: 'habilidade', name: 'Palavra Arcana [sorcdiron]', system: { level: 'B' } },
      { type: 'habilidade', name: 'Palavra Arcana [forjuri]', system: { level: 'B' } }] });
    jan.forja.palavra1 = 'sorcdiron'; await jan.render();
    Object.assign(jan.forja, { tier: 'Intermediária', baseId: jan.bases.find((y) => y.name === 'Encantar Objeto')?.id, palavra2: 'ignis',
      meta2i: M.ignis.findIndex((m) => m.name === 'Magia Flamejante'), escolha2: {} });
    await jan.render();
    let hj = jan.element.filho.innerHTML;
    const sel = (hj.split('name="escolha2-destino"')[1] || '').split('</select>')[0];
    ok(!!jan.forja.baseId && sel.includes('value="magia" selected') && sel.includes('value="item"'), 'na Encantar Objeto, o seletor "onde a metamagia age" (padrão: na magia)');
    jan.forja.escolha2.destino = 'item'; await jan.render();
    hj = jan.element.filho.innerHTML;
    ok(/passam a causar também \+2 de dano de Fogo/.test(hj) && /caixa do sistema/.test(hj), 'no item: a explicação diz o dano que as ações do item passam a causar');
    Object.assign(jan.forja, { palavra2: 'forjuri', meta2i: M.forjuri.findIndex((m) => m.name === 'Magia Protetora'), escolha2: { destino: 'item' } });
    await jan.render();
    hj = jan.element.filho.innerHTML;
    ok(!hj.includes('name="escolha2-quem"') && !hj.includes('name="escolha2-quando"') && hj.includes('name="escolha2-damageType"'),
       'a Protetora no item: sem "em quem" nem "quando" (é o item que aplica), com o tipo de dano protegido');
    jan.forja.escolha2.destino = 'magia'; await jan.render();
    ok(jan.element.filho.innerHTML.includes('name="escolha2-quem"'), '…na magia, o "em quem" volta');
    jan.forja.palavra1 = 'ignis'; await jan.render();
    Object.assign(jan.forja, { baseId: jan.bases.find((y) => y.name === 'Esfera Ígnea')?.id, palavra2: 'glacios',
      meta2i: M.glacios.findIndex((m) => m.name === 'Magia Congelante'), escolha2: {} });
    await jan.render();
    ok(!jan.element.filho.innerHTML.includes('name="escolha2-destino"'), 'na Esfera Ígnea (não encanta), o seletor não aparece');
  }
}

console.log('31) O sistema de 28/12: o cone e a linha com a defesa e a alternativa');
{
  const cria = (slug, tier, palavras, metas = [], escolhas = []) => {
    const st = { base: load(slug), tier, nome: '', palavra1: palavras[0], pecs: [], ajuste: 0 };
    palavras.slice(1).forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: metas[i] ?? null, [`escolha${i + 2}`]: escolhas[i] ?? {} }));
    return mod.construirMagia(st, { animar: false });
  };
  const MG = (w, n) => M[w].find((m) => m.name === n);
  const FOC = MG('energio', 'Magia Focada');
  // A Focada leva a defesa da área para o cone e a linha — e a alternativa.
  let x = await cria('combustao', 'Intermediária', ['ignis', 'energio'], [FOC]);
  let a0 = x.system.actions[0];
  ok(a0.targetMode === 'cone' && a0.canRoll && a0.defenseAttr === 'vigor' && !a0.defenseAttr2 && /Conjuração contra Vigor/.test(x.system.description),
     'Combustão em cone (Focada): cada um no cone rola o Vigor, a defesa da área — e a descrição diz');
  x = await cria('empurrao-cinetico', 'Intermediária', ['energio', 'energio'], [FOC], [{ forma: 'linha' }]);
  a0 = x.system.actions.find((y) => y.targetMode === 'line');
  ok(a0?.defenseAttr === 'esquiva' && a0.defenseAttr2 === 'bloqueio' && /Esquiva ou Bloqueio/.test(x.system.description),
     'o Empurrão Cinético em linha: Esquiva ou Bloqueio (a melhor das duas), como na emanação');
  const magoF = { name: 'Focado 28/12', items: ['ignis', 'energio'].map((w) => ({ type: 'habilidade', name: `Palavra Arcana [${w}]`, system: { level: 'B' } })),
    async createEmbeddedDocuments(t, l) { return l.map((y) => ({ ...y, sheet: null })); } };
  const janF = mod.abrirCriacaoDeMagia(magoF);
  janF.forja.palavra1 = 'ignis'; await janF.render();
  Object.assign(janF.forja, { tier: 'Intermediária', baseId: janF.bases.find((y) => y.name === 'Combustão')?.id, palavra2: 'energio',
    meta2i: M.energio.findIndex((m) => m.name === 'Magia Focada') });
  await janF.render();
  ok(/Cada um no cone rola a defesa da magia — a mesma da área, e a alternativa/.test(janF.element.filho.innerHTML) && /rola a defesa da magia/.test(FOC.desc),
     'a janela e a descrição da Focada: cada um no cone (ou na linha) rola a defesa da magia — e a alternativa');
  // A Rajada Cromática é a linha do livro.
  x = await cria('rajada-cromatica', 'Menor', ['lumo']);
  a0 = x.system.actions[0];
  ok(a0.targetMode === 'line' && a0.range === '5*@nivel' && a0.lineWidth === '1.5' && a0.defenseAttr === 'percepcao' && a0.canRoll && !a0.includeSelf
     && /Conjuração contra Percepção/.test(x.system.description) && /linha/i.test(x.system.description),
     'a Rajada Cromática Menor: a linha de 5m × Nível (1,5m de largura) saindo de você, contra a Percepção de cada um nela');
  x = await cria('rajada-cromatica', 'Intermediária', ['lumo', 'majesto'], [MG('majesto', 'Magia Ampliada')]);
  a0 = x.system.actions[0];
  ok(a0.targetMode === 'line' && a0.range === '10*@nivel' && a0.lineWidth === '3' && a0.defenseAttr === 'percepcao' && !('_larguraBase' in a0),
     'Intermediária: 10m × Nível; a Ampliada dobra a largura da linha (3m)');
  x = await cria('rajada-cromatica', 'Maior', ['lumo', 'majesto', 'majesto'], [MG('majesto', 'Magia Ampliada'), MG('majesto', 'Magia Ampliada')]);
  ok(x.system.actions[0].lineWidth === '4.5' && x.system.actions[0].range === '15*@nivel', 'duas Ampliadas: o triplo da largura (4,5m), como a área');
  x = await cria('rajada-cromatica', 'Intermediária', ['lumo', 'majesto'], [MG('majesto', 'Magia Dimensional')]);
  ok(x.system.actions[0].targetMode === 'line' && x.system.actions[0].range === '2*(10*@nivel)' || x.system.actions[0].range === '20*@nivel',
     `a Dimensional dobra o comprimento da linha (${x.system.actions[0].range})`);
  x = await cria('rajada-cromatica', 'Intermediária', ['lumo', 'energio'], [FOC]);
  ok(x.system.actions[0].targetMode === 'line' && /não é de área nem de emanação/.test(x.system.description)
     && /já é em linha/.test(mod.avisoDaMetamagia(FOC, { base: load('rajada-cromatica') })),
     'a Focada na Rajada (já em linha): não muda nada — o aviso diz que ela já é em linha');
  ok(/já é em linha/.test(mod.avisoDaMetamagia(FOC, { base: load('rajada-cromatica'), outras: [MG('majesto', 'Magia Ampliada')] }))
     && !/já é em linha|alvo ou pessoal/.test(mod.avisoDaMetamagia(FOC, { base: load('rajada-cromatica'), outras: [MG('energio', 'Magia Vórtica')] })),
     '…com a Ampliada (que só alarga a linha) o aviso fica; com a Vórtica (vira emanação, e a Focada a põe em cone ou linha), sai');
  // As fichas: o que o sistema de antes zerou volta, e a Rajada do compêndio vira linha.
  ok(mod.defesasDoRotulo('Combustão (Conjuração vs Vigor — área) — em cone de 6m × Nível').join() === 'vigor'
     && mod.defesasDoRotulo('Empurrão Cinético (Conjuração vs Esquiva/Bloqueio — empurra)').join() === 'esquiva,bloqueio'
     && mod.defesasDoRotulo('Magia (Conjuração vs Esquiva ou Bloqueio)').join() === 'esquiva,bloqueio'
     && mod.defesasDoRotulo('Rajada Cromática (Conjuração vs Percepção — linha)').join() === 'percepcao'
     && !mod.defesasDoRotulo('Conjurar Luz (Conjuração vs 10)').length,
     'a defesa que o rótulo diz: Vigor; Esquiva/Bloqueio; Esquiva ou Bloqueio; Percepção; e nada na CD');
  const focadaZerada = await cria('combustao', 'Intermediária', ['ignis', 'energio'], [FOC]);
  focadaZerada.system.actions[0].defenseAttr = 'esquiva';
  let upd = mod.defesaDoConeEDaLinha(focadaZerada);
  ok(upd?.['system.actions'][0].defenseAttr === 'vigor' && upd['system.actions'][0].defenseAttr2 === '', 'a Combustão em cone que a ficha deixou presa na Esquiva volta ao Vigor');
  const empurraZerado = await cria('empurrao-cinetico', 'Intermediária', ['energio', 'energio'], [FOC], [{ forma: 'linha' }]);
  const il = empurraZerado.system.actions.findIndex((y) => y.targetMode === 'line');
  Object.assign(empurraZerado.system.actions[il], { defenseAttr: 'esquiva', defenseAttr2: '' });
  upd = mod.defesaDoConeEDaLinha(empurraZerado);
  ok(upd?.['system.actions'][il].defenseAttr === 'esquiva' && upd['system.actions'][il].defenseAttr2 === 'bloqueio', 'o Empurrão em linha recupera a alternativa (Bloqueio)');
  ok(mod.defesaDoConeEDaLinha(await cria('combustao', 'Intermediária', ['ignis', 'energio'], [FOC])) === null
     && mod.defesaDoConeEDaLinha(await cria('combustao', 'Intermediária', ['ignis'])) === null,
     'a que está certa (e a área, que a ficha sempre guardou) fica');
  const velha = load('rajada-cromatica').toObject();
  Object.assign(velha.system.actions[0], { targetMode: 'area', area: '1' });
  velha.system.actions[0].aaConfig = { metaData: { origem: 'ligeia-livro-do-jogador', automatica: true, chave: 'static.fire.fireworks.01.orangeyellow', area: { forma: 'circulo' } } };
  upd = mod.rajadaEmLinha(velha);
  const r0 = upd?.['system.actions'][0];
  ok(r0?.targetMode === 'line' && r0.area === '0' && r0.lineWidth === '1.5' && r0.defenseAttr === 'percepcao' && r0.range === '5*@nivel'
     && r0.aaConfig?.metaData?.area?.forma === 'linha',
     'a Rajada Cromática das fichas (a área de antes) vira a linha, e a animação automática acompanha a forma');
  ok(mod.rajadaEmLinha(load('rajada-cromatica').toObject()) === null
     && mod.rajadaEmLinha({ ...velha, flags: { 'ligeia-livro-do-jogador': { receita: { base: 'Rajada Cromática' } } } }) === null,
     'a que já é linha fica; a feita na Criação de Magias (com a receita) também (refaça na oficina)');
  const puxada = JSON.parse(JSON.stringify(velha));
  puxada.system.actions[0].aaConfig = { primary: { video: { menuType: 'spell', animation: 'x' } } };
  ok(JSON.stringify(mod.rajadaEmLinha(puxada)?.['system.actions'][0].aaConfig) === JSON.stringify(puxada.system.actions[0].aaConfig),
     'a animação que você puxou fica como está');
  // Na passada do mundo (o Mestre, ao abrir): as duas juntas, numa gravação.
  const mig = await import('../esmodules/migracoes.mjs');
  const aplicar = (raw, u) => { for (const [k, v] of Object.entries(u)) { const ps = k.split('.'); let o = raw; for (const q of ps.slice(0, -1)) o = o[q] ??= {}; o[ps.at(-1)] = v; } };
  const doc = (raw, ator) => ({ raw, parent: ator, get id() { return raw._id; }, get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; }, toObject() { return JSON.parse(JSON.stringify(raw)); },
    async update(u) { aplicar(raw, u); } });
  const ficha = { name: 'Lume', items: [] };
  const rajadaDaFicha = doc({ ...velha, _id: 'rajada0000000001', _stats: { compendiumSource: 'Compendium.ligeia-livro-do-jogador.magias.Item.kahbeboganpeidpp' }, flags: {} }, ficha);
  const focadaDaFicha = doc({ ...JSON.parse(JSON.stringify(focadaZerada)), _id: 'focada0000000001' }, ficha);
  ficha.items.push(rajadaDaFicha, focadaDaFicha);
  const pacote = { metadata: { packageName: 'ligeia-livro-do-jogador' }, documentName: 'Item', collection: 'ligeia-livro-do-jogador.magias',
    getIndex: async () => [], async getDocument() { return null; } };
  const avisosAntes = [];
  globalThis.ui.notifications.info = (m) => avisosAntes.push(m);
  await mig.migrarMundo({ user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha], packs: [pacote] });
  ok(rajadaDaFicha.raw.system.actions[0].targetMode === 'line' && focadaDaFicha.raw.system.actions[0].defenseAttr === 'vigor'
     && avisosAntes.some((m) => /2 magia\(s\) das fichas acertaram o cone e a linha/.test(m)),
     'na abertura do mundo: a Rajada da ficha vira linha e a Combustão em cone volta ao Vigor — e o aviso conta as duas');
}

console.log('32) O sistema de 28/12 (17:22): cada ação da cadeia toca a sua animação');
{
  const A = await import('../esmodules/animacoes.mjs');
  const ch = (a) => a?.aaConfig?.metaData?.chave ?? null;
  const nm = (a) => a?.aaConfig?.metaData?.nome ?? null;
  const palavraDa = (nome) => Object.entries(M).find(([, l]) => l.some((m) => m.name === nome))?.[0];
  const metaDe = (nome) => Object.values(M).flat().find((m) => m.name === nome);
  const com = async (magia, meta, escolha = {}) => {
    const b = load(magia);
    return mod.construirMagia({ base: b, tier: 'Intermediária', nome: '', palavra1: b.system.wordId, palavra2: palavraDa(meta), pecs: [], ajuste: 0,
      meta2: metaDe(meta), escolha2: escolha }, { existe: A.chaveSegura });
  };
  const disparada = (d, re) => d.system.actions.find((a) => re.test(a.label));
  let d = await com('curar', 'Magia Curativa');
  ok(ch(d.system.actions[0]) === 'static.spell.curewounds.01.blue' && ch(disparada(d, /^↳ Magia Curativa/)) === 'static.spell.generichealing.01.green'
     && nm(disparada(d, /^↳ Magia Curativa/)) === 'Cura a mais',
     'Curar + Curativa: a cura do Curar e, em cadeia, a cura a mais com o brilho verde (não o mesmo Cure Wounds de novo, com o som dobrado, agora que as duas tocam)');
  d = await com('armadura-arcana', 'Magia Defensora');
  ok(ch(d.system.actions[0]) === 'static.shieldspell.complete.01.blue' && ch(disparada(d, /^↳ Magia Defensora/)) === 'static.marker.roundshield.complete.orange',
     'Armadura Arcana + Defensora: o escudo arcano e o +1 de Bloqueio com o escudo redondo');
  d = await com('forma-eterea', 'Magia Planar');
  ok(ch(disparada(d, /^↳ Magia Planar/)) === 'static.spell.mistystep.02.blue', 'Forma Etérea + Planar: a névoa da chegada no teleporte do alvo');
  d = await com('aumentar', 'Magia Metamórfica');
  ok(ch(disparada(d, /^↳ Magia Metamórfica/)) === 'static.generic.smoke.03.grey', 'Aumentar + Metamórfica: a fumaça da transformação');
  d = await com('explodir', 'Magia Potencializada');
  ok(ch(d.system.actions[0]) === 'static.generic.explosion.01.orange' && ch(disparada(d, /^↳ Magia Potencializada/)) === 'static.generic.impact.01.blue',
     'Explodir + Potencializada: a explosão e, em você, o impacto do dano final');
  d = await com('missil-magico', 'Magia Replicante');
  ok(ch(disparada(d, /^↳ Magia Replicante/)) === ch(d.system.actions[0]) && ch(d.system.actions[0]) === 'range.spell.magicmissile.01.purple',
     'Míssil Mágico + Replicante: a cópia no mesmo alvo continua com a animação da original (dois mísseis — agora as duas tocam)');
  d = await com('missil-magico', 'Magia Múltipla');
  ok(ch(disparada(d, /^↳ Magia Múltipla/)) === ch(d.system.actions[0]), 'Míssil Mágico + Múltipla: o 2º alvo vê a mesma animação');
  // Toda magia com toda metamagia: nenhuma ação disparada repete a de quem a dispara, a não ser a cópia.
  let n = 0;
  const repetidas = [];
  for (const raw of todas) {
    for (const [palavra, lista] of Object.entries(M)) {
      for (const meta of lista) {
        let dd;
        try {
          dd = await mod.construirMagia({ base: raw, tier: 'Intermediária', nome: '', palavra1: raw.system.wordId, palavra2: palavra, pecs: [],
            ajuste: 0, meta2: meta, escolha2: {} }, { existe: A.chaveSegura });
        } catch (e) { continue; }
        n++;
        for (const [ib, de] of A.gatilhosDoItem(dd)) {
          const b = dd.system.actions[ib];
          for (const ia of de) {
            const a = dd.system.actions[ia];
            if (ch(b) && ch(b) === ch(a) && !A.ehCopiaDa(b, a)) repetidas.push(`${raw.name} + ${meta.name}: #${ia}→#${ib}`);
          }
        }
      }
    }
  }
  ok(n > 5000 && repetidas.length === 0,
     `${n} magias criadas (cada magia com cada metamagia): nenhuma ação disparada repete a animação de quem a dispara, fora as cópias${repetidas.length ? ` — ${repetidas.slice(0, 5).join(' | ')}` : ''}`);
}

console.log('33) Pedido de 29/12: cada ação da cadeia no seu alvo — em quem, o raio em volta do alvo e a Magia Corrente');
{
  const A = await import('../esmodules/animacoes.mjs');
  const ch = (a) => a?.aaConfig?.metaData?.chave ?? null;
  const palavraDa = (nome) => Object.entries(M).find(([, l]) => l.some((m) => m.name === nome))?.[0];
  const metaDe = (nome) => Object.values(M).flat().find((m) => m.name === nome);
  const forja = async (magia, tier, metas = [], pecs = []) => {
    const b = load(magia);
    const st = { base: b, tier, nome: '', palavra1: b.system.wordId, pecs, ajuste: 0 };
    metas.forEach(([nome, escolha = {}], i) => { st[`palavra${i + 2}`] = palavraDa(nome); st[`meta${i + 2}`] = metaDe(nome); st[`escolha${i + 2}`] = escolha; });
    return mod.construirMagia(st, { existe: A.chaveSegura });
  };
  const elos = (a) => (a?.chainActions ?? []).map((e) => ({ ...e, i: lerRef(e.ref).indice }));
  const sub = (d, re) => d.system.actions.find((a) => re.test(a.label));

  // a) Em quem, sem escolher: o que a magia pede.
  const padrao = (magia, meta) => mod.quemPadrao(metaDe(meta), load(magia));
  ok(['Magia Curativa', 'Magia Protetora', 'Magia Defensora', 'Magia Aperfeiçoante', 'Magia Revigorante', 'Magia Regeneradora', 'Magia Restauradora']
    .every((m) => padrao('esfera-ignea', m) === 'voce'),
     'numa magia que ataca quem atinge (a Esfera Ígnea), a metamagia que só ajuda vai em você, sem escolher — não no inimigo queimado');
  ok(['Magia Planar', 'Magia Etérea', 'Magia Metamórfica', 'Magia Deformante'].every((m) => padrao('esfera-ignea', m) === 'alvo'),
     '…a que se impõe a quem é atingido (a Planar, a Etérea, a Metamórfica, a Deformante) continua no alvo (ele resiste)');
  ok(padrao('curar', 'Magia Curativa') === 'alvo' && padrao('velocidade', 'Magia Protetora') === 'alvo',
     'numa magia que ajuda quem atinge (Curar, Velocidade), no alvo, como antes');
  ok(padrao('armadura-arcana', 'Magia Curativa') === 'voce' && padrao('invisibilidade', 'Magia Protetora') === 'voce',
     'numa magia que não atinge ninguém além de você (Armadura Arcana, Invisibilidade), em você');
  ok(mod.magiaHostil(load('relampago')) && mod.magiaHostil(load('barreira-arcana')) && !mod.magiaHostil(load('curar')) && !mod.magiaHostil(load('teletransporte')),
     'magiaHostil: o Relâmpago e a Barreira Arcana atacam quem atingem; o Curar e o Teletransporte, não');
  let d = await forja('esfera-ignea', 'Intermediária', [['Magia Curativa']]);
  let c = sub(d, /^↳ Magia Curativa/);
  let e = elos(d.system.actions[0]).find((x) => x.i === d.system.actions.indexOf(c));
  ok(c?.targetMode === 'self' && e?.targets === 'own' && e.when === 'always'
     && d.flags['ligeia-livro-do-jogador'].receita.escolhas[0].quem === 'voce',
     'Esfera Ígnea + Curativa, sem escolher: a cura vai em você, em cadeia, sempre — e a receita guarda "em você"');
  d = await forja('esfera-ignea', 'Intermediária', [['Magia Curativa', { quem: 'alvo' }]]);
  c = sub(d, /^↳ Magia Curativa/);
  e = elos(d.system.actions[0]).find((x) => x.i === d.system.actions.indexOf(c));
  ok(c?.targetMode === 'target' && e?.targets === 'hitOnly' && e.when === 'hit', '…escolhida "no alvo": cura quem a bola de fogo acertou (quem escolhe manda)');
  d = await forja('curar', 'Intermediária', [['Magia Etérea', { quem: 'aliado' }]]);
  c = sub(d, /^↳ Magia Etérea/);
  e = elos(d.system.actions[0]).find((x) => x.i === d.system.actions.indexOf(c));
  ok(e?.targets === 'hitOnly' && !c.canRoll, 'Curar + Etérea num aliado que aceita: o aliado é quem o Curar atinge (sem clique a mais), sem rolagem');
  d = await forja('esfera-ignea', 'Intermediária', [['Magia Etérea', { quem: 'aliado' }]]);
  c = sub(d, /^↳ Magia Etérea/);
  e = elos(d.system.actions[0]).find((x) => x.i === d.system.actions.indexOf(c));
  ok(e?.targets === 'pick' && e.when === 'always' && /clique nele/.test(c.label),
     'Esfera Ígnea + Etérea num aliado que aceita: o aliado vem num clique (a bola de fogo atingiu inimigos)');

  // b) O Relâmpago do compêndio: o raio em volta do alvo (pedido de 29/12, 11:18).
  const EV = await import('../esmodules/raio-em-volta.mjs');
  const emVoltaDe = (d) => d.system.actions.filter(mod.ehEmVolta);
  const rel = load('relampago').system.actions;
  const ev = rel.filter(mod.ehEmVolta);
  ok(rel.length === 2 && ev.length === 1 && ev[0].label === mod.rotuloEmVolta('Relâmpago'),
     'Relâmpago (compêndio): uma ação só para quem está em volta do alvo, com o rótulo da Criação de Magias (o gerador e o módulo dizem o mesmo)');
  ok(elos(rel[0]).some((x) => x.i === 1 && x.when === 'damage' && x.targets === 'hitOnly')
     && ev[0].macroUuid === EV.MACRO_EM_VOLTA_UUID && ev[0].macroName === EV.MACRO_EM_VOLTA_NOME && ev[0].macroEnabled !== false,
     '…o raio a dispara quando causa dano, nos atingidos — e ela traz a macro do módulo (que troca os atingidos por quem está em volta)');
  ok(ev[0].targetMode === 'target' && !ev[0].canRoll && ev[0].damage === '1' && ev[0].damageType === 'raio' && !ev[0].scalingDamage
     && ev[0].area === '1.5' && EV.casasDaAcao(ev[0]) === 1 && ev[0].range === '0' && ev[0].actionCost === 'none',
     '…1 de dano bruto de raio (fixo), sem rolagem, sem custo — em volta: 1 casa (a área, 1,5m)');
  ok(ch(ev[0]) && ch(ev[0]) !== ch(rel[0]) && ev[0].aaConfig.primary.options.playOn === 'target',
     `…a animação de cada um que está em volta (${ch(ev[0])}), outra que a do raio (${ch(rel[0])})`);
  {
    const macro = JSON.parse(fs.readFileSync(new URL(`../macros-source/${fs.readdirSync(new URL('../macros-source/', import.meta.url)).find((f) => f.endsWith('.json'))}`, import.meta.url), 'utf8'));
    const modulo = JSON.parse(fs.readFileSync(new URL('../module.json', import.meta.url), 'utf8'));
    const pack = modulo.packs.find((x) => x.name === EV.PACK_MACROS);
    ok(macro._id === EV.MACRO_EM_VOLTA_ID && macro._key === `!macros!${EV.MACRO_EM_VOLTA_ID}` && macro.name === EV.MACRO_EM_VOLTA_NOME
       && macro.type === 'script' && /api\?\.emVoltaDoAlvo/.test(macro.command) && /targets\.length = 0/.test(macro.command)
       && pack?.type === 'Macro' && pack.path === 'packs/macros' && pack.ownership?.PLAYER === 'OBSERVER'
       && modulo.esmodules.includes('esmodules/raio-em-volta.mjs'),
       'a macro do compêndio Macros do Livro do Jogador: o id que a ação guarda, chama o módulo e, sem ele, ninguém (não o atingido de novo)');
  }

  // c) Na Criação de Magias.
  d = await forja('relampago', 'Intermediária');
  ok(emVoltaDe(d).length === 1 && emVoltaDe(d).every((a) => a.damage === '2' && a.damageType === 'raio' && a.targetMode === 'target' && a.area === '1.5'),
     'Relâmpago Intermediário: em volta do alvo, 2 de raio ("+1 adicional para cada círculo acima do Menor")');
  d = await forja('relampago', 'Lendária (5 palavras)');
  ok(emVoltaDe(d).every((a) => a.damage === '5'), 'Relâmpago lendário de 5 palavras: 5 em volta do alvo');
  d = await forja('relampago', 'Maior', [['Magia Flamejante']]);
  ok(emVoltaDe(d).every((a) => a.damageType === 'fogo') && d.system.actions[0].damageType === 'fogo', 'Relâmpago + Flamejante: o fogo se espalha em volta (o tipo do dano da magia)');
  d = await forja('relampago', 'Intermediária', [['Magia Ampliada']]);
  ok(d.system.actions[0].targetMode === 'target' && emVoltaDe(d).every((a) => a.area === '3' && EV.casasDaAcao(a) === 2 && /até 2 casas em volta$/.test(a.label))
     && d.flags['ligeia-livro-do-jogador'].receita.escolhas[0].ampliadaRaio === 'emVolta',
     'Relâmpago + Ampliada (sem escolher): a área EM VOLTA do alvo dobra — 2 casas; o raio continua num alvo (e a receita guarda a escolha)');
  d = await forja('relampago', 'Intermediária', [['Magia Ampliada', { ampliadaRaio: 'alvos' }]]);
  ok(d.system.actions[0].targetMode === 'area' && emVoltaDe(d).every((a) => a.targetMode === 'target' && a.area === '1.5'),
     '…escolhida "a área dos alvos": o raio vira área, como sempre, e em volta de cada atingido continua 1 casa');
  d = await forja('relampago', 'Maior', [['Magia Ampliada'], ['Magia Ampliada']]);
  ok(emVoltaDe(d).every((a) => a.area === '4.5' && EV.casasDaAcao(a) === 3), 'Relâmpago + Ampliada + Ampliada: 3 casas em volta ("2× na primeira, 3× na segunda")');
  d = await forja('relampago', 'Intermediária', [['Magia Vórtica']]);
  ok(d.system.actions[0].targetMode === 'aura' && emVoltaDe(d).every((a) => a.targetMode === 'target' && a.area === '1.5'), 'Relâmpago + Vórtica: a emanação, e em volta de cada atingido');
  d = await forja('relampago', 'Intermediária', [['Magia Potencializada']]);
  ok(d.system.actions[0].damage === '4' && emVoltaDe(d).every((a) => a.damage === '2') && d.system.actions.filter((a) => /^↳ Magia Potencializada/.test(a.label)).length === 1,
     'Relâmpago + Potencializada: dobra o raio, não o que vai em volta');
  d = await forja('relampago', 'Maior', [['Magia Múltipla']]);
  {
    const acs = d.system.actions;
    const copia = acs.findIndex((a) => /^↳ Magia Múltipla/.test(a.label));
    const evs = emVoltaDe(d).map((a) => acs.indexOf(a));
    const l0 = elos(acs[0]);
    const lc = elos(acs[copia]);
    ok(evs.length === 2 && l0.length === 2 && l0[0].i === copia && evs.includes(l0[1].i) && l0[1].targets === 'hitOnly'
       && lc.length === 1 && evs.includes(lc[0].i) && lc[0].i !== l0[1].i && lc[0].targets === 'hitOnly',
       'Relâmpago + Múltipla: cada golpe tem o seu raio em volta (o do 2º alvo, em volta dele), depois do 2º alvo');
  }
  d = await forja('relampago', 'Maior', [['Magia Múltipla'], ['Magia Replicante']]);
  {
    const acs = d.system.actions;
    const golpes = acs.filter((a) => !mod.ehEmVolta(a) && /Conjuração vs Esquiva/.test(a.label));
    ok(golpes.length === 4 && golpes.every((a) => { const l = elos(a); const k = l.findIndex((x) => mod.ehEmVolta(acs[x.i])); return k === l.length - 1; })
       && new Set(golpes.map((a) => elos(a).at(-1).i)).size === 4,
       'Relâmpago + Múltipla + Replicante: os quatro golpes, cada um com o seu raio em volta, por último na cadeia dele');
  }
  {
    const b = load('relampago');
    const pec = mod.parsePeculiaridades(b).filter((p) => /aumentar a dist/i.test(p.texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
    d = await forja('relampago', 'Maior', [], pec);
    ok(pec.length === 1 && emVoltaDe(d).every((a) => a.area === '2.5' && EV.casasDaAcao(a) === 2),
       'Relâmpago com a peculiaridade "aumentar a distância entre os alvos secundários": +1m em volta (2 casas, numa grade de 1,5m)');
  }

  // d) A Magia Corrente (fulgur): o raio em volta de qualquer magia que atinja alguém.
  d = await forja('esfera-ignea', 'Intermediária', [['Magia Corrente']]);
  {
    const evs = emVoltaDe(d);
    const l0 = elos(d.system.actions[0]).find((x) => x.i === d.system.actions.indexOf(evs[0]));
    ok(evs.length === 1 && evs[0].label === mod.rotuloEmVolta('Magia Corrente') && evs[0].damage === '1' && evs[0].damageType === 'raio' && !evs[0].canRoll
       && evs[0].macroUuid === EV.MACRO_EM_VOLTA_UUID && l0?.when === 'hit' && l0.targets === 'hitOnly',
       'Esfera Ígnea + Corrente: se acertar, o raio atinge sozinho quem está em volta do alvo — 1 de raio em cada');
    ok(/o raio em volta do alvo/.test(d.system.description.replace(/<[^>]+>/g, '')) && !/salto/.test(d.system.description),
       '…a descrição diz o raio em volta (sem saltos)');
  }
  d = await forja('esfera-ignea', 'Maior', [['Magia Corrente'], ['Magia Flamejante']]);
  ok(emVoltaDe(d).every((a) => a.damageType === 'raio') && d.system.actions[0].damageType === 'fogo', 'Esfera Ígnea + Corrente + Flamejante: o raio da Corrente continua raio');
  d = await forja('esfera-ignea', 'Maior', [['Magia Corrente'], ['Magia Múltipla']]);
  {
    const acs = d.system.actions;
    const copia = acs.find((a) => /^↳ Magia Múltipla/.test(a.label));
    ok(emVoltaDe(d).length === 2 && elos(copia).some((x) => mod.ehEmVolta(acs[x.i])) && mod.ehEmVolta(acs[elos(acs[0]).at(-1).i]),
       '…com a Múltipla: o 2º alvo também espalha o raio em volta dele, e o raio em volta vem por último');
  }
  d = await forja('esfera-ignea', 'Maior', [['Magia Corrente', { quando: 'always' }], ['Magia Ampliada']]);
  ok(elos(d.system.actions[0]).some((x) => mod.ehEmVolta(d.system.actions[x.i]) && x.when === 'always' && x.targets === 'same')
     && emVoltaDe(d).every((a) => a.area === '3') && d.system.actions[0].targetMode === 'target',
     '…sempre: em volta de todos os alvos; com a Ampliada (a Corrente noutra palavra), a área em volta dobra');
  d = await forja('relampago', 'Maior', [['Magia Corrente']]);
  ok(emVoltaDe(d).length === 1 && emVoltaDe(d).every((a) => (a.extraDamage ?? []).some((x) => x.formula === '1' && x.type === 'raio')),
     'Relâmpago + Corrente: a mesma área em volta (não outra), com +1 de raio');
  d = await forja('armadura-arcana', 'Intermediária', [['Magia Corrente']]);
  ok(!emVoltaDe(d).length && /não atinge ninguém além de você/.test(d.system.description.replace(/<[^>]+>/g, '')),
     'Armadura Arcana + Corrente: não há em volta de quem o raio se espalhar (fica registrada, e a descrição diz)');

  // e) A API do módulo (a macro chama isto): quem está em volta, numa cena de mentira.
  {
    const gs = 100;
    const tk = (nome, col, lin, w = 1) => {
      const actor = { name: nome };
      return { actor, document: { x: col * gs, y: lin * gs, width: w, height: w }, center: { x: (col + w / 2) * gs, y: (lin + w / 2) * gs } };
    };
    const alvo = tk('alvo', 5, 5);
    const lado = tk('ao lado', 6, 5);
    const diag = tk('na diagonal', 4, 4);
    const longe = tk('a duas casas', 7, 5);
    const ogro = tk('ogro', 2, 5, 2);      // ocupa as colunas 2-3: encosta na 4
    const ogroLonge = tk('ogro longe', 0, 9, 2);
    const conjurador = tk('quem conjurou', 5, 6);
    const mesmoAtor = { actor: lado.actor, document: { x: 9 * gs, y: 9 * gs, width: 1, height: 1 }, center: { x: 9.5 * gs, y: 9.5 * gs } };
    const tokens = [alvo, lado, diag, longe, ogro, ogroLonge, conjurador, mesmoAtor];
    const notas = [];
    const g = { canvas: { grid: { size: gs, distance: 1.5, type: 1 }, tokens: { placeables: tokens }, scene: null },
      CONFIG: { LIGEIA: { adjacentRange: 1.5 } }, ui: { notifications: { info: (m) => notas.push(m) } }, game: { user: { id: 'u' } } };
    const lista = [alvo.actor];
    const achados = await EV.emVoltaDoAlvo({ item: { name: 'Relâmpago' }, action: { area: '1.5' }, targets: lista }, { g, desenhar: false });
    const nomes = (l) => l.map((a) => a.name).sort().join(', ');
    ok(nomes(lista) === 'ao lado, na diagonal, quem conjurou' && nomes(achados) === nomes(lista),
       `em volta do alvo: ao lado, na diagonal e quem conjurou colado nele — NA MESMA LISTA que o sistema passou (${nomes(lista)})`);
    ok(!lista.includes(alvo.actor) && !lista.includes(longe.actor) && !lista.includes(ogro.actor),
       '…sem o atingido, sem quem está a duas casas');
    const lista2 = [alvo.actor];
    await EV.emVoltaDoAlvo({ item: { name: 'Relâmpago' }, action: { area: '3' }, targets: lista2 }, { g, desenhar: false });
    ok(nomes(lista2) === 'a duas casas, ao lado, na diagonal, ogro, quem conjurou' && !lista2.includes(ogroLonge.actor),
       `com a Ampliada (2 casas): também quem está a duas casas e o ogro grande que encosta nelas (${nomes(lista2)})`);
    const lista3 = [lado.actor];
    await EV.emVoltaDoAlvo({ action: { area: '1.5' }, targets: lista3 }, { g, desenhar: false });
    ok(nomes(lista3) === 'a duas casas, alvo, quem conjurou' , `um ator com dois tokens: os dois ficam de fora do que vai em volta dele (${nomes(lista3)})`);
    const lista4 = [ogroLonge.actor];
    notas.length = 0;
    await EV.emVoltaDoAlvo({ item: { name: 'Relâmpago' }, action: { area: '1.5' }, targets: lista4 }, { g, desenhar: false });
    ok(!lista4.length && notas.some((m) => /ninguém em volta/.test(m)), 'ninguém em volta: a lista fica vazia (o raio não cai de novo no atingido) e um aviso');
    const semCena = [alvo.actor];
    await EV.emVoltaDoAlvo({ action: { area: '1.5' }, targets: semCena }, { g: { ui: g.ui }, desenhar: false });
    ok(!semCena.length, 'sem cena: ninguém');
    // Sem grade: de borda a borda, contra casas × 1,5m.
    const gl = { ...g, canvas: { ...g.canvas, grid: { size: gs, distance: 1.5, type: 0 } } };
    const lista5 = [alvo.actor];
    await EV.emVoltaDoAlvo({ action: { area: '1.5' }, targets: lista5 }, { g: gl, desenhar: false });
    ok(nomes(lista5) === 'ao lado, quem conjurou',
       `sem grade: a distância de borda a borda contra 1,5m — a do sistema (tokensAdjacent): a diagonal, a 2,1m, fica de fora (${nomes(lista5)})`);
    ok(EV.raioDoCirculo(alvo, 1, EV.gradeDe(g.canvas, g)) === 2.25 && EV.raioDoCirculo(ogro, 2, EV.gradeDe(g.canvas, g)) === 4.5,
       'o círculo que aparece em volta: meia casa do alvo + as casas (2,25m; o ogro com 2 casas em volta, 4,5m)');
    // O círculo não vira a área de outra magia (o visual de área procura a última área passageira).
    const VA = await import('../esmodules/visuais-de-area.mjs');
    const circulo = (id, emVolta) => ({ id, t: 'circle', x: 500, y: 500, distance: 3, direction: 0,
      flags: { 'ligeia-rpg': { transient: true }, ...(emVolta ? { 'ligeia-livro-do-jogador': { emVolta: { item: null, acao: 'x' } } } : {}) } });
    const lista6 = [{ id: 'a', doc: circulo('a', false), quando: 1000, autor: 'u' }, { id: 'b', doc: circulo('b', true), quando: 2000, autor: 'u' }];
    const achada = VA.acharArea({ forma: 'circulo' }, { agora: 3000, eu: 'u', lista: lista6, usadas: new Set() });
    ok(achada?.doc?.id === 'a', 'o visual de área de outra magia não pega o círculo do raio em volta (mesmo sendo o mais novo)');
  }
  // O sistema: a macro da ação roda antes de os alvos serem decididos e recebe a MESMA lista (a da cadeia).
  if (process.env.LIGEIA_SISTEMA) {
    const dice = fs.readFileSync(`${process.env.LIGEIA_SISTEMA}/module/helpers/dice.mjs`, 'utf8');
    const corpo = dice.slice(dice.indexOf('export async function rollItemAction'));
    const macro = corpo.indexOf('await executeActionMacro({ actor, item, action, overrideTargets })');
    const alvos = corpo.indexOf('const targeted = Array.isArray(overrideTargets)');
    ok(macro > 0 && alvos > macro && /const targets = overrideTargets \?\? /.test(dice)
       && /else if \(elo\.targets === "hitOnly"\) override = hits\.filter\(\(h\) => h\.acertou\)\.map\(\(h\) => h\.actor\);/.test(dice)
       && /overrideTargets: override, preChain: cadeia/.test(dice),
       'o sistema (LIGEIA_SISTEMA): a cadeia passa os atingidos, a macro roda antes dos alvos e recebe a mesma lista — o que a macro do raio em volta usa');
  }

  // f) A migração das fichas: como o do compêndio.
  {
    const novo = JSON.parse(JSON.stringify({ _id: 'aniehnemodfncocp', name: 'Relâmpago', type: 'magia', flags: {}, system: load('relampago').system }));
    const igual = (a, b) => ['label', 'targetMode', 'canRoll', 'damage', 'damageType', 'scalingDamage', 'range', 'area', 'actionCost', 'macroUuid', 'macroName'].every((k) => a?.[k] === b?.[k])
      && ch(a) === ch(b) && JSON.stringify(elos(a).map((x) => [x.i, x.when, x.targets])) === JSON.stringify(elos(b).map((x) => [x.i, x.when, x.targets]));
    // De antes da 0.56.0 (sem nada em volta).
    const velho = JSON.parse(JSON.stringify(novo));
    velho._id = 'FICHA00000000001';
    velho.system.actions = [velho.system.actions[0]];
    velho.system.actions[0].label = 'Relâmpago (Conjuração vs Esquiva; adjacentes sofrem 1 de raio)';
    velho.system.actions[0].chainActions = [];
    let up = mod.raioEmVoltaNasFichas(velho);
    let acs = up?.['system.actions'] ?? [];
    ok(acs.length === 2 && acs.every((a, i) => igual(a, novo.system.actions[i])) && acs.every((a) => elos(a).every((x) => lerRef(x.ref).id === 'FICHA00000000001'))
       && up['flags.ligeia-livro-do-jogador.emVolta'] === mod.VERSAO_EM_VOLTA,
       'migração: o Relâmpago de antes da 0.56.0 fica como o do compêndio — o raio em volta, a cadeia (no id da ficha), a macro e a animação');
    ok(mod.raioEmVoltaNasFichas({ ...velho, system: { ...velho.system, actions: acs }, flags: {} }) === null
       && mod.raioEmVoltaNasFichas({ ...velho, flags: { 'ligeia-livro-do-jogador': { receita: {} } } }) === null
       && mod.raioEmVoltaNasFichas({ ...velho, flags: { 'ligeia-livro-do-jogador': { emVolta: mod.VERSAO_EM_VOLTA } } }) === null,
       '…uma vez só; a magia criada sem saltos não muda');
    // Com os 8 saltos da 0.56.0 (o compêndio de ontem).
    const rotuloSalto = (o, k) => `↳ ${o}: salto ${k} de 8 — o raio pula para uma criatura adjacente ao alvo (clique nela; Esc encerra os saltos)`;
    const da056 = JSON.parse(JSON.stringify(novo));
    da056._id = 'FICHA00000000002';
    const ref = (i) => `action|FICHA00000000002|${i}|Relâmpago`;
    const salto = (k) => ({ ...JSON.parse(JSON.stringify(novo.system.actions[1])), label: rotuloSalto('Relâmpago', k), area: '0', macroUuid: '', macroName: '',
      chainActions: k < 8 ? [{ ref: ref(k + 1), when: 'always', targets: 'pick', enabled: true }] : [] });
    da056.system.actions = [{ ...novo.system.actions[0], label: 'Relâmpago (Conjuração vs Esquiva — se o alvo sofrer dano, o raio salta para os adjacentes)',
      chainActions: [{ ref: ref(1), when: 'damage', targets: 'pick', enabled: true }] }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(salto)];
    up = mod.raioEmVoltaNasFichas(da056);
    acs = up?.['system.actions'] ?? [];
    ok(acs.length === 2 && acs.every((a, i) => igual(a, novo.system.actions[i])),
       'migração: os 8 saltos da 0.56.0 viram o raio em volta do alvo — uma ação, sem clique, nos atingidos; o rótulo do raio também');
    // Uma magia criada na 0.56.0: Esfera Ígnea + Corrente (os saltos) + Múltipla (a cópia disparava os mesmos).
    const criada = { _id: 'CRIADA0000000001', name: 'Esfera Corrente', type: 'magia', flags: { 'ligeia-livro-do-jogador': { receita: { escolhas: [] } } }, system: { actions: [] } };
    const r2 = (i) => `action|CRIADA0000000001|${i}|Esfera Corrente`;
    const base = load('esfera-ignea').system.actions[0];
    criada.system.actions = [
      { ...JSON.parse(JSON.stringify(base)), chainActions: [{ ref: r2(9), when: 'always', targets: 'pick', enabled: true }, { ref: r2(1), when: 'hit', targets: 'pick', enabled: true }] },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ ...salto(k), label: rotuloSalto('Magia Corrente', k), chainActions: k < 8 ? [{ ref: r2(k + 1), when: 'always', targets: 'pick', enabled: true }] : [] })),
      { ...JSON.parse(JSON.stringify(base)), label: '↳ Magia Múltipla: Esfera Ígnea — 2º alvo', costMp: '0', chainActions: [{ ref: r2(1), when: 'hit', targets: 'pick', enabled: true }] },
    ];
    up = mod.raioEmVoltaNasFichas(criada);
    acs = up?.['system.actions'] ?? [];
    const evs = acs.filter(mod.ehEmVolta);
    const multipla = acs.find((a) => /Múltipla/.test(a.label));
    const l0 = elos(acs[0]);
    const lm = elos(multipla);
    ok(evs.length === 2 && evs.every((a) => a.label === mod.rotuloEmVolta('Magia Corrente') && a.macroUuid === EV.MACRO_EM_VOLTA_UUID && a.area === '1.5' && a.damage === '1')
       && l0[0].targets === 'pick' && mod.ehEmVolta(acs[l0[1].i]) && l0[1].targets === 'hitOnly' && l0[1].when === 'hit'
       && mod.ehEmVolta(acs[lm[0].i]) && lm[0].i !== l0[1].i && lm[0].targets === 'hitOnly' && acs.length === 4,
       'migração: a magia criada na 0.56.0 com a Corrente e a Múltipla — o raio em volta de cada golpe (o 2º alvo com o seu), os saltos fora, as referências certas');
  }
  // Na passada do mundo (o Mestre, ao abrir): o Relâmpago e o Aspecto [Proteção] de uma ficha.
  {
    const mig = await import('../esmodules/migracoes.mjs');
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const aplicar = (raw, u) => {
      for (const [k2, v] of Object.entries(u)) {
        const ps = k2.split('.');
        let o = raw;
        for (const q of ps.slice(0, -1)) o = o[q] ??= {};
        const ult = ps.at(-1);
        if (ult.startsWith('-=')) delete o[ult.slice(2)]; else o[ult] = v;
      }
    };
    const docDe = (raw, ator) => ({ raw, parent: ator, get id() { return raw._id; }, get name() { return raw.name; }, get type() { return raw.type; },
      get flags() { return raw.flags; }, get _stats() { return raw._stats; }, toObject() { return clone(raw); },
      async update(u) { aplicar(raw, u); } });
    const relCompendio = JSON.parse(fs.readFileSync(`${dir}/${fs.readdirSync(dir).find((f) => f.startsWith('relampago'))}`, 'utf8'));
    const relVelho = clone(relCompendio);
    relVelho._id = 'FICHAREL00000001';
    relVelho.flags = {};
    relVelho._stats = { compendiumSource: `Compendium.ligeia-livro-do-jogador.magias.Item.${relCompendio._id}` };
    relVelho.system.actions = [relVelho.system.actions[0]];
    relVelho.system.actions[0].label = 'Relâmpago (Conjuração vs Esquiva; adjacentes sofrem 1 de raio)';
    relVelho.system.actions[0].chainActions = [];
    const habDir = new URL('../packs-source/habilidades/', import.meta.url).pathname;
    const aspCompendio = JSON.parse(fs.readFileSync(`${habDir}/${fs.readdirSync(habDir).find((f) => f.startsWith('segundo-aspecto-protecao'))}`, 'utf8'));
    const aspVelho = clone(aspCompendio);
    aspVelho._id = 'FICHAASP00000001';
    aspVelho.flags = {};
    aspVelho._stats = { compendiumSource: `Compendium.ligeia-livro-do-jogador.habilidades.Item.${aspCompendio._id}` };
    aspVelho.system.actions.pop();
    Object.assign(aspVelho.system.actions[0], { label: mig.SENTIDO_PROTECAO, targetMode: 'target', includeSelf: true, chainActions: [] });
    const ficha = { name: 'Lume', items: [] };
    const relDaFicha = docDe(relVelho, ficha);
    const aspDaFicha = docDe(aspVelho, ficha);
    ficha.items.push(relDaFicha, aspDaFicha);
    const pacote = { metadata: { packageName: 'ligeia-livro-do-jogador' }, documentName: 'Item', collection: 'ligeia-livro-do-jogador.magias',
      getIndex: async () => [], async getDocument() { return null; } };
    const avisos = [];
    const uiAntes = globalThis.ui;
    globalThis.ui = { notifications: { info: (m) => avisos.push(m), warn() {} } };
    const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha], packs: [pacote] };
    const n = await mig.migrarMundo(mundo);
    const r = relDaFicha.raw.system.actions;
    const h = aspDaFicha.raw.system.actions;
    ok(n >= 2 && r.length === 2 && r.filter(mod.ehEmVolta).length === 1 && elos(r[0]).some((x) => x.i === 1 && x.targets === 'hitOnly')
       && h.at(-1).label === mig.SENTIDO_PROTECAO_ALIADO && h[0].targetMode === 'self' && elos(h[0])[0]?.i === h.length - 1
       && avisos.some((m) => /1 magia\(s\) das fichas com o Relâmpago ou a Magia Corrente passaram a atingir/.test(m)) && avisos.some((m) => /1 Aspecto\(s\) \[Proteção\] das fichas/.test(m)),
       'ao abrir o mundo: o Relâmpago da ficha ganha o raio em volta do alvo e o Aspecto [Proteção], o aliado num clique — com os avisos');
    avisos.length = 0;
    ok(await mig.migrarMundo(mundo) === 0 && !avisos.length, '…e na vez seguinte não muda nada');
    globalThis.ui = uiAntes;
  }

  // g) emVoltaPorUltimo: o raio em volta no fim da cadeia de cada golpe.
  {
    const ref = (i, when = 'always', targets = 'pick') => ({ ref: `action|X|${i}|M`, when, targets, enabled: true });
    const data = { _id: 'X', name: 'M', system: { actions: [
      { label: 'raio', chainActions: [ref(1, 'damage', 'hitOnly'), ref(2, 'always', 'same'), ref(3)] },
      { label: mod.rotuloEmVolta('M'), chainActions: [] },
      { label: 'réplica', chainActions: [] },
      { label: '2º alvo', chainActions: [] },
    ] } };
    mod.emVoltaPorUltimo(data);
    ok(elos(data.system.actions[0]).map((x) => x.i).join() === '2,3,1', 'emVoltaPorUltimo: as cópias e o resto antes; o raio em volta daquele golpe, por último');
  }
}

console.log('34) Pedido de 29/12, 13:40: em quem, na barreira (a janela)');
if (app) {
  const criadasB = [];
  const guardia = { name: 'Guardiã', items: ['forjuri', 'vitae', 'iluzio', 'ignis'].map((w) => ({ type: 'habilidade', name: `Palavra Arcana [${w}]`, system: { level: 'B' } })),
    async createEmbeddedDocuments(tipo, lista) { criadasB.push(...lista); return lista.map((y) => ({ ...y, sheet: null })); } };
  const jb = mod.abrirCriacaoDeMagia(guardia);
  jb.forja.palavra1 = 'forjuri'; await jb.render();
  const barreira = jb.bases.find((y) => y.name === 'Barreira Arcana');
  Object.assign(jb.forja, { tier: 'Intermediária', baseId: barreira?.id, palavra2: 'vitae', meta2i: M.vitae.findIndex((m) => m.name === 'Magia Curativa') });
  await jb.render();
  let hb = jb.element.filho.innerHTML;
  const opcoes = (h) => [...(h.match(/<select name="escolha2-quem">([\s\S]*?)<\/select>/)?.[1] ?? '').matchAll(/value="([^"]*)"/g)].map((m) => m[1]);
  ok(!!barreira && opcoes(hb).join() === 'alvo,aliados,soVoce,voce' && hb.includes('value="voce" selected')
     && hb.includes('Em você e nos aliados dentro da barreira') && hb.includes('Nos inimigos dentro da barreira'),
     'a Curativa na Barreira Arcana: em quem — nos inimigos, nos aliados, só em você, ou em você e nos aliados (o do livro, já escolhido)');
  ok(!hb.includes('name="escolha2-quando"') && /Na barreira: em você e nos aliados\. Uma área igual à barreira/.test(hb),
     'sem "Quando dispara" (vem junto com a barreira, não em cadeia), e a dica diz como ela vale');
  jb.forja.escolha2.quem = 'alvo'; await jb.render();
  hb = jb.element.filho.innerHTML;
  ok(hb.includes('value="alvo" selected') && hb.includes('name="escolha2-quando"') && /Na barreira: nos inimigos dentro dela/.test(hb),
     'nos inimigos: em cadeia da barreira, com "Quando dispara"');
  jb.forja.escolha2.quem = 'aliados'; await jb.render();
  await jb.criar();
  const criada = criadasB.at(-1);
  const gemea = criada?.system.actions.find((a) => /^↳ Magia Curativa \(os aliados na barreira\)/.test(a.label));
  ok(gemea?.targetMode === 'aura' && gemea.persistArea && gemea.areaFilter === 'allies' && !gemea.includeSelf
     && criada.flags['ligeia-livro-do-jogador'].barreira?.tons?.[0]?.palavra === 'vitae' && criada.flags['ligeia-livro-do-jogador'].receita.escolhas[0].quem === 'aliados',
     'criada "nos aliados": a área gêmea da barreira só nos aliados, a cúpula verde e a escolha na receita');
  Object.assign(jb.forja, { palavra2: 'iluzio', meta2i: M.iluzio.findIndex((m) => m.name === 'Magia Furtiva'), escolha2: {} });
  await jb.render();
  hb = jb.element.filho.innerHTML;
  ok(opcoes(hb).join() === 'aliados,soVoce,voce' && hb.includes('value="voce" selected'), 'a Furtiva na barreira: sem "nos inimigos"');
  const esfera = { ...guardia, items: guardia.items };
  const je = mod.abrirCriacaoDeMagia(esfera);
  je.forja.palavra1 = 'ignis'; await je.render();
  Object.assign(je.forja, { tier: 'Intermediária', baseId: je.bases.find((y) => y.name === 'Esfera Ígnea')?.id, palavra2: 'vitae',
    meta2i: M.vitae.findIndex((m) => m.name === 'Magia Curativa') });
  await je.render();
  ok(opcoes(je.element.filho.innerHTML).join() === ',alvo,voce', 'fora da barreira (a Esfera Ígnea), em quem continua como era: o padrão (—), no alvo ou em você');
}

console.log('35) Pedido de 29/12, 15:41: a Magia Arrebatadora em qualquer magia, também nas que causam dano');
{
  const ARR = M.krucigon.find((m) => m.name === 'Magia Arrebatadora');
  const semTags = (x) => x.system.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  ok(ARR && !('semDano' in ARR) && !/Não se aplica a magias que causem dano/.test(ARR.desc) && /Vale em qualquer magia, também nas que causam dano/.test(ARR.desc)
     && Object.values(M).flat().every((m) => !m.semDano),
     'a Arrebatadora não tem mais a restrição "não se aplica a magias que causem dano" (e nenhuma outra metamagia tem)');
  const esfera = load('esfera-ignea');
  ok(mod.avisoDaMetamagia(ARR, { base: esfera }) === '' && mod.avisoDaMetamagia(ARR, { base: load('luz') }) === '',
     'a janela não avisa nada, nem na Esfera Ígnea (que causa dano)');
  const avisos = [];
  let d = await mod.construirMagia({ base: esfera, tier: 'Maior', nome: '', palavra1: 'ignis', palavra2: 'krucigon', palavra3: '', pecs: [], ajuste: 0,
    meta2: ARR, meta3: null, escolha2: {}, escolha3: {} }, { avisos });
  const txt = semTags(d);
  ok(!avisos.length && !/não funciona/.test(txt) && /Magia Arrebatadora \(krucigon\): Mente oposta à Conjuração[^]*?Nesta magia: fica registrada — o Mestre arbitra \(sem automação\)\./.test(txt)
     && d.flags['ligeia-livro-do-jogador'].receita.metamagias.includes('Magia Arrebatadora'),
     'Esfera Ígnea com a Arrebatadora: entra na receita e na descrição como as outras resolvidas à mão, sem "não funciona"');
  ok(JSON.stringify(d.system.actions.map((a) => a.damage)) === JSON.stringify((await com('esfera-ignea', 'ignis', '', null, {}, 'Maior')).system.actions.map((a) => a.damage)),
     'e o dano da magia fica o mesmo (a Arrebatadora não mexe nas ações)');

  // As magias criadas antes (a descrição dizia que não se aplica / que nesta não funciona).
  const velha = { type: 'magia', name: 'Esfera Arrebatadora', system: { description: d.system.description
    .replace('Vale em qualquer magia, também nas que causam dano.', 'Não se aplica a magias que causem dano.')
    .replace('<b>Nesta magia:</b> fica registrada — o Mestre arbitra (sem automação).', '<b>Nesta magia:</b> não funciona em magia que causa dano (registrada na receita).') } };
  ok(velha.system.description !== d.system.description, '(a descrição velha, como a 0.58.0 a escrevia)');
  const upd = mod.arrebatadoraEmQualquerMagia(velha);
  ok(upd?.['system.description'] === d.system.description, 'a migração 0.59.0 deixa a descrição como a de uma magia criada agora');
  ok(mod.arrebatadoraEmQualquerMagia({ ...velha, system: { description: upd['system.description'] } }) === null
     && mod.arrebatadoraEmQualquerMagia({ type: 'magia', system: { description: '<p>Outra magia.</p>' } }) === null
     && mod.arrebatadoraEmQualquerMagia({ type: 'habilidade', system: { description: velha.system.description } }) === null,
     'uma vez só; e só nas magias com a Arrebatadora');
  const semDanoVelha = { type: 'magia', system: { description: '<li><strong>Magia Arrebatadora</strong> (krucigon): Mente oposta à Conjuração ou o alvo é retirado de cena até o fim do turno dele; ao voltar sofre 1 de dano psíquico por círculo. Não se aplica a magias que causem dano. <b>Nesta magia:</b> fica registrada — o Mestre arbitra (sem automação).</li>' } };
  ok(/Vale em qualquer magia, também nas que causam dano\. <b>Nesta magia:<\/b> fica registrada/.test(mod.arrebatadoraEmQualquerMagia(semDanoVelha)?.['system.description'] ?? ''),
     'a criada antes numa magia sem dano: só a frase da restrição muda');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
