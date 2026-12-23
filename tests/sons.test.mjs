// Testes dos sons das animações (PSFX): node tests/sons.test.mjs (após python3 scripts/generate.py)
// Confere as tabelas contra o catálogo do PSFX (scripts/psfx-caminhos.json), o som de cada animação do
// compêndio, o som das magias criadas conforme o jeito como o efeito sai (projétil, área, emanação,
// teleporte, invocação, condição), o gancho do Automated Animations (a distância do alvo, a condição que
// soa uma vez, a configuração e o PSFX ausente), a migração das fichas e a névoa da criatura invocada.
import fs from 'fs';

class ApplicationV2 { constructor(o = {}) { this.options = o; } }
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
const ganchos = {};
globalThis.Hooks = { on(nome, fn) { (ganchos[nome] ??= []).push(fn); }, once() {} };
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
globalThis.game = { user: { isGM: false, id: 'u1' }, packs: new Map([['ligeia-livro-do-jogador.magias', { getDocuments: async () => magias }]]),
  items: [], actors: [] };

const sons = await import(new URL('../esmodules/sons.mjs', import.meta.url).href);
const anim = await import(new URL('../esmodules/animacoes.mjs', import.meta.url).href);
const sf = await import(new URL('../esmodules/spellforge.mjs', import.meta.url).href);
const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);
const inv = await import(new URL('../esmodules/invocacao.mjs', import.meta.url).href);
const PSFX = JSON.parse(fs.readFileSync(`${raiz}/scripts/psfx-caminhos.json`, 'utf8'));

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const somDe = (a) => ({ meta: a?.aaConfig?.metaData?.som, sound: a?.aaConfig?.primary?.sound });

console.log('1) As tabelas contra o catálogo do PSFX');
const caminhos = sons.caminhosDosSons();
const faltam = caminhos.filter((c) => !PSFX.caminhos[c]);
ok(PSFX.versao === sons.PSFX_VERSAO && !faltam.length,
   `os ${caminhos.length} caminhos que os sons tocam existem no PSFX ${PSFX.versao} (faltam: ${faltam.join(', ') || 'nenhum'})`);
const citados = [...sons.idsCitados()];
ok(citados.every((id) => sons.SONS[id]), `os ${citados.length} sons citados nas tabelas estão definidos`);
const dasRegras = [...anim.sonsDasRegras()];
ok(dasRegras.every((id) => sons.SONS[id]), `os ${dasRegras.length} sons pedidos pelas regras (habilidades, itens, magias do livro) estão definidos`);
ok(Object.values(sons.SONS).every((s) => s.volume > 0 && s.volume <= 1), 'todo volume entre 0 e 1 (os sons igualados pelo pico)');
const familias = new Set(anim.chavesDasTabelas().flat().map((k) => k.split('.').slice(0, 3).join('.')));
const semFamilia = [...familias].filter((f) => !sons.SOM_POR_ANIMACAO[f]);
ok(!semFamilia.length, `cada uma das ${familias.size} famílias de animação tem o som dela (sem: ${semFamilia.join(', ') || 'nenhuma'})`);
ok(Object.keys(anim.CONDICOES).every((c) => sons.SOM_DA_CONDICAO[c]) && Object.keys(anim.ELEMENTOS).every((e) => sons.SOM_DO_CONTINUO[e]),
   'cada condição e cada dano contínuo com visual no token tem o som de quando começa');
ok(sons.faixaDaDistancia(1) === '05ft' && sons.faixaDaDistancia(3) === '15ft' && sons.faixaDaDistancia(6) === '30ft'
   && sons.faixaDaDistancia(12) === '60ft' && sons.faixaDaDistancia(20) === '90ft',
   'as faixas de distância seguem o corte do Sequencer (2, 5, 9 e 15 quadrados)');

