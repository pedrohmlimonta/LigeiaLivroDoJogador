// Testes do que devena ganhou no pedido de 14/12: node tests/devena.test.mjs (após python3 scripts/generate.py).
// As magias menores Controlar a Água e Controlar o Ar (as formas que ficam no mapa, as rolagens de quem está
// ou entra nelas, caminhar na água e voar; o visual e o som), as peculiaridades delas na Criação de Magias, as
// metamagias Magia Eólica (empurra ou puxa Nível × Círculo) e Magia Geossísmica (Caído e 1 de dano final), e
// as propriedades Oceanos, Senhor dos Ventos, Senhor dos Mares e Pedra (no Encantamento e no compêndio).
import fs from 'fs';

class ApplicationV2 { constructor(o = {}) { this.options = o; } }
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };

const raiz = new URL('..', import.meta.url).pathname;
const ler = (pack) => fs.readdirSync(`${raiz}/packs-source/${pack}`).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`${raiz}/packs-source/${pack}/${f}`, 'utf8')));
const MAGIAS = ler('magias');
const EQUIP = ler('equipamentos');
const ITENS = ler('itens-magicos');
const copia = (x) => JSON.parse(JSON.stringify(x));
const magia = (n) => copia(MAGIAS.find((d) => d.name === n));
const equip = (n) => copia(EQUIP.find((d) => d.name === n));
const magias = MAGIAS.map((raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system,
  toObject() { return JSON.parse(JSON.stringify({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: {} })); } }));
globalThis.game = { packs: new Map([['ligeia-livro-do-jogador.magias', { getDocuments: async () => magias }]]), items: [], actors: [] };

const sf = await import(new URL('../esmodules/spellforge.mjs', import.meta.url).href);
const enc = await import(new URL('../esmodules/encantamento.mjs', import.meta.url).href);
const { lerRef } = await import(new URL('../esmodules/referencias.mjs', import.meta.url).href);

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };
const chave = (a) => a?.aaConfig?.metaData?.chave ?? '';
const som = (a) => a?.aaConfig?.metaData?.som?.id ?? '';

console.log('1) Controlar a Água e Controlar o Ar');
const agua = magia('Controlar a Água');
const ar = magia('Controlar o Ar');
ok(agua.system.wordId === 'devena' && agua.system.tier === 'Menor' && agua.system.duration === 'Sustentável — Ação Rápida'
   && ar.system.wordId === 'devena' && ar.system.range === 'Nível x Círculo', 'magias menores de devena, sustentáveis com a ação rápida, alcance Nível × Círculo');
const formasAgua = agua.system.actions.filter((a) => a.persistArea);
ok(formasAgua.length === 3 && formasAgua.every((a) => a.persistSustain === 'simple' && a.actionCost === 'standard' && a.costMp === '1')
   && formasAgua[0].targetMode === 'lineCustom' && formasAgua[0].area === '@mente+@nivel'
   && formasAgua.slice(1).every((a) => a.targetMode === 'area' && a.area === '@nivel/2'),
   'Muralha (linha de Mente + Nível m), Pilar e Esfera (diâmetro Nível): ficam no mapa enquanto você sustenta');
const envolve = agua.system.actions.find((a) => /quem estava no espaço moldado/.test(a.label));
ok(envolve && envolve.actionCost === 'none' && envolve.costMp === '0' && envolve.defenseAttr === 'agilidade'
   && envolve.appliesEffects.some((e) => e.fxTarget === 'imobilizado' && e.resist && e.resistAttr === 'forca' && e.durationMode === 'scene' && e.fxSustain === 'none'),
   'quem estava no espaço: Conjuração vs Agilidade, ou envolvido pela água até o fim da cena (Imobilizado; Força anula) — sem um 2º vínculo de sustentação');
const entra = agua.system.actions.find((a) => /quem entra ou começa o turno na água/.test(a.label));
ok(entra && entra.defenseAttr === 'forca' && entra.actionCost === 'none', 'quem entra ou começa o turno na água: Conjuração vs Força (o "empurrado de volta" fica com a mesa)');
const caminhar = agua.system.actions.find((a) => /^Caminhar na Água/.test(a.label));
ok(caminhar?.targetMode === 'self' && caminhar.appliesEffects[0].fxSustain === 'simple', 'Caminhar na Água: em você, enquanto sustentada');
ok(agua.system.actions.every((a) => /water|splash/.test(chave(a)) && som(a) === 'conjurarAgua'), 'a água é água: o visual e o som da água em todas as ações');
const empurra = ar.system.actions.find((a) => /quem estava no espaço moldado/.test(a.label));
ok(empurra?.defenseAttr === 'agilidade' && empurra.damage === '1' && empurra.damageType === 'concussao' && empurra.movement.enabled && empurra.movement.kind === 'push',
   'Controlar o Ar — quem estava no espaço: Agilidade, ou é empurrado e sofre 1 de dano de concussão');
ok(ar.system.actions.find((a) => /quem entra/.test(a.label))?.defenseAttr === 'forca'
   && ar.system.actions.some((a) => /^Voar/.test(a.label) && a.targetMode === 'self'), 'quem entra no ar moldado: Força; Voar: em você');
