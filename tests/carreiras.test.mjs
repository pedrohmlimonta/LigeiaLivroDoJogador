// Testes dos PV e PM das CARREIRAS (pedido de 16/12, 12:31 — sistema de 16/12): node tests/carreiras.test.mjs
// (após python3 scripts/generate.py). A carreira concede PV e PM como a vocação: os Bônus de PV/PM
// ficam nos campos dela (somam-se aos da vocação e saem junto com a carreira). Até a 0.26.0 o bônus
// ia num traço concedido ("Característica do <carreira>"). Confere o compêndio, o critério da
// migração e a passada no mundo (a carreira das fichas recebe o bônus; o traço antigo sai da ficha
// que tem a carreira, para o bônus não contar duas vezes).
import fs from 'fs';

globalThis.ui = { notifications: { info() {}, warn() {} } };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const pack = (p) => fs.readdirSync(`${raiz}/packs-source/${p}`).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`${raiz}/packs-source/${p}/${f}`, 'utf8')));
const CARREIRAS = pack('carreiras');
const VOCACOES = pack('vocacoes');
const TRACOS = pack('tracos');
const copia = (x) => JSON.parse(JSON.stringify(x));
const carreira = (nome) => {
  const d = CARREIRAS.find((x) => x.name === nome);
  if (!d) throw new Error(nome);
  return copia(d);
};

const mig = await import(new URL('../esmodules/migracoes.mjs', import.meta.url).href);

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) falhas++; };

console.log('1) O compêndio: a característica de cada carreira nos Bônus de PV/PM');
const LIVRO = { 'Arquimago': ['0', '2'], 'Assassino': ['1', '0'], 'Legionário': ['3', '0'], 'Sacerdote': ['1', '0'] };
ok(CARREIRAS.length === 4 && CARREIRAS.every((c) => LIVRO[c.name]), 'as 4 carreiras da Sessão 16');
for (const c of CARREIRAS) {
  const [hp, mp] = LIVRO[c.name] ?? [];
  const m = /Características: \+(\d+) Pontos? de (Vida|Magia) Máximos?\./.exec(c.system.description);
  const doTexto = m ? (m[2] === 'Vida' ? [m[1], '0'] : ['0', m[1]]) : null;
  ok(c.system.hpBonus === hp && c.system.mpBonus === mp && doTexto?.[0] === hp && doTexto?.[1] === mp,
     `${c.name}: Bônus de PV ${c.system.hpBonus}, de PM ${c.system.mpBonus} — o que a linha "Características" do livro diz`);
}
ok(CARREIRAS.every((c) => !(c.system.grantedTraits ?? []).length), 'nenhuma carreira concede mais o traço "Característica do ..." (o bônus está nela)');
ok(!TRACOS.some((t) => /^Característica do /.test(t.name)), 'os quatro traços que levavam o bônus saíram do compêndio de traços');
const statPvPm = [...CARREIRAS, ...VOCACOES].flatMap((d) => (d.system.grantedTraits ?? [])
  .flatMap((t) => (t.system?.effects ?? []).filter((e) => e.type === 'stat' && ['hp', 'mp'].includes(e.target)).map(() => `${d.name}: ${t.name}`)));
ok(!statPvPm.length, `nenhuma vocação ou carreira põe PV/PM máximos num traço concedido${statPvPm.length ? `: ${statPvPm.join('; ')}` : ''}`);
ok(VOCACOES.length === 12 && VOCACOES.every((v) => /^\d+$/.test(v.system.hpBonus) && /^\d+$/.test(v.system.mpBonus)),
   'as vocações seguem com os delas (vocação e carreira somam-se no sistema)');

console.log('2) A migração: o critério (uma carreira)');
// A carreira como a 0.26.0 deixava na ficha: sem os campos (o sistema dá "0") e com o traço concedido.
const TRACO_VELHO = (nome, alvo, valor) => ({ name: `Característica do ${nome}`, img: 'icons/svg/upgrade.svg',
  system: { source: 'other', description: '<p>…</p>', effects: [{ type: 'stat', target: alvo, value: String(valor), level: 'all' }], actions: [] } });
const velha = (nome, alvo, valor, extra = {}) => {
  const d = carreira(nome);
  d.system.hpBonus = '0';
  d.system.mpBonus = '0';
  d.system.grantedTraits = [TRACO_VELHO(nome, alvo, valor)];
  d.flags = {};
  return Object.assign(d, extra);
};
const comp = (nome) => carreira(nome).system;
let upd = mig.acertarRecursosDaCarreira(velha('Legionário', 'hp', 3), comp('Legionário'));
ok(upd && upd['system.hpBonus'] === '3' && !('system.mpBonus' in upd) && Array.isArray(upd['system.grantedTraits'])
   && !upd['system.grantedTraits'].length && upd[`flags.${MOD}.recursos`] === '0.27.0' && mig.VERSAO_RECURSOS_CARREIRA === '0.27.0',
   'Legionário de antes: +3 PV no campo da carreira, e o traço sai da lista dos concedidos (marca da 0.27.0)');