console.log('2) O compêndio: toda animação automática com o som que combina');
let total = 0;
const ruins = [];
for (const { pack, doc: d } of todos) {
  for (const a of d.system?.actions ?? []) {
    const lista = [[a.aaConfig, false], ...(a.appliesEffects ?? []).map((e) => [e.fxAaConfig, true])];
    for (const [cfg, persistente] of lista) {
      if (cfg?.metaData?.origem !== 'ligeia-livro-do-jogador') continue;
      total++;
      const s = cfg.primary?.sound;
      const base = cfg.metaData.som?.distancia;
      const okSom = s?.enable && PSFX.caminhos[s.file] && s.volume > 0 && s.volume <= 1 && cfg.metaData.som?.id
        && (!base || s.file.startsWith(`${base}.`)) && (!persistente || (cfg.metaData.som.umaVez && s.delay >= 350));
      if (!okSom) ruins.push(`${pack}/${d.name}: ${cfg.metaData.chave}`);
    }
  }
}
ok(total > 1500 && !ruins.length, `${total} animações automáticas, todas com som do catálogo (sem: ${ruins.slice(0, 4).join('; ') || 'nenhuma'})`);
const acao = (pack, nome, re = null) => doc(pack, nome).system.actions.find((a) => !re || re.test(a.label));
let x = somDe(acao('magias', 'Esfera Ígnea'));
ok(x.meta.id === 'rajadaDeFogo' && x.meta.distancia === 'psfx.cantrips.fire-bolt.v1' && x.sound.file === 'psfx.cantrips.fire-bolt.v1.30ft',
   'Esfera Ígnea (projétil de fogo): o Fire Bolt do PSFX, com a versão da distância escolhida na hora');
const efeitoEsfera = acao('magias', 'Esfera Ígnea').appliesEffects.find((e) => e.fxAaConfig)?.fxAaConfig;
ok(efeitoEsfera?.metaData.som.id === 'labareda' && efeitoEsfera.metaData.som.umaVez && efeitoEsfera.primary.sound.delay === 350,
   '…as chamas que ficam no token: a labareda, uma vez, um instante depois do golpe');
ok(somDe(acao('magias', 'Curar')).meta.id === 'curar' && somDe(acao('magias', 'Escudo Arcano')).meta.id === 'escudo'
   && somDe(acao('magias', 'Raio Arcano')).meta.id === 'rajadaMistica',
   'Curar → Cure Wounds; Escudo Arcano → Shield; Raio Arcano (Eldritch Blast) → Eldritch Blast');
ok(doc('magias', 'Teletransporte').system.actions.every((a) => somDe(a).meta?.id === 'passoNebuloso')
   && somDe(acao('magias', 'Invocar', /criatura/)).meta.id === 'circuloConjuracao'
   && somDe(acao('magias', 'Invocar', /objeto/)).meta.id === 'dadiva',
   'Teletransporte → a névoa sumindo e voltando; Invocar → o círculo de conjuração (o objeto, a dádiva)');
const espada = somDe(acao('equipamentos', 'Espada Longa'));
const maca = somDe(acao('equipamentos', 'Maça'));
const arco = somDe(acao('equipamentos', 'Arco Longo', /^Ataque/));
const adaga = acao('equipamentos', 'Adaga').aaConfig;
ok(espada.meta.id === 'golpeDeEspada' && maca.meta.id === 'pancada' && maca.sound.delay === 500
   && arco.meta.id === 'flecha' && arco.meta.distancia && somDe(acao('equipamentos', 'Pistola', /^Ataque/)).meta.id === 'tiro'
   && adaga.meleeSwitch.sound.enable && adaga.meleeSwitch.sound.file === 'psfx.weapon-swooshes.light.v1',
   'armas: a espada, a pancada da maça no meio do golpe, a flecha pela distância, o tiro, a adaga arremessada');
