// Testes dos ATIVÁVEIS QUE DESLIGAM SOZINHOS (sistema de 29/12: a "Duração ligado" do item ativável;
// pedido de 29/12, 17:06): node tests/ativaveis.test.mjs (após python3 scripts/generate.py).
//   - o compêndio: o Golpe de Sorte ativável (ligado no Avançado, 1 PH, o crítico automático nos
//     ataques, 1 turno) e o Básico como registro; só ele com a duração ligado (e só em ativável);
//   - o validador: o modo da duração, a quantidade, a duração num item passivo, o prazo gravado;
//   - a migração 0.60.0: o Golpe de Sorte das fichas (o de antes) vira o do compêndio, uma vez; o
//     mudado à mão fica; no mundo, pelo Mestre ativo, com o aviso.
// O ativável desligando de verdade (o sistema): tests/ativaveis-sistema.test.mjs.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

class ApplicationV2 { constructor(o = {}) { this.options = o; } async render() { return this; } }
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(m), warn() {} } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };
globalThis.game = { packs: new Map(), items: [] };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const ler = (pack) => fs.readdirSync(path.join(raiz, 'packs-source', pack))
  .map((f) => JSON.parse(fs.readFileSync(path.join(raiz, 'packs-source', pack, f), 'utf8')));
const PACKS = fs.readdirSync(path.join(raiz, 'packs-source'));
const TODOS = PACKS.flatMap((p) => ler(p).map((d) => ({ pack: p, d })));
const mig = await import('../esmodules/migracoes.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const canon = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
const igual = (a, b) => canon(a) === canon(b);
function aplicar(raw, upd) {
  for (const [k, v] of Object.entries(upd)) {
    const partes = k.split('.');
    let o = raw;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = copia(v);
  }
}
/** O validador do compêndio sobre documentos soltos: [código, saída]. */
function validar(docs, pack = 'habilidades') {
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'ativaveis-'));
  fs.mkdirSync(path.join(tmpd, 'packs-source', pack), { recursive: true });
  docs.forEach((d, i) => fs.writeFileSync(path.join(tmpd, 'packs-source', pack, `${String(i).padStart(5, '0')}.json`), JSON.stringify(d)));
  let saida = '';
  let cod = 0;
  try {
    saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' });
  } catch (err) { cod = err.status; saida = `${err.stdout}${err.stderr}`; }
  fs.rmSync(tmpd, { recursive: true, force: true });
  return [cod, saida];
}

const GOLPE = copia(TODOS.find((x) => x.d.name === 'Golpe de Sorte').d);

