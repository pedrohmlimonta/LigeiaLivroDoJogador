// Testes do XP do sistema build 36 no Livro do Jogador: node tests/xp.test.mjs
// (depois de python3 scripts/generate.py).
//   - as vocações com as DUAS tabelas do livro: a lista inicial (skillList) e
//     a Lista de Progressão (progressionList), que custa o dobro quando paga
//     com o XP de criação;
//   - as complicações com o XP único (system.xp), que é XP de criação;
//   - o XP de raça (system.creationXp) do Humano e do Meio-elfo;
//   - a migração das vocações, raças e heranças que já estavam no mundo;
//   - o validador.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const src = path.join(raiz, 'packs-source');
const pack = (p) => fs.readdirSync(path.join(src, p)).map((f) => JSON.parse(fs.readFileSync(path.join(src, p, f), 'utf8')));
const PACKS = Object.fromEntries(fs.readdirSync(src).map((p) => [p, pack(p)]));
const doc = (p, nome) => {
  const d = PACKS[p].find((x) => x.name === nome);
  if (!d) throw new Error(`${p}/${nome}`);
  return d;
};
let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ok' : 'FALHA'} — ${msg}`);
  if (!cond) falhas++;
};
const mesmo = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// A tabela "Habilidades de Progressão" de cada vocação, como no livro (Sessão
// 6): o "(Qualquer)" abre em todas as variantes do compêndio.
const PROGRESSAO_DO_LIVRO = {
  'Bárbaro': ['Contragolpe', 'Espírito Guardião (Qualquer)', 'Golpe Crítico Brutal', 'Grito de Guerra', 'Guerreiro Incauto', 'Ímpeto', 'Melhorar Atributo (Força)', 'Melhorar Atributo (Vigor)', 'Presença Aterradora', 'Reação Furiosa', 'Reflexos', 'Sem Brechas', 'Velocidade de Ataque', 'Vigor de Aço'],
  'Bardo': ['Canção do Viajante', 'Especialista', 'Lidar com Armadilhas', 'Melhorar Atributo (Agilidade)', 'Melhorar Atributo (Mente)', 'Mercado Negro', 'Mestre do Conhecimento', 'Palavra Arcana (carmo)', 'Palavra Arcana (iluzio)', 'Palavra Arcana (inanis)', 'Palavra Arcana (sonigu)', 'Palavra Arcana (traumato)', 'Palavra Arcana (vitae)', 'Usar Armas (Bestas)', 'Usar Armas (Lâminas Pequenas)'],
  'Bruxo': ['Familiar', 'Linguista Arcano', 'Magia Sem Gestos', 'Magia Sem Materiais', 'Magia Silenciosa', 'Melhorar Atributo (Mente)', 'Melhorar Atributo (Vigor)', 'Mercado Negro', 'Vontade de Ferro'],
  // O Segundo Aspecto é um por aspecto (0.12.0): o "(Qualquer)" abre nos 26.
  'Clérigo': ['Escolhido da Divindade', 'Guerra Santa', 'Guerreiro da Fé', 'Magia Unilateral', 'Melhorar Atributo (Mente)', 'Prece de Repouso', 'Segundo Aspecto (Qualquer)'],
  'Druida': ['Companheiro Animal', 'Conhecimento (Arcano)', 'Conhecimento (História)', 'Conhecimento (Religião)', 'Espírito Guardião (Qualquer)', 'Explorador (Qualquer)', 'Magia Unilateral', 'Melhorar Atributo (Mente)', 'Melhorar Atributo (Percepção)', 'Palavra Arcana (krucigon)', 'Palavra Arcana (noxia)', 'Trilhador (Qualquer)'],
  'Guardião': ['Carregador', 'Contragolpe', 'Golpear com Escudo', 'Ímpeto', 'Melhorar Atributo (Força)', 'Melhorar Atributo (Vigor)', 'Proteger', 'Recuperar o Fôlego', 'Táticas de Grupo', 'Vigor de Aço'],
  'Guerreiro': ['Acrobacia', 'Alerta', 'Carisma', 'Conhecimento (Guerra)', 'Contragolpe', 'Empunhadura Dupla', 'Golpear com Escudo', 'Ímpeto', 'Melhorar Atributo (Agilidade)', 'Melhorar Atributo (Força)', 'Recuperar o Fôlego', 'Saque Rápido', 'Sobrevivência', 'Táticas de Grupo', 'Velocidade de Ataque'],
  'Ladino': ['Ameaça Invisível', 'Desengajar', 'Especialista', 'Golpe Cegante', 'Golpe de Sorte', 'Lidar com Armadilhas', 'Melhorar Atributo (Agilidade)', 'Melhorar Atributo (Percepção)', 'Mercado Negro', 'Movimento Astuto', 'Saque Rápido', 'Sem Brechas'],
  'Mago': ['Carisma', 'Conhecimento (Religião)', 'Familiar', 'Linguista Arcano', 'Melhorar Atributo (Mente)', 'Preparação Arcana'],
  'Monge': ['Combater às Cegas', 'Contragolpe', 'Defletir Projéteis', 'Desengajar', 'Melhorar Atributo (Agilidade)', 'Melhorar Atributo (Força)', 'Melhorar Atributo (Mente)', 'Palavra Arcana (sorcdiron)', 'Reflexos', 'Sem Brechas', 'Vigor de Aço', 'Vontade de Ferro'],
  'Paladino': ['Alerta', 'Golpear com Escudo', 'Grito de Guerra', 'Guerra Santa', 'Ímpeto', 'Melhorar Atributo (Força)', 'Melhorar Atributo (Mente)', 'Palavra Arcana (sorcdiron)', 'Prece de Repouso', 'Presença Aterradora', 'Punição', 'Vigor de Aço', 'Vontade de Ferro'],
  'Patrulheiro': ['Atirador em Movimento', 'Combater às Cegas', 'Companheiro Animal', 'Exímio Atirador', 'Explorador (Qualquer)', 'Melhorar Atributo (Agilidade)', 'Melhorar Atributo (Percepção)', 'Montar Criatura', 'Predador Astuto', 'Saque Rápido', 'Trilhador (Qualquer)', 'Velocidade de Ataque'],
};
const HABS = PACKS.habilidades.map((h) => h.name);
const colchetes = (s) => s.replace(/\s\(([^()]*)\)$/, ' [$1]');
const abrir = (s) => {
  const m = /^(.+) \(Qualquer\)$/.exec(s);
  return m ? HABS.filter((n) => n.startsWith(`${m[1]} [`)) : [colchetes(s)];
};

