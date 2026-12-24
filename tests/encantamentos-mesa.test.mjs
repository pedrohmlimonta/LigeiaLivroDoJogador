// Testes do ENCANTAMENTO NA MESA (pedidos de 23/12, 22:10 e 23:33): node tests/encantamentos-mesa.test.mjs
//   - a marca do dano no item da 0.41.0 (o texto em fxTargetAction, ler, o que ela diz) e as parcelas do dano do
//     encantamento de um efeito (fxEnchantDamage, do sistema de 23/12, 23:33);
//   - o dano no item da 0.41.0 passado ao dano do encantamento do sistema: a marca que chega num encantamento
//     vira o extraDamage dele; as parcelas que a mesa tinha posto nas ações saem delas e vão para o encantamento
//     (ou só saem, se ele acabou) — a parcela posta à mão fica; de novo, nada muda; o encantamento novo, que já
//     traz o dano dele, a mesa não toca;
//   - a magia da 0.41.0 na migração (a marca nas ações vira fxEnchantDamage no efeito que encanta);
//   - o acerto numa gravação só: o veneno e a marca no mesmo item, o cartão do veneno, a gravação da mesa que não
//     volta a passar, a de outro cliente.
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2: class {} } } };
globalThis.Hooks = { on() {}, once() {} };
const mensagens = [];
globalThis.ChatMessage = { getSpeaker: ({ actor } = {}) => ({ alias: actor?.name ?? 'Mestre' }), create: async (d) => { mensagens.push(d); return d; } };
globalThis.game = { user: { id: 'gm', isGM: true }, users: [], settings: { get: () => true }, time: { worldTime: 1000 } };

const E = await import('../esmodules/encantamentos-mesa.mjs');
const V = await import('../esmodules/venenos-dados.mjs');
await import('../esmodules/venenos-mesa.mjs'); // registra o acerto do veneno

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const texto = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const esperar = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 1)); };
const MOD = 'ligeia-livro-do-jogador';

const marca = (p, rotulo = 'Lâmina Ígnea: +3 de dano de Fogo nas ações do item') => ({
  label: rotulo, fxType: 'bonus', fxTarget: 'all', fxValue: '0', fxViaEnchant: true, fxTargetAction: E.textoDaMarca(p), durationMode: 'scene',
});
const lento = { label: 'Lâmina Ígnea', fxType: 'condition', fxTarget: 'lento', fxValue: '0', fxViaEnchant: true, resist: true, resistAttr: 'agilidade', durationMode: 'scene' };
const ataque = (label, damageType, extra = []) => ({ label, canRoll: true, isWeapon: true, damage: '2', damageType, extraDamage: copia(extra), appliesEffects: [] });
const ESPADA = { name: 'Espada Longa', type: 'equipamento', flags: {}, system: {
  actions: [ataque('Ataque — Espada Longa', 'corte'), ataque('Ataque — Espada Longa (duas mãos, +1 dano)', 'corte', [{ formula: '1', type: 'corte', resource: 'hp', scaling: false }]),
    { label: 'Guarda', canRoll: false, damage: '', extraDamage: [], appliesEffects: [] }], enchantments: [] } };
/** O que viaja, como o sistema o grava no encantamento: sem as marcas de encantar. */
const semMarcas = (aps) => copia(aps).map((e) => { delete e.fxEnchant; delete e.fxViaEnchant; return e; });
const doSistema = (aps, extra = {}) => ({ id: 'enc1', label: 'Lâmina Ígnea', effects: [{ type: 'bonus', target: 'all', value: 3, enabled: true }],
  rounds: '1', remaining: 0, durMode: 'scene', until: null, source: 'Lia', disabled: false, appliesEffects: semMarcas(aps), actions: [], uses: 0, usesMax: 0, spendOn: 'use', ...extra });
const com = (item, encs, flags = undefined) => { const d = copia(item); d.system.enchantments = copia(encs); if (flags) d.flags = { [MOD]: { danoNoItem: copia(flags) } }; return d; };
/** Aplica o resultado de acertarDanoNoItem nos dados (como a gravação faria). */
function gravar(d, r) {
  const out = copia(d);
  if (r?.enchantments) out.system.enchantments = copia(r.enchantments);
  if (r?.actions) out.system.actions = copia(r.actions);
  if (r?.flags) { out.flags ??= {}; out.flags[MOD] ??= {}; out.flags[MOD].danoNoItem = copia(r.flags[`flags.${MOD}.danoNoItem`]); }
  return out;
}
const parcelas = (d, i) => (d.system.actions[i].extraDamage ?? []).map((x) => `${x.formula} ${x.type}${x.resource !== 'hp' ? ` ${x.resource}` : ''}`).join(', ');

