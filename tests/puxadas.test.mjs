// Testes da ANIMAÇÃO PADRÃO e da PUXADA (pedido de 22/12): node tests/puxadas.test.mjs
// (após python3 scripts/generate.py).
//   - cada lugar (a animação da ação, o visual de cada efeito) decide sozinho: a puxada do item
//     manda; sem ela, a padrão do módulo; com "Sem animação", nada;
//   - a padrão nunca se perde: puxar a guarda debaixo da puxada, tirar a puxada a devolve (os
//     botões do sistema — puxar, ↻, ✕, limpar animações — simulados como o sistema os faz);
//   - a caixa "Sem animação" e o botão de restaurar a padrão na ficha do item (DOM falso);
//   - as regras do módulo guardam a padrão debaixo da puxada e não apagam a caixa ao refazer;
//   - o gancho do Automated Animations cala o lugar; a cúpula e a aparição só com a padrão.
import fs from 'fs';
import path from 'path';

globalThis.foundry = { utils: { escapeHTML: (s) => String(s) } };
globalThis.Hooks = { on() {}, once() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const ler = (pack) => fs.readdirSync(path.join(raiz, 'packs-source', pack)).map((f) => JSON.parse(fs.readFileSync(path.join(raiz, 'packs-source', pack, f), 'utf8')));
const magias = ler('magias');
const habilidades = ler('habilidades');

const A = await import('../esmodules/animacoes.mjs');
const P = await import('../esmodules/animacoes-puxadas.mjs');
const V = await import('../esmodules/visuais-de-area.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const canon = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
const igual = (a, b) => canon(a) === canon(b);
const existe = A.chaveSegura;

// A animação configurada no menu do Automated Animations do item (a que se puxa).
const DO_ITEM = { version: 5, isEnabled: true, isCustomized: true, menu: 'ontoken', label: 'Minha animação',
  primary: { video: { dbSection: 'static', menuType: 'spell', animation: 'fireball', variant: 'explode', color: 'orange' },
             sound: { enable: true, file: 'meus-sons/estouro.ogg', volume: 0.5 } } };

const aplicar = (raw, u) => {
  for (const [k, v] of Object.entries(u)) {
    const partes = k.split('.');
    let o = raw;
    for (const p of partes.slice(0, -1)) o = (o[p] ??= {});
    o[partes.at(-1)] = v;
  }
};

/** Um item do Foundry de mentira: o gancho preUpdateItem roda antes de gravar, como lá. */
function itemFalso(raw, { doCompendio = true, pack = 'habilidades', animacaoDoItem = DO_ITEM } = {}) {
  const dados = copia(raw);
  dados._stats = doCompendio ? { compendiumSource: `Compendium.${MOD}.${pack}.Item.${raw._id}` } : {};
  dados.flags = { ...(dados.flags ?? {}), ...(animacaoDoItem ? { autoanimations: copia(animacaoDoItem) } : {}) };
  return {
    dados, gravacoes: [],
    get name() { return this.dados.name; },
    get flags() { return this.dados.flags; },
    toObject() { return copia(this.dados); },
    async update(u, o = {}) {
      const changes = copia(u);
      P.aoAtualizarItem(this, changes, o, { existe });
      this.gravacoes.push({ changes, o });
      aplicar(this.dados, changes);
      return this;
    },
  };
}

/** Os botões do sistema na ficha do item, como item-sheets.mjs os faz. */
const sistema = {
  async puxar(item, ai) {
    const actions = copia(item.toObject().system.actions);
    actions[ai].aaConfig = copia(item.flags.autoanimations);
    actions[ai].aaName = item.name;
    actions[ai].aaEnabled = true;
    await item.update({ 'system.actions': actions });
  },
  async tirar(item, ai) {
    const actions = copia(item.toObject().system.actions);
    actions[ai].aaConfig = null;
    actions[ai].aaName = '';
    await item.update({ 'system.actions': actions });
  },
  async puxarEfeito(item, ai, fi) {
    const actions = copia(item.toObject().system.actions);
    actions[ai].appliesEffects[fi].fxAaConfig = copia(item.flags.autoanimations);
    actions[ai].appliesEffects[fi].fxAaName = item.name;
    await item.update({ 'system.actions': actions });
  },
  async tirarEfeito(item, ai, fi) {
    const actions = copia(item.toObject().system.actions);
    actions[ai].appliesEffects[fi].fxAaConfig = null;
    actions[ai].appliesEffects[fi].fxAaName = '';
    await item.update({ 'system.actions': actions });
  },
  async limparTudo(item) {
    const actions = copia(item.toObject().system.actions);
    for (const a of actions) {
      a.aaConfig = null; a.aaName = ''; a.animFile = '';
      for (const fx of a.appliesEffects || []) { fx.fxAaConfig = null; fx.fxAaName = ''; fx.fxFile = ''; }
    }
    await item.update({ 'system.actions': actions, 'system.fxAaConfig': null, 'system.fxAaName': '', 'system.fxFile': '' });
  },
};

const GOLPE = habilidades.find((d) => d.name === 'Golpe Cegante');
const D1 = GOLPE.system.actions[1].aaConfig;            // a padrão da ação 1
const E0 = GOLPE.system.actions[1].appliesEffects[0].fxAaConfig;   // a padrão do efeito dela (Cego)
const N1 = GOLPE.system.actions[1].aaName;
const NE0 = GOLPE.system.actions[1].appliesEffects[0].fxAaName;

console.log('1) A nota do módulo numa configuração');
{
  ok(A.ehPadrao(D1) && !A.ehPuxada(D1) && A.ehPuxada(DO_ITEM) && !A.ehPadrao(DO_ITEM) && !A.ehPadrao(null) && !A.ehPuxada({}),
     'a padrão é a que o módulo pôs (metaData.origem); a puxada, qualquer outra');
  const s = A.silencio();
  ok(A.ehSilencio(s) && A.semAnimacao(s) && s.isEnabled === false && !A.ehPadrao(s) && !A.ehPuxada(s),
     'o silêncio: um lugar sem animação nenhuma — desligado para o Automated Animations, nem padrão nem puxada');
  const marcada = A.comNota(DO_ITEM, { semAnimacao: true, padrao: { config: D1, nome: N1 } });
  ok(A.semAnimacao(marcada) && igual(A.padraoGuardado(marcada).config, D1) && igual(A.semNota(marcada), DO_ITEM) && !A.notaDe(DO_ITEM),
     'a nota leva a caixa e a padrão guardada, sem mexer no resto da configuração (nem no original)');
  ok(!A.notaDe(A.comNota(marcada, { semAnimacao: false, padrao: undefined })), 'nota vazia sai da configuração');
  let r = A.marcarSemAnimacao(null, '', true);
  ok(A.ehSilencio(r.cfg) && r.nome === 'Sem animação', 'marcar "Sem animação" num lugar vazio: o silêncio');
  r = A.marcarSemAnimacao(r.cfg, r.nome, false);
  ok(r.cfg === null && r.nome === '', '…e desmarcar esvazia o lugar de novo');
  r = A.marcarSemAnimacao(D1, N1, true);
  ok(A.ehPadrao(r.cfg) && A.semAnimacao(r.cfg) && r.nome === N1 && !A.semAnimacao(A.marcarSemAnimacao(r.cfg, N1, false).cfg),
     'na padrão (ou na puxada), a marca vai na nota — e a animação continua lá, guardada');
  const acao = { aaEnabled: true, aaConfig: D1 };
  ok(A.padraoAtivo(acao) && !A.padraoAtivo({ ...acao, aaEnabled: false }) && !A.padraoAtivo({ aaEnabled: true, aaConfig: DO_ITEM })
     && !A.padraoAtivo({ aaEnabled: true, aaConfig: A.comNota(D1, { semAnimacao: true }) }) && !A.padraoAtivo({ aaEnabled: true, aaConfig: null }),
     'a padrão vale: no lugar, ligada (●) e sem "Sem animação" — com uma puxada, não');
}

console.log('2) A troca num lugar (puxar, ↻, ✕, limpar)');
{
  const t = A.trocaNoLugar;
  let r = t(D1, DO_ITEM, { nomeAntes: N1 });
  ok(A.ehPuxada(r.cfg) && igual(A.padraoGuardado(r.cfg), { config: D1, nome: N1 }) && r.nome === null,
     'puxar por cima da padrão: a puxada entra e a padrão vai para debaixo dela (o nome é o que o sistema deu)');
  const puxada = r.cfg;
  r = t(puxada, copia(DO_ITEM), { nomeAntes: 'Golpe Cegante' });
  ok(igual(A.padraoGuardado(r.cfg)?.config, D1), 'puxar de novo (↻): a padrão guardada segue na puxada nova');
  r = t(puxada, null, { nomeAntes: 'Golpe Cegante' });
  ok(igual(r.cfg, D1) && r.nome === N1, 'tirar a puxada (✕): a padrão volta, com o nome dela');
  r = t(D1, null, { nomeAntes: N1 });
  ok(r.cfg === D1 && r.nome === N1, 'tirar a padrão: ela fica (existe sempre que não houver puxada)');
  const s = A.silencio();
  r = t(s, null, { nomeAntes: 'Sem animação' });
  ok(r.cfg === s, 'tirar o silêncio ("limpar animações"): a caixa fica');
  r = t(DO_ITEM, null, { nomeAntes: 'Golpe Cegante', calcular: () => ({ config: D1, nome: N1 }) });
  ok(igual(r.cfg, D1) && r.nome === N1, 'a puxada de antes desta versão (sem a padrão guardada), num item do módulo: a padrão é refeita');
  ok(t(DO_ITEM, null, { nomeAntes: 'x' }) === null, '…num item seu, sem padrão: o lugar fica vazio, como sempre');
  r = t(A.comNota(DO_ITEM, { semAnimacao: true }), null, { nomeAntes: 'x' });
  ok(A.ehSilencio(r.cfg) && r.nome === 'Sem animação', '…e com "Sem animação" marcada, vira o silêncio (a caixa fica)');
  r = t(A.comNota(D1, { semAnimacao: true }), DO_ITEM, { nomeAntes: N1 });
  ok(A.semAnimacao(r.cfg) && igual(A.padraoGuardado(r.cfg).config, D1) && !A.notaDe(A.padraoGuardado(r.cfg).config),
     'a caixa acompanha a troca (puxar com "Sem animação" continua calado); a padrão é guardada limpa');
  r = t(A.comNota(DO_ITEM, { semAnimacao: true, padrao: { config: D1, nome: N1 } }), null, { nomeAntes: 'x' });
  ok(A.ehPadrao(r.cfg) && A.semAnimacao(r.cfg), '…e tirar a puxada calada devolve a padrão calada');
  r = t(s, DO_ITEM, { nomeAntes: 'Sem animação' });
  ok(A.ehPuxada(r.cfg) && A.semAnimacao(r.cfg) && !A.padraoGuardado(r.cfg), 'puxar por cima do silêncio: a puxada, calada');
  const outra = { ...copia(D1), metaData: { ...D1.metaData, chave: 'outra' } };
  r = t(A.comNota(D1, { semAnimacao: true }), outra, { nomeAntes: N1 });
  ok(A.ehPadrao(r.cfg) && A.semAnimacao(r.cfg), 'o módulo refazendo a padrão: a caixa acompanha');
  ok(t(D1, outra) === null && t(null, DO_ITEM) === null && t(D1, copia(D1)) === null && t(D1, A.comNota(DO_ITEM, { semAnimacao: true })) === null,
     'sem troca: a mesma, o lugar vazio que recebe uma puxada, a padrão refeita sem caixa, a gravação que já traz a nota');
}

console.log('3) Na ficha do item: os botões do sistema');
{
  const item = itemFalso(GOLPE);
  await sistema.puxar(item, 1);
  let a = item.dados.system.actions[1];
  ok(A.ehPuxada(a.aaConfig) && igual(A.semNota(a.aaConfig), DO_ITEM) && igual(A.padraoGuardado(a.aaConfig), { config: D1, nome: N1 })
     && a.aaName === 'Golpe Cegante' && igual(a.appliesEffects[0].fxAaConfig, E0),
     'puxar para a AÇÃO: ela toca a puxada (com o som dela) e a padrão fica guardada — o efeito segue com o visual padrão');
  await sistema.puxar(item, 1);
  ok(igual(A.padraoGuardado(item.dados.system.actions[1].aaConfig)?.config, D1), '↻ (puxar de novo): a padrão continua guardada');
  await sistema.tirar(item, 1);
  a = item.dados.system.actions[1];
  ok(igual(a.aaConfig, D1) && a.aaName === N1, '✕ na puxada: a padrão volta, igual à do compêndio');
  await sistema.tirar(item, 1);
  ok(igual(item.dados.system.actions[1].aaConfig, D1), '✕ na padrão: ela fica (para calar, "Sem animação")');
  await sistema.puxarEfeito(item, 1, 0);
  a = item.dados.system.actions[1];
  ok(igual(a.aaConfig, D1) && A.ehPuxada(a.appliesEffects[0].fxAaConfig) && igual(A.padraoGuardado(a.appliesEffects[0].fxAaConfig), { config: E0, nome: NE0 }),
     'puxar para o EFEITO: a ação toca a padrão e o efeito a puxada (a padrão dele guardada)');
  await sistema.puxar(item, 1);
  a = item.dados.system.actions[1];
  ok(A.ehPuxada(a.aaConfig) && A.ehPuxada(a.appliesEffects[0].fxAaConfig), 'as duas puxadas: as duas tocam');
  await sistema.tirarEfeito(item, 1, 0);
  a = item.dados.system.actions[1];
  ok(A.ehPuxada(a.aaConfig) && igual(a.appliesEffects[0].fxAaConfig, E0) && a.appliesEffects[0].fxAaName === NE0,
     'a puxada na ação e a padrão no efeito (tirada a puxada dele)');
  await sistema.puxarEfeito(item, 1, 0);
  await sistema.limparTudo(item);
  a = item.dados.system.actions[1];
  ok(igual(a.aaConfig, D1) && igual(a.appliesEffects[0].fxAaConfig, E0) && igual(item.dados.system.actions[0].aaConfig, GOLPE.system.actions[0].aaConfig),
     '"limpar animações" do cabeçalho: saem as puxadas — as padrões voltam ou ficam');
  const gravadas = item.gravacoes.length;
  await item.update({ 'system.actions': item.toObject().system.actions.map((x) => ({ ...x, aaConfig: null })) }, { ligeiaAnimacoes: true });
  ok(item.dados.system.actions[1].aaConfig === null && item.gravacoes.length === gravadas + 1, 'a gravação com a opção do módulo passa sem o gancho mexer');
}

console.log('4) A puxada de antes desta versão e o item seu');
{
  const velho = copia(GOLPE);
  velho.system.actions[1].aaConfig = copia(DO_ITEM);
  velho.system.actions[1].aaName = 'Golpe Cegante';
  let item = itemFalso(velho);
  await sistema.tirar(item, 1);
  ok(igual(item.dados.system.actions[1].aaConfig, D1) && item.dados.system.actions[1].aaName === N1,
     'puxada antiga (a padrão foi apagada ao puxar): ✕ refaz a padrão pelas regras do módulo');
  item = itemFalso(velho, { animacaoDoItem: { ...DO_ITEM, label: 'Reconfigurada' } });
  await sistema.puxar(item, 1);
  ok(igual(A.padraoGuardado(item.dados.system.actions[1].aaConfig)?.config, D1), '…e ↻ (o item reconfigurado) numa puxada antiga já guarda a padrão');
  item = itemFalso(velho);
  await item.update({ 'system.actions': item.toObject().system.actions });
  ok(!A.notaDe(item.dados.system.actions[1].aaConfig), 'gravar a ficha sem mexer na animação não muda nada nela');
  const meu = copia(velho);
  meu.name = 'Meu Golpe';
  for (const x of meu.system.actions) { x.aaConfig = null; for (const e of x.appliesEffects ?? []) e.fxAaConfig = null; }
  meu.system.actions[1].aaConfig = copia(DO_ITEM);
  item = itemFalso(meu, { doCompendio: false });
  ok(!P.ehItemDoModulo(item.toObject()), 'um item seu (sem padrão em lugar nenhum, fora do compêndio) não é do módulo');
  await sistema.tirar(item, 1);
  ok(item.dados.system.actions[1].aaConfig === null, '…tirar a puxada dele deixa o lugar vazio (o sistema toca a do menu do item, como sempre)');
  const criada = { ...copia(magias.find((d) => d.name === 'Esfera Ígnea')), flags: { [MOD]: { receita: { base: 'Esfera Ígnea' } } } };
  ok(P.ehItemDoModulo(criada) && P.ehItemDoModulo({ flags: { [MOD]: { criatura: { traco: 'x' } } } })
     && P.ehItemDoModulo({ _stats: { compendiumSource: `Compendium.${MOD}.magias.Item.x` } }) && P.ehItemDoModulo({ flags: { core: { sourceId: `Compendium.${MOD}.x.Item.y` } } }),
     'do módulo: a criada na oficina, o traço de criatura, o do compêndio (nos dois jeitos de marcar a origem)');
}

console.log('5) A caixa "Sem animação" e o botão de restaurar');
{
  const item = itemFalso(GOLPE);
  await P.alternarSemAnimacao(item, 1, null, true);
  let a = item.dados.system.actions[1];
  ok(A.ehPadrao(a.aaConfig) && A.semAnimacao(a.aaConfig) && item.gravacoes.at(-1).o.ligeiaAnimacoes === true,
     'marcar na ação com a padrão: ela fica guardada, calada (e a gravação passa direto)');
  await sistema.puxar(item, 1);
  a = item.dados.system.actions[1];
  ok(A.ehPuxada(a.aaConfig) && A.semAnimacao(a.aaConfig) && A.padraoGuardado(a.aaConfig), 'puxar com a caixa marcada: a puxada entra calada');
  await P.alternarSemAnimacao(item, 1, null, false);
  ok(A.ehPuxada(item.dados.system.actions[1].aaConfig) && !A.semAnimacao(item.dados.system.actions[1].aaConfig)
     && A.padraoGuardado(item.dados.system.actions[1].aaConfig), 'desmarcar: a puxada toca (a padrão continua guardada)');
  await P.alternarSemAnimacao(item, 1, 0, true);
  ok(A.semAnimacao(item.dados.system.actions[1].appliesEffects[0].fxAaConfig) && A.ehPadrao(item.dados.system.actions[1].appliesEffects[0].fxAaConfig),
     'no efeito: o mesmo, separado da ação');
  const meu = copia(GOLPE);
  meu.system.actions[1].aaConfig = null;
  meu.system.actions[1].aaEnabled = false;
  const vazio = itemFalso(meu, { doCompendio: false });
  await P.alternarSemAnimacao(vazio, 1, null, true);
  a = vazio.dados.system.actions[1];
  ok(A.ehSilencio(a.aaConfig) && a.aaEnabled === true && a.aaName === 'Sem animação',
     'num lugar vazio: o silêncio, ligado — o sistema não cai na animação do menu do item');
  await P.alternarSemAnimacao(vazio, 1, null, false);
  ok(vazio.dados.system.actions[1].aaConfig === null, '…desmarcar esvazia o lugar');

  // O botão de restaurar a padrão: num lugar vazio de um item do módulo.
  const apagada = copia(GOLPE);
  apagada.system.actions[1].aaConfig = null;
  apagada.system.actions[1].aaName = '';
  apagada.system.actions[1].appliesEffects[0].fxAaConfig = null;
  const doModulo = itemFalso(apagada);
  ok(await P.restaurarPadrao(doModulo, 1, null, { existe }) && igual(doModulo.dados.system.actions[1].aaConfig, D1)
     && doModulo.dados.system.actions[1].aaName === N1 && doModulo.dados.system.actions[1].aaEnabled === true,
     '↺ na ação de um item do módulo (padrão apagada numa versão antiga): a padrão volta');
  ok(await P.restaurarPadrao(doModulo, 1, 0, { existe }) && igual(doModulo.dados.system.actions[1].appliesEffects[0].fxAaConfig, E0),
     '↺ no efeito: o visual padrão volta');
  await sistema.puxar(doModulo, 1);
  ok(await P.restaurarPadrao(doModulo, 1, null, { existe }) === false, 'numa puxada, ↺ não mexe (o ✕ é que devolve a padrão)');
  const padroes = P.padroesDoItem(GOLPE, GOLPE.system.actions, { existe });
  ok(GOLPE.system.actions.every((x, i) => igual(padroes.acoes[i]?.config ?? null, x.aaConfig ?? null)
     && (x.appliesEffects ?? []).every((e, j) => igual(padroes.efeitos[i][j]?.config ?? null, e.fxAaConfig ?? null))),
     'a padrão refeita pelas regras é a mesma do compêndio, em cada ação e em cada efeito');
}

console.log('6) As regras do módulo e a puxada');
{
  const d = copia(GOLPE);
  d.system.actions[1].aaConfig = copia(DO_ITEM);
  d.system.actions[1].appliesEffects[0].fxAaConfig = A.comNota(DO_ITEM, { semAnimacao: true });
  d.system.actions[0].aaConfig = A.comNota(d.system.actions[0].aaConfig, { semAnimacao: true });
  d.system.actions[0].aaEnabled = false;
  A.animarItem(d, { existe });
  const [a0, a1] = d.system.actions;
  ok(igual(A.semNota(a1.aaConfig), DO_ITEM) && igual(A.padraoGuardado(a1.aaConfig)?.config, D1),
     'ao refazer as animações (oficina, migração), a puxada fica e a padrão entra debaixo dela');
  ok(A.semAnimacao(a1.appliesEffects[0].fxAaConfig) && igual(A.padraoGuardado(a1.appliesEffects[0].fxAaConfig)?.config, E0),
     '…no efeito também, com a caixa');
  ok(A.ehPadrao(a0.aaConfig) && A.semAnimacao(a0.aaConfig) && a0.aaEnabled === false,
     'a padrão refeita guarda a caixa "Sem animação" e o ○ de quem a desligou');
  const s = copia(GOLPE);
  s.system.actions[1].aaConfig = A.silencio();
  s.system.actions[0].aaConfig = null;
  s.system.actions[0].animFile = 'jb2a.meu.caminho';
  A.animarItem(s, { existe });
  ok(A.ehSilencio(s.system.actions[1].aaConfig) && s.system.actions[0].aaConfig === null,
     'o silêncio e o caminho digitado no "Avançado" ficam como estão');
}

console.log('7) Os efeitos ativos na ficha do personagem');
{
  const efeito = { fxId: 'fx1', label: 'Cego', fxAaConfig: copia(E0), fxAaName: NE0 };
  const ator = { toObject: () => ({ system: { appliedEffects: [copia(efeito), { fxId: 'fx2', label: 'Outro', fxAaConfig: null, fxAaName: '' }] } }) };
  let novos = [{ ...copia(efeito), fxAaConfig: copia(DO_ITEM), fxAaName: 'Tocha' }, { fxId: 'fx2', label: 'Outro', fxAaConfig: null, fxAaName: '' }];
  ok(P.aoAtualizarAtor(ator, { 'system.appliedEffects': novos }) === 1 && igual(A.padraoGuardado(novos[0].fxAaConfig)?.config, E0),
     'puxar a animação de um item para um efeito ativo: a padrão dele fica guardada');
  const comPuxada = { ...copia(efeito), fxAaConfig: novos[0].fxAaConfig, fxAaName: 'Tocha' };
  const ator2 = { toObject: () => ({ system: { appliedEffects: [{ fxId: 'fx0', label: 'x' }, copia(comPuxada)] } }) };
  novos = [{ ...copia(comPuxada), fxAaConfig: null, fxAaName: '' }];
  P.aoAtualizarAtor(ator2, { system: { appliedEffects: novos } });
  ok(igual(novos[0].fxAaConfig, E0) && novos[0].fxAaName === NE0, '✕ no efeito ativo: a padrão volta (casado pelo fxId, mesmo fora de ordem)');
}

console.log('8) O gancho do Automated Animations e os visuais do módulo');
{
  const tocadas = [];
  const g = { Sequence: class { effect() { tocadas.push('efeito'); return new Proxy({}, { get: (_t, _k, r) => () => r }); } play() {} },
    canvas: { grid: { size: 100 } }, game: { user: { id: 'j1' } } };
  const areaPadrao = magias.find((d) => d.name === 'Área Congelada').system.actions[0].aaConfig;
  let dados = { token: { center: { x: 0, y: 0 } } };
  ok(V.antesDoAutomatedAnimations(dados, A.comNota(areaPadrao, { semAnimacao: true }), { g }) === 'sem-animacao' && dados.stopWorkflow === true && !tocadas.length,
     '"Sem animação" na padrão: o Automated Animations para e o visual de área não toca');
  dados = { token: {} };
  ok(V.antesDoAutomatedAnimations(dados, A.comNota(DO_ITEM, { semAnimacao: true, padrao: { config: D1, nome: N1 } }), { g }) === 'sem-animacao' && dados.stopWorkflow,
     '…na puxada também (nem a puxada nem a padrão)');
  dados = { token: {}, item: { flags: { autoanimations: A.silencio() } } };
  ok(V.antesDoAutomatedAnimations(dados, { menu: 'ontoken', primary: {} }, { g }) === 'sem-animacao' && dados.stopWorkflow,
     '…e quando o Automated Animations caiu no reconhecimento automático (a marca vem no item)');
  dados = { token: {} };
  ok(V.antesDoAutomatedAnimations(dados, A.comNota(DO_ITEM, { padrao: { config: areaPadrao, nome: 'x' } }), { g }) === 'fora' && !dados.stopWorkflow,
     'a puxada (com a padrão guardada) toca normalmente, sem visual de área');

  const invocar = magias.find((d) => d.name === 'Invocar');
  const acao = copia(invocar.system.actions[0]);
  ok(A.aparicaoDaInvocacao(invocar, acao) !== null, 'a aparição da criatura invocada vem com a animação padrão da ação');
  ok(A.aparicaoDaInvocacao(invocar, { ...acao, aaConfig: copia(DO_ITEM) }) === null, '…com uma animação puxada, não (ela é da padrão)');
  ok(A.aparicaoDaInvocacao(invocar, { ...acao, aaConfig: A.comNota(acao.aaConfig, { semAnimacao: true }) }) === null
     && A.aparicaoDaInvocacao(invocar, { ...acao, aaEnabled: false }) === null, '…nem com "Sem animação", nem com ○');
}

console.log('9) A ficha do item (DOM falso)');
// Um DOM mínimo: atributos, classes, closest/querySelectorAll com os seletores usados, after, eventos.
class El {
  constructor(tag, attrs = {}, ...filhos) {
    this.tagName = tag.toUpperCase(); this.attrs = { ...attrs }; this.children = []; this.parentElement = null;
    this.style = {}; this.ouvintes = {}; this.texto = ''; this.checked = false; this.disabled = false;
    for (const f of filhos) this.append(f);
  }
  get className() { return this.attrs.class ?? ''; }
  set className(v) { this.attrs.class = v; }
  get classList() { return { contains: (c) => this.className.split(/\s+/).includes(c) }; }
  get dataset() {
    const el = this;
    const nome = (k) => `data-${String(k).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
    return new Proxy({}, { get: (_t, k) => el.attrs[nome(k)], has: (_t, k) => nome(k) in el.attrs });
  }
  get title() { return this.attrs.title ?? ''; }
  set title(v) { this.attrs.title = v; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  get textContent() { return this.texto + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.texto = String(v); this.children = []; }
  append(...nos) { for (const n of nos) { if (typeof n === 'string') { this.texto += n; continue; } n.parentElement = this; this.children.push(n); } }
  after(n) { const p = this.parentElement; n.parentElement = p; p.children.splice(p.children.indexOf(this) + 1, 0, n); }
  get nextElementSibling() { const p = this.parentElement; return p ? p.children[p.children.indexOf(this) + 1] ?? null : null; }
  addEventListener(t, f) { (this.ouvintes[t] ??= []).push(f); }
  disparar(t) { const ev = { parou: false, stopPropagation() { this.parou = true; }, preventDefault() {} }; for (const f of this.ouvintes[t] ?? []) f(ev); return ev; }
  *todos() { for (const c of this.children) { yield c; yield* c.todos(); } }
  matches(sel) {
    return sel.split(',').some((s) => {
      const partes = s.trim().match(/\.[\w-]+|\[[\w-]+(?:="[^"]*")?\]|^[a-z]+/g) ?? [];
      return partes.every((p) => {
        if (p.startsWith('.')) return this.classList.contains(p.slice(1));
        if (p.startsWith('[')) { const [, k, v] = p.match(/\[([\w-]+)(?:="([^"]*)")?\]/); return k in this.attrs && (v === undefined || this.attrs[k] === v); }
        return this.tagName === p.toUpperCase();
      });
    });
  }
  querySelectorAll(sel) { return [...this.todos()].filter((e) => e.matches(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  closest(sel) { let e = this; while (e) { if (e.matches(sel)) return e; e = e.parentElement; } return null; }
}
const doc = { createElement: (t) => new El(t) };
// O que o template do sistema desenha (action.hbs): a seção da ação e o bloco do efeito.
const secaoComAnimacao = (i) => new El('div', { class: 'lig-aa-section' },
  new El('div', { class: 'lig-subtitle' }, 'Animação da ação'),
  new El('div', { class: 'lig-macro-bound' },
    new El('button', { 'data-action': 'toggleAnim', 'data-action-index': String(i) }, '●'),
    new El('span', { class: 'lig-macro-name' }, '🎞️ Animação copiada do item'),
    new El('button', { 'data-action': 'pullAnim', 'data-action-index': String(i) }, '↻'),
    new El('button', { 'data-action': 'clearAnim', 'data-action-index': String(i) }, '✕')),
  new El('p', { class: 'lig-hint' }, 'Esta ação tem uma cópia da animação do item.'));
const secaoVazia = (i) => new El('div', { class: 'lig-aa-section' },
  new El('div', { class: 'lig-subtitle' }, 'Animação da ação'),
  new El('button', { 'data-action': 'pullAnim', 'data-action-index': String(i) }, '🎞️ Puxar animação do item para esta ação'),
  new El('p', { class: 'lig-hint' }, 'Configure a animação...'));
const efeitoComNome = (i, j, nome) => new El('div', { class: 'efeito' },
  new El('div', { class: 'lig-macro-bound' },
    new El('span', { class: 'lig-macro-name' }, `🎞️ ${nome}`),
    new El('button', { 'data-action': 'pullFxAnim', 'data-action-index': String(i), 'data-index': String(j) }, '↻'),
    new El('button', { 'data-action': 'clearFxAnim', 'data-action-index': String(i), 'data-index': String(j) }, '✕')),
  new El('label', { class: 'lig-inline-check' }, 'Manter enquanto o efeito durar'));
{
  // A ação 0 com a padrão, a 1 com a puxada (efeito com a padrão), a 2 vazia num item do módulo.
  const dados = copia(GOLPE);
  dados.system.actions[1].aaConfig = A.comNota(DO_ITEM, { padrao: { config: D1, nome: N1 } });
  const terceira = { ...copia(GOLPE.system.actions[1]), aaConfig: null, aaName: '' };
  terceira.appliesEffects[0].fxAaConfig = null;
  dados.system.actions.push(terceira);
  const item = itemFalso(dados);
  const html = new El('form', {}, secaoComAnimacao(0), secaoComAnimacao(1), efeitoComNome(1, 0, NE0), secaoVazia(2));
  const app = { document: item, isEditable: true };
  const n = P.enfeitarFicha(app, html, { g: { document: doc, game: { modules: { get: () => ({ active: true }) } } }, existe });
  const [s0, s1, f10, s2] = html.children;
  const nome = (el) => el.querySelector('.lig-macro-name')?.textContent;
  ok(n === 4, 'os quatro lugares enfeitados (três ações e o efeito)');
  ok(nome(s0) === '🎞️ Animação padrão do módulo' && s0.querySelector('[data-action="clearAnim"]').style.display === 'none'
     && /a padrão fica guardada/.test(s0.querySelector('[data-action="pullAnim"]').title) && /Animação padrão do módulo|A animação padrão do módulo/.test(s0.querySelector('.lig-hint').textContent),
     'a ação com a padrão: o rótulo diz que é a padrão, o ✕ some (ela não sai), o ↻ diz que ela fica guardada');
  ok(nome(s1) === '🎞️ Animação puxada do item' && s1.querySelector('[data-action="clearAnim"]').style.display !== 'none'
     && /a padrão do módulo volta/.test(s1.querySelector('[data-action="clearAnim"]').title),
     'a ação com a puxada: o ✕ fica, e diz que a padrão volta');
  ok(/Visual padrão do módulo: Cegueira/.test(nome(f10)) && f10.querySelector('[data-action="clearFxAnim"]').style.display === 'none',
     'o efeito com o visual padrão: o rótulo e o ✕ escondido');
  const caixas = html.querySelectorAll('[data-ligeia-sem-animacao]');
  ok(caixas.length === 4 && caixas.map((c) => c.attrs['data-ligeia-sem-animacao']).join() === '0,1,1|0,2' && caixas.every((c) => !c.checked && !c.disabled),
     'a caixa "Sem animação" em cada ação e em cada efeito, desmarcada');
  const restaurar = html.querySelectorAll('[data-ligeia-restaurar]');
  ok(restaurar.length === 1 && restaurar[0].attrs['data-ligeia-restaurar'] === '2' && /Usar a animação padrão/.test(restaurar[0].textContent),
     'o lugar vazio do item do módulo ganha "↺ Usar a animação padrão"');
  // Marcar a caixa do efeito: grava sem passar pelo formulário da ficha.
  const caixa = caixas[2];
  caixa.checked = true;
  const ev = caixa.disparar('change');
  await new Promise((r) => setTimeout(r, 0));
  ok(ev.parou && A.semAnimacao(item.dados.system.actions[1].appliesEffects[0].fxAaConfig) && item.gravacoes.at(-1).o.ligeiaAnimacoes,
     'marcar a caixa do efeito: grava "Sem animação" nele (o formulário da ficha não vê a mudança)');
  restaurar[0].disparar('click');
  await new Promise((r) => setTimeout(r, 0));
  ok(A.ehPadrao(item.dados.system.actions[2].aaConfig), 'clicar ↺: a padrão volta à terceira ação');
  // Redesenhada depois de marcar a caixa da ação: calada, sem ●/○ (desligada, cairia na do menu do item).
  await P.alternarSemAnimacao(item, 0, null, true);
  const html3 = new El('form', {}, secaoComAnimacao(0));
  P.enfeitarFicha({ document: item, isEditable: true }, html3, { g: { document: doc }, existe });
  const s3 = html3.children[0];
  ok(nome(s3) === '🔇 Animação padrão do módulo — calada' && s3.querySelector('[data-action="toggleAnim"]').style.display === 'none'
     && s3.querySelector('[data-ligeia-sem-animacao]').checked, 'a ação calada: "🔇 … — calada", a caixa marcada e o ●/○ escondido');
  // O silêncio e a ficha sem edição.
  const html2 = new El('form', {}, secaoComAnimacao(0));
  const d2 = copia(GOLPE);
  d2.system.actions[0].aaConfig = A.silencio();
  P.enfeitarFicha({ document: itemFalso(d2, { doCompendio: false }), isEditable: false }, html2, { g: { document: doc }, existe });
  const s = html2.children[0];
  ok(nome(s) === '🔇 Sem animação' && s.querySelector('[data-action="toggleAnim"]').style.display === 'none'
     && s.querySelector('[data-action="clearAnim"]').style.display === 'none' && s.querySelector('[data-ligeia-sem-animacao]').checked
     && s.querySelector('[data-ligeia-sem-animacao]').disabled, 'o silêncio: "🔇 Sem animação", sem ●/○ nem ✕; numa ficha só de leitura, a caixa travada');
  ok(P.enfeitarFicha({ document: item, isEditable: true }, new El('form'), { g: { document: doc, game: { modules: { get: () => ({ active: false }) } } } }) === 0,
     'sem o Automated Animations ativo, nada muda na ficha');
}

console.log('10) A dica da cadeia (sistema de 28/12, 17:22: cada ação toca a sua animação)');
{
  ok(P.estadoDoLugar(D1, N1, { cadeia: true }).dica.endsWith(P.DICA_DA_CADEIA)
     && P.estadoDoLugar(DO_ITEM, 'x', { cadeia: true }).dica === P.DICA_DA_CADEIA
     && !P.estadoDoLugar(D1, N1).dica.includes(P.DICA_DA_CADEIA)
     && !P.estadoDoLugar(E0, NE0, { efeito: true, cadeia: true }).dica.includes(P.DICA_DA_CADEIA)
     && !P.estadoDoLugar(A.comNota(D1, { semAnimacao: true }), N1, { cadeia: true }).dica.includes(P.DICA_DA_CADEIA),
     'a ação de uma cadeia (com a padrão ou a puxada) ganha a dica: cada ação toca a sua — puxe uma diferente para cada; o efeito, a calada e a de fora da cadeia, não');
  // Na ficha: o golpe dispara a ação 1 em cadeia; a ação 2 fica de fora.
  const dados = copia(GOLPE);
  dados.system.actions[0].chainActions = [{ ref: `action|${dados._id}|1|${dados.name}`, when: 'hit', targets: 'hitOnly', enabled: true }];
  dados.system.actions.push({ ...copia(GOLPE.system.actions[1]), label: 'Outra', chainActions: [] });
  const html = new El('form', {}, secaoComAnimacao(0), secaoComAnimacao(1), secaoComAnimacao(2));
  P.enfeitarFicha({ document: itemFalso(dados), isEditable: true }, html, { g: { document: doc }, existe });
  const dicas = html.children.map((s) => s.querySelector('.lig-hint')?.textContent ?? '');
  ok(dicas[0].includes(P.DICA_DA_CADEIA) && dicas[1].includes(P.DICA_DA_CADEIA) && !dicas[2].includes(P.DICA_DA_CADEIA),
     'na ficha: quem dispara e quem é disparada mostram a dica da cadeia; a ação de fora, não');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