console.log('1) Vocações: as duas tabelas do livro em listas separadas');
ok(PACKS.vocacoes.length === 12, '12 vocações');
for (const v of PACKS.vocacoes) {
  const { skillList: ini, progressionList: prog, keySkills } = v.system;
  const esperada = PROGRESSAO_DO_LIVRO[v.name].flatMap(abrir);
  const chave = keySkills[0]?.name;
  const nomes = new Set([...HABS, chave]);
  ok(mesmo(prog, esperada) && prog.length === new Set(prog).size
     && !ini.some((n) => prog.includes(n)) && ini[0] === chave && [...ini, ...prog].every((n) => nomes.has(n)),
     `${v.name}: Lista de Progressão = a tabela do livro (${prog.length}); lista inicial (${ini.length}) com a chave ${chave}, sem nada da de progressão`);
}
let d = doc('vocacoes', 'Bárbaro').system;
ok(d.skillList.includes('Acrobacia') && d.progressionList.includes('Contragolpe') && !d.skillList.includes('Contragolpe')
   && d.progressionList.filter((n) => n.startsWith('Espírito Guardião [')).length === 12,
   'Bárbaro: Acrobacia na inicial; Contragolpe e os 12 Espíritos Guardiões na de progressão');
const idiomas = HABS.filter((n) => n.startsWith('Idioma Adicional ['));
d = doc('vocacoes', 'Bardo').system;
ok(idiomas.length === 20 && idiomas.every((n) => d.skillList.includes(n)), 'Bardo: Idioma Adicional (Qualquer) na lista inicial — os 20 idiomas');
d = doc('vocacoes', 'Ladino').system;
ok(d.skillList.includes('Idioma Adicional [Código dos Ladrões]') && d.skillList.filter((n) => n.startsWith('Idioma')).length === 1,
   'Ladino: Idioma Adicional (Código dos Ladrões) na lista inicial, e só ele');
