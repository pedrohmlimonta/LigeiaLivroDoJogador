// Testes da CRIAÇÃO DE VENENOS (pedido de 23/12): node tests/venenos.test.mjs
//   - a tabela do Guia de Venenos (Preço e Desafio dos Venenos) e o manuseio;
//   - os venenos da Lista de Venenos do guia refeitos pelas regras;
//   - o estado da janela (o que sai, o que impede salvar) e o efeito em palavras;
//   - o equipamento: a ficha no formato do guia, as doses, o preço, as ações de cada contaminação
//     (aplicar na arma, o frasco, a nuvem, a comida, a ferida) e o EFEITO DO SISTEMA que leva o veneno
//     (o dano contínuo de veneno, a resistência por rodada, o de imediato no degrau 0, os degraus de cada falha) e o que vai ao lado na ficha;
//   - o +2 por dose e o "depois da última falha" travados (o sistema ainda não os tem);
//   - as armas que aceitam cada veneno (o de ferimento só em corte ou perfuração);
//   - todas as combinações no validador do módulo; as animações; salvar (pagando da bolsa); a janela.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

class ApplicationV2 {
  constructor(options = {}) { this.options = options; this.renderizada = 0; }
  async render() { this.renderizada++; return this; }
  async close() { this.fechada = true; }
}
globalThis.foundry = { utils: { escapeHTML: (s) => String(s) }, applications: { api: { ApplicationV2 } } };
globalThis.Hooks = { on() {}, once() {} };
const avisos = [];
globalThis.ui = { notifications: { info: (m) => avisos.push(['info', m]), warn: (m) => avisos.push(['warn', m]), error: (m) => avisos.push(['error', m]) } };
globalThis.game = { packs: new Map(), items: [], settings: { get: () => true }, modules: { get: () => null } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const V = await import('../esmodules/venenos-dados.mjs');
const J = await import('../esmodules/venenos.mjs');
const A = await import('../esmodules/animacoes.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const texto = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

console.log('1) A tabela do guia');
{
  const C = V.CONTAMINACOES;
  ok(C.contato.preco === 300 && C.contato.dano === 1 && C.contato.passoDano === 500 && C.contato.passoDificuldade === 400 && C.contato.manuseio === 12
     && C.ferimento.preco === 200 && C.ferimento.dano === 1 && C.ferimento.passoDano === 500 && C.ferimento.passoDificuldade === 400 && C.ferimento.manuseio === 10
     && C.ingestao.preco === 50 && C.ingestao.dano === 3 && C.ingestao.passoDano === 200 && C.ingestao.passoDificuldade === 200 && C.ingestao.manuseio === 8
     && C.inalacao.preco === 100 && C.inalacao.dano === 2 && C.inalacao.passoDano === 400 && C.inalacao.passoDificuldade === 300 && C.inalacao.manuseio === 11,
     'Preço e Desafio dos Venenos: contato 300 Vo, 1 (+1/500), 10 (+1/400), 12; ferimento 200, 1, 10, 10; ingestão 50, 3 (+1/200), 10 (+1/200), 8; inalação 100, 2 (+1/400), 10 (+1/300), 11');
  ok(V.DIFICULDADE_BASE === 10 && V.MANUSEIO_A_CADA === 500 && V.DOSES_NA_ARMA === 3 && V.ACUMULO_POR_DOSE === 2,
     'a dificuldade do efeito começa em 10; o manuseio sobe 1 a cada 500 Vo do preço final (pedido de 24/12; era 300); até 3 doses na arma');
  // O preço dos efeitos secundários (pedido de 24/12, 00:04): pela força, e quanto mais cedo, mais caro.
  const P = V.PRECO_DA_CONDICAO;
  ok(V.CONDICOES_DO_VENENO.every(([id]) => P[id] > 0) && P.lento === 25 && P.surdo === 25 && P.abalado === 75 && P.imobilizado === 75
     && P.enfraquecido === 150 && P.exausto === 150 && P.indefeso === 150 && P.pasmo === 150 && P.caido === 200 && P.cego === 300 && P.enfeiticado === 300
     && P.atordoado === 500 && P.paralisado === 500 && P.dominado === 750 && P.inconsciente === 750 && V.PRECO_DO_CONTINUO === 50,
     'cada condição tem o preço dela, pelo que faz (na 3ª falha): de 25 Vo (Lento, Surdo) a 750 Vo (Dominado, Inconsciente); o dano contínuo, 50 Vo');
  ok(JSON.stringify(V.MULTIPLICADOR_DA_ATIVACAO) === JSON.stringify({ 0: 4, 1: 2, 2: 1, imediato: 8 })
     && ['imediato', '0', '1', '2'].map((m) => V.precoDoEfeitoEm({ tipo: 'condicao', id: 'inconsciente' }, m)).join() === '6000,3000,1500,750'
     && ['imediato', '0', '1', '2'].map((m) => V.precoDoEfeitoEm({ tipo: 'condicao', id: 'lento' }, m)).join() === '200,100,50,25'
     && V.precoDoEfeitoEm({ tipo: 'continuo', dano: 'acido' }, 'imediato') === 400,
     'quanto mais cedo, mais caro: cada falha a menos dobra, e o de imediato vale 8 vezes (Inconsciente: 6.000, 3.000, 1.500, 750 Vo)');
  ok(V.precoDoEfeito({ tipo: 'texto', texto: 'tosse' }) === 75 && V.acertarEfeito({ tipo: 'texto', texto: 'x' }).forca === 'moderado'
     && V.precoDoEfeito({ tipo: 'texto', texto: 'x', forca: 'extremo' }) === 750 && V.precoDoEfeito({ tipo: 'texto', texto: 'x', forca: 'leve' }) === 25
     && V.acertarEfeito({ tipo: 'texto', texto: 'x', forca: 'qualquer' }).forca === 'moderado' && Object.keys(V.FORCAS).length === 6,
     'o que fica no texto custa pela força que quem cria dá a ele (de leve a extremo; sem dizer, moderado)');
  ok(V.precoDaBase({ nome: 'X', contaminacao: 'ferimento', imediato: [{ tipo: 'condicao', id: 'inconsciente' }] }) === 200
     && V.precoDosEfeitos({ nome: 'X', contaminacao: 'ferimento', imediato: [{ tipo: 'condicao', id: 'inconsciente' }] }) === 6000
     && V.precoDoVeneno({ nome: 'X', contaminacao: 'ferimento', imediato: [{ tipo: 'condicao', id: 'inconsciente' }] }) === 6200
     && V.manuseioDoVeneno({ nome: 'X', contaminacao: 'ferimento', imediato: [{ tipo: 'condicao', id: 'inconsciente' }] }) === 10 + 12
     && V.precoDoVeneno({ nome: 'X', contaminacao: 'ferimento', falhas: [[], [], [{ tipo: 'condicao', id: 'inconsciente' }]] }) === 950,
     'o veneno de ferimento que deixa inconsciente de imediato: 200 + 6.000 = 6.200 Vo a dose (manuseio 22); na 3ª falha, 950');
  ok(C.contato.arma === 'todas' && C.ferimento.arma === 'corte-perfuracao' && !C.ingestao.arma && !C.inalacao.arma
     && C.contato.uso === 'frasco' && C.inalacao.uso === 'nuvem' && C.ingestao.uso === 'comida' && C.ferimento.uso === 'ferida',
     'em armas: o de contato (quaisquer) e o de ferimento (corte ou perfuração); arremessados: o de contato e o de inalação');
}

console.log('2) A Lista de Venenos do guia, refeita pelas regras');
const PRESENTE = { nome: 'Presente das Profundezas', contaminacao: 'ingestao', dificuldadeExtra: 3,
  descricao: 'Destilado pelos elfos das profundezas usando toxinas de musgos que só crescem nos subterrâneos.',
  imediato: [{ tipo: 'condicao', id: 'enfraquecido' }], falhas: [[{ tipo: 'condicao', id: 'inconsciente' }]] };
const LOTUS = { nome: 'Lótus Negra', contaminacao: 'inalacao', danoExtra: 2, dificuldadeExtra: 6,
  falhas: [[{ tipo: 'texto', texto: 'não distingue aliados de inimigos' }], [{ tipo: 'continuo', dano: 'psiquico' }]] };
const BILE = { nome: 'Bile de Verme Púrpura', contaminacao: 'contato', danoExtra: 2, dificuldadeExtra: 4,
  falhas: [[{ tipo: 'continuo', dano: 'acido' }], [{ tipo: 'continuo', dano: 'corte' }]] };
const ARANHA = { nome: 'Veneno de Aranha', contaminacao: 'ferimento', acumula: true, trava: true,
  cura: 'uma rolagem de Conjuração de uma magia composta por Restaurar',
  descricao: 'Uma ferida em contato com o veneno permite que o mesmo penetre atacando os nervos.',
  falhas: [[{ tipo: 'condicao', id: 'lento' }], [{ tipo: 'condicao', id: 'imobilizado' }], [{ tipo: 'condicao', id: 'paralisado' }]] };
{
  const n = (s) => [V.precoDoVeneno(s), V.danoDoVeneno(s), V.dificuldadeDoVeneno(s), V.manuseioDoVeneno(s)].join();
  ok(n(PRESENTE) === '4850,3,13,17' && V.precoDaBase(PRESENTE) === 650,
     'Presente das Profundezas (ingestão): o guia dá 650 Vo; com o Enfraquecido de imediato (150 × 8) e o Inconsciente na 1ª falha (750 × 4), 4.850 Vo — 3 de dano, Efeito (Dificuldade 13), Manuseio 17');
  ok(n(LOTUS) === '3100,4,16,17', 'Lótus Negra (inalação): 2.700 do guia + o texto moderado na 1ª falha (75 × 4) + o dano contínuo psíquico na 2ª (50 × 2) = 3.100 Vo; 4, 16, Manuseio 17');
  ok(n(BILE) === '3200,3,14,18', 'Bile de Verme Púrpura (contato): 2.900 + o ácido na 1ª (200) + o corte na 2ª (100) = 3.200 Vo; 3, 14, Manuseio 18');
  ok(n(ARANHA) === '950,1,10,11', 'Veneno de Aranha (ferimento): 200 da tabela + Lento na 1ª (100) + Imobilizado na 2ª (150) + Paralisado na 3ª (500) = 950 Vo; 1, 10, Manuseio 11');
}

console.log('3) O estado da janela e o que impede salvar');
{
  const s = V.acertarEstado({ contaminacao: 'pó', danoExtra: -3, dificuldadeExtra: 99, doses: 0,
    imediato: [{ tipo: 'condicao', id: 'voando' }, { tipo: 'condicao', id: 'lento' }, { tipo: 'continuo', dano: 'xyz' }, null],
    falhas: [[{ tipo: 'texto', texto: 'tosse' }]] });
  ok(s.contaminacao === 'ferimento' && s.danoExtra === 0 && s.dificuldadeExtra === V.PASSOS_MAX && s.doses === 1
     && s.imediato.length === 2 && s.imediato[1].dano === 'veneno' && s.falhas.length === 3 && s.falhas[0][0].texto === 'tosse' && !s.falhas[1].length,
     'a contaminação que não existe volta a ferimento; os números ficam nos limites; a condição que não existe sai; o dano contínuo sem tipo é de veneno; três falhas');
  ok(V.problemasDoVeneno({}).some((p) => /nome/.test(p)) && V.problemasDoVeneno({ nome: 'X', imediato: [{ tipo: 'texto', texto: ' ' }] }).some((p) => /branco/.test(p))
     && !V.problemasDoVeneno({ nome: 'X', trava: true }).length && !V.problemasDoVeneno(ARANHA).length,
     'o que impede salvar: o nome e o efeito em branco (a trava, travada, não pede nada)');
  ok(V.NO_SISTEMA.acumula === false && V.NO_SISTEMA.trava === false && !V.acertarEstado(ARANHA).acumula && !V.acertarEstado(ARANHA).trava
     && !V.receitaDoVeneno(ARANHA).acumula && !V.receitaDoVeneno(ARANHA).trava && !V.receitaDoVeneno(ARANHA).cura,
     'o +2 por dose e o "depois da última falha" ficam travados até o sistema ter as mecânicas: o estado e a receita saem sem eles');
  ok(JSON.stringify(V.falhasUsadas([[{ tipo: 'texto', texto: 'a' }], [], []])) === '[[{"tipo":"texto","texto":"a"}]]'
     && V.falhasUsadas([[], [{ tipo: 'condicao', id: 'lento' }], []]).length === 2, 'as falhas vazias do fim não contam (as do meio, sim)');
}

console.log('4) O efeito em palavras');
{
  const a = V.textoDoEfeito(ARANHA);
  ok(/rola Vigor contra 10: passando, nada sofre; falhando, fica envenenado\./.test(a)
     && /Envenenado, sofre 1 de dano de veneno no começo de cada turno \(dano contínuo\) e, logo depois, rola Vigor contra 10: um sucesso anula o veneno e tudo o que ele causou; na 1ª falha, fica lento; na 2ª falha, fica imobilizado; na 3ª falha, fica paralisado\./.test(a)
     && !/só sai com/.test(a) && !/soma 2/.test(a),
     'a aranha: Vigor contra 10 ao ser atingido; 1 de dano de veneno no começo de cada turno e o Vigor logo depois; as três falhas (sem a trava e o +2, travados)');
  const p = V.textoDoEfeito(PRESENTE);
  ok(/fica envenenado e, de imediato, fica enfraquecido\./.test(p) && /sofre 3 de dano de veneno/.test(p) && /na 1ª falha, fica inconsciente\./.test(p),
     'o Presente: enfraquecido de imediato, 3 de dano por turno; na 1ª falha, inconsciente');
  ok(/sofre dano contínuo psíquico/.test(V.textoDoEfeito(LOTUS)) && /sofre dano contínuo de ácido/.test(V.textoDoEfeito(BILE))
     && /na 1ª falha, não distingue aliados de inimigos/.test(V.textoDoEfeito(LOTUS)),
     'o dano contínuo como no guia ("psíquico", "de ácido") e o efeito que só fica no texto');
  ok(/uma falha o mantém agindo/.test(V.textoDoEfeito({ nome: 'X' })), 'sem falhas: o veneno só continua agindo');
}

console.log('5) O equipamento');
{
  const d = V.itemDoVeneno({ ...ARANHA, doses: 3 });
  ok(d.type === 'equipamento' && d.name === 'Veneno de Aranha' && d.system.category === 'Veneno' && d.system.qty === 3 && d.system.cost.ouro === 950
     && d.img === 'icons/svg/poison.svg' && d.system.notes === 'Veneno de ferimento · Dano 1 · Efeito (Dificuldade 10) · Manuseio 11',
     'um equipamento da categoria Veneno: 3 doses, 950 Vo cada (em ouro), o resumo nas notas');
  ok(d.flags[MOD].consumivel === true && d.flags[MOD].veneno.nome === 'Veneno de Aranha' && d.flags[MOD].veneno.receita.id === 'veneno de aranha'
     && d.flags[MOD].veneno.receita.cd === 10 && !d.flags[MOD].veneno.receita.acumula && d.flags[MOD].veneno.versao === 4 && V.VERSAO_DO_VENENO === 4
     && d.system.noEnchant === true,
     '…a receita guardada (a janela e a mesa), a versão 4 (aplicar na arma pelo encantamento do sistema), o uso gasta uma dose (consumível) — e o frasco não aparece na caixa de encantar');
  const ficha = texto(d.system.description);
  ok(/^Veneno de Aranha — 950 Vo Ferimento Uma ferida em contato/.test(ficha) && /Dano 1 Ponto de Dano de Veneno, no começo de cada turno \(dano contínuo\)\./.test(ficha)
     && /Efeito \(Dificuldade 10\)/.test(ficha) && /Manuseio Dificuldade 11/.test(ficha)
     && /Uso Aplicado em armas de corte ou perfuração/.test(ficha) && /direto na ferida de uma criatura/.test(ficha),
     'a ficha no formato da Lista de Venenos: o nome e o preço, a contaminação, a descrição, o dano, o efeito, o manuseio — e o uso');
  const [aplicar, ferida] = d.system.actions;
  ok(d.system.actions.length === 2 && V.ehAcaoDeAplicar(aplicar) && !aplicar.canRoll && aplicar.vsDifficulty === true && aplicar.rollAttr === 'agilidade'
     && aplicar.fixedDifficulty === '11' && aplicar.difficultyAttr === 'nenhum' && aplicar.targetMode === 'self' && aplicar.actionCost === 'none'
     && aplicar.skipRollDialog === false && !aplicar.chainActions.length
     && aplicar.label === 'Aplicar na arma — arma de corte ou perfuração: Agilidade contra 11 (+1D com Lidar com Venenos); uma dose por vez, até 3 na arma; cada acerto gasta uma; dura a cena (consumível)',
     'o de ferimento: "Aplicar na arma" é uma ação do sistema em você mesmo — Agilidade contra o manuseio (a CD fixa; a caixa da rolagem abre, para o +1D), e cada aplicação gasta uma dose (consumível)');
  const [enc] = aplicar.appliesEffects;
  ok(aplicar.appliesEffects.length === 1 && enc.fxEnchant === true && enc.fxViaEnchant === true && enc.fxEnchantCount === '1'
     && enc.fxEnchantDurMode === 'hour' && enc.fxEnchantDurRounds === '1' && enc.fxEnchantUses === '1' && enc.fxEnchantSpendOn === 'hit'
     && enc.label === '☠ Veneno de Aranha' && enc.tickType === 'veneno' && enc.resistDc === '10' && enc.escalation.length === 4,
     '…o efeito do veneno com as duas caixas do encantamento (encanta a arma e é o que os ataques dela aplicam), dura a cena (uma hora no relógio) e uma dose é um uso, gasto ao ACERTAR');
  ok(ferida.label === V.ROTULO_DO_USO.ferida && !ferida.canRoll && ferida.targetMode === 'target' && ferida.isMelee && /\(consumível\)$/.test(ferida.label)
     && ferida.appliesEffects.length === 1 && ferida.appliesEffects[0].label === '☠ Veneno de Aranha' && !V.ehMarcaDeVeneno(ferida.appliesEffects[0]),
     '…e "Na ferida" (toque, sem rolagem: a resistência é o Vigor de quem a recebe), com o efeito do veneno');
  const fx = ferida.appliesEffects[0];
  ok(fx.fxType === 'condition' && fx.fxTarget === 'dano_continuo' && fx.tickAmount === '1' && fx.tickType === 'veneno' && fx.tickResource === 'hp'
     && fx.resist === true && fx.resistAttr === 'vigor' && fx.resistVsCast === false && fx.resistDc === '10' && fx.resistReroll === false
     && fx.durationMode === 'permanent' && fx.fxPolarity === 'negative' && fx.fxNature === 'natural',
     'o EFEITO DO SISTEMA: a condição Dano Contínuo, o dano contínuo de veneno (o Dano, 1), a resistência por rodada (Vigor contra 10, a CD fixa), permanente — só sai anulado');
  ok(JSON.stringify(fx.escalation.map((e) => [e.failure, e.type, e.target, e.label])) === JSON.stringify([['0', 'condition', 'dano_continuo', 'Dano Contínuo'], ['1', 'condition', 'lento', 'Lento'], ['2', 'condition', 'imobilizado', 'Imobilizado'], ['3', 'condition', 'paralisado', 'Paralisado']])
     && fx.escalation.every((e) => e.enabled && e.value === '0' && e.fromEscalation === '' && e.polarity === 'negative' && e.nature === 'natural'),
     '…e os DEGRAUS do escalonamento: Lento na 1ª falha, Imobilizado na 2ª, Paralisado na 3ª — com a âncora no degrau 0 (o Dano Contínuo, para a condição de um degrau não tomar o lugar dele)');
  ok(V.ehAncora(fx.escalation[0]) && !V.ehAncora(fx.escalation[1]) && V.degrausDoVeneno({ falhas: [[{ tipo: 'texto', texto: 'tosse' }]] }).length === 1,
     '…a âncora só entra quando algum degrau traz condição (o veneno só de texto e de dano não precisa dela)');
  const c = V.itemDoVeneno(BILE, { id: 'bile000000000000' }).system.actions;
  ok(c.length === 3 && c[0].chainActions.length === 1 && c[0].chainActions[0].when === 'miss' && c[0].chainActions[0].targets === 'own'
     && c[0].chainActions[0].ref === 'action|bile000000000000|2|Bile de Verme Púrpura' && c[2].label === V.ROTULO_CONTAMINACAO
     && c[2].targetMode === 'self' && c[2].showInSheet === false && !/\(consumível\)/.test(c[2].label) && c[2].appliesEffects[0].label === '☠ Veneno: Bile de Verme Púrpura'
     && !c[2].appliesEffects[0].fxEnchant,
     'o de contato: a falha em "Aplicar na arma" encadeia a contaminação de quem manuseava (o veneno em você, numa ação interna que não aparece na ficha)');
  ok(/qualquer arma: Agilidade contra 18/.test(c[0].label) && c[1].label === V.ROTULO_DO_USO.frasco && c[1].canRoll
     && c[1].rollAttr === 'agilidade' && c[1].defenseAttr === 'esquiva' && c[1].range === '10' && c[1].actionCost === 'standard'
     && c[1].appliesEffects[0].label === '☠ Veneno: Bile de Verme Púrpura' && c[1].appliesEffects[0].tickAmount === '3' && c[1].appliesEffects[0].resistDc === '14',
     'o de contato: em qualquer arma, e o frasco arremessado (Agilidade contra a Esquiva, 10m); o nome sem "veneno" ganha "Veneno:" (3 por turno, Vigor 14)');
  const b = c[1].appliesEffects[0].escalation;
  ok(c[1].appliesEffects.length === 1 && b.length === 2 && b[0].type === 'info' && b[0].label === 'Dano contínuo de ácido (1 por turno)' && b[0].damageType === 'acido' && b[0].failure === '1'
     && b[1].damageType === 'corte' && b[1].failure === '2',
     '…o dano contínuo de outro tipo num degrau vai como informação com o tipo (a mesa põe ao lado o que fere)');
  const l = V.itemDoVeneno(LOTUS).system.actions;
  ok(l.length === 1 && l[0].label === V.ROTULO_DO_USO.nuvem && l[0].targetMode === 'area' && l[0].area === '1.5' && !l[0].canRoll && l[0].areaFilter === 'all',
     'o de inalação: não vai em armas; o frasco vira uma nuvem de 1,5m (sem rolagem: cada um rola o Vigor)');
  const p = V.itemDoVeneno(PRESENTE).system.actions;
  ok(p.length === 1 && p[0].label === V.ROTULO_DO_USO.comida && p[0].targetMode === 'target' && !p[0].canRoll && p[0].actionCost === 'none',
     'o de ingestão: na comida ou na bebida de quem a ingerir');
  const [pv] = p[0].appliesEffects;
  ok(p[0].appliesEffects.length === 1 && pv.label === '☠ Veneno: Presente das Profundezas' && pv.tickAmount === '3' && pv.resistDc === '13'
     && JSON.stringify(pv.escalation.map((e) => [e.failure, e.type, e.target])) === JSON.stringify([['0', 'condition', 'dano_continuo'], ['0', 'condition', 'enfraquecido'], ['1', 'condition', 'inconsciente']]),
     'o que acontece de imediato entra DENTRO do veneno, no degrau 0 (sistema de 23/12, 13:38): um efeito só, com a âncora, o Enfraquecido de imediato e o Inconsciente na 1ª falha');
  const x = V.efeitoDoVeneno({ nome: 'X', contaminacao: 'contato', imediato: [{ tipo: 'continuo', dano: 'acido' }, { tipo: 'texto', texto: 'tosse' }] });
  ok(x.escalation.length === 2 && x.escalation.every((e) => e.failure === '0' && e.type === 'info')
     && x.escalation[0].label === 'Dano contínuo de ácido (1 por turno)' && x.escalation[0].damageType === 'acido' && x.escalation[1].label === 'tosse'
     && V.efeitosDoVeneno({ nome: 'X', contaminacao: 'contato', imediato: [{ tipo: 'texto', texto: 'tosse' }] }).length === 1,
     '…o dano contínuo de outro tipo e o texto de imediato também (o dano, como informação com o tipo: a mesa põe ao lado o que fere)');
  const ae = { label: '☠ Veneno de X', conditionId: 'dano_continuo', effects: [
    { type: 'condition', target: 'dano_continuo', enabled: true, fromEscalation: '0' }, { type: 'condition', target: 'lento', enabled: true, fromEscalation: '0' },
    { type: 'info', damageType: 'acido', enabled: true, fromEscalation: '1' }, { type: 'info', enabled: true, label: 'tosse' },
    { type: 'condition', target: 'pasmo', enabled: false }] };
  const lado = V.aoLadoDoVeneno(ae);
  ok(lado.length === 2 && lado[0].label === '☠ Veneno de X · Lento' && lado[0].fxType === 'condition' && lado[0].fxTarget === 'lento' && lado[0].durationMode === 'permanent' && !lado[0].resist
     && lado[1].label === '☠ Veneno de X · Dano contínuo de ácido' && lado[1].fxTarget === 'dano_continuo' && lado[1].tickAmount === '1' && lado[1].tickType === 'acido',
     'ao lado do veneno na ficha: a condição de um degrau que já entrou (o sistema marca uma por efeito) e o dano contínuo de outro tipo — não a âncora, o texto nem o desligado');
  const regravado = V.aoLadoDoVeneno({ label: '☠ Veneno de X', conditionId: 'dano_continuo', effects: [
    { type: 'info', label: 'Dano contínuo de ácido (1 por turno)', enabled: true }, { type: 'info', label: 'Dano contínuo psíquico (1 por turno)' },
    { type: 'info', label: 'Dano contínuo de nada (1 por turno)' }, { type: 'info', label: 'tosse' }] });
  ok(regravado.map((x) => x.tickType).join() === 'acido,psiquico' && V.tipoDoContinuo({ type: 'info', damageType: 'fogo' }) === 'fogo'
     && V.tipoDoContinuo({ type: 'condition', label: 'Dano contínuo de ácido' }) === null,
     '…o dano contínuo regravado na janela de degraus do sistema (que não guarda o tipo de uma informação) é achado pelo nome');
  ok(V.rotuloDoVeneno('Veneno de Aranha') === '☠ Veneno de Aranha' && V.rotuloDoVeneno('Lótus Negra') === '☠ Veneno: Lótus Negra'
     && V.rotuloDoVeneno('Lótus Negra', 'Espada Longa') === '☠ Veneno: Lótus Negra (Espada Longa)' && V.rotuloDoVeneno('VENENO verde') === '☠ VENENO verde'
     && V.rotuloDoVeneno('') === '☠ Veneno',
     'o rótulo sempre diz "veneno" (a imunidade a efeitos de veneno, como a da Marca da Mácula, o recusa); o da arma leva o nome dela');
  const noAlvo = { label: '☠ Veneno de Aranha', tickDamage: { type: 'veneno' } };
  ok(V.ehVenenoNoAlvo(noAlvo) && !V.ehVenenoNoAlvo({ label: '☠ Veneno de Aranha · Lento', tickDamage: { type: 'veneno' } })
     && !V.ehVenenoNoAlvo({ label: '☠ Veneno: X', tickDamage: { type: '' } }) && V.ehAcompanhante({ label: '☠ Veneno de Aranha · Lento' })
     && V.principalDe('☠ Veneno de Aranha (Adaga) · Lento') === '☠ Veneno de Aranha (Adaga)',
     'na ficha do alvo: o veneno (com o dano de veneno), o que vai ao lado dele e de qual veneno ele é');
  const r = V.receitaDoItem({ flags: { [MOD]: { veneno: { ...V.acertarEstado(LOTUS) } } } });
  ok(r.cd === 16 && r.dano === 4 && r.falhas.length === 2 && V.manuseioDoItem({ flags: { [MOD]: { veneno: LOTUS } } }) === 17 && V.receitaDoItem({}) === null,
     'a receita e o manuseio lidos do equipamento');
}

console.log('6) As armas que aceitam o veneno');
{
  const adaga = [{ label: 'Ataque — Adaga', canRoll: true, isWeapon: true, damageType: 'perfuracao' }];
  const espada = [{ label: 'Ataque — Espada Longa', canRoll: true, isWeapon: true, damageType: 'corte' }, { label: 'Ataque — Espada Longa (duas mãos, +1 dano)', canRoll: true, isWeapon: true, damageType: 'corte' }];
  const clava = [{ label: 'Ataque — Clava', canRoll: true, isWeapon: true, damageType: 'concussao' }];
  const magica = [{ label: '✦ Ataque — Espada (Flamejante)', canRoll: true, damageType: 'corte' }, { label: '✦ Ativar Lâmina', canRoll: false }];
  ok(V.ataquesQueAceitam(adaga, 'ferimento').join() === '0' && V.ataquesQueAceitam(espada, 'ferimento').join() === '0,1'
     && !V.ataquesQueAceitam(clava, 'ferimento').length && V.ataquesQueAceitam(clava, 'contato').join() === '0',
     'o de ferimento só nos ataques de corte ou perfuração (a clava, não); o de contato em qualquer ataque');
  ok(V.ataquesQueAceitam(magica, 'contato').join() === '0' && !V.ataquesQueAceitam(adaga, 'ingestao').length && !V.ataquesQueAceitam(adaga, 'inalacao').length,
     'as versões ✦ dos ataques também levam; os de ingestão e de inalação não vão em armas');
}

console.log('7) Todas as combinações no validador, com as animações');
{
  const docs = [];
  let n = 0;
  const efeitos = [{ tipo: 'condicao', id: 'lento' }, { tipo: 'continuo', dano: 'acido' }, { tipo: 'texto', texto: 'tosse' }];
  for (const contaminacao of Object.keys(V.CONTAMINACOES)) {
    for (const [imediato, falhasDoVeneno] of [[[], []], [efeitos, [efeitos, [], efeitos]], [[], [[{ tipo: 'condicao', id: 'paralisado' }]]]]) {
      for (const acumula of [false, true]) {
        for (const trava of [false, true]) {
          const id = `veneno${String(n).padStart(10, '0')}`;
          const d = V.itemDoVeneno({ nome: `V${n}`, contaminacao, danoExtra: n % 4, dificuldadeExtra: n % 5, imediato, falhas: falhasDoVeneno,
            acumula, trava, cura: 'uma magia composta por Restaurar', doses: (n % 3) + 1 }, { id });
          A.animarItem(d, { existe: A.chaveSegura });
          d._id = id;
          n++;
          docs.push(d);
        }
      }
    }
  }
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'venenos-'));
  fs.mkdirSync(path.join(tmpd, 'packs-source', 'equipamentos'), { recursive: true });
  docs.forEach((d, i) => fs.writeFileSync(path.join(tmpd, 'packs-source', 'equipamentos', `${String(i).padStart(5, '0')}.json`), JSON.stringify(d)));
  let saida = '';
  let cod = 0;
  try {
    saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' });
  } catch (err) { cod = err.status; saida = `${err.stdout}${err.stderr}`; }
  fs.rmSync(tmpd, { recursive: true, force: true });
  ok(cod === 0 && docs.length === 48, `${docs.length} venenos (cada contaminação, com e sem efeitos, acúmulo e trava): ${saida.trim().split('\n')[0]}`);
  if (cod) console.log(saida.split('\n').slice(0, 10).join('\n'));
  // E o que ele recusa: o degrau que espera uma falha num efeito sem resistência, a condição num degrau fora do
  // veneno (tomaria o lugar da principal), a fórmula num degrau de quem atinge outros, o vinculado fora do
  // degrau 0, o contínuo de 2 fora do veneno, o veneno com dados.
  const ruim = V.itemDoVeneno({ nome: 'Ruim', contaminacao: 'ingestao' });
  ruim._id = 'venenoruim0000000';
  const [ap] = ruim.system.actions[0].appliesEffects;
  ruim.system.actions[0].appliesEffects.push({ ...ap, label: 'Queimadura', resist: false, tickType: 'fogo', tickAmount: '2',
    escalation: [{ ...V.degrauDoVeneno({ tipo: 'condicao', id: 'lento' }, 1), failure: '0' }, V.degrauDoVeneno({ tipo: 'texto', texto: 'arde' }, 1),
      { ...V.degrauDoVeneno({ tipo: 'texto', texto: 'x' }, 0), type: 'bonus', target: 'all', value: '@nivel' },
      { ...V.degrauDoVeneno({ tipo: 'texto', texto: 'y' }, 2), fromEscalation: 'vinculo' }] });
  ruim.system.actions[0].appliesEffects[0] = { ...ap, tickAmount: '1d4' };
  const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'venenos-'));
  fs.mkdirSync(path.join(tmp2, 'packs-source', 'equipamentos'), { recursive: true });
  fs.writeFileSync(path.join(tmp2, 'packs-source', 'equipamentos', 'ruim.json'), JSON.stringify(ruim));
  let s2 = '';
  try { execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmp2)}))`], { encoding: 'utf8' }); }
  catch (err) { s2 = `${err.stdout}${err.stderr}`; }
  fs.rmSync(tmp2, { recursive: true, force: true });
  ok(/degraus que esperam uma falha, sem resistência/.test(s2) && /condição num degrau fora do veneno/.test(s2) && /fórmula num degrau de ação que atinge outros/.test(s2)
     && /o vinculado entra junto com o efeito/.test(s2) && !/failure='0'/.test(s2)
     && /tickAmount='2': contínuo é sempre 1/.test(s2) && /o dano do veneno é um número inteiro/.test(s2),
     'o validador recusa o degrau que espera falha sem resistência, a condição num degrau fora do veneno, a fórmula num degrau de quem atinge outros, o vinculado fora do 0, o contínuo de 2 fora do veneno e o dano com dados — e aceita a falha 0');
  const efs = docs.flatMap((d) => d.system.actions.flatMap((a) => a.appliesEffects ?? []));
  ok(efs.filter((e) => e.tickType === 'veneno').every((e) => e.fxAaConfig?.metaData?.chave === 'static.conditions.poison.02.darkgreen' && e.fxAaConfig.primary.options.persistent)
     && efs.filter((e) => e.fxTarget === 'lento').every((e) => e.fxAaConfig?.metaData?.chave === 'static.conditions.snowflakes.02.blue'),
     'o veneno borbulha no envenenado enquanto age (o visual persistente do efeito), e o Lento ao lado tem o dele');
  const arremessos = docs.flatMap((d) => d.system.actions.filter((a) => /^Arremessar/.test(a.label)));
  ok(arremessos.length === 24 && arremessos.every((a) => A.acaoAnimada(a)), 'todo frasco arremessado tem a animação');
  const aplicam = docs.flatMap((d) => d.system.actions.filter((a) => /^Aplicar na arma/.test(a.label)));
  ok(aplicam.length === 24 && aplicam.every((a) => A.acaoAnimada(a) && /poison|drop|blob/.test(a.aaConfig?.metaData?.chave ?? ''))
     && docs.every((d) => d.system.actions.filter((a) => !/^(Arremessar|Aplicar na arma)/.test(a.label)).every((a) => !a.aaConfig)),
     'aplicar na arma tem a animação do veneno escorrendo (é a ação do sistema que a toca); a comida, a ferida e a contaminação não têm animação própria');
}

console.log('8) As animações');
{
  const c = V.itemDoVeneno(BILE);
  A.animarItem(c, { existe: A.chaveSegura });
  const f = c.system.actions[1].aaConfig;
  ok(f.metaData.chave === 'range.weapon.flask.01.orange' && f.menu === 'range' && f.primary.sound?.file?.startsWith('psfx.cantrips.acid-splash'),
     'o frasco de contato voa até o alvo (o frasco do JB2A gratuito), com o som do respingo');
  A.animarItem(c, { existe: () => true });
  ok(c.system.actions[1].aaConfig.metaData.chave === 'range.weapon.flask.03.green', '…o frasco verde com o JB2A Patreon');
  const l = V.itemDoVeneno(LOTUS);
  A.animarItem(l, { existe: A.chaveSegura });
  const area = l.system.actions[0].aaConfig.metaData.area;
  ok(area?.forma === 'circulo' && area.impacto === 'templatefx.circle.poison.01.darkgreen' && area.projetil === 'range.weapon.flask.01.orange',
     'a nuvem: o frasco voa até onde quebra e a nuvem enche a área');
  const p = A.visualPersistente({ fxType: 'condition', fxTarget: 'lento' }, { existe: A.chaveSegura, label: 'Aranha' });
  const dc = A.visualPersistente({ fxType: 'condition', fxTarget: 'dano_continuo', tickType: 'acido' }, { existe: A.chaveSegura });
  ok(p.fxAaConfig.metaData.chave === 'static.conditions.snowflakes.02.blue' && p.fxAaConfig.primary.options.persistent && /Lento/.test(p.fxAaName)
     && dc.fxAaConfig.metaData.chave.startsWith('static.') && A.visualPersistente({ fxType: 'condition', fxTarget: 'surdo' }) === null,
     'as condições do veneno têm o visual delas no token enquanto durarem (o lento, o dano contínuo de ácido); a sem visual, nenhum');
  const e = A.visualDoEnvenenado({ existe: A.chaveSegura });
  ok(e.fxAaConfig.metaData.chave === 'static.conditions.poison.02.darkgreen' && e.fxAaConfig.primary.options.persistent,
     'o envenenado: o veneno borbulhando no token');
  ok(Object.values(A.VISUAIS_DO_VENENO).every((l2) => l2.some((k) => A.chaveSegura(k))), 'todo momento do veneno tem animação nas duas versões do JB2A');
}

console.log('9) Salvar na ficha e pagar da bolsa');
{
  const criados = [];
  const atualizacoes = [];
  const ator = (ouro) => ({ name: 'Lia', type: 'personagem', system: { coins: { platina: 0, ouro, prata: 0, cobre: 0 } },
    async createEmbeddedDocuments(t, d, o) { criados.push({ t, d, o }); return d.map((x) => ({ ...x, id: 'novo' })); },
    async update(u) { atualizacoes.push(u); } });
  let r = await J.salvarVeneno(ator(3000), { ...ARANHA, doses: 3, pagar: true }, { existe: A.chaveSegura, animar: true });
  const [c] = criados;
  ok(c.t === 'Item' && c.d[0].system.category === 'Veneno' && c.d[0].system.qty === 3 && c.o.ligeiaVeneno && r.pago && r.total === 2850
     && atualizacoes[0]['system.coins'].platina === 15 && atualizacoes[0]['system.coins'].ouro === 0,
     'salva em Equipamentos com as 3 doses e paga 3 × 950 Vo da bolsa (de 3.000 Vo sobram 150, em 15 platinas — o troco do sistema)');
  r = await J.salvarVeneno(ator(10), { ...ARANHA, pagar: true }, { animar: false });
  ok(!r.pago && r.faltam > 0 && atualizacoes.length === 1, 'sem dinheiro: entra sem ser cobrado');
  r = await J.salvarVeneno(ator(1000), { ...ARANHA, pagar: false }, { animar: false });
  ok(!r.pago && atualizacoes.length === 1, 'sem "pagar", a bolsa não muda');
  let erro = null;
  try { await J.salvarVeneno(ator(10), { contaminacao: 'contato' }, { animar: false }); } catch (e) { erro = e; }
  ok(/nome/.test(erro?.message ?? ''), 'sem nome, não salva');
}

console.log('10) A janela');
{
  const criados = [];
  const ator = { name: 'Lia', type: 'personagem', system: { coins: { ouro: 10000 } },
    async createEmbeddedDocuments(t, d) { criados.push(...d); return d; }, async update() {} };
  const app = new J.CriacaoVenenoApp(ator);
  ok(app.veneno.pagar === true && new J.CriacaoVenenoApp({ ...ator, type: 'npc' }).veneno.pagar === false && app.title === 'Criação de Venenos — Lia',
     'começa pagando da bolsa no personagem (no NPC, não)');
  app.definir('nome', 'Bile de Verme Púrpura');
  app.definir('contaminacao', 'contato');
  app.passo('danoExtra', 1); app.passo('danoExtra', 1); app.passo('danoExtra', -1); app.passo('danoExtra', 1);
  for (let i = 0; i < 4; i++) app.passo('dificuldadeExtra', 1);
  ok(app.veneno.danoExtra === 2 && app.veneno.dificuldadeExtra === 4 && V.precoDoVeneno(app.veneno) === 2900, 'o dano e a dificuldade sobem e descem de um em um (2.900 Vo)');
  app.acrescentar('0', 'continuo'); app.mudarEfeito('0', 0, 'dano', 'acido');
  app.acrescentar('1', 'texto'); app.mudarEfeito('1', 0, 'texto', 'coça sem parar');
  app.acrescentar('imediato', 'c:abalado'); app.acrescentar('imediato', 'c:lento'); app.tirarEfeito('imediato', 0);
  ok(app.veneno.falhas[0][0].dano === 'acido' && app.veneno.falhas[1][0].texto === 'coça sem parar' && app.veneno.imediato.length === 1 && app.veneno.imediato[0].id === 'lento',
     'os efeitos: acrescentar (condição, dano contínuo, texto), mudar e tirar');
  app.definir('doses', '2');
  let html = (await app._renderHTML()).innerHTML;
  const t = texto(html.replace(/<style>[\s\S]*?<\/style>/g, ''));
  ok(/Contato Dano 3 de veneno Efeito Dificuldade 14 Manuseio 18 Preço 3\.450 Vo a dose \(550 Vo dos efeitos\)/.test(t) && /Pagar da bolsa \(6\.900 Vo\)/.test(t)
     && /<select data-acrescentar="2">/.test(html) && /Na 3ª falha/.test(t) && !/data-acao="salvar" disabled/.test(html) && /Bile de Verme Púrpura — 3\.450 Vo/.test(t),
     'o desenho: a barra com o dano, a dificuldade, o manuseio e o preço (com o dos efeitos); as três falhas; a ficha ao lado; pagar as 2 doses');
  ok(/De imediato \(ao ser envenenado\) — preço ×8/.test(t) && /Na 1ª falha — preço ×4/.test(t) && /Na 2ª falha — preço ×2/.test(t) && /Na 3ª falha — preço ×1/.test(t)
     && /<option value="c:inconsciente">Inconsciente \(\+6\.000 Vo\)<\/option>/.test(html.split('data-acrescentar="imediato"')[1] ?? '')
     && /<option value="c:inconsciente">Inconsciente \(\+750 Vo\)<\/option>/.test(html.split('data-acrescentar="2"')[1] ?? '')
     && /\+200 Vo/.test((html.split('data-lista="imediato"')[0] ?? '').split('De imediato')[1] ?? '')
     && /data-sub="forca"/.test(html) && /Moderado — como Abalado ou Imobilizado \(150 Vo\)/.test(t)
     && /Efeitos secundários: 550 Vo · o veneno sem eles: 2\.900 Vo · a dose: 3\.450 Vo/.test(t)
     && /as condições de 25 Vo \(Lento e Surdo\) a 750 Vo \(Dominado e Inconsciente\)/.test(t) && /\+1 a cada 500 Vo do preço final/.test(t),
     'o preço dos efeitos na janela: o multiplicador de cada momento, o preço de cada opção ali (o Inconsciente de imediato, 6.000; na 3ª falha, 750), o de cada efeito posto, a força do texto, a soma e a tabela');
  app.mudarEfeito('1', 0, 'forca', 'extremo');
  ok(app.veneno.falhas[1][0].forca === 'extremo' && V.precoDosEfeitos(app.veneno) === 200 + 200 + 1500, 'a força do texto muda o preço (extremo na 2ª falha: 750 × 2)');
  app.mudarEfeito('1', 0, 'forca', 'moderado');
  app.definir('trava', true);
  app.definir('acumula', true);
  html = (await app._renderHTML()).innerHTML;
  ok(!app.veneno.trava && !app.veneno.acumula && /data-campo="acumula" [^>]*disabled/.test(html) && /data-campo="trava" [^>]*disabled/.test(html)
     && (html.match(/ainda não no sistema/g) ?? []).length === 2 && !/data-campo="cura"/.test(html) && !/data-acao="salvar" disabled/.test(html),
     'as duas caixas aparecem travadas ("ainda não no sistema"): marcar não pega, e o salvar segue livre');
  ok(/De imediato \(ao ser envenenado\)/.test(html) && /O veneno é um efeito do sistema/.test(html), 'os títulos e a dica do efeito do sistema');
  await app.salvar();
  ok(criados.length === 1 && criados[0].name === 'Bile de Verme Púrpura' && criados[0].system.qty === 2 && app.fechada
     && /Bile de Verme Púrpura \(2 doses\) em Equipamentos — 6\.900 Vo pagos da bolsa/.test(avisos.at(-1)[1]),
     'salvar: o veneno em Equipamentos, a janela fecha e avisa o que foi pago');
  const vazia = new J.CriacaoVenenoApp(ator);
  await vazia.salvar();
  ok(avisos.at(-1)[0] === 'warn' && /nome/.test(avisos.at(-1)[1]) && criados.length === 1, 'sem nome: avisa e não salva');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
