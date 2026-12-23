// Testes do NOME DOS EFEITOS (pedido de 23/12, 16:47 — o efeito aplicado leva o nome de onde veio):
// node tests/nomes.test.mjs (depois de python3 scripts/generate.py). Com LIGEIA_SISTEMA=<pasta do sistema>,
// confere também com o código do sistema (a imunidade pelo nome e o tirar pelo nome).
//   - as regras: o nome do item no efeito, os degraus com o nome do que são, o texto ao lado só onde é
//     preciso (o dano contínuo de um tipo, os cuidados médicos), o efeito que é só texto, a ação de escolher,
//     os sustentados com o mesmo nome, o veneno e o que o item tira pelo nome como estão; o caminho de volta;
//     o item renomeado;
//   - o compêndio inteiro: todo efeito com o nome do item; os Anéis de Imunidade e a Marca da Mácula ainda
//     recusam o dano contínuo pelo nome; a Medicina ainda tira o que os cuidados médicos tiram;
//   - a Criação de Magias (o nome da magia criada; a descrição diz o que cada efeito faz), o Encantamento
//     (o item encantado; a magia do item conjurador), o gancho do nome na mesa e a migração da 0.39.0.
import fs from 'fs';

class ApplicationV2 { constructor(o = {}) { this.options = o; } }
globalThis.foundry = { utils: { escapeHTML: (s) => String(s), deepClone: (x) => JSON.parse(JSON.stringify(x)) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };

const raiz = new URL('..', import.meta.url).pathname;
const N = await import('../esmodules/nomes.mjs');
const L = await import('../esmodules/vinculos.mjs');
const LM = await import('../esmodules/vinculos-mesa.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const ap = (label, fxType, fxTarget, fxValue = '1', extra = {}) => ({
  label, fxType, fxTarget, fxValue: String(fxValue), fxAll: false, durationMode: 'scene', durationRounds: '1',
  resist: false, resistAttr: 'vigor', resistVsCast: true, resistDc: '0', resistReroll: false, fxSustain: 'none',
  tickAmount: '0', tickType: '', tickHealAmount: '0', grantTempHp: '0', fxFile: '', fxAaConfig: null, fxAaName: '',
  fxPolarity: 'positive', fxNature: 'magical', escalation: [], grants: [], fxTargetAction: '', ...extra,
});
const item = (name, actions) => ({ name, type: 'magia', system: { actions } });