d = doc('vocacoes', 'Mago').system;
ok(d.skillList.includes('Implemento Arcano Superior') && d.skillList.filter((n) => n.startsWith('Palavra Arcana [')).length === 16,
   'Mago: as 16 palavras arcanas e o Implemento Arcano Superior na inicial');
d = doc('vocacoes', 'Bruxo').system;
ok(d.skillList[0] === 'Pacto [Único]' && d.skillList.filter((n) => n.startsWith('Pacto [')).length === 7,
   'Bruxo: a chave genérica Pacto [Único] e os seis pactos na lista inicial');
ok(/Lista de Progressão, que dá acesso como a outra mas custa o dobro quando paga com o XP de criação/.test(doc('vocacoes', 'Guerreiro').system.description),
   'a descrição explica as duas listas');
ok(PACKS.carreiras.every((c) => !('progressionList' in c.system)) && PACKS.racas.every((r) => !('progressionList' in r.system)),
   'só a vocação tem Lista de Progressão (o sistema não lê a de outros tipos)');

console.log('2) Complicações: um XP só, de criação de personagem');
const comps = PACKS.complicacoes;
ok(comps.length === 50 && comps.every((c) => ['10', '20'].includes(c.system.xp) && c.system.level === 'B'
   && !['xpBasic', 'xpAdvanced', 'xpSpecial'].some((k) => k in c.system)),
   '50 complicações com system.xp escrito (10 ou 20) e sem os três campos antigos');
const xp = (n) => doc('complicacoes', n).system.xp;
ok(['Cegueira', 'Débil', 'Desajeitado', 'Distraído', 'Doença Grave', 'Fraco'].every((n) => xp(n) === '20')
   && ['Deformação', 'Honestidade', 'Mudo', 'Pacifista', 'Ponto Fraco', 'Surdo'].every((n) => xp(n) === '10')
   && xp('Efeito Colateral [ignis]') === '10' && xp('Insanidade [Fobia]') === '10',
   'os valores do Avulso 09: -20 pontos (Cegueira, Débil, Desajeitado, Distraído, Doença Grave, Fraco) e -10 nas demais');
ok(comps.filter((c) => c.system.xp === '20').length === 6, 'seis complicações de 20, as outras 44 de 10');
ok(/Concede 20 de XP de criação de personagem/.test(doc('complicacoes', 'Cegueira').system.descBasic)
   && /Concede 10 de XP de criação de personagem/.test(doc('complicacoes', 'Mudo').system.descBasic),
   'a descrição diz que o XP é de criação');

console.log('3) Raças: o XP de raça');
ok(doc('racas', 'Humano').system.creationXp === '20' && doc('racas', 'Meio-elfo').system.creationXp === '10',
   'Humano 20 (Versátil) e Meio-elfo 10 (Versatilidade dos Humanos)');
ok(PACKS.racas.filter((r) => !['Humano', 'Meio-elfo'].includes(r.name)).every((r) => r.system.creationXp === '0'),
   'as outras raças sem XP de raça');
ok(/XP de raça: 20/.test(doc('racas', 'Humano').system.description), 'a descrição do Humano fala do XP de raça');
ok(idiomas.every((n) => doc('racas', 'Humano').system.skillList.includes(n) && doc('racas', 'Meio-elfo').system.skillList.includes(n)),
   'Humano e Meio-elfo: Idioma Adicional (Qualquer) na lista, como no livro');
const idiomaDe = { Celestial: 'Celestial', Draconiano: 'Dracônico', 'Entrópico': 'Primordial', Infernal: 'Infernal' };
ok(Object.entries(idiomaDe).every(([h, i]) => doc('herancas', h).system.skillList.filter((n) => n.startsWith('Idioma')).join() === `Idioma Adicional [${i}]`)
   && !doc('herancas', 'Psiônico').system.skillList.some((n) => n.startsWith('Idioma')),
   'heranças: o idioma de cada uma (Celestial, Dracônico, Primordial, Infernal); o Psiônico sem');