ok(somDe(acao('habilidades', 'Fúria', /^Entrar/)).meta.id === 'rugido'
   && somDe(acao('habilidades', 'Inspirar')).meta.id === 'inspiracao'
   && somDe(acao('habilidades', 'Canção do Viajante')).meta.id === 'alaude',
   'habilidades: a Fúria ruge, a Inspiração toca a Bardic Inspiration, a Canção do Viajante, o alaúde');
const lento = acao('magias', 'Lentidão').appliesEffects.find((e) => e.fxAaConfig)?.fxAaConfig;
ok(lento?.metaData.som.id === 'zunidoFrio', 'Lentidão: o visual do Lento no token começa com o zunido gelado');
const divinos = todos.filter((t) => t.pack === 'habilidades' && /^Terceiro Aspecto/.test(t.doc.name))
  .flatMap((t) => t.doc.system.actions).filter((a) => a.aaConfig?.metaData?.chave === 'static.spell.bless.intro.yellow');
const ativar = todos.filter((t) => t.pack === 'itens-magicos').flatMap((t) => t.doc.system.actions)
  .filter((a) => a.aaConfig?.metaData?.chave === 'static.spell.bless.intro.yellow' && /^✦ Ativar/.test(a.label));
ok(divinos.length && divinos.every((a) => a.aaConfig.metaData.som.id === 'bencao')
   && ativar.length > 50 && ativar.filter((a) => a.aaConfig.metaData.som.id === 'dadiva').length > ativar.length * 0.9,
   'a bênção dourada: o coro da Bless nos Aspectos (divinos); ativar um item mágico soa a dádiva');
const pocoes = todos.filter((t) => t.pack === 'itens-magicos').flatMap((t) => t.doc.system.actions).filter((a) => /^✦ Beber/.test(a.label) && a.aaConfig);
ok(pocoes.length && pocoes.every((a) => a.aaConfig.metaData.som.id === 'beber'), `beber uma poção soa o gole (${pocoes.length} ações ✦ Beber)`);
ok(somDe(acao('magias', 'Telepatia')).meta.id === 'sussurros' && somDe(acao('magias', 'Silêncio')).meta.id === 'nevoaSome'
   && somDe(acao('magias', 'Reparar')).meta.id === 'reparo' && somDe(acao('magias', 'Invocar os Mortos')).meta.id === 'dobreDosMortos'
   && somDe(acao('magias', 'Criar', /arremess/)).meta.id === 'zunidoPesado' && somDe(acao('magias', 'Criar', /^Criar \(/)).meta.id === 'circuloConjuracao',
   'magias que a animação não descreve: a Telepatia sussurra, o Silêncio some, o Reparar junta as partes, o Invocar os Mortos dobra o sino, a Criar arremessa');
ok(somDe(acao('equipamentos', 'Remédio')).meta.id === 'beber' && somDe(acao('habilidades', 'Golpe Crítico Brutal')).meta.id === 'pancada',
   'o Remédio se bebe; o Golpe Crítico Brutal é pancada, não fogo');
const tocha = somDe(acao('equipamentos', 'Tocha', /no chão/));
ok(tocha.meta?.id === 'labareda', 'a tocha acesa no chão soa fogo, não bênção');

console.log('3) A Criação de Magias: o som muda com o jeito como o efeito sai');
const base = (n) => magias.find((m) => m.name === n);
const cria = (nome, tier, palavras = [], metas = [], escolhas = [], extra = {}) => {
  const st = { base: base(nome), tier, nome: '', palavra1: base(nome).system.wordId, pecs: [], ajuste: 0, ...extra };
  palavras.forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: sf.METAMAGIAS[w].find((m) => m.name === metas[i]),
    [`escolha${i + 2}`]: escolhas[i] ?? {} }));
  return sf.construirMagia(st, { animar: true, existe: () => true });
};
const principal = (d) => somDe(d.system.actions[0]).meta?.id;
ok(principal(await cria('Esfera Ígnea', 'Menor')) === 'rajadaDeFogo'
   && principal(await cria('Esfera Ígnea', 'Intermediária', ['majesto'], ['Magia Ampliada'])) === 'explosao'
   && principal(await cria('Esfera Ígnea', 'Intermediária', ['energio'], ['Magia Vórtica'])) === 'conjurarFogo',
   'Esfera Ígnea: projétil → o Fire Bolt; Ampliada (área) → a explosão da Fireball; Vórtica (emanação) → o fogo à sua volta');