console.log('1) As regras');
{
  const arm = L.vincularItem(item('Armadura Arcana', [{ targetMode: 'self', appliesEffects: [
    ap('Armadura Arcana: RD 1 corte', 'rd', 'corte'), ap('Armadura Arcana: RD 1 perfuração', 'rd', 'perfuracao'), ap('Armadura Arcana: RD 1 concussão', 'rd', 'concussao')] }]));
  const [a0] = arm.system.actions[0].appliesEffects;
  ok(arm.system.actions[0].appliesEffects.length === 1 && a0.label === 'Armadura Arcana' && a0.escalation.map((d) => d.label).join() === 'RD 1 perfuração,RD 1 concussão',
     'a Armadura Arcana: o efeito com o nome da magia; dentro, a Proteção de perfuração e a de concussão, com o nome do que são (sem repetir o da magia)');
  const fogo = L.vincularItem(item('Esfera Ígnea', [{ targetMode: 'target', appliesEffects: [
    ap('Dano contínuo de fogo (Agilidade anula)', 'condition', 'dano_continuo', '0', { tickAmount: '1', tickType: 'fogo', resist: true, resistAttr: 'agilidade', fxPolarity: 'negative' })] }]));
  const necro = L.vincularItem(item('Raio Necrótico', [{ targetMode: 'target', appliesEffects: [
    ap('Dano contínuo necrótico (Vigor anula)', 'condition', 'dano_continuo', '0', { tickAmount: '1', tickType: 'necrotico', resist: true, fxPolarity: 'negative' })] }]));
  ok(fogo.system.actions[0].appliesEffects[0].label === 'Esfera Ígnea (dano contínuo de fogo)'
     && necro.system.actions[0].appliesEffects[0].label === 'Raio Necrótico (dano contínuo necrótico)',
     'o dano contínuo de um tipo fica ao lado do nome ("Esfera Ígnea (dano contínuo de fogo)"; o necrótico, o psíquico e o sônico com o adjetivo) — é por ele que os Anéis de Imunidade o recusam');
  const cego = L.vincularItem(item('Golpe Cegante', [{ targetMode: 'target', appliesEffects: [ap('Cego (até cuidados médicos)', 'condition', 'cego', '0', { fxPolarity: 'negative' })] }]));
  ok(cego.system.actions[0].appliesEffects[0].label === 'Golpe Cegante (até cuidados médicos)',
     'os cuidados médicos também ("Golpe Cegante (até cuidados médicos)") — é por eles que a Medicina o tira');
  const texto = L.vincularItem({ name: 'Sela de Corrida (Maior)', type: 'equipamento', system: { actions: [{ targetMode: 'self', appliesEffects: [
    ap('✦ Corrida: a montaria recebe +10m de Deslocamento', 'bonus', 'all', '0')] }] } });
  ok(texto.system.actions[0].appliesEffects[0].label === 'Sela de Corrida (Maior): a montaria recebe +10m de Deslocamento',
     'o efeito que é só texto: o texto depois do nome (sem o "✦ Corrida:" da propriedade, que o nome já diz)');
  const escolha = L.vincularItem(item('Melhoria Arcana', [{ targetMode: 'target', applyAllEffects: false, appliesEffects: [
    ap('1D em Força', 'dice', 'forca'), ap('Melhoria Arcana: 1D em Agilidade', 'dice', 'agilidade')] }]));
  ok(escolha.system.actions[0].appliesEffects.map((e) => e.label).join() === 'Melhoria Arcana: 1D em Força,Melhoria Arcana: 1D em Agilidade',
     'a ação de escolher na hora: cada opção com o nome na frente e o que ela é (a caixa as mostra lado a lado)');
  const sust = L.vincularItem(item('Controlar a Terra', [{ targetMode: 'target', appliesEffects: [
    ap('Caído', 'condition', 'caido', '0', { fxSustain: 'standard', fxPolarity: 'negative' }),
    ap('Magia Corrosiva: Dano contínuo de ácido (Vigor anula)', 'condition', 'dano_continuo', '0', { fxSustain: 'standard', tickAmount: '1', tickType: 'acido', resist: true, fxPolarity: 'negative' })] }]));
  const sl = sust.system.actions[0].appliesEffects.map((e) => e.label);
  ok(sl.length === 2 && sl.every((l) => l === 'Controlar a Terra (dano contínuo de ácido)'),
     'os sustentados de uma ação: o mesmo nome (a sustentação cobra uma ação por nome) — o do item, com o texto de todos');
  const veneno = ap('☠ Veneno de Aranha', 'condition', 'dano_continuo', '0', { tickAmount: '1', tickType: 'veneno', resist: true });
  const invis = ap('Indefeso (Magia Invisível)', 'condition', 'indefeso', '0');
  const fica = L.vincularItem(item('Raio Arcano', [{ targetMode: 'target', appliesEffects: [veneno] }, { targetMode: 'target', appliesEffects: [invis] },
    { targetMode: 'target', removesEffects: [{ mode: 'label', value: 'Indefeso (Magia Invisível)', enabled: true }] }]));
  ok(fica.system.actions[0].appliesEffects[0].label === '☠ Veneno de Aranha' && fica.system.actions[1].appliesEffects[0].label === 'Indefeso (Magia Invisível)',
     'ficam como estão: o veneno (já com o nome dele; a mesa o acha por ele) e o efeito que o próprio item tira pelo nome (o da Magia Invisível)');
  ok(JSON.stringify(L.vincularItem(copia(arm))) === JSON.stringify(arm) && JSON.stringify(L.vincularItem(copia(sust))) === JSON.stringify(sust)
     && JSON.stringify(L.vincularItem(copia(texto))) === JSON.stringify(texto),
     'vincular de novo dá o mesmo (o nome volta a dizer o que faz antes, e ganha o nome de novo depois)');
  const volta = L.desvincularItem(copia(arm)).system.actions[0].appliesEffects;
  ok(volta.map((e) => e.label).join() === 'RD 1 corte,RD 1 perfuração,RD 1 concussão' && volta[0]._rotuloDerivado === true,
     'o caminho de volta: o efeito que só tinha o nome do item diz o que faz ("RD 1 corte", tirado dos dados)');
  const volta2 = L.desvincularItem(copia(cego)).system.actions[0].appliesEffects[0];
  ok(volta2.label === 'Cego (até cuidados médicos)', '…com os cuidados médicos, se ele os tinha');
  ok(N.descreverAplicavel(ap('', 'set', 'bloqueio', '@mente')) === 'Bloqueio com Mente' && N.descreverAplicavel(ap('', 'dice', 'mente', '-1')) === '-1D Mente'
     && N.descreverAplicavel(ap('', 'bonus', 'all', '0', { tickHealAmount: '1', tickHealResource: 'hp' })) === 'Cura contínua (1 PV por turno)'
     && N.descreverAplicavel(ap('', 'rd', 'perfuracao', 'ceil(@nivel/2)')) === 'RD metade do Nível perfuração',
     'o que o efeito faz, em palavras: "Bloqueio com Mente", "-1D Mente", "Cura contínua (1 PV por turno)", "RD metade do Nível perfuração"');
  ok(N.semPrefixoDoNome('Pele de Escamas (A): +1 Proteção corte', 'Pele de Escamas') === '+1 Proteção corte'
     && N.semPrefixoDoNome('Aura Divina (Natureza): Proteção 1 (veneno)', 'Primeiro Aspecto [Natureza]') === 'Aura Divina (Natureza): Proteção 1 (veneno)'
     && N.semPrefixoDoNome('Armadura Arcana: RD 1 perfuração', 'Couraça do Dragão', ['Armadura Arcana']) === 'RD 1 perfuração',
     'o prefixo que sai: o do item (com o nível entre parênteses) e o de onde ele veio; o que diz outra coisa (a Aura Divina) fica');
  // O item renomeado: os efeitos que levavam o nome velho levam o novo; o que a pessoa renomeou à mão fica.
  const ren = copia(sust.system.actions);
  ren[0].appliesEffects.push(ap('Meu nome', 'bonus', 'forca'));
  ok(N.renomearEfeitos(ren, 'Controlar a Terra', 'Domínio da Pedra') === 2
     && ren[0].appliesEffects.map((e) => e.label).join() === 'Domínio da Pedra (dano contínuo de ácido),Domínio da Pedra (dano contínuo de ácido),Meu nome',
     'renomear o item: "Velho (…)" vira "Novo (…)"; o que tem outro nome fica');
  const pele = [{ appliesEffects: [ap('Pele', 'rd', 'corte'), ap('Pele de Escamas', 'rd', 'fogo'), ap('Pele — texto', 'bonus', 'all', '0'), ap('Peles', 'rd', 'frio')] }];
  ok(N.renomearEfeitos(pele, 'Pele', 'Couro') === 2 && pele[0].appliesEffects.map((e) => e.label).join() === 'Couro,Pele de Escamas,Couro — texto,Peles',
     '…só o nome inteiro, seguido do fim, de "(", ":" ou "—" ("Pele" não pega "Pele de Escamas" nem "Peles")');
}