console.log('4) Migração: o que já estava no mundo recebe as listas novas');
const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);
const barb = doc('vocacoes', 'Bárbaro');
const velhaVoc = (extra = {}) => {
  const raw = JSON.parse(JSON.stringify(barb));
  raw.system.skillList = [...raw.system.skillList, ...raw.system.progressionList];
  delete raw.system.progressionList;
  raw.system.description = raw.system.description.replace(/<\/p><p>Duas listas, como no livro:[^<]*/, ' A lista inclui as habilidades iniciais e as de progressão.');
  Object.assign(raw, extra);
  return raw;
};
let antiga = velhaVoc();
let upd = mig.atualizarDefinicao(antiga, barb.system);
ok(mesmo(upd['system.skillList'], barb.system.skillList) && mesmo(upd['system.progressionList'], barb.system.progressionList)
   && upd[`flags.${MOD}.listas`] === mig.VERSAO_LISTAS && /Duas listas, como no livro/.test(upd['system.description'])
   && !/A lista inclui/.test(upd['system.description']),
   'vocação antiga (uma lista só): o que é de progressão vai para a Lista de Progressão; a descrição troca a frase');
antiga = velhaVoc();
antiga.system.skillList.push('Magia Silenciosa');
upd = mig.atualizarDefinicao(antiga, barb.system);
ok(upd['system.skillList'].at(-1) === 'Magia Silenciosa' && !upd['system.progressionList'].includes('Magia Silenciosa'),
   'o que o Mestre acrescentou à mão continua na lista inicial');
const bruxo = doc('vocacoes', 'Bruxo');
const velhoBruxo = JSON.parse(JSON.stringify(bruxo));
velhoBruxo.system.skillList = [...bruxo.system.skillList, ...bruxo.system.progressionList.map((n) => n.replace('Magia Sem ', 'Magia sem '))];
delete velhoBruxo.system.progressionList;
upd = mig.atualizarDefinicao(velhoBruxo, bruxo.system);
ok(mesmo(upd['system.skillList'], bruxo.system.skillList) && mesmo(upd['system.progressionList'], bruxo.system.progressionList),
   'a grafia antiga ("Magia sem Gestos" da 0.9.3) é reconhecida como a do livro, sem sobrar na lista inicial');
ok(mig.atualizarDefinicao(JSON.parse(JSON.stringify(barb)), barb.system) === null, 'a vocação já nova não muda');
ok(mig.atualizarDefinicao(velhaVoc({ flags: { [MOD]: { listas: '0.10.0' } } }), barb.system) === null, 'uma vez só por item (a marca em flags)');
const hum = doc('racas', 'Humano');
const velhaRaca = JSON.parse(JSON.stringify(hum));
velhaRaca.system.skillList = ['Ofícios', 'Sobrevivência'];
delete velhaRaca.system.creationXp;
upd = mig.atualizarDefinicao(velhaRaca, hum.system);
ok(upd['system.creationXp'] === '20' && mesmo(upd['system.skillList'], hum.system.skillList) && !('system.progressionList' in upd),
   'Humano antigo: XP de raça 20 e o Idioma Adicional na lista');