const focada = await cria('Esfera Ígnea', 'Intermediária', ['majesto', 'energio'], ['Magia Ampliada', 'Magia Focada'], [{}, { forma: 'cone' }]);
ok(principal(focada) === 'explosao', 'em cone (Focada) também explode em cada atingido');
const curaArea = await cria('Curar', 'Intermediária', ['majesto'], ['Magia Ampliada']);
ok(principal(curaArea) === 'curar', 'Curar em área continua o Cure Wounds');
const tele = await cria('Teletransporte', 'Intermediária', ['majesto'], ['Magia Dimensional']);
ok(tele.system.actions.filter((a) => a.aaConfig).every((a) => somDe(a).meta.id === 'passoNebuloso'), 'Teletransporte Dimensional: a névoa');
const reacao = await cria('Escudo Arcano', 'Maior', ['saeculorum', 'saeculorum'], ['Magia Acelerada', 'Magia Acelerada'], [], { reacao: true });
ok(principal(reacao) === 'escudo', 'Escudo Arcano conjurado como reação: o Shield na hora da reação');
const atordoante = await cria('Raio Arcano', 'Intermediária', ['carmo'], ['Magia Atordoante']);
const fxAtordoado = atordoante.system.actions[0].appliesEffects.find((e) => e.fxType === 'condition' && e.fxTarget === 'atordoado')?.fxAaConfig;
ok(principal(atordoante) === 'rajadaMistica' && fxAtordoado?.metaData.som.id === 'impactoPsiquico' && fxAtordoado.metaData.som.umaVez,
   'Raio Arcano Atordoante: o disparo, e o atordoamento soa quando fica no token (uma vez)');
const telepatia = await cria('Telepatia', 'Menor');
const telepAcida = await cria('Telepatia', 'Intermediária', ['acida'], ['Magia Ácida']);
const efeitoAcido = telepAcida.system.actions.find((a) => /Magia Ácida/.test(a.label));
ok(principal(telepatia) === 'sussurros' && principal(telepAcida) === 'sussurros' && efeitoAcido && somDe(efeitoAcido).meta.id !== 'sussurros'
   && /acid/i.test(somDe(efeitoAcido).sound?.file ?? ''),
   'Telepatia criada sussurra; com a Magia Ácida, a mensagem ainda sussurra e o efeito ácido soa ácido');
const silencioAcido = await cria('Silêncio', 'Menor');
ok(principal(silencioAcido) === 'nevoaSome' && principal(await cria('Causar Medo', 'Menor')) === 'agouro'
   && principal(await cria('Tempestade Mental', 'Menor')) === 'sussurrosDissonantes',
   'Silêncio criado some, Causar Medo agoura, Tempestade Mental soa os sussurros dissonantes (como no livro)');
ok(sons.somDaAnimacao('range.spell.firebolt.01.orange', { somDaMagia: 'sussurros', forma: 'distancia' }).id === 'rajadaDeFogo'
   && sons.somDaAnimacao('static.generic.whirl.loop.purple', { somDaMagia: 'sussurros', forma: 'distancia' }).id === 'sussurros',
   'o som próprio da magia-base cede ao voo quando a forma a lança como projétil');
const semAnim = await sf.construirMagia({ base: base('Esfera Ígnea'), tier: 'Menor', nome: '', palavra1: 'ignis', pecs: [], ajuste: 0 }, { animar: false });
ok(!semAnim.system.actions.some((a) => a.aaConfig?.primary?.sound?.enable), 'sem animações automáticas, sem som');