console.log('1) O compêndio: o Golpe de Sorte ativável');
{
  const s = GOLPE.system;
  ok(s.mode === 'active' && s.active === false && s.activeDurMode === 'turns' && s.activeDurRounds === '1',
     'ativável (desligado no compêndio), com a duração ligado de 1 turno: desliga sozinho quando a vez passa');
  ok(s.effects.length === 1 && s.effects[0].type === 'autocrit' && s.effects[0].target === 'attack' && s.effects[0].level === 'A'
     && s.effects[0].enabled && /12 natural \(crítico automático\)/.test(s.effects[0].label),
     'o efeito: o crítico automático nos ataques (os dados saem 6 — o 12 natural), só a partir do Avançado');
  ok(s.costs.length === 1 && s.costs[0].resource === 'heroic' && s.costs[0].value === '1' && s.costs[0].level === 'A' && s.actionCost === 'none',
     'o custo: 1 ponto heróico ao ligar, só no Avançado (no Básico, nada); ligar não gasta ação ("quando ataca")');
  ok(s.actions.length === 1 && s.actions[0].label === 'Golpe de Sorte — 1×/cena: o ataque acerta, superando a defesa por 2'
     && s.actions[0].level === 'B' && !s.actions.some((a) => a.label === mig.GOLPE_DE_SORTE_A_ANTIGO),
     'a ação do Avançado, que só cobrava o PH, saiu (o item ligado faz o crítico); a do Básico fica como registro');
  ok(igual({ mode: s.mode, active: s.active, effects: s.effects, costs: s.costs, activeDurMode: s.activeDurMode, activeDurRounds: s.activeDurRounds },
           mig.golpeDeSorteAtivavel()),
     'o modelo da migração é o mesmo do compêndio (efeito, custo e duração)');
  const comDuracao = TODOS.filter(({ d }) => (d.system?.activeDurMode ?? '') !== '');
  ok(comDuracao.length === 1 && comDuracao.every(({ d }) => d.system.mode === 'active'),
     `só o Golpe de Sorte tem duração ligado no compêndio — os outros ativáveis são situacionais ou duram a cena (${comDuracao.map(({ d }) => d.name).join(', ')})`);
  ok(TODOS.every(({ d }) => !d.system?.activeRemaining && (d.system?.activeUntil ?? null) === null), 'nenhum item do compêndio com prazo gravado (é o sistema que marca, ao ligar)');
  // O que já desliga sozinho, pelas ações (o efeito aplicado tem a duração dele).
  const acao = (nome, re) => TODOS.find((x) => x.d.name === nome)?.d.system.actions.find((a) => re.test(a.label));
  const dur = (a) => (a?.appliesEffects ?? []).map((e) => `${e.durationMode}:${e.durationRounds}`).join();
  ok(dur(acao('Espírito Guardião [Urso]', /\(B — 1 rodada/)) === 'rounds:1' && dur(acao('Impulso de Combate', /^Impulso/)).split(',').every((x) => x === 'turns:1')
     && dur(acao('Guerreiro Incauto', /\(B — 1 rodada\)/)) === 'rounds:1' && dur(acao('Fúria', /\(B — dura Vigor/)) === 'rounds:@vigor,rounds:@vigor',
     'as de "por uma rodada", "neste turno", "até o seu próximo turno" e "Vigor rodadas" já acabam sozinhas (o efeito aplicado tem a duração)');
}

console.log('2) O validador');
{
  let [cod, saida] = validar([GOLPE]);
  ok(cod === 0, `o Golpe de Sorte passa: ${saida.trim().split('\n').at(-1)}`);
  const passivo = copia(GOLPE);
  passivo.system.mode = 'passive';
  [cod, saida] = validar([passivo]);
  ok(cod !== 0 && /duração ligado num item passivo/.test(saida), 'duração ligado num item passivo: erro (ele não liga nem desliga)');
  const cena = copia(GOLPE);
  cena.system.activeDurMode = 'scene';
  [cod, saida] = validar([cena]);
  ok(cod !== 0 && /activeDurMode/.test(saida), '"cena" não é duração ligado (não acaba sozinha: é o "sem duração")');
  const formula = copia(GOLPE);
  Object.assign(formula.system, { activeDurMode: 'rounds', activeDurRounds: '@vigor' });
  [cod] = validar([formula]);
  ok(cod === 0, 'a quantidade aceita fórmula (@vigor rodadas)');
  const marcado = copia(GOLPE);
  marcado.system.activeRemaining = 1;
  [cod, saida] = validar([marcado]);
  ok(cod !== 0 && /o prazo é do sistema/.test(saida), 'prazo gravado no compêndio: erro (o sistema marca ao ligar)');
}

console.log('3) A migração 0.60.0: o Golpe de Sorte das fichas');
{
  // O de antes (0.59.0): passivo, sem efeito nem custo, a ação do Avançado que só cobrava o PH.
  const velho = copia(GOLPE);
  Object.assign(velho.system, { mode: 'passive', effects: [], costs: [] });
  delete velho.system.activeDurMode;
  delete velho.system.activeDurRounds;
  velho.system.actions.push({ ...copia(GOLPE.system.actions[0]), label: mig.GOLPE_DE_SORTE_A_ANTIGO, level: 'A', costHeroic: '1' });
  velho.flags = { [MOD]: { turnos: '0.25.0' } };
  const upd = mig.acertarAtivaveis(velho);
  ok(upd && upd['system.mode'] === 'active' && upd['system.active'] === false && upd['system.activeDurMode'] === 'turns'
     && upd['system.activeDurRounds'] === '1' && upd[`flags.${MOD}.ativaveis`] === mig.VERSAO_ATIVAVEIS && mig.VERSAO_ATIVAVEIS === '0.60.0',
     'o Golpe de Sorte de antes vira ativável, com a duração de 1 turno (uma vez por item)');
  ok(igual(upd['system.effects'], GOLPE.system.effects) && igual(upd['system.costs'], GOLPE.system.costs)
     && upd['system.actions'].length === 1 && upd['system.actions'][0].label === GOLPE.system.actions[0].label,
     'o efeito e o custo do compêndio; sai a ação do Avançado, a do Básico fica');
  const migrado = copia(velho);
  aplicar(migrado, upd);
  ok(mig.acertarAtivaveis(migrado) === null, 'uma vez só');
  delete migrado.flags[MOD].ativaveis;
  ok(mig.acertarAtivaveis(migrado) === null, 'e, mesmo sem a marca, o já ativável fica como está');
  const aMao = copia(velho);
  aMao.system.effects = [{ type: 'bonus', target: 'attack', value: '2', level: 'A', label: 'à mão', enabled: true }];
  ok(mig.acertarAtivaveis(aMao) === null, 'o que alguém mudou à mão (um efeito na ficha) fica');
  ok(mig.acertarAtivaveis(copia(TODOS.find((x) => x.d.name === 'Fúria').d)) === null && mig.acertarAtivaveis({ type: 'magia', system: { actions: [] } }) === null,
     'as outras habilidades e os outros itens: nada');

  // No mundo: o Mestre ativo, ao abrir.
  const doc = (raw, ator = null) => ({
    raw, parent: ator, updates: [], get id() { return raw._id; },
    get name() { return raw.name; }, get type() { return raw.type; },
    get flags() { return raw.flags; }, get _stats() { return raw._stats; },
    toObject() { return copia(raw); },
    async update(u) { this.updates.push(u); aplicar(raw, u); },
  });
  const ficha = { name: 'Lia', items: [] };
  const naFicha = doc({ ...copia(velho), _id: 'golpeNaFicha0001', flags: {}, _stats: { compendiumSource: `Compendium.${MOD}.habilidades.Item.${GOLPE._id}` } }, ficha);
  const outra = doc({ ...copia(TODOS.find((x) => x.d.name === 'Fúria').d), _id: 'furiaNaFicha0001' }, ficha);
  ficha.items.push(naFicha, outra);
  const brutos = TODOS.filter(({ pack }) => pack === 'habilidades').map(({ d }) => d);
  const pacote = { metadata: { packageName: MOD }, documentName: 'Item', collection: `${MOD}.habilidades`,
    getIndex: async () => brutos.map((x) => ({ _id: x._id, name: x.name, type: x.type })),
    async getDocument(id) { return { toObject: () => copia(brutos.find((x) => x._id === id)) }; } };
  const mundo = { user: { isGM: true, id: 'gm' }, users: { activeGM: { id: 'gm' } }, items: [], actors: [ficha], packs: [pacote] };
  avisos.length = 0;
  const n = await mig.migrarMundo(mundo);
  ok(naFicha.raw.system.mode === 'active' && naFicha.raw.system.activeDurMode === 'turns' && naFicha.raw.flags[MOD].ativaveis === '0.60.0'
     && naFicha.raw.system.actions.length === 1,
     'no mundo: o Golpe de Sorte da ficha vira o ativável');
  ok(!outra.updates.some((u) => 'system.mode' in u || 'system.activeDurMode' in u), 'a Fúria não vira ativável (ela tem uma duração por nível: Vigor rodadas e a cena)');
  ok(n >= 1 && avisos.some((m) => /Golpe\(s\) de Sorte das fichas viraram ativáveis/.test(m)), 'o aviso ao Mestre');
  ok(await mig.migrarMundo(mundo) === 0, 'ao abrir de novo, nada muda');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