const anao = doc('racas', 'Anão das Montanhas');
ok(mig.atualizarDefinicao(JSON.parse(JSON.stringify(anao)), anao.system) === null, 'raça sem nada novo não muda');
const cel = doc('herancas', 'Celestial');
const velhaHer = JSON.parse(JSON.stringify(cel));
velhaHer.system.skillList = velhaHer.system.skillList.filter((n) => !n.startsWith('Idioma'));
upd = mig.atualizarDefinicao(velhaHer, cel.system);
ok(upd && upd['system.skillList'].includes('Idioma Adicional [Celestial]') && !('system.creationXp' in upd), 'Celestial antiga: ganha o Idioma Adicional [Celestial]');
// No mundo: só o Mestre ativo, só os itens do módulo.
const comoItem = (raw, extra = {}) => ({ ...raw, ...extra, updates: [], toObject() { return JSON.parse(JSON.stringify({ ...raw, ...extra })); }, async update(u) { this.updates.push(u); } });
const naFicha = comoItem(velhaVoc(), { _stats: { compendiumSource: `Compendium.${MOD}.vocacoes.Item.${barb._id}` } });
const noDiretorio = comoItem(velhaRaca);
const caseira = comoItem(velhaVoc({ name: 'Bárbaro da Casa' }));
const jaNova = comoItem(JSON.parse(JSON.stringify(doc('vocacoes', 'Mago'))));
let lidas = 0;
const pacote = (p) => ({ metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.${p}`,
  getIndex: async () => PACKS[p].map((x) => ({ name: x.name, type: x.type })),
  getDocuments: async () => { lidas++; return PACKS[p].map((x) => ({ toObject: () => JSON.parse(JSON.stringify(x)), type: x.type })); } });
const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [noDiretorio, caseira],
  actors: [{ items: [naFicha, jaNova] }], packs: ['vocacoes', 'racas', 'herancas', 'magias'].map(pacote) };
const n = await mig.migrarMundo(mundo);
ok(n === 2 && naFicha.updates.length === 1 && noDiretorio.updates[0]?.['system.creationXp'] === '20'
   && !caseira.updates.length && !jaNova.updates.length && lidas === 3,
   'ao abrir o mundo: a vocação da ficha e a raça do diretório são acertadas; a caseira e a já nova, não (e só os compêndios de definições são lidos)');
lidas = 0;
const soNovas = { ...mundo, items: [], actors: [{ items: [jaNova] }] };
// Já passou pela 0.10.0 e pela 0.12.0 (as opções de subgrupo nas listas).
jaNova.flags = { [MOD]: { listas: '0.10.0', subgrupos: '0.12.0' } };
ok(await mig.migrarMundo(soNovas) === 0 && lidas === 0, 'sem definição a acertar, o compêndio nem é aberto');
ok(await mig.migrarMundo({ ...mundo, user: { isGM: false, id: 'p1' } }) === 0, 'só o Mestre ativo migra');

console.log('5) O validador');
// Cada documento na pasta do seu compêndio, com as habilidades e os traços
// junto: as habilidades-chave e os traços embutidos apontam para eles.
const validar = (porPack) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xp-'));
  for (const [p, docs] of Object.entries({ habilidades: PACKS.habilidades, tracos: PACKS.tracos, ...porPack })) {
    fs.mkdirSync(`${tmp}/packs-source/${p}`, { recursive: true });
    docs.forEach((x, i) => fs.writeFileSync(`${tmp}/packs-source/${p}/${i}.json`, JSON.stringify(x)));
  }
  let saida = '';
  let codigo = 0;
  try { saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmp)}))`], { encoding: 'utf8' }); }
  catch (e) { codigo = e.status; saida = `${e.stdout}${e.stderr}`; }
  fs.rmSync(tmp, { recursive: true, force: true });
  return { codigo, saida };
};
let r = validar({ vocacoes: PACKS.vocacoes, racas: PACKS.racas, herancas: PACKS.herancas, complicacoes: PACKS.complicacoes });
ok(r.codigo === 0, `vocações, raças, heranças e complicações: ${r.saida.trim().split('\n')[0]}`);
const velhaComp = JSON.parse(JSON.stringify(doc('complicacoes', 'Cegueira')));
velhaComp.system.xpBasic = '20';
const semXp = JSON.parse(JSON.stringify(doc('complicacoes', 'Mudo')));
semXp.system.xp = '';
const nasDuas = JSON.parse(JSON.stringify(barb));
nasDuas.system.skillList.push('Contragolpe');
const semProg = JSON.parse(JSON.stringify(doc('vocacoes', 'Mago')));
semProg.system.progressionList = [];
const xpRuim = JSON.parse(JSON.stringify(hum));
xpRuim.system.creationXp = '20 + @bolso';
r = validar({ complicacoes: [velhaComp, semXp], vocacoes: [nasDuas, semProg], racas: [xpRuim] });
ok(r.codigo === 1 && /xpBasic: a complicação tem um XP só/.test(r.saida) && /complicação sem XP escrito/.test(r.saida)
   && /nas duas listas/.test(r.saida) && /vocação sem Lista de Progressão/.test(r.saida) && /creationXp/.test(r.saida),
   'o validador recusa: os campos antigos de XP, a complicação sem XP, a habilidade nas duas listas, a vocação sem progressão e o XP de raça com variável que não existe');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