ok(ar.system.actions.every((a) => /whirl/.test(chave(a)) && som(a) === 'rajadaDeVento'), 'o vento é vento: o redemoinho e a rajada');

console.log('2) Na Criação de Magias');
const base = (n) => magias.find((m) => m.name === n);
const pecsDe = (nome, re) => sf.parsePeculiaridades(base(nome)).filter((p) => re.test(p.texto));
const cria = (nome, tier, { pecs = [], palavras = [], metas = [], escolhas = [] } = {}) => {
  const st = { base: base(nome), tier, nome: '', palavra1: base(nome).system.wordId, pecs, ajuste: 0 };
  palavras.forEach((w, i) => Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: sf.METAMAGIAS[w].find((m) => m.name === metas[i]), [`escolha${i + 2}`]: escolhas[i] ?? {} }));
  return sf.construirMagia(st, { animar: false });
};
let d = await cria('Controlar a Água', 'Intermediária', { pecs: pecsDe('Controlar a Água', /nova forma usando seu movimento|empurrar os alvos/) });
const remoldar = d.system.actions.find((a) => /^Remoldar a água/.test(a.label));
const paraFora = d.system.actions.find((a) => /empurrar para fora/.test(a.label));
ok(remoldar?.actionCost === 'movement' && remoldar.costMp === '0', 'peculiaridade: remoldar a água com o seu movimento, sem PM');
ok(paraFora?.defenseAttr === 'forca' && paraFora.movement.enabled && !paraFora.appliesEffects.length && paraFora.actionCost === 'none',
   'peculiaridade: empurrar para fora quem estava no espaço (Força), no lugar de envolvê-lo');
ok(d.system.actions.filter((a) => /^↳/.test(a.label)).every((a) => a.actionCost === 'none' && a.costMp === '0'),
   'as ações ↳ da magia criada não gastam a rodada nem PM');
ok(sf.METAMAGIAS.devena.some((m) => m.name === 'Magia Eólica' && m.kind === 'eolica')
   && sf.METAMAGIAS.devena.some((m) => m.name === 'Magia Geossísmica' && m.kind === 'geossismica'), 'as metamagias novas de devena estão na Criação de Magias');
d = await cria('Esfera Ígnea', 'Intermediária', { palavras: ['devena'], metas: ['Magia Eólica'], escolhas: [{ sentido: 'puxar' }] });
let mv = d.system.actions[0].movement;
ok(mv.enabled && mv.kind === 'pull' && mv.distance === '@nivel*2' && mv.who === 'targets', 'Magia Eólica (puxar) na Esfera Ígnea Intermediária: puxa o alvo 2m × Nível');
d = await cria('Esfera Ígnea', 'Maior', { palavras: ['devena'], metas: ['Magia Eólica'] });
ok(d.system.actions[0].movement.kind === 'push' && d.system.actions[0].movement.distance === '@nivel*3', 'Magia Eólica (empurrar, o padrão) no Círculo Maior: 3m × Nível');
d = await cria('Telecinésia', 'Intermediária', { palavras: ['devena'], metas: ['Magia Eólica'] });
const tele = d.system.actions[0];
const corrente = d.system.actions.find((a) => /Magia Eólica: empurra quem foi atingido/.test(a.label));
ok(tele.movement.kind === 'place' && corrente?.movement.kind === 'push'
   && (tele.chainActions ?? []).some((c) => c.when === 'hit' && c.targets === 'hitOnly' && lerRef(c.ref).indice === d.system.actions.indexOf(corrente)),
   'na Telecinésia (que já move o alvo), a corrente vem em cadeia, em quem foi atingido');
const eolica = sf.METAMAGIAS.devena.find((m) => m.kind === 'eolica');
ok(/não atinge ninguém/.test(sf.avisoDaMetamagia(eolica, { base: base('Escudo Arcano') })) && !sf.avisoDaMetamagia(eolica, { base: base('Esfera Ígnea') }),
   'aviso na janela: a Eólica numa magia que só vale em você não muda nada (na Esfera Ígnea, sem aviso)');
d = await cria('Raio Arcano', 'Intermediária', { palavras: ['devena'], metas: ['Magia Geossísmica'] });
const raio = d.system.actions[0];
ok(raio.appliesEffects.some((e) => e.fxTarget === 'caido' && /Geossísmica/.test(e.label))
   && raio.extraDamage.some((x) => x.formula === '1' && x.type === 'final' && !x.scaling), 'Magia Geossísmica: o alvo atingido fica Caído e sofre 1 de dano final');
ok(/mais 1 de dano final \(ignora a Proteção\)/.test(d.system.description), 'a descrição diz o dano final da Geossísmica');
d = await cria('Escudo Arcano', 'Intermediária', { palavras: ['devena'], metas: ['Magia Geossísmica'] });
ok(d.system.actions.some((a) => /Efeito de Magia Geossísmica \(Conjuração vs Esquiva\)/.test(a.label)),
   'numa magia que não ataca, a Geossísmica ganha o ataque dela (como as metamagias de condição)');