console.log('4) Na hora de tocar: o gancho do Automated Animations');
ok((ganchos['aa.preDataSanitize'] ?? []).length === 1, 'o gancho aa.preDataSanitize está ligado');
const copia = (a) => JSON.parse(JSON.stringify(a.aaConfig));
const esfera = acao('magias', 'Esfera Ígnea');
const g = { game: { settings: { get: () => true }, modules: new Map([['psfx', { active: true }]]) }, canvas: { grid: { size: 100 } } };
const tk = (x, y) => ({ center: { x, y } });
let dados = copia(esfera);
ok(sons.ajustarSomAntesDeTocar({ sourceToken: tk(0, 0), allTargets: [tk(300, 0)] }, dados, g) === 'ok'
   && dados.primary.sound.file === 'psfx.cantrips.fire-bolt.v1.15ft', 'alvo a 3 quadrados: a versão de 15 pés');
dados = copia(esfera);
sons.ajustarSomAntesDeTocar({ sourceToken: tk(0, 0), allTargets: [tk(0, 1200)] }, dados, g);
ok(dados.primary.sound.file === 'psfx.cantrips.fire-bolt.v1.60ft', 'alvo a 12 quadrados: a de 60 pés');
dados = copia(esfera);
sons.ajustarSomAntesDeTocar({ sourceToken: tk(0, 0), allTargets: [tk(100, 0)] }, dados, g);
ok(dados.primary.sound.file === 'psfx.cantrips.fire-bolt.v1.05ft', 'alvo adjacente: a de 5 pés');
dados = copia(esfera);
const desligado = { ...g, game: { ...g.game, settings: { get: (m, k) => (k === 'sonsDasAnimacoes' ? false : true) } } };
ok(sons.ajustarSomAntesDeTocar({}, dados, desligado) === 'calado' && !dados.primary.sound.enable && !dados.primary.sound.file,
   'configuração desligada: a animação toca sem som (o item não muda)');
dados = copia(esfera);
const semPsfx = { ...g, game: { ...g.game, modules: new Map() }, Sequencer: { Database: { entryExists: () => false } } };
ok(sons.ajustarSomAntesDeTocar({}, dados, semPsfx) === 'calado' && !dados.primary.sound.enable, 'sem o PSFX: sem som (nada de erro no console)');
const fx = JSON.parse(JSON.stringify(efeitoEsfera));
const efeito = { item: { uuid: 'ligeia-fx-abc' } };
const primeira = sons.ajustarSomAntesDeTocar(efeito, JSON.parse(JSON.stringify(fx)), g);
const fx2 = JSON.parse(JSON.stringify(fx));
const segunda = sons.ajustarSomAntesDeTocar(efeito, fx2, g);
ok(primeira === 'ok' && segunda === 'repetido' && !fx2.primary.sound.enable,
   'a condição soa uma vez: quando o sistema reacende o visual (outro efeito saiu), fica muda');
const puxada = { metaData: { name: 'outra' }, primary: { sound: { enable: true, file: 'x.ogg' } } };
ok(sons.ajustarSomAntesDeTocar({}, puxada, desligado) === 'fora' && puxada.primary.sound.enable, 'a animação puxada por você não é tocada');

console.log('5) As fichas de antes: a migração põe o som, a animação fica');
const velha = doc('magias', 'Esfera Ígnea');
for (const a of velha.system.actions) {
  delete a.aaConfig.metaData.som; a.aaConfig.primary.sound = { enable: false, file: '', delay: 0, startTime: 0, volume: 0.75, repeat: 1, repeatDelay: 250 };
  for (const e of a.appliesEffects) if (e.fxAaConfig) { delete e.fxAaConfig.metaData.som; e.fxAaConfig.primary.sound.enable = false; }
}
const animAntes = JSON.stringify(velha.system.actions.map((a) => a.aaConfig.primary.video));
velha.system.actions.push({ ...JSON.parse(JSON.stringify(velha.system.actions[0])), label: 'Puxada',
  aaConfig: { menu: 'range', metaData: { name: 'minha' }, primary: { video: {}, sound: { enable: false } } } });