console.log('2) O compêndio inteiro');
const docs = [];
for (const pack of fs.readdirSync(`${raiz}/packs-source`)) {
  for (const f of fs.readdirSync(`${raiz}/packs-source/${pack}`)) docs.push({ pack, doc: JSON.parse(fs.readFileSync(`${raiz}/packs-source/${pack}/${f}`, 'utf8')) });
}
const pegar = (pack, nome) => docs.find((x) => x.pack === pack && x.doc.name === nome)?.doc;
const instantaneos = (d) => [d, ...(d.system?.grantedTraits ?? []), ...(d.system?.keySkills ?? []), ...(d.flags?.['ligeia-livro-do-jogador']?.encantamentos ?? []).map((e) => e.antes).filter(Boolean)];
const aplicados = docs.flatMap(({ pack, doc }) => instantaneos(doc).flatMap((it) => (it.system?.actions ?? [])
  .flatMap((a) => (a.appliesEffects ?? []).map((e) => ({ pack, it, a, e })))));
{
  const sem = aplicados.filter((x) => !N.comecaPeloNome(x.e.label, x.it.name));
  ok(aplicados.length > 1700 && !sem.length, `os ${aplicados.length} efeitos aplicados do compêndio têm o nome do item${sem.length ? ` (sem: ${sem.slice(0, 3).map((x) => `${x.it.name} → ${x.e.label}`).join('; ')})` : ''}`);
  const repetem = aplicados.flatMap((x) => (x.e.escalation ?? []).filter(L.ehVinculado).filter((d) => N.dobrar(d.label).startsWith(`${N.dobrar(x.it.name)}:`)));
  ok(!repetem.length, 'nenhum degrau repete o nome do item na frente (o efeito já o tem)');
  const escolhas = docs.flatMap(({ doc }) => (doc.system?.actions ?? []).filter((a) => a.applyAllEffects === false && (a.appliesEffects ?? []).length > 1));
  ok(escolhas.length > 40 && escolhas.every((a) => new Set(a.appliesEffects.map((e) => e.label)).size === a.appliesEffects.length),
     `as ${escolhas.length} ações de escolher na hora: cada opção com um nome diferente`);
  const arm = pegar('magias', 'Armadura Arcana').system.actions[0].appliesEffects;
  const furia = pegar('habilidades', 'Fúria').system.actions[0].appliesEffects;
  ok(arm.length === 1 && arm[0].label === 'Armadura Arcana' && arm[0].escalation.map((d) => d.label).join() === 'RD 1 perfuração,RD 1 concussão'
     && furia.every((e) => e.label === 'Fúria') && furia[1].escalation.map((d) => d.label).join() === '-1D Mente,RD perfuração (metade do Nível),RD concussão (metade do Nível)',
     'a Armadura Arcana e a Fúria, como ficam na ficha de quem as recebe');
}
{
  // A imunidade pelo nome (a do sistema: o nome do efeito, sem acento nem maiúscula, contém o trecho).
  // (as aplicadas pelas ações e as passivas do item)
  const trechos = (d) => [
    ...d.system.actions.flatMap((a) => L.desvincularEfeitos(a.appliesEffects ?? [])).filter((e) => e.fxType === 'immune').map((e) => String(e.fxTarget)),
    ...(d.system.effects ?? []).filter((e) => e.type === 'immune').map((e) => String(e.target)),
  ].filter((t) => t.startsWith('efeito:')).map((t) => N.dobrar(t.slice(7)));
  const recusa = (lista, label) => lista.some((t) => t && N.dobrar(label).includes(t));
  const continuos = aplicados.filter((x) => N.danoContinuoDe(x.e));
  const aneis = docs.filter(({ doc }) => /^Anel de Imunidade/.test(doc.name) && trechos(doc).length).map(({ doc }) => doc);
  let certos = 0;
  let errados = 0;
  for (const x of continuos) {
    for (const anel of aneis) {
      const tipo = trechos(anel)[0].replace(/^dano continuo (de )?/, '');
      const doTipo = N.dobrar(N.ROTULO_DANO[x.e.tickType] ?? '') === tipo;
      if (recusa(trechos(anel), x.e.label) === doTipo) certos++; else errados++;
    }
  }
  ok(continuos.length > 40 && aneis.length >= 9 && !errados,
     `os ${aneis.length} Anéis de Imunidade (Maior) recusam pelo nome o dano contínuo do tipo deles, e só ele, nos ${continuos.length} efeitos de dano contínuo do compêndio (${certos} conferências)`);
  const macula = trechos(pegar('habilidades', 'Marca da Mácula'));
  const venenosos = continuos.filter((x) => x.e.tickType === 'veneno');
  ok(macula.includes('veneno') && venenosos.length && venenosos.every((x) => recusa(macula, x.e.label)),
     `a Marca da Mácula (imune a veneno, pelo nome) recusa os ${venenosos.length} danos contínuos de veneno`);
  const medicina = pegar('habilidades', 'Medicina').system.actions.flatMap((a) => a.removesEffects ?? []).filter((r) => r.mode === 'label').map((r) => N.dobrar(r.value));
  const tira = aplicados.filter((x) => medicina.some((v) => N.dobrar(x.e.label).includes(v))).map((x) => x.it.name);
  ok(medicina.includes('cuidados medicos') && ['Golpe Cegante', 'Nuvem Tóxica', 'Toque Venenoso'].every((n) => tira.includes(n)),
     `a Medicina tira pelo nome o que os cuidados médicos tiram (${[...new Set(tira)].join(', ')})`);
  // Com o sistema de verdade.
  const sis = process.env.LIGEIA_SISTEMA ? `${process.env.LIGEIA_SISTEMA}/module/helpers/effects.mjs` : '';
  if (sis && fs.existsSync(sis)) {
    globalThis.CONFIG ??= { LIGEIA: { conditions: {}, damageTypes: {}, sizes: {}, arcaneWords: [] } };
    globalThis.game ??= { settings: { get: () => true }, modules: { get: () => null } };
    const E = await import(sis);
    const ator = { system: { immunities: { label: trechos(pegar('itens-magicos', 'Anel de Imunidade a Fogo (Maior)')), item: [] } } };
    const esfera = pegar('magias', 'Esfera Ígnea').system.actions[0].appliesEffects.find((e) => e.fxTarget === 'dano_continuo');
    const gelo = pegar('magias', 'Raio de Gelo').system.actions[0].appliesEffects[0];
    const golpe = pegar('habilidades', 'Golpe Cegante').system.actions.at(-1).appliesEffects[0];
    const lista = [{ label: golpe.label, polarity: 'negative', nature: 'natural' }, { label: 'Raio de Gelo', polarity: 'negative', nature: 'magical' }];
    ok(E.immunityReasonFor(ator, { label: esfera.label }) && !E.immunityReasonFor(ator, { label: gelo.label })
       && E.matchEffectsToRemove(lista, { mode: 'label', value: 'cuidados médicos' }).join() === '0',
       `no sistema (immunityReasonFor, matchEffectsToRemove): o Anel de Imunidade a Fogo recusa "${esfera.label}", e não "${gelo.label}"; a Medicina tira "${golpe.label}"`);
  }
}