console.log('3) As propriedades');
const P = (id) => enc.PROPRIEDADES.find((p) => p.id === id);
ok(['devena-oceanos', 'devena-senhor-dos-ventos', 'devena-senhor-dos-mares', 'devena-pedra'].every(P)
   && P('devena-oceanos').variantes[0].preco === 400 && P('devena-pedra').variantes.map((v) => v.preco).join() === '1000,21000,600000',
   'as quatro no catálogo, com os preços do livro');
const encantar = (item, id, grau = 0, lendario = false) => {
  const prop = P(id);
  return enc.construirEncantamento(item, { escolhas: [{ prop, variante: prop.variantes[grau], palavra: 'devena' }], lendario }, { animar: true });
};
ok(enc.tiposDoItem(equip('Lança Curta')).has('lanca') && enc.tiposDoItem(equip('Tridente')).has('lanca')
   && enc.tiposDoItem(equip('Armadura de Placas')).has('armadura_de_placas') && !enc.compativel(P('devena-pedra'), enc.tiposDoItem(equip('Cota de Malha'))),
   'Lanças (pela tipagem e pelo nome); a Pedra só na Armadura de Placas e no Yoroi');
let arco = encantar(equip('Arco Longo'), 'devena-senhor-dos-ventos', 1);
let crit = arco.system.actions.find((a) => /^✦ Senhor dos Ventos/.test(a.label));
ok(crit && crit.costMp === '1' && crit.actionCost === 'none' && crit.rollAttr === 'conjuracao' && crit.rollBonus === '2' && crit.defenseAttr === 'agilidade'
   && crit.damage === '1' && crit.damageType === 'concussao' && crit.movement.enabled,
   'Senhor dos Ventos (+2): Controlar o Ar no espaço do atingido — Conjuração +2 vs Agilidade, 1 de concussão e o empurrão; 1 PM');
const ataques = arco.system.actions.filter((a) => a.isWeapon);
ok(ataques.length > 0 && ataques.every((a) => (a.chainActions ?? []).some((c) => c.when === 'crit' && c.targets === 'hitOnly'
   && lerRef(c.ref).indice === arco.system.actions.indexOf(crit))), 'todo ataque com o arco dispara a magia sozinho no crítico, em quem foi atingido');
ok(/whirl/.test(chave(crit)), 'o vento do Senhor dos Ventos');
arco = encantar(equip('Arco Longo'), 'devena-senhor-dos-ventos', 0, true);
ok(arco.system.actions.find((a) => /^✦ Senhor dos Ventos/.test(a.label))?.costMp === '1', 'lendário: a magia do crítico ainda custa o 1 PM do livro');
const lanca = encantar(equip('Lança Curta'), 'devena-senhor-dos-mares', 2);
const critM = lanca.system.actions.find((a) => /^✦ Senhor dos Mares/.test(a.label));
ok(critM?.rollBonus === '3' && critM.appliesEffects.some((e) => e.fxTarget === 'imobilizado' && e.resistAttr === 'forca')
   && lanca.system.actions.filter((a) => a.isWeapon).every((a) => (a.chainActions ?? []).some((c) => c.when === 'crit')) && /water|splash/.test(chave(critM)),
   'Senhor dos Mares (+3): Controlar a Água no crítico de qualquer ataque com a lança — envolvido pela água (Força anula)');
const placas = encantar(equip('Armadura de Placas'), 'devena-pedra', 2);
const ativar = placas.system.actions.find((a) => /^✦ Ativar Pedra/.test(a.label));
const submergir = placas.system.actions.find((a) => /^✦ Pedra — submergir/.test(a.label));
ok(ativar?.appliesEffects.some((e) => e.fxType === 'vision' && e.fxTarget === 'tremorsense' && e.fxValue === '30')
   && submergir?.appliesEffects.some((e) => e.durationMode === 'rounds' && e.durationRounds === '3'),
   'Pedra (30m, 3 rodadas): sentido sísmico de 30m (a visão do sistema) e submergir na terra por até 3 rodadas');
const oceanos = encantar(equip('Instrumento Musical'), 'devena-oceanos', 0);
const tocar = oceanos.system.actions.find((a) => /^✦ Oceanos/.test(a.label));
ok(tocar?.actionCost === 'standard' && tocar.costMp === '1' && /water|splash/.test(chave(tocar)), 'Oceanos: tocar o instrumento (ação, 1 PM)');
const novos = ITENS.filter((i) => /Senhor dos Ventos|Senhor dos Mares|dos Oceanos|de Pedra \(/.test(i.name)).map((i) => i.name).sort();
ok(novos.length === 10 && novos.includes('Arco Longo do Senhor dos Ventos (Maior)') && novos.includes('Lança Curta do Senhor dos Mares (Menor)')
   && novos.includes('Armadura de Placas de Pedra (Intermediário)') && novos.includes('Instrumento Musical dos Oceanos (Menor)'),
   `no compêndio de itens mágicos: ${novos.length} itens novos (um por grau)`);

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
