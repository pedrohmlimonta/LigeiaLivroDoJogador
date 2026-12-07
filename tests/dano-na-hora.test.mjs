/**
 * Testes do dano à escolha na hora (pedido de 07/12): o objeto que a Criar
 * arremessa (Concussão, Perfuração ou Corte, +0 a +6) e a Magia Material sem
 * arma escolhida (só o dano: o tipo é o da magia). Roda com: node tests/dano-na-hora.test.mjs
 */
import fs from 'fs';

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`  ${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) falhas++;
};

const ganchos = {};
const avisos = [];
globalThis.Hooks = { on(nome, fn) { (ganchos[nome] ??= []).push(fn); }, once() {} };
globalThis.ui = { notifications: { info(m) { avisos.push(['info', m]); }, warn(m) { avisos.push(['warn', m]); } } };
globalThis.CONFIG = { LIGEIA: { damageTypes: { energia: 'Energia', fogo: 'Fogo', corte: 'Corte' } } };

const dnh = await import('../esmodules/dano-na-hora.mjs');
const raiz = new URL('..', import.meta.url).pathname;
const doc = (pack, nome) => fs.readdirSync(`${raiz}/packs-source/${pack}`).map((f) => JSON.parse(fs.readFileSync(`${raiz}/packs-source/${pack}/${f}`, 'utf8')))
  .find((d) => d.name === nome);

console.log('1) Quais ações perguntam');
const criar = doc('magias', 'Criar');
const arremesso = criar.system.actions.find((a) => /^Criar e arremessar/.test(a.label));
ok(JSON.stringify(dnh.escolhaNaHora(arremesso)) === '{"tipo":true}', 'Criar e arremessar: o tipo (Concussão, Perfuração, Corte) e o dano');
const material = { label: 'Míssil Mágico (Conjuração vs Esquiva ou Bloqueio) — Magia Material: dano do objeto à escolha na hora (Esquiva ou Bloqueio)', targetMode: 'target', damage: '2', damageType: 'energia' };
ok(JSON.stringify(dnh.escolhaNaHora(material)) === '{"tipo":false}', 'Magia Material: só o dano (o tipo é o da magia)');
ok(JSON.stringify(dnh.escolhaNaHora({ ...arremesso, damageType: 'fogo' })) === '{"tipo":false}',
   'o arremesso que uma metamagia pôs em Fogo: só o dano');
ok(dnh.escolhaNaHora({ ...material, targetMode: 'area' }) === null && dnh.escolhaNaHora(criar.system.actions[0]) === null
   && dnh.escolhaNaHora({ ...arremesso, damage: '' }) === null, 'a de área, a que não diz "à escolha na hora" e a sem dano: não perguntam');

console.log('2) A caixa');
let visto = null;
const caixa = (tipo, dano) => ({
  async wait(cfg) {
    visto = cfg;
    const form = { querySelector: (sel) => (sel.includes('tipo') ? (tipo == null ? null : { value: tipo }) : { value: dano }) };
    return cfg.buttons[0].callback({}, { form });
  },
});
let r = await dnh.pedirDano({ name: 'Criar' }, arremesso, { tipo: true }, caixa('corte', '4'));
ok(r.damageType === 'corte' && r.damage === '4', 'escolheu Corte +4');
ok(/name="tipo"/.test(visto.content) && /value="concussao" selected/.test(visto.content) && /value="0" selected/.test(visto.content)
   && (visto.content.match(/<option value="\d"/g) ?? []).length === 7,
   'a caixa traz os três tipos (Concussão marcada, a do livro) e o dano de +0 a +6 (+0 marcado)');
r = await dnh.pedirDano({ name: 'Míssil' }, material, { tipo: false }, caixa(null, '5'));
ok(r.damageType === 'energia' && r.damage === '5' && !/name="tipo"/.test(visto.content) && /Tipo do dano: <b>Energia<\/b>/.test(visto.content)
   && /value="2" selected/.test(visto.content), 'Magia Material: o tipo fica o da magia (Energia), o dano começa no gravado (+2)');
const desiste = { async wait() { return 'cancelar'; } };
ok(await dnh.pedirDano({ name: 'Criar' }, arremesso, { tipo: true }, desiste) === null, 'cancelar: nada');

console.log('3) A rolagem é de uma CÓPIA da ação, pelas funções do sistema');
const rolagens = [];
let antiOk = true;
dnh.trocarImportador(async (caminho) => (caminho.includes('dice')
  ? { rollItemAction: async (o) => { rolagens.push(o); } }
  : { magiaPermitida: () => (antiOk ? { ok: true } : { ok: false, motivo: 'você está numa área de anti-magia' }) }));
const ator = { name: 'Maga', system: { rollHidden: false } };
const item = { name: 'Criar', system: { actions: criar.system.actions } };
const antes = JSON.stringify(arremesso);
ok(await dnh.rolarComDano(ator, item, 2, arremesso, { damageType: 'perfuracao', damage: '6' }) === true && rolagens.length === 1
   && rolagens[0].action.damage === '6' && rolagens[0].action.damageType === 'perfuracao' && rolagens[0].action._actionIndex === 2
   && rolagens[0].action !== arremesso && JSON.stringify(arremesso) === antes && rolagens[0].item === item && rolagens[0].actor === ator,
   'rola Perfuração +6 numa cópia (o índice da ação vai junto: a cadeia — o objeto que cai no chão — continua); a ficha não muda');
antiOk = false;
avisos.length = 0;
ok(await dnh.rolarComDano(ator, item, 2, arremesso, { damageType: 'corte', damage: '1' }) === true && rolagens.length === 1
   && avisos.some(([t, m]) => t === 'warn' && /anti-magia/.test(m)), 'numa área de anti-magia: avisa e não rola (como a ficha)');
antiOk = true;
dnh.trocarImportador(async () => { throw new Error('sem sistema'); });
ok(await dnh.rolarComDano(ator, item, 2, arremesso, { damageType: 'corte', damage: '1' }) === false, 'sem as funções do sistema: diz que não deu');

console.log('4) O clique na ficha');
dnh.trocarImportador(async (caminho) => (caminho.includes('dice')
  ? { rollItemAction: async (o) => { rolagens.push(o); } } : { magiaPermitida: () => ({ ok: true }) }));
globalThis.foundry = { applications: { api: { DialogV2: caixa('corte', '3') } } };
let ouvinte = null, captura = null;
const el = { dataset: {}, addEventListener(t, fn, cap) { ouvinte = fn; captura = cap; } };
const ficha = { element: el, document: { ...ator, items: { get: (id) => (id === 'criar1' ? item : null) } } };
dnh.ligarDanoNaHora(ficha, el);
const clique = (indice) => {
  const ev = { parou: false, impediu: false, stopPropagation() { this.parou = true; }, preventDefault() { this.impediu = true; },
    target: { closest: (sel) => (sel.includes('itemRoll') ? { dataset: { actionIndex: String(indice) }, closest: () => ({ dataset: { itemId: 'criar1' } }) } : null) } };
  return ev;
};
let ev = clique(2);
await ouvinte(ev);
ok(captura === true && ev.parou && ev.impediu && rolagens.at(-1).action.damage === '3' && rolagens.at(-1).action.damageType === 'corte',
   'Criar e arremessar: o clique é segurado (antes do sistema), a caixa pergunta e rola Corte +3');
const n = rolagens.length;
ev = clique(0);
await ouvinte(ev);
ok(!ev.parou && !ev.impediu && rolagens.length === n, 'Criar (a que só faz o objeto): o clique segue para o sistema, sem caixa');
ok(ganchos.renderActorSheetV2?.includes(dnh.ligarDanoNaHora) && ganchos.renderActorSheet?.includes(dnh.ligarDanoNaHora),
   'ligado nas fichas (V2 e a antiga)');
const mod = JSON.parse(fs.readFileSync(`${raiz}/module.json`, 'utf8'));
ok(mod.esmodules.includes('esmodules/dano-na-hora.mjs'), 'o módulo carrega o arquivo');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