console.log('3) A Criação de Magias, o Encantamento e a mesa');
const magias = docs.filter((x) => x.pack === 'magias').map((x) => x.doc)
  .map((raw) => ({ id: raw._id, name: raw.name, type: 'magia', system: raw.system, flags: raw.flags ?? {},
    toObject() { return copia({ _id: raw._id, name: raw.name, type: 'magia', img: raw.img, system: raw.system, flags: raw.flags ?? {} }); } }));
globalThis.game = { packs: new Map([['ligeia-livro-do-jogador.magias', { getDocuments: async () => magias }]]), items: [], actors: [] };
const sf = await import('../esmodules/spellforge.mjs');
const enc = await import('../esmodules/encantamento.mjs');
const metaPorNome = (n) => { for (const [w, l] of Object.entries(sf.METAMAGIAS)) { const m = l.find((x) => x.name === n); if (m) return [w, m]; } return null; };
const criar = (nome, tier, metas = [], nomeNovo = '') => {
  const b = magias.find((m) => m.name === nome);
  const st = { base: b, tier, nome: nomeNovo, palavra1: b.system.wordId, pecs: [], ajuste: 0 };
  metas.forEach((mn, i) => { const [w, m] = metaPorNome(mn); Object.assign(st, { [`palavra${i + 2}`]: w, [`meta${i + 2}`]: m, [`escolha${i + 2}`]: {} }); });
  return sf.construirMagia(st, { animar: false });
};
{
  const cour = await criar('Armadura Arcana', 'Maior', [], 'Couraça do Dragão');
  const c0 = cour.system.actions[0].appliesEffects;
  ok(c0.length === 1 && c0[0].label === 'Couraça do Dragão' && c0[0].escalation.map((d) => d.label).join() === 'RD 3 perfuração,RD 3 concussão'
     && /RD 3 corte; RD 3 perfuração; RD 3 concussão/.test(cour.system.description),
     'a magia criada com outro nome ("Couraça do Dragão", da Armadura Arcana Maior): o efeito com o nome dela, os de dentro sem o da base — e a descrição diz o que cada um faz');
  const padrao = await criar('Armadura Arcana', 'Menor');
  ok(padrao.name === 'Armadura Arcana (Menor)' && padrao.system.actions[0].appliesEffects[0].label === 'Armadura Arcana (Menor)',
     'sem nome escolhido, o da oficina: "Armadura Arcana (Menor)"');
  const terra = await criar('Controlar a Terra', 'Maior', ['Magia Corrosiva', 'Magia Ardente']);
  const tl = terra.system.actions[0].appliesEffects;
  ok(tl.length === 3 && tl.every((e) => e.fxSustain !== 'none' && e.label === `${terra.name} (dano contínuo de ácido; dano contínuo de fogo)`),
     'Controlar a Terra com a Corrosiva e a Ardente: o Caído e os dois danos contínuos, sustentados, com o mesmo nome — uma sustentação');
  const invis = await criar('Raio Arcano', 'Intermediária', ['Magia Invisível']);
  const antes = invis.system.actions.find((a) => (a.appliesEffects ?? []).some((e) => e.fxTarget === 'indefeso'));
  const depois = invis.system.actions.find((a) => (a.removesEffects ?? []).some((r) => r.mode === 'label'));
  ok(antes.appliesEffects[0].label === 'Indefeso (Magia Invisível)' && N.dobrar(antes.appliesEffects[0].label).includes(N.dobrar(depois.removesEffects[0].value)),
     'a Magia Invisível: o Indefeso de antes da rolagem fica com o nome que a ação de depois procura para tirá-lo');
  // O Encantamento: o item encantado e a magia do item conjurador.
  const P = (id) => enc.PROPRIEDADES.find((x) => x.id === id);
  const cinto = { _id: 'c1', name: 'Cinto', type: 'equipamento', img: '', flags: {}, system: { category: 'Cinto', tags: [], qty: 1, actions: [], effects: [], enchantments: [], description: '' } };
  const encantado = enc.construirEncantamento(cinto, { escolhas: [{ prop: P('saeculorum-reflexos-rapidos'), palavra: 'saeculorum' }] }, { animar: false });
  ok(encantado.system.actions.flatMap((a) => a.appliesEffects ?? []).every((e) => e.label.startsWith(encantado.name)),
     `o item encantado: os efeitos com o nome dele ("${encantado.name}")`);
  const varinha = { _id: 'v1', name: 'Varinha de Fogo', type: 'equipamento', img: '', flags: {}, system: { category: 'Foco', tags: [], qty: 1, actions: [], effects: [], enchantments: [], description: '' } };
  const conj = enc.construirItemConjurador(varinha, { magia: magias.find((m) => m.name === 'Esfera Ígnea') });
  const rec = conj.flags['ligeia-livro-do-jogador'].encantamentos[0];
  const vinc = enc.dadosDaMagiaDoItem({ id: 'v1', name: conj.name }, rec);
  ok(vinc.name === 'Esfera Ígnea (Varinha de Fogo)' && vinc.system.actions[0].appliesEffects.some((e) => e.label === 'Esfera Ígnea (Varinha de Fogo) (dano contínuo de fogo)')
     && /aplica Dano contínuo de fogo/.test(conj.system.description),
     'o item conjurador: a magia vinculada na ficha aplica com o nome dela — o da magia e o do item ("Esfera Ígnea (Varinha de Fogo)"); a descrição do item diz o que ela aplica');
}
{
  // O gancho do nome: a magia renomeada na ficha.
  const dados = copia(pegar('magias', 'Esfera Ígnea'));
  const changes = { name: 'Bola de Fogo' };
  LM.aoPreAtualizarItem({ name: dados.name, _source: dados }, changes);
  const novas = changes.system?.actions ?? [];
  ok(novas.length && novas.flatMap((a) => a.appliesEffects ?? []).every((e) => e.label.startsWith('Bola de Fogo'))
     && novas[0].appliesEffects.some((e) => e.label === 'Bola de Fogo (dano contínuo de fogo)'),
     'renomear a magia na ficha: os efeitos passam a ter o nome novo (a gravação leva as ações junto)');
  const doForm = { name: 'Bola de Fogo', system: { actions: copia(dados.system.actions) } };
  doForm.system.actions[0].appliesEffects[0].label = 'Chamas do Pedro';
  LM.aoPreAtualizarItem({ name: dados.name, _source: dados }, doForm);
  ok(doForm.system.actions[0].appliesEffects[0].label === 'Chamas do Pedro', '…o efeito que a pessoa renomeou à mão fica como ela deixou');
  const semNome = { system: { actions: copia(dados.system.actions) } };
  LM.aoPreAtualizarItem({ name: dados.name, _source: dados }, semNome);
  ok(JSON.stringify(semNome.system.actions) === JSON.stringify(dados.system.actions), '…e sem mudar de nome, nada muda');
}
{
  // A migração da 0.39.0: o item vinculado da 0.38 (com os nomes do que cada efeito faz) ganha o nome do item.
  const arm = copia(pegar('magias', 'Armadura Arcana'));
  arm.system.actions[0].appliesEffects[0].label = 'Armadura Arcana: RD 1 corte';
  arm.system.actions[0].appliesEffects[0].escalation.forEach((d) => { d.label = `Armadura Arcana: ${d.label}`; });
  arm.flags = { 'ligeia-livro-do-jogador': { vinculos: '0.38.0' } };
  const up = LM.acertarVinculos(arm);
  const e0 = up?.['system.actions'][0].appliesEffects[0];
  ok(LM.VERSAO_VINCULOS === '0.39.0' && e0?.label === 'Armadura Arcana' && e0.escalation.map((d) => d.label).join() === 'RD 1 perfuração,RD 1 concussão'
     && up['flags.ligeia-livro-do-jogador.vinculos'] === '0.39.0',
     'a migração da 0.39.0: a Armadura Arcana da ficha (vinculada na 0.38, com "Armadura Arcana: RD 1 corte") passa a ter o nome da magia');
  const depois = { ...arm, system: { actions: up['system.actions'] }, flags: {} };
  ok(LM.acertarVinculos(depois) === null && LM.acertarVinculos(copia(pegar('magias', 'Esfera Ígnea'))) === null,
     '…e o que já está como o do compêndio fica como está');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