upd = mig.acertarRecursosDaCarreira(velha('Arquimago', 'mp', 2), comp('Arquimago'));
ok(upd && upd['system.mpBonus'] === '2' && !('system.hpBonus' in upd), 'Arquimago de antes: +2 PM (o PV fica como está)');
const aMao = velha('Legionário', 'hp', 3);
aMao.system.hpBonus = '4';
upd = mig.acertarRecursosDaCarreira(aMao, comp('Legionário'));
ok(upd && !('system.hpBonus' in upd) && upd['system.grantedTraits'].length === 0, 'o campo que alguém já preencheu fica (4); o traço concedido sai do mesmo jeito');
const outros = velha('Assassino', 'hp', 1);
outros.system.grantedTraits.push({ name: 'Sombra', img: '', system: { effects: [] } });
upd = mig.acertarRecursosDaCarreira(outros, comp('Assassino'));
ok(upd && upd['system.grantedTraits'].map((t) => t.name).join() === 'Sombra', 'um traço concedido que o Mestre pôs na carreira fica');
ok(mig.acertarRecursosDaCarreira(velha('Legionário', 'hp', 3, { flags: { [MOD]: { recursos: '0.27.0' } } }), comp('Legionário')) === null,
   'uma vez só por carreira (quem zerar o campo depois não o vê voltar)');
ok(mig.acertarRecursosDaCarreira(carreira('Legionário'), comp('Legionário')) === null, 'a carreira do compêndio novo já está em dia');
ok(mig.acertarRecursosDaCarreira(velha('Legionário', 'hp', 3), null) === null
   && mig.acertarRecursosDaCarreira({ ...velha('Legionário', 'hp', 3), type: 'vocacao' }, comp('Legionário')) === null,
   'sem a carreira do compêndio, ou sem ser carreira: nada');
ok(mig.tracoDaCarreira('Sacerdote') === 'Característica do Sacerdote', 'o nome do traço antigo');

console.log('3) A migração no mundo (o Mestre ativo, ao abrir)');
// Documentos falsos: update aplica as chaves com ponto; delete tira da ficha.
const aplicar = (raw, u) => {
  for (const [k, v] of Object.entries(u)) {
    const partes = k.split('.');
    let o = raw;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = v;
  }
};
const doc = (raw, ator = null) => ({
  raw, parent: ator, apagado: false, updates: [],
  get name() { return raw.name; }, get type() { return raw.type; },
  get flags() { return raw.flags; }, get _stats() { return raw._stats; },
  toObject() { return copia(raw); },
  async update(u) { this.updates.push(u); aplicar(raw, u); },
  async delete() {
    if (this.apagado) throw new Error('já apagado');
    this.apagado = true;
    ator.items.splice(ator.items.indexOf(this), 1);
  },
});
const ator = (nome) => ({ name: nome, items: [] });
const poe = (a, raw) => { const d = doc(raw, a); a.items.push(d); return d; };
const tracoNaFicha = (nome, alvo, valor) => ({ name: `Característica do ${nome}`, type: 'traco', flags: {},
  system: copia(TRACO_VELHO(nome, alvo, valor).system) });

const brutus = ator('Brutus');         // Guerreiro Legionário: tem a carreira e o traço
const carBrutus = poe(brutus, velha('Legionário', 'hp', 3));
const tracoBrutus = poe(brutus, tracoNaFicha('Legionário', 'hp', 3));
const outroTraco = poe(brutus, { name: 'Filhos de Grumbar', type: 'traco', flags: {}, system: { effects: [] } });
const lia = ator('Lia');               // só o traço (a carreira saiu antes): ele ainda dá o bônus ali
const tracoLia = poe(lia, tracoNaFicha('Assassino', 'hp', 1));
const noMundo = doc(velha('Arquimago', 'mp', 2));
const caseira = doc({ ...velha('Legionário', 'hp', 3), name: 'Legionário da Casa' });
const pacote = (nome, docs) => ({ metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.${nome}`,
  getIndex: async () => docs.map((x) => ({ name: x.name, type: x.type })),
  getDocuments: async () => docs.map(copia) });
const mundo = {
  user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } },
  items: [noMundo, caseira], actors: [brutus, lia],
  packs: [pacote('carreiras', CARREIRAS), pacote('vocacoes', VOCACOES), pacote('tracos', TRACOS)],
};
const avisos = [];
globalThis.ui.notifications.info = (m) => avisos.push(m);
const n = await mig.migrarMundo(mundo);
ok(carBrutus.raw.system.hpBonus === '3' && !carBrutus.raw.system.grantedTraits.length && carBrutus.raw.flags[MOD].recursos === '0.27.0',
   'a carreira na ficha: +3 PV no campo, sem o traço na lista');
ok(tracoBrutus.apagado && !brutus.items.includes(tracoBrutus) && brutus.items.includes(outroTraco),
   'na ficha que tem a carreira, o traço "Característica do Legionário" sai (o bônus não conta duas vezes); os outros traços ficam');
ok(!tracoLia.apagado && lia.items.includes(tracoLia), 'na ficha sem a carreira, o traço fica — é ele que dá o bônus ali');
ok(noMundo.raw.system.mpBonus === '2' && !noMundo.raw.system.grantedTraits.length, 'a carreira do mundo (fora das fichas) também');
ok(!caseira.updates.length, 'a carreira caseira (outro nome, fora do módulo) não é tocada');
ok(n === 3 && avisos.some((m) => /2 carreira\(s\) passaram a conceder os PV e PM/.test(m) && /1 traço\(s\) "Característica do \.\.\." saíram das fichas/.test(m)),
   `o aviso ao Mestre: 2 carreiras e 1 traço (${n} mudanças)`);
const n2 = await mig.migrarMundo(mundo);
ok(n2 === 0 && carBrutus.updates.length === 1, 'ao abrir de novo, nada muda');
const jogador = { ...mundo, user: { isGM: false, id: 'j1' } };
ok(await mig.migrarMundo(jogador) === 0, 'só o Mestre ativo migra');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