console.log('1) A marca do dano no item');
{
  const t = E.textoDaMarca({ type: 'fogo', formula: '3' });
  ok(t === 'ligeia:dano-no-item|fogo|3|hp' && E.ehMarcaDeDanoNoItem(marca({ type: 'fogo', formula: '3' }))
     && JSON.stringify(E.lerMarcaDeDanoNoItem(marca({ type: 'fogo', formula: '3' }))) === JSON.stringify({ type: 'fogo', formula: '3', resource: 'hp' }),
     'o texto da marca, reconhecido e lido de volta (o tipo, o dano, o recurso)');
  const noEncantamento = { ...marca({ type: 'fogo', formula: '3' }) };
  delete noEncantamento.fxViaEnchant;
  ok(E.ehMarcaDeDanoNoItem(noEncantamento) && !E.ehMarcaDeDanoNoItem(lento) && !E.ehMarcaDeDanoNoItem({ fxTargetAction: 'golpe forte' })
     && E.lerMarcaDeDanoNoItem({ fxTargetAction: 'ligeia:dano-no-item|fogo||hp' }) === null,
     'a marca é reconhecida pelo texto (o sistema tira o fxViaEnchant ao levá-la para o encantamento); a marca sem o dano não vale');
  ok(E.parcelaLegivel({ type: 'fogo', formula: '3' }) === '+3 de dano de Fogo' && E.parcelaLegivel({ type: 'final', formula: '1' }) === '+1 de dano final (ignora a Proteção)'
     && E.parcelaLegivel({ type: '', formula: '4', resource: 'mp' }) === '4 PM perdidos',
     'o que a parcela diz: "+3 de dano de Fogo", o dano final, os PM perdidos');
  ok(E.parcelasDoEncantamento({ fxEnchant: true, fxEnchantDamage: [{ formula: '3', type: 'fogo' }, { formula: '', type: 'frio' }] }).length === 1
     && !E.parcelasDoEncantamento({ fxEnchant: true }).length, 'as parcelas do dano do encantamento de um efeito (só as com fórmula)');
}

console.log('2) O dano no item da 0.41.0 passado ao dano do encantamento');
{
  // A marca que chega num encantamento (uma magia da 0.41 que a migração não alcançou).
  const d0 = com(ESPADA, [doSistema([marca({ type: 'fogo', formula: '3' }), lento])]);
  const r = E.acertarDanoNoItem(d0);
  const d1 = gravar(d0, r);
  const [enc] = d1.system.enchantments;
  ok(r && !r.actions && !r.flags && enc.appliesEffects.length === 1 && enc.appliesEffects[0].fxTarget === 'lento'
     && JSON.stringify(enc.extraDamage) === JSON.stringify([{ formula: '3', type: 'fogo', resource: 'hp', scaling: false }]) && enc.effects[0].value === 3,
     'a marca sai do encantamento e vira o dano dele (extraDamage: 3 de Fogo); o Lento que viaja e o +3 ficam; as ações da espada não mudam');
  ok(parcelas(d1, 0) === '' && parcelas(d1, 1) === '1 corte' && E.acertarDanoNoItem(d1) === null, '…o sistema rola o dano do encantamento; de novo, nada muda');
  // Três marcas: o dano final e o dreno de PM também.
  const d2 = gravar(com(ESPADA, [doSistema([marca({ type: 'fogo', formula: '2' }), marca({ type: 'final', formula: '1' }), marca({ type: '', formula: '4', resource: 'mp' })])]),
    E.acertarDanoNoItem(com(ESPADA, [doSistema([marca({ type: 'fogo', formula: '2' }), marca({ type: 'final', formula: '1' }), marca({ type: '', formula: '4', resource: 'mp' })])])));
  ok(d2.system.enchantments[0].extraDamage.map((x) => `${x.formula} ${x.type} ${x.resource}`).join(', ') === '2 fogo hp, 1 final hp, 4  mp'
     && !d2.system.enchantments[0].appliesEffects.length, 'três marcas: 2 de Fogo, 1 de dano final e 4 PM perdidos — no dano do encantamento');
  // As parcelas que a mesa da 0.41 tinha posto nas ações.
  const legado = com(ESPADA, [doSistema([lento])], [{ id: 'enc1', label: 'Lâmina Ígnea', parcelas: [{ type: 'fogo', formula: '3', resource: 'hp' }],
    aplicadas: [{ acao: 0, chave: 'ataque — espada longa', type: 'fogo', formula: '3', resource: 'hp' }, { acao: 1, chave: 'ataque — espada longa (duas maos, +1 dano)', type: 'fogo', formula: '3', resource: 'hp' }] }]);
  legado.system.actions[0].extraDamage.push({ formula: '1', type: 'fogo', resource: 'hp', scaling: false });
  legado.system.actions[0].extraDamage.push({ formula: '3', type: 'fogo', resource: 'hp', scaling: false });
  legado.system.actions[1].extraDamage.push({ formula: '3', type: 'fogo', resource: 'hp', scaling: false });
  const d3 = gravar(legado, E.acertarDanoNoItem(legado));
  ok(parcelas(d3, 0) === '1 fogo' && parcelas(d3, 1) === '1 corte' && d3.system.enchantments[0].extraDamage?.[0]?.type === 'fogo'
     && d3.system.enchantments[0].extraDamage.length === 1 && !d3.flags[MOD].danoNoItem.length,
     'as parcelas que a mesa tinha posto saem dos golpes (o +1 de Fogo posto à mão fica) e o dano vai para o encantamento; a anotação sai');
  ok(E.acertarDanoNoItem(d3) === null, '…uma vez só');
  const acabou = copia(legado); acabou.system.enchantments = [];
  const d4 = gravar(acabou, E.acertarDanoNoItem(acabou));
  ok(parcelas(d4, 0) === '1 fogo' && parcelas(d4, 1) === '1 corte' && !d4.system.enchantments.length && !d4.flags[MOD].danoNoItem.length,
     'o encantamento da 0.41 que já acabou: as parcelas só saem');
  // O encantamento novo já traz o dano dele: a mesa não mexe.
  ok(E.acertarDanoNoItem(com(ESPADA, [doSistema([lento], { extraDamage: [{ formula: '3', type: 'fogo', resource: 'hp', scaling: false }] })])) === null
     && E.acertarDanoNoItem(com(ESPADA, [doSistema([lento])])) === null, 'o encantamento de agora (o dano já é dele) e o sem dano: nada a fazer');
  // A magia da 0.41 (a marca nas ações) na migração.
  const magia041 = { name: 'Lâmina Ígnea', type: 'magia', flags: {}, system: { actions: [{ label: 'Encantar Objeto', appliesEffects: [
    { label: 'Lâmina Ígnea', fxType: 'bonus', fxTarget: 'all', fxValue: '3', fxEnchant: true }, marca({ type: 'fogo', formula: '3' }), lento] }] } };
  const up = E.acertarMarcasNasAcoes(magia041);
  const aps = up?.['system.actions'][0].appliesEffects ?? [];
  ok(aps.length === 2 && JSON.stringify(aps[0].fxEnchantDamage) === JSON.stringify([{ formula: '3', type: 'fogo', resource: 'hp', scaling: false }]) && aps[1].fxTarget === 'lento'
     && E.acertarMarcasNasAcoes({ ...magia041, system: { actions: up['system.actions'] } }) === null && E.acertarMarcasNasAcoes(ESPADA) === null,
     'a magia da 0.41 na migração: a marca vira o dano do encantamento (fxEnchantDamage) no efeito que encanta — uma vez só');
}