const up = mig.somarSons(velha);
const novas = up?.['system.actions'];
ok(up && up[`flags.ligeia-livro-do-jogador.sons`] === mig.VERSAO_SONS && novas[0].aaConfig.metaData.som.id === 'rajadaDeFogo'
   && novas[0].aaConfig.primary.sound.enable && JSON.stringify(novas.slice(0, -1).map((a) => a.aaConfig.primary.video)) === animAntes
   && novas[0].appliesEffects.find((e) => e.fxAaConfig).fxAaConfig.metaData.som.umaVez,
   'a Esfera Ígnea de uma ficha antiga ganha o Fire Bolt e a labareda — a animação é a mesma');
ok(!novas.at(-1).aaConfig.primary.sound.enable && !novas.at(-1).aaConfig.metaData.som, 'a animação puxada à mão fica como estava');
ok(mig.somarSons({ ...velha, flags: { 'ligeia-livro-do-jogador': { sons: '0.24.0' } } }) === null && mig.somarSons(doc('magias', 'Curar')) === null,
   'uma vez só por item; quem já tem som não muda');

console.log('6) A criatura invocada chega com o som da névoa');
const invocar = doc('magias', 'Invocar');
const daCriatura = invocar.system.actions.find((a) => (a.summons ?? []).length);
const mago = { uuid: 'Actor.mago00000000001', name: 'Mago', items: [invocar], system: { animVolume: 0.5 } };
globalThis.fromUuid = async (u) => (u === mago.uuid ? mago : null);
globalThis.canvas = { scene: { id: 'Cena1' }, grid: { size: 100 } };
globalThis.game.settings = { get: () => true };
globalThis.game.modules = new Map([['psfx', { active: true }]]);
const registro = ['autoanimations.static.spell.mistystep.02.blue', 'psfx.2nd-level-spells.misty-step.v1.outro.generic'];
globalThis.Sequencer = { Database: { getEntry: (c) => (registro.includes(c) ? { dbPath: c } : false), entryExists: () => true } };
const secoes = [];
globalThis.Sequence = class {
  effect() { this.s = { tipo: 'efeito' }; secoes.push(this.s); return this; }
  sound() { this.s = { tipo: 'som' }; secoes.push(this.s); return this; }
  file(f) { this.s.file = f; return this; }
  atLocation() { return this; }
  size() { return this; }
  volume(v) { this.s.volume = v; return this; }
  locally() { this.s.local = true; return this; }
  play() { return Promise.resolve(); }
};
const tokenInvocado = { parent: { id: 'Cena1' }, x: 0, y: 0, width: 1, height: 1,
  flags: { 'ligeia-rpg': { summon: { summonerUuid: mago.uuid, itemName: 'Invocar', actionLabel: daCriatura.label } } } };
await inv.aparicaoAoCriarToken(tokenInvocado);
const somNevoa = secoes.find((s) => s.tipo === 'som');
const esperado = sons.SONS.nevoaChega.volume * (daCriatura.animVolume ?? 0.8) * 0.5;
ok(somNevoa?.file === 'psfx.2nd-level-spells.misty-step.v1.outro.generic' && Math.abs(somNevoa.volume - esperado) < 1e-9 && somNevoa.local,
   'a névoa chegando: o som do Misty Step (a chegada), no volume da ação e no geral da ficha de quem invocou');
secoes.length = 0;
globalThis.game.settings = { get: (m, k) => (k === 'sonsDasAnimacoes' ? false : true) };
await inv.aparicaoAoCriarToken(tokenInvocado);
ok(secoes.some((s) => s.tipo === 'efeito') && !secoes.some((s) => s.tipo === 'som'), 'com os sons desligados, só a névoa (sem som)');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