console.log('3) Numa gravação só: o veneno e a marca da 0.41');
{
  const veneno = V.efeitosDoVeneno(V.receitaDoVeneno({ nome: 'Veneno de Aranha', contaminacao: 'ferimento', falhas: [[{ tipo: 'condicao', id: 'lento' }]] }));
  const atualizacoes = [];
  const lia = { name: 'Lia', items: [] };
  const item = {
    ...copia(ESPADA), parent: lia,
    toObject() { return copia({ name: this.name, type: this.type, system: this.system, flags: this.flags }); },
    async update(u, o) { atualizacoes.push({ u: copia(u), o }); for (const [k, v] of Object.entries(u)) { const p = k.split('.'); let x = this; for (const q of p.slice(0, -1)) x = (x[q] ??= {}); x[p.at(-1)] = copia(v); } },
  };
  item.system.enchantments = [doSistema([marca({ type: 'fogo', formula: '3' })]),
    { id: 'sis9', label: veneno[0].label, effects: [], appliesEffects: copia(veneno), actions: [], uses: 1, usesMax: 1, spendOn: 'hit', disabled: false }];
  const r = E.acertarEncantamentosDoItem(item.toObject(), globalThis, { item });
  ok(r && Object.keys(r.up).join() === 'system.enchantments' && r.depois.length === 1,
     'os dois acertos (o veneno, a marca) numa atualização só (os encantamentos), com o cartão do veneno');
  ok(r.up['system.enchantments'].map((e) => e.id).join() === 'enc1,lv-veneno-veneno de aranha' && !r.up['system.enchantments'][0].appliesEffects.length
     && r.up['system.enchantments'][0].extraDamage[0].type === 'fogo' && r.up['system.enchantments'][1].actions.length === 2,
     '…o veneno acertado (o id dele, os golpes) e a marca trocada pelo dano do encantamento, na mesma gravação');
  mensagens.length = 0;
  ok(E.aoAtualizarItem(item, { system: { enchantments: item.system.enchantments } }, {}, 'gm') === true, 'o gancho do updateItem (quem gravou)');
  await esperar();
  ok(atualizacoes.length === 1 && atualizacoes[0].o.ligeiaEncanto === true && mensagens.length === 1 && /Veneno de Aranha na arma/.test(texto(mensagens[0].content)),
     '…grava uma vez (marcada como da mesa) e conta o veneno no chat');
  ok(E.aoAtualizarItem(item, { system: { enchantments: item.system.enchantments } }, { ligeiaEncanto: true }, 'gm') === false
     && E.aoAtualizarItem(item, { system: { enchantments: item.system.enchantments } }, {}, 'outro') === false
     && E.aoAtualizarItem(item, { name: 'x' }, {}, 'gm') === false && E.aoAtualizarItem(item, { system: { enchantments: item.system.enchantments } }, {}, 'gm') === false,
     'a gravação da mesa não volta a passar; a de outro cliente é dele; sem mexer nos encantamentos, nada; já acertado, nada');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
