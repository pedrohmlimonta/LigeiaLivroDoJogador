// Testes da CRIAÇÃO DE ARMADILHAS (pedido de 22/12): node tests/armadilhas.test.mjs
//   - as tabelas do Guia de Armadilhas (características por Desafio, custos, condições e efeitos);
//   - os tipos (danos, defesas, habilidades, atributo de desarmar e de preparar) — e o XP do guia
//     fora (pedido de 23/12: a mesa distribui o XP de outro jeito);
//   - as armadilhas da Lista de Armadilhas do guia refeitas pelas regras;
//   - o equipamento: a ficha na descrição, as ações (o ataque com o bônus fixo, preparar, desarmar,
//     colocar no mapa), os efeitos, a área, o preço e a receita;
//   - plantar e perceber (pedidos de 24/12): a dificuldade de plantar (a de Perceber do Desafio, +1 a
//     cada 3 m² de área, −1 com duas defesas), a de perceber menos a área (no mínimo 1), na ficha e no
//     "Colocar no mapa"; a ficha da 0.43.0 passada às regras novas;
//   - todas as combinações no validador do módulo, todas com a animação do ataque — o que a
//     armadilha FAZ (as mandíbulas, os dardos, o gás...), sugerido pelo texto ou escolhido;
//   - salvar na ficha (e pagar o material da bolsa); a janela (o estado e o desenho).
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
globalThis.game = { packs: new Map(), items: [], settings: { get: () => true } };
globalThis.document = { createElement: () => ({ className: '', innerHTML: '' }) };

const MOD = 'ligeia-livro-do-jogador';
const raiz = new URL('..', import.meta.url).pathname;
const T = await import('../esmodules/armadilhas-dados.mjs');
const J = await import('../esmodules/armadilhas.mjs');
const A = await import('../esmodules/animacoes.mjs');

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) falhas++; };
const texto = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

console.log('1) As tabelas do guia');
{
  const l = T.linhaDoDesafio;
  ok(l(1).perceber === 9 && l(3).desarmar === 8 && l(3).interagir === 10 && l(4).perceber === 10 && l(9).interagir === 14
     && l(13).interagir === 17 && l(16).desarmar === 15 && l(20).interagir === 20 && l(21).perceber === 17 && l(30).interagir === 21,
     'Características por Desafio: perceber, desarmar e interagir de cada faixa (21+ até o fim)');
  ok(l(1).unica.alvo === 3 && l(1).unica.area === 2 && l(1).continua.alvo === 1 && l(1).continua.area === 0
     && l(12).unica.alvo === 6 && l(12).continua.area === 3 && l(25).unica.alvo === 7 && l(25).continua.alvo === 5,
     '…e o dano da ação única e da contínua, em alvo e em área');
  ok(T.DESAFIO_MIN === 1 && T.DESAFIO_MAX === 21 && T.desafioValido(30) === 21 && T.desafioValido(0) === 1 && T.acertarEstado({ desafio: 25 }).desafio === 21,
     'o Desafio vai de 1 a 21 (a tabela do guia para na linha 21+): o de 25 de antes vira 21');
  ok(T.faixaDoAtaque(1).join() === '3,4,5' && T.faixaDoAtaque(8).join() === '9,10' && T.faixaDoAtaque(17).join() === '14,15' && T.faixaDoAtaque(25).join() === '16',
     'a rolagem de ataque é uma faixa: 3–5, 9–10, 14–15, 16');
  const sug = [[1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 9], [9, 10], [10, 10], [11, 11], [12, 11], [13, 12],
               [14, 12], [15, 13], [16, 13], [17, 14], [20, 15], [21, 16], [30, 16]];
  ok(sug.every(([d, a]) => T.ataquePadrao(d) === a), 'o ataque sugerido percorre a faixa junto com o Desafio (Piso com Lanças 4 → +6, Pêndulos 15 → +13, Raio 21 → +16)');
  ok(T.ataqueDaArmadilha({ desafio: 2, ataque: 5 }) === 5 && T.ataqueDaArmadilha({ desafio: 2, ataque: 9 }) === 4,
     'o ataque escolhido vale dentro da faixa; fora dela, o sugerido');
  ok(T.custoDoPreparo(3).vo === 50 && T.custoDoPreparo(3).pm === 1 && T.custoDoPreparo(9).vo === 1500 && T.custoDoPreparo(16).vo === 7500
     && T.custoDoPreparo(19).vo === 12000 && T.custoDoPreparo(22).vo === 20000 && T.custoDoPreparo(22).pm === 9,
     'Custos de Preparação: o material e os PMs de cada faixa');
  ok(T.tempoDePreparo(6) === 'de uma rodada a uma cena' && T.tempoDePreparo(7) === 'de uma cena a uma hora'
     && T.tempoDePreparo(12) === 'de uma cena a uma hora' && T.tempoDePreparo(18) === 'de uma hora a um dia' && T.tempoDePreparo(19) === 'dias',
     'o tempo de preparo: até 6, até 12, até 18, acima de 18');
  const rot = T.rotuloDaDificuldade;
  ok(rot(8) === 'Fácil' && rot(10) === 'Normal' && rot(11) === 'Normal' && rot(12) === 'Difícil' && rot(13) === 'Difícil' && rot(15) === 'Muito Difícil'
     && rot(16) === 'Muito Difícil' && rot(17) === 'Épica' && rot(18) === 'Épica' && rot(21) === 'Extrema',
     'os nomes das dificuldades, como na Lista de Armadilhas (Fácil 8, Normal 10–11, Difícil 12–13, Muito Difícil 15–16, Épica 17–18, Extrema 21)');
  ok(T.EFEITOS.length === 28 && T.EFEITO.menos_ataque.cada && T.EFEITOS.filter((e) => e.magica).length === 13
     && T.EFEITOS.every((e) => !('alvo' in e) && !('area' in e)),
     'Condições e Efeitos para Armadilhas: os 28 e os 13 só das mágicas — sem os modificadores de Desafio de XP');
}

console.log('2) Os tipos, e o XP do guia fora');
{
  const M = T.TIPOS;
  ok(M.mecanica.danos.join() === 'concussao,corte,perfuracao' && M.mecanica.defesas.join() === 'esquiva,bloqueio'
     && M.magica.danos.length === 13 && M.magica.defesas.join() === 'esquiva,bloqueio,mente,vigor,percepcao'
     && M.natural.danos.length === 9 && !M.natural.danos.includes('energia') && M.natural.defesas.join() === 'esquiva,bloqueio,vigor,percepcao',
     'os danos e as defesas de cada tipo');
  ok(M.mecanica.desarmar.atributos.join() === 'agilidade' && M.magica.desarmar.atributos.join() === 'mente'
     && M.natural.desarmar.atributos.join() === 'agilidade,mente' && M.natural.preparar === null && M.magica.preparar.pm && !M.mecanica.preparar.pm,
     'desarmar: Agilidade (mecânica), Mente (mágica), Mente ou Agilidade (natural); a natural não se prepara; só a mágica gasta PM');
  ok(!('desafioDeXP' in T) && !('modificadorDoEfeito' in T), 'o Desafio de XP e o modificador dos efeitos saíram (pedido de 23/12)');
  const velho = T.acertarEstado({ nome: 'Velha', desafio: 3, desafioXP: 6, animacao: 'nao-existe' });
  ok(!('desafioXP' in velho) && velho.animacao === '', 'a receita de antes perde o desafioXP; uma animação que não existe volta a ser a sugerida');
  ok(T.acertarEstado({ animacao: 'dardos' }).animacao === 'dardos', '…e a escolhida fica');
}

console.log('3) A Lista de Armadilhas do guia, refeita pelas regras');
const como = (estado) => {
  const s = T.acertarEstado(estado);
  const l = T.linhaDoDesafio(s.desafio);
  return { ataque: T.ataqueDaArmadilha(s), dano: T.danoDaArmadilha(s), perceber: l.perceber, desarmar: l.desarmar, interagir: l.interagir,
           vo: T.custoDoPreparo(s.desafio).vo, pm: T.custoDoPreparo(s.desafio).pm };
};
{
  let c = como({ tipo: 'mecanica', desafio: 1, dano: 'perfuracao', efeitos: [{ id: 'agarrado', anula: 'forca' }] });
  ok(c.ataque === 3 && c.dano === 3 && c.perceber === 9 && c.desarmar === 8 && c.interagir === 10 && c.vo === 50,
     'Boca de Lobo (Desafio 1): Ataque +3 (Esquiva), Perfuração +3; perceber 9; desarmar 8; interagir 10; 50 Vo');
  c = como({ tipo: 'mecanica', desafio: 4, dano: 'perfuracao', frequencia: 'continua', alcance: 'area' });
  ok(c.ataque === 6 && c.dano === 1 && c.perceber === 10 && c.desarmar === 10 && c.interagir === 11 && c.vo === 150,
     'Piso com Lanças (Desafio 4, contínua, área): Ataque +6, Perfuração +1; perceber 10; 150 Vo');
  c = como({ tipo: 'mecanica', desafio: 5, dano: 'perfuracao', frequencia: 'continua', alcance: 'area' });
  ok(c.ataque === 7 && c.dano === 1 && c.vo === 150, 'Parede de Dardos (Desafio 5): Ataque +7, Perfuração +1; 150 Vo');
  c = como({ tipo: 'natural', desafio: 7, dano: 'veneno', alcance: 'area' });
  ok(c.ataque === 9 && c.dano === 3 && c.perceber === 11 && c.desarmar === 11 && c.interagir === 12,
     'Pólem Paralisante (Desafio 7 nas características): Ataque +9, Veneno +3; perceber 11; desarmar 11; interagir 12');
  c = como({ tipo: 'magica', desafio: 11, dano: 'concussao', frequencia: 'continua', alcance: 'area' });
  ok(c.ataque === 11 && c.dano === 2 && c.perceber === 13 && c.desarmar === 13 && c.interagir === 15 && c.vo === 3000,
     'Ondas Cinéticas (Desafio 11, a cada rodada, área): Ataque +11, Concussão +2; 3.000 Vo');
  c = como({ tipo: 'magica', desafio: 14, dano: 'perfuracao', frequencia: 'continua', alcance: 'alvo' });
  ok(c.ataque === 12 && c.dano === 4 && c.perceber === 15 && c.desarmar === 15 && c.interagir === 18 && c.vo === 7500 && c.pm === 7,
     'Besta Inteligente (Desafio 14, contínua, alvo): Ataque +12, Perfuração +4; interagir 18; 7.500 Vo');
  c = como({ tipo: 'mecanica', desafio: 15, dano: 'corte', frequencia: 'continua', alcance: 'area' });
  ok(c.ataque === 13 && c.dano === 3 && c.desarmar === 15, 'Pêndulos das Lâminas Gigantes (Desafio 15, linhas): Ataque +13, Corte +3');
  c = como({ tipo: 'magica', desafio: 21, dano: 'energia', frequencia: 'continua', alcance: 'alvo' });
  ok(c.ataque === 16 && c.dano === 5 && c.perceber === 17 && c.desarmar === 17 && c.interagir === 21 && c.vo === 20000,
     'Raio Aniquilador (Desafio 21): Ataque +16, Energia +5; perceber 17; interagir 21 (Extrema); 20.000 Vo');
}

console.log('4) O estado da janela');
{
  let s = T.acertarEstado({ tipo: 'mecanica', dano: 'fogo', defesa: 'mente', efeitos: [{ id: 'dominado' }, { id: 'agarrado' }], soInimigos: true, ataque: 99 });
  ok(s.dano === 'perfuracao' && s.defesa === 'esquiva' && s.efeitos.map((e) => e.id).join() === 'agarrado' && !s.soInimigos && s.ataque === null,
     'trocar para mecânica leva junto o que ela não permite: o fogo, a Mente, o Dominado¹, "só inimigos", o ataque fora da faixa');
  s = T.acertarEstado({ tipo: 'magica', defesa: 'mente', defesa2: 'mente', efeitos: [{ id: 'dano_continuo' }], dano: 'psiquico' });
  ok(s.defesa2 === '' && s.efeitos[0].tipoContinuo === 'psiquico' && s.efeitos[0].anula === 'vigor' && s.prepararAttr === 'mente',
     'a segunda defesa não repete a primeira; o dano contínuo segue o dano da armadilha; a mágica prepara com Mente');
  s = T.acertarEstado({ tipo: 'natural', prepararAttr: 'forca' });
  ok(s.prepararAttr === '' && s.desarmarAttr === '', 'a ameaça natural não prepara; desarma com Mente ou Agilidade');
  ok(T.problemasDaArmadilha({}).includes('Dê um nome à armadilha.')
     && T.problemasDaArmadilha({ nome: 'X', alcance: 'area', tamanho: '0' }).some((p) => /raio da área/.test(p))
     && T.problemasDaArmadilha({ nome: 'X', alcance: 'area', forma: 'retangulo', tamanho: '6', largura: '' }).some((p) => /largura do retângulo/.test(p))
     && T.problemasDaArmadilha({ nome: 'X', alcance: 'area', forma: 'retangulo', tamanho: '', largura: '3' }).some((p) => /comprimento do retângulo/.test(p))
     && T.problemasDaArmadilha({ nome: 'X', interacoes: [{ texto: ' ' }] }).some((p) => /interação/.test(p))
     && T.problemasDaArmadilha({ nome: 'X' }).length === 0,
     'o que impede salvar: o nome, o tamanho da área, a largura e o comprimento do retângulo, a interação em branco');
  ok(T.acertarEstado({ forma: 'linha' }).forma === 'retangulo' && T.acertarEstado({ forma: 'retangulo' }).forma === 'retangulo'
     && T.acertarEstado({ forma: 'cone' }).forma === 'circulo' && T.FORMAS_DA_AREA.circulo === 'Círculo' && T.FORMAS_DA_AREA.retangulo === 'Retângulo',
     'as formas: círculo ou retângulo — a "linha" de antes da 0.35.0 (comprimento e largura) é lida como retângulo');
}

console.log('5) O equipamento');
const BOCA = { nome: 'Boca de Lobo', tipo: 'mecanica', desafio: 1, dano: 'perfuracao', efeitos: [{ id: 'agarrado', anula: 'forca' }],
  descricao: 'Dois arcos de metal dentados, presos a uma mola.', gatilho: 'Entrar no espaço ocupado pela armadilha, pisando na base.', peso: 0,
  interacoes: [{ atributo: 'forca', dificuldade: 'interagir', tempo: 'acao', texto: 'Remover a haste da perna do alvo atingido.' }] };
{
  const d = T.itemDaArmadilha(BOCA);
  const [atq, prep, des] = d.system.actions;
  ok(d.type === 'equipamento' && d.name === 'Boca de Lobo' && d.system.category === 'Armadilha' && d.system.cost.ouro === 50 && d.system.weight === 0
     && d.system.qty === 1 && Array.isArray(d.system.tags) && /Desafio 1/.test(d.system.notes) && !/XP/.test(d.system.notes) && d.img === 'icons/svg/hazard.svg',
     'um equipamento da categoria Armadilha, com o preço do material (50 Vo de ouro) e o resumo nas notas (sem XP)');
  ok(d.flags[MOD].armadilha.nome === 'Boca de Lobo' && !('desafioXP' in d.flags[MOD].armadilha) && d.flags[MOD].armadilha.animacao === '',
     '…e a receita guardada (sem XP; a animação sugerida)');
  ok(atq.canRoll && atq.rollAttr === 'nenhum' && atq.rollBonus === '3' && atq.targetMode === 'target' && atq.defenseAttr === 'esquiva'
     && atq.damage === '3' && atq.damageType === 'perfuracao' && !atq.scalingDamage && atq.actionCost === 'none' && !atq.includeSelf
     && /^Ataque da armadilha \(Reação - Ação Única - Alvo\): Ataque \+3 \(Esquiva\), Perfuração \+3$/.test(atq.label),
     'o ataque: 2d6 + 3, sem atributo de quem a tem, contra a Esquiva, Perfuração +3 — a armadilha age sozinha (não gasta ação)');
  const [ag] = atq.appliesEffects;
  ok(atq.appliesEffects.length === 1 && ag.fxType === 'condition' && ag.fxTarget === 'agarrado' && ag.resist && ag.resistAttr === 'forca'
     && ag.resistVsCast && ag.durationMode === 'scene' && ag.fxPolarity === 'negative' && ag.fxNature === 'natural' && ag.label === d.name,
     'o efeito: Agarrado até o fim da cena, Força anula (contra a rolagem da armadilha)');
  ok(prep.vsDifficulty && !prep.canRoll && prep.fixedDifficulty === '10' && prep.rollAttr === 'agilidade' && prep.targetMode === 'self'
     && prep.costMp === '0' && prep.actionCost === 'none' && /de uma rodada a uma cena/.test(prep.label) && /Lidar com Armadilhas, Ofícios e Explorador/.test(prep.label),
     'preparar: Agilidade contra 10 (a dificuldade de desarmar — a de plantar, 02:43), de uma rodada a uma cena, com as habilidades que valem');
  ok(des.vsDifficulty && des.fixedDifficulty === '10' && des.rollAttr === 'agilidade' && des.actionCost === 'standard' && d.system.actions.length === 4
     && /^Desarmar a armadilha \(Agilidade contra 10;/.test(des.label) && /^Preparar a armadilha \(Agilidade contra 10 —/.test(prep.label)
     && T.dificuldadeDeDesarmar(BOCA) === T.dificuldadeDePlantar(BOCA),
     'desarmar: Agilidade contra 10 — sempre a mesma de plantar (02:43: 9 + 1 do Agarrado)');
  const col = d.system.actions[3];
  ok(T.ehAcaoDeColocar(col) && col.label === 'Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)'
     && !col.canRoll && col.targetMode === 'none',
     'colocar no mapa (pedido de 23/12): por último, um espaço; plantar com Agilidade contra 10 (24/12: 9, +1 do Agarrado), quem entra rola Percepção contra 9');
  const ficha = texto(d.system.description);
  ok(/^Mecânica — Preço 50 Vo — Peso 0 Dois arcos de metal dentados, presos a uma mola\. Boca de Lobo — Desafio 1 Perceber/.test(ficha)
     && /Perceber Resultado 9 - O personagem encontra a armadilha\./.test(ficha)
     && /Ataque \(Reação - Ação Única - Alvo\) Ataque \+3 \(Esquiva\), Perfuração \+3/.test(ficha)
     && /Agilidade \(Normal - 10\), Ação: Desarmar a armadilha\./.test(ficha) && /Agilidade \(Normal - 10\), De uma rodada a uma cena: Armar a armadilha\./.test(ficha)
     && /Leva de uma rodada a uma cena\. Rolagem de Agilidade contra 10;/.test(ficha)
     && /Força \(Normal - 10\), Ação: Remover a haste da perna do alvo atingido\./.test(ficha)
     && /Efeito O alvo atingido fica agarrado até o fim da cena \(Força anula\)\./.test(ficha)
     && /Gatilho Entrar no espaço ocupado pela armadilha, pisando na base\./.test(ficha) && !/XP/.test(ficha),
     'a ficha na descrição, no formato da Lista de Armadilhas: tipo, preço, peso; Perceber; Ataque; Interagir; Efeito; Gatilho — sem o XP');

  // Contínua em área (círculo e linha), só inimigos, sem dano, efeitos de texto e penalidades.
  let x = T.itemDaArmadilha({ nome: 'Ondas', tipo: 'magica', desafio: 11, dano: 'concussao', frequencia: 'continua', alcance: 'area', tamanho: '3', soInimigos: true,
    efeitos: [{ id: 'menos_defesas', quantos: 2, anula: 'mente' }, { id: 'alarme' }, { id: 'cego', duradouro: true }] });
  let a = x.system.actions[0];
  ok(a.targetMode === 'area' && a.area === '3' && a.range === '0' && a.areaFilter === 'enemies' && !a.persistArea && /3m de raio, Apenas Inimigos/.test(a.label)
     && x.system.actions.at(-1).label === 'Colocar no mapa (3m de raio; plantar: Mente contra 21 — na falha, à vista de todos; quem entra rola Percepção contra 12)',
     'contínua em área: o ataque é uma rolagem só (3m, sem limite de distância, só nos inimigos); quem fica no mapa é o Colocar no mapa');
  ok(a.appliesEffects.length === 2 && a.appliesEffects[0].fxType === 'bonus' && a.appliesEffects[0].fxTarget === 'defense' && a.appliesEffects[0].fxValue === '-2'
     && a.appliesEffects[0].fxNature === 'magical' && a.appliesEffects[1].fxTarget === 'cego' && a.appliesEffects[1].durationMode === 'permanent' && !a.appliesEffects[1].resist
     && a.appliesEffects[1].label === `${x.name} (até cuidados médicos)` && a.appliesEffects[0].label === x.name,
     'as penalidades (−2 nas defesas) e as condições viram efeitos; a que dura além da cena não tem rolagem para anular');
  ok(/aciona um alarme/.test(texto(x.system.description)) && x.system.actions[1].costMp === '5' && /Mente contra 21/.test(x.system.actions[1].label),
     'o efeito sem mecânica (o alarme) fica no texto; a mágica prepara com Mente e gasta os 5 PMs');
  x = T.itemDaArmadilha({ nome: 'Pêndulos', tipo: 'mecanica', desafio: 15, dano: 'corte', frequencia: 'continua', alcance: 'area', forma: 'retangulo', tamanho: '9', largura: '1,5' });
  a = x.system.actions[0];
  ok(a.targetMode === 'lineCustom' && a.area === '9' && a.lineWidth === '1.5' && /: retângulo de 1,5m × 9m, Ataque \+13 \(Esquiva\), Corte \+3 — a cada rodada$/.test(a.label)
     && /retângulo de 1,5m × 9m, Ataque \+13/.test(texto(x.system.description)),
     'o retângulo: a linha personalizada do sistema (o comprimento no raio da área, a largura na da linha); na ficha, largura × comprimento');
  x = T.itemDaArmadilha({ nome: 'Piso', tipo: 'mecanica', desafio: 5, dano: 'perfuracao', alcance: 'area', forma: 'linha', tamanho: '6', largura: '3' });
  ok(x.system.actions[0].targetMode === 'lineCustom' && x.system.actions[0].lineWidth === '3' && x.flags['ligeia-livro-do-jogador'].armadilha.forma === 'retangulo'
     && /retângulo de 3m × 6m/.test(x.system.actions[0].label), '…e a receita antiga ("linha") sai como retângulo');
  x = T.itemDaArmadilha({ nome: 'Alarme', tipo: 'mecanica', desafio: 2, dano: '', efeitos: [{ id: 'alarme' }] });
  a = x.system.actions[0];
  ok(a.damage === '' && a.damageType === '' && /sem dano/.test(a.label), 'sem dano: o ataque só aplica o que tiver');
  x = T.itemDaArmadilha({ nome: 'Musgo', tipo: 'natural', desafio: 7, dano: 'veneno', alcance: 'area', tamanho: '1' });
  ok(x.system.cost.ouro === 0 && x.system.actions.length === 4 && x.system.actions.slice(1, 3).map((y) => y.rollAttr).join() === 'agilidade,mente'
     && !x.system.actions.some((y) => /^Preparar/.test(y.label)) && x.img === 'icons/svg/poison.svg' && !/Preço/.test(texto(x.system.description)),
     'a ameaça natural: sem preço, sem preparar, desarmar com Agilidade ou com Mente');
}

console.log('5b) Plantar e perceber: a área e as defesas (pedidos de 24/12)');
{
  const RUNA = { nome: 'Runa', tipo: 'magica', desafio: 5, dano: 'fogo', alcance: 'area', tamanho: '1.5' };
  const CIR = (raio, extra = {}) => ({ ...RUNA, tamanho: raio, ...extra });
  const RET = (larg, comp, extra = {}) => ({ nome: 'R', tipo: 'mecanica', desafio: 10, alcance: 'area', forma: 'retangulo', largura: larg, tamanho: comp, ...extra });
  ok(T.areaEmMetrosQuadrados(BOCA) === 2.25 && Math.abs(T.areaEmMetrosQuadrados(RUNA) - Math.PI * 2.25) < 1e-9 && T.areaEmMetrosQuadrados(RET('1,5', '6')) === 9
     && T.metrosQuadrados(T.areaEmMetrosQuadrados(RUNA)) === '7,07' && T.metrosQuadrados(13.5) === '13,5' && T.metrosQuadrados(2.25) === '2,25'
     && T.medidaDaArea(CIR('4,5')) === '4,5m de raio' && T.medidaDaArea(RET('1,5', '9')) === '13,5 m²',
     'a área: um espaço (2,25 m²), o círculo (pelo raio: "4,5m de raio"), o retângulo (largura × comprimento: "13,5 m²")');
  ok(T.METROS_DE_RAIO_POR_PASSO === 3 && T.METROS_QUADRADOS_POR_PASSO === 6
     && ['1.5', '2,9', '3', '4,5', '6', '9'].map((r) => T.passosDaArea(CIR(r))).join() === '0,0,1,1,2,3',
     'no círculo (01:32), um passo a cada 3m inteiros de raio: 1,5m 0; 2,9m 0; 3m 1; 4,5m 1; 6m 2; 9m 3');
  ok([['1,5', '3,9'], ['1,5', '4'], ['1,5', '6'], ['1,5', '9'], ['3', '6'], ['6', '9']].map(([l, c]) => T.passosDaArea(RET(l, c))).join() === '0,1,1,2,3,9'
     && T.passosDaArea(BOCA) === 0,
     'no retângulo, a cada 6 m² inteiros: 5,85 m² 0; 6 m² (1,5 × 4, certos) 1; 9 m² 1; 13,5 m² 2; 18 m² 3; 54 m² 9 — e um espaço, 0');
  ok(T.dificuldadeDePerceber(BOCA) === 9 && T.dificuldadeDePerceber(RUNA) === 10 && T.dificuldadeDePerceber(CIR('3')) === 9 && T.dificuldadeDePerceber(RET('1,5', '9')) === 11
     && T.dificuldadeDePerceber({ ...BOCA, alcance: 'area', forma: 'retangulo', largura: '6', tamanho: '9' }) === 1 && T.dificuldadeDePerceber({ ...BOCA, alcance: 'area', tamanho: '30' }) === 1,
     'perceber: a do Desafio, −1 por passo (a Runa de 3m de raio: 10 − 1 = 9; o retângulo de 13,5 m² no Desafio 10: 13 − 2); não cai abaixo de 1');
  ok(T.PLANTAR_ABAIXO_DE_PERCEBER === 0 && T.dificuldadeDePlantar({ ...BOCA, efeitos: [] }) === 9 && T.dificuldadeDePlantar({ ...BOCA, efeitos: [], desafio: 21 }) === 17
     && T.dificuldadeDePlantar(BOCA) === 10 && T.dificuldadeDePlantar({ ...BOCA, defesa2: 'bloqueio' }) === 9 && T.dificuldadeDePlantar(RUNA) === 10 && T.dificuldadeDePlantar(CIR('6')) === 12
     && T.dificuldadeDePlantar(RET('1,5', '9', { desafio: 15, defesa2: 'bloqueio' })) === 16 && T.dificuldadeDePlantar({ ...RUNA, tipo: 'natural' }) === null,
     'plantar (02:29): a de Perceber do Desafio — 9 no Desafio 1, 17 no 21 —, +1 por passo, + as condições (a Boca de Lobo: 9 + 1 do Agarrado), −1 com duas defesas (os pêndulos de 1,5×9m, Desafio 15: 15 + 2 − 1 = 16); a ameaça natural ninguém planta');
  const P = T.PESO_NO_PLANTAR;
  ok(T.EFEITOS.every((e) => P[e.id] > 0) && Object.keys(P).length === 28
     && ['lento', 'surdo', 'abalado', 'agarrado', 'imobilizado', 'dano_continuo', 'alarme', 'obstaculos', 'ilusao'].every((k) => P[k] === 1)
     && ['caido', 'enfraquecido', 'exausto', 'pasmo', 'anula_magia', 'corrupcao', 'cura_inimigos'].every((k) => P[k] === 2)
     && ['cego', 'enfeiticado', 'invoca', 'teleporta'].every((k) => P[k] === 3) && ['atordoado', 'paralisado', 'copia'].every((k) => P[k] === 4)
     && ['dominado', 'transforma'].every((k) => P[k] === 5) && P.inconsciente === 10,
     'cada condição e efeito pesa pelo quão forte é: +1 (Lento, Surdo, Abalado...) a +5 (Dominado, Transforma) — e o Inconsciente, +10 (02:17) — os 28');
  ok(T.pesoDoEfeitoNoPlantar({ id: 'inconsciente' }) === 10 && T.pesoDoEfeitoNoPlantar({ id: 'inconsciente', duradouro: true }) === 11
     && T.pesoDoEfeitoNoPlantar({ id: 'lento', duradouro: true }) === 2
     && T.pesoDoEfeitoNoPlantar({ id: 'menos_defesas', quantos: 3 }) === 3 && T.pesoDoEfeitoNoPlantar({ id: 'menos_ataque', quantos: 2, duradouro: true }) === 3
     && T.pesoDoEfeitoNoPlantar({ id: 'nada' }) === 0,
     'o que dura além da cena pesa +1 a mais; as penalidades pesam por ponto (−3 nas defesas: +3)');
  const GAS = { nome: 'Gás do Sono', tipo: 'magica', desafio: 9, dano: 'veneno', alcance: 'area', tamanho: '3', defesa: 'vigor', defesa2: 'mente',
    efeitos: [{ id: 'inconsciente', anula: 'vigor' }, { id: 'lento', anula: 'vigor', duradouro: true }, { id: 'menos_defesas', quantos: 2, anula: 'mente' }] };
  ok(T.pesoDosEfeitosNoPlantar(GAS) === 14 && T.dificuldadeDePlantar(GAS) === 26 && T.dificuldadeDePerceber(GAS) === 11
     && T.contaDoPlantar(GAS) === 'a de Perceber do Desafio (12), +1 pela área (3m de raio), +14 pelas condições e efeitos (Inconsciente +10, Lento além da cena +2, −2 nas defesas +2), −1 pelas duas defesas',
     'o Gás do Sono (Desafio 9, 3m de raio, duas defesas): 12 + 1 + 14 (Inconsciente 10, Lento além da cena 2, −2 nas defesas 2) − 1 = 26 para plantar; as condições não mexem na de perceber (11)');
  // O dano escolhido (02:15): de 1 até o da tabela; cada ponto a menos tira 1 da dificuldade de plantar; sem dano, o da tabela inteiro.
  const LAM = { nome: 'Lâminas', tipo: 'mecanica', desafio: 21, dano: 'corte', alcance: 'area', tamanho: '1.5' };
  ok(T.danoDaTabela(LAM) === 6 && T.danoDaArmadilha(LAM) === 6 && T.danoDaArmadilha({ ...LAM, danoValor: 1 }) === 1 && T.danoDaArmadilha({ ...LAM, danoValor: '3' }) === 3
     && T.danoDaArmadilha({ ...LAM, danoValor: 9 }) === 6 && T.danoDaArmadilha({ ...LAM, danoValor: 0 }) === 1 && T.danoDaArmadilha({ ...LAM, danoValor: '' }) === 6
     && T.danoDaArmadilha({ ...LAM, danoValor: null }) === 6 && T.danoDaArmadilha({ ...LAM, dano: '', danoValor: 3 }) === 0 && T.danoDaTabela({ ...LAM, dano: '' }) === 6,
     'o dano: o da tabela (Desafio 21, área, ação única: +6) ou o escolhido, de 1 até ele (acima, o da tabela); sem dano, 0 — e a tabela continua dizendo 6');
  ok(T.acertarEstado({ ...LAM, danoValor: 6 }).danoValor === null && T.acertarEstado({ ...LAM, danoValor: '4' }).danoValor === 4
     && T.acertarEstado({ ...LAM, danoValor: 4, desafio: 1 }).danoValor === null && T.danoDaArmadilha({ ...LAM, danoValor: 4, desafio: 1 }) === 2
     && T.acertarEstado({ ...LAM, dano: '', danoValor: 2 }).danoValor === null && T.estadoInicial().danoValor === null,
     'o escolhido igual ao da tabela fica "o da tabela" (e segue o Desafio); o Desafio que baixa a tabela abaixo dele o leva junto; sem dano, nenhum');
  ok(T.dificuldadeDePlantar(LAM) === 17 && T.dificuldadeDePlantar({ ...LAM, danoValor: 1 }) === 12 && T.dificuldadeDePlantar({ ...LAM, danoValor: 4 }) === 15
     && T.dificuldadeDePlantar({ ...LAM, dano: '' }) === 11 && T.danoAMenosNoPlantar({ ...LAM, danoValor: 1 }) === 5 && T.danoAMenosNoPlantar({ ...LAM, dano: '' }) === 6
     && T.dificuldadeDePerceber({ ...LAM, dano: '' }) === 17,
     'como no exemplo: Desafio 21, dano +6, plantar 17; com dano 1, 17 − 5 = 12; com 4, 15; sem dano, 17 − 6 = 11 — e a de perceber não muda (17)');
  ok(T.contaDoPlantar({ ...LAM, danoValor: 1 }) === 'a de Perceber do Desafio (17), −5 pelo dano menor (+1 em vez de +6)'
     && T.contaDoPlantar({ ...LAM, dano: '' }) === 'a de Perceber do Desafio (17), −6 por não causar dano (a tabela daria +6)'
     && T.contaDoPlantar(LAM) === 'a de Perceber do Desafio (17)',
     'na conta: "−5 pelo dano menor (+1 em vez de +6)", "−6 por não causar dano"');
  const lam = T.itemDaArmadilha({ ...LAM, danoValor: 1 });
  ok(lam.system.actions[0].damage === '1' && /Corte \+1$/.test(lam.system.actions[0].label) && /1,5m de raio, Ataque \+16 \(Esquiva\), Corte \+1/.test(lam.system.description)
     && lam.flags[MOD].armadilha.danoValor === 1 && /plantar: Agilidade contra 12/.test(lam.system.actions.at(-1).label)
     && /−5 pelo dano menor \(\+1 em vez de \+6\)/.test(lam.system.description),
     'o equipamento: o ataque com dano +1, a ficha (Corte +1, e a conta de plantar), a receita guarda a escolha, "Colocar no mapa" contra 12');
  const alarme = T.itemDaArmadilha({ nome: 'Fio de Alarme', tipo: 'mecanica', desafio: 2, dano: '', efeitos: [{ id: 'alarme' }] });
  ok(/plantar: Agilidade contra 7/.test(alarme.system.actions.at(-1).label) && alarme.system.actions[0].damage === '',
     'o fio de alarme sem dano (Desafio 2, um alvo: a tabela daria +3): 9 + 1 do alarme − 3 = 7');
  ok(T.contaDoPlantar(CIR('3', { defesa2: 'vigor' })) === 'a de Perceber do Desafio (10), +1 pela área (3m de raio), −1 pelas duas defesas'
     && T.contaDoPlantar(RET('1,5', '9')) === 'a de Perceber do Desafio (13), +2 pela área (13,5 m²)'
     && T.contaDoPlantar(BOCA) === 'a de Perceber do Desafio (9), +1 pelas condições e efeitos (Agarrado +1)' && T.contaDoPlantar({ ...RUNA, tipo: 'natural' }) === ''
     && T.contaDoPerceber(CIR('4,5')) === 'a do Desafio (10), −1 pela área (4,5m de raio)' && T.contaDoPerceber(BOCA) === 'a do Desafio (9)'
     && T.contaDoPerceber({ ...BOCA, alcance: 'area', tamanho: '30' }) === 'a do Desafio (9), −8 pela área (30m de raio); não fica abaixo de 1',
     'de onde saem as duas, em palavras (o raio no círculo, os m² no retângulo)');
  ok(T.PERICIAS.mecanica.preparar.map((p) => p.nome).join() === 'Lidar com Armadilhas,Ofícios,Explorador [Subterrâneos]'
     && T.PERICIAS.magica.preparar.map((p) => p.nome).join() === 'Lidar com Armadilhas,Conhecimento [Arcano]' && !T.PERICIAS.natural.preparar,
     'plantar vale as habilidades de preparar (+1D cada)');
  const d = T.itemDaArmadilha({ ...CIR('3'), nome: 'Runa de Fogo', defesa2: 'vigor', perceberExtras: [{ texto: 'O brilho fraco.' }],
    interacoes: [{ atributo: 'percepcao', dificuldade: 'perceber', tempo: 'acao', texto: 'Notar a runa apagada no chão.' }] });
  const f = texto(d.system.description);
  ok(/Perceber Resultado 9 - O personagem encontra a armadilha\. Resultado 11 - O brilho fraco\./.test(f)
     && /Percepção \(Normal - 9\), Ação: Notar a runa apagada no chão\./.test(f)
     && /Plantar no mapa: rolagem de Mente contra 10 — a de Perceber do Desafio \(10\), \+1 pela área \(3m de raio\), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento \[Arcano\]\. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes\./.test(f)
     && /\(rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade\)\. Desarmar/.test(f),
     'na ficha: Perceber 9 (o que mais se nota, sem dificuldade escrita, nasce 2 acima: 11), o que se faz contra Perceber, o parágrafo de plantar e a nota da área');
  ok(d.system.actions.at(-1).label === 'Colocar no mapa (3m de raio; plantar: Mente contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)',
     '"Colocar no mapa" diz a rolagem de plantar e a Percepção de quem entra');
  const nat = T.itemDaArmadilha({ nome: 'Musgo', tipo: 'natural', desafio: 7, dano: 'veneno', alcance: 'area', tamanho: '3' });
  ok(!/Plantar no mapa/.test(nat.system.description) && /Resultado 10 - O personagem encontra a ameaça\./.test(nat.system.description)
     && nat.system.actions.at(-1).label === 'Colocar no mapa (3m de raio; quem entra rola Percepção contra 10)',
     'a ameaça natural: sem plantar (vai sem rolagem); os 3m de raio tiram 1 da dificuldade de perceber (11 → 10)');
  // As fichas que a 0.43.0 (sem plantar), a 0.44.0 (a área nos m², um passo a cada 3 m²) e a 0.45.0 (plantar a partir da de
  // Perceber, sem as condições) gravavam, passadas às regras de agora.
  const V43 = {
   "runa": {
    "receita": {
     "nome": "Runa de Fogo",
     "tipo": "magica",
     "desafio": 5,
     "dano": "fogo",
     "alcance": "area",
     "tamanho": "1.5",
     "defesa": "esquiva",
     "defesa2": "vigor",
     "interacoes": [
      {
       "atributo": "percepcao",
       "dificuldade": "perceber",
       "tempo": "acao",
       "texto": "Notar a runa apagada no chão."
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 150 Vo — Peso 1</p>\n<p><strong>Runa de Fogo</strong> — Desafio 5</p>\n<h3>Perceber</h3>\n<p>Resultado 10 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +7 (Esquiva ou Vigor), Fogo +3</p>\n<h3>Interagir</h3>\n<p>Mente (Normal - 10), Ação: Desarmar a armadilha.</p>\n<p>Mente (Normal - 10), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Percepção (Normal - 10), Ação: Notar a runa apagada no chão.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Mente contra 10; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 150 Vo; 2 PMs a cada preparo.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; quem entra rola Percepção contra 10)"
   },
   "musgo": {
    "receita": {
     "nome": "Musgo Venenoso",
     "tipo": "natural",
     "desafio": 7,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3"
    },
    "description": "<p><strong>Ameaça Natural</strong> — Peso 1</p>\n<p><strong>Musgo Venenoso</strong> — Desafio 7</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a ameaça.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +9 (Esquiva), Veneno +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<p>Mente (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas, Sobrevivência e Conhecimento [Natureza] (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 11)"
   }
  };
  const V44 = {
   "runa": {
    "receita": {
     "nome": "Runa de Fogo",
     "tipo": "magica",
     "desafio": 5,
     "dano": "fogo",
     "alcance": "area",
     "tamanho": "1.5",
     "defesa": "esquiva",
     "defesa2": "vigor",
     "interacoes": [
      {
       "atributo": "percepcao",
       "dificuldade": "perceber",
       "tempo": "acao",
       "texto": "Notar a runa apagada no chão."
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 150 Vo — Peso 1</p>\n<p><strong>Runa de Fogo</strong> — Desafio 5</p>\n<h3>Perceber</h3>\n<p>Resultado 8 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +7 (Esquiva ou Vigor), Fogo +3</p>\n<h3>Interagir</h3>\n<p>Mente (Normal - 10), Ação: Desarmar a armadilha.</p>\n<p>Mente (Normal - 10), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Percepção (Fácil - 8), Ação: Notar a runa apagada no chão.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Mente contra 10; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 150 Vo; 2 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 11 — a de Perceber do Desafio (10), +2 pela área (7,07 m²), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 7,07 m² — tira 2 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Mente contra 11 — na falha, à vista de todos; quem entra rola Percepção contra 8)"
   },
   "musgo": {
    "receita": {
     "nome": "Musgo Venenoso",
     "tipo": "natural",
     "desafio": 7,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3"
    },
    "description": "<p><strong>Ameaça Natural</strong> — Peso 1</p>\n<p><strong>Musgo Venenoso</strong> — Desafio 7</p>\n<h3>Perceber</h3>\n<p>Resultado 2 - O personagem encontra a ameaça.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +9 (Esquiva), Veneno +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<p>Mente (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas, Sobrevivência e Conhecimento [Natureza] (rolagem de Percepção; a área — 28,27 m² — tira 9 da dificuldade). Desarmar: valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 2)"
   },
   "pendulos": {
    "receita": {
     "nome": "Pêndulos",
     "tipo": "mecanica",
     "desafio": 15,
     "dano": "corte",
     "frequencia": "continua",
     "alcance": "area",
     "forma": "retangulo",
     "tamanho": "9",
     "largura": "1,5"
    },
    "description": "<p><strong>Mecânica</strong> — Preço 7.500 Vo — Peso 1</p>\n<p><strong>Pêndulos</strong> — Desafio 15</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Contínua - Área)</h3>\n<p>retângulo de 1,5m × 9m, Ataque +13 (Esquiva), Corte +3 — a cada rodada em que o alvo permanecer na área de ação.</p>\n<h3>Interagir</h3>\n<p>Agilidade (Muito Difícil - 15), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Muito Difícil - 15), De uma hora a um dia: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma hora a um dia. Rolagem de Agilidade contra 15; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 7.500 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 19 — a de Perceber do Desafio (15), +4 pela área (13,5 m²); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção; a área — 13,5 m² — tira 4 da dificuldade). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (retângulo de 1,5m × 9m; plantar: Agilidade contra 19 — na falha, à vista de todos; quem entra rola Percepção contra 11)"
   }
  };
  const V45 = {
   "boca": {
    "receita": {
     "nome": "Boca de Lobo",
     "tipo": "mecanica",
     "desafio": 1,
     "dano": "perfuracao",
     "efeitos": [
      {
       "id": "agarrado",
       "anula": "forca"
      }
     ],
     "descricao": "Dois arcos de metal dentados.",
     "interacoes": [
      {
       "atributo": "forca",
       "dificuldade": "interagir",
       "tempo": "acao",
       "texto": "Remover a haste."
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><em>Dois arcos de metal dentados.</em></p>\n<p><strong>Boca de Lobo</strong> — Desafio 1</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +3 (Esquiva), Perfuração +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Força (Normal - 10), Ação: Remover a haste.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica agarrado até o fim da cena (Força anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 9 — a de Perceber do Desafio (9); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 9 — na falha, à vista de todos; quem entra rola Percepção contra 9)"
   },
   "gas": {
    "receita": {
     "nome": "Gás do Sono",
     "tipo": "magica",
     "desafio": 9,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3",
     "defesa": "vigor",
     "defesa2": "mente",
     "efeitos": [
      {
       "id": "inconsciente",
       "anula": "vigor"
      },
      {
       "id": "lento",
       "anula": "vigor",
       "duradouro": true
      },
      {
       "id": "menos_defesas",
       "quantos": 2,
       "anula": "mente"
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 1.500 Vo — Peso 1</p>\n<p><strong>Gás do Sono</strong> — Desafio 9</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4</p>\n<h3>Interagir</h3>\n<p>Mente (Difícil - 12), Ação: Desarmar a armadilha.</p>\n<p>Mente (Difícil - 12), De uma cena a uma hora: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica inconsciente até o fim da cena (Vigor anula), fica lento além da cena — só cuidados médicos ou uma magia o anulam e sofre −2 nas defesas até o fim da cena (Mente anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma cena a uma hora. Rolagem de Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 1.500 Vo; 4 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 12 — a de Perceber do Desafio (12), +1 pela área (3m de raio), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; plantar: Mente contra 12 — na falha, à vista de todos; quem entra rola Percepção contra 11)"
   }
  };
  const V46 = {
   "alarme": {
    "receita": {
     "nome": "Fio de Alarme",
     "tipo": "mecanica",
     "desafio": 2,
     "dano": "",
     "efeitos": [
      {
       "id": "alarme"
      }
     ],
     "descricao": "Um fio esticado com sinos."
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><em>Um fio esticado com sinos.</em></p>\n<p><strong>Fio de Alarme</strong> — Desafio 2</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +4 (Esquiva), sem dano</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido aciona um alarme.</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 8 — a de Perceber do Desafio menos 2 (7), +1 pelas condições e efeitos (Aciona um alarme +1); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 8 — na falha, à vista de todos; quem entra rola Percepção contra 9)"
   },
   "rede": {
    "receita": {
     "nome": "Rede Pesada",
     "tipo": "mecanica",
     "desafio": 21,
     "dano": "",
     "alcance": "area",
     "tamanho": "1.5",
     "efeitos": [
      {
       "id": "imobilizado",
       "anula": "forca"
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 20.000 Vo — Peso 1</p>\n<p><strong>Rede Pesada</strong> — Desafio 21</p>\n<h3>Perceber</h3>\n<p>Resultado 17 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +16 (Esquiva), sem dano</p>\n<h3>Interagir</h3>\n<p>Agilidade (Épica - 17), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Épica - 17), Dias: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica imobilizado até o fim da cena (Força anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva dias. Rolagem de Agilidade contra 17; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 20.000 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 16 — a de Perceber do Desafio menos 2 (15), +1 pelas condições e efeitos (Imobilizado +1); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Agilidade contra 16 — na falha, à vista de todos; quem entra rola Percepção contra 17)"
   },
   "laminas": {
    "receita": {
     "nome": "Lâminas",
     "tipo": "mecanica",
     "desafio": 21,
     "dano": "corte",
     "alcance": "area",
     "tamanho": "1.5"
    },
    "description": "<p><strong>Mecânica</strong> — Preço 20.000 Vo — Peso 1</p>\n<p><strong>Lâminas</strong> — Desafio 21</p>\n<h3>Perceber</h3>\n<p>Resultado 17 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +16 (Esquiva), Corte +6</p>\n<h3>Interagir</h3>\n<p>Agilidade (Épica - 17), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Épica - 17), Dias: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva dias. Rolagem de Agilidade contra 17; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 20.000 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 15 — a de Perceber do Desafio menos 2 (15); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Agilidade contra 15 — na falha, à vista de todos; quem entra rola Percepção contra 17)"
   }
  };
  const V47 = {
   "laminas1": {
    "receita": {
     "nome": "Lâminas Cegas",
     "tipo": "mecanica",
     "desafio": 21,
     "dano": "corte",
     "danoValor": 1,
     "alcance": "area",
     "tamanho": "1.5"
    },
    "description": "<p><strong>Mecânica</strong> — Preço 20.000 Vo — Peso 1</p>\n<p><strong>Lâminas Cegas</strong> — Desafio 21</p>\n<h3>Perceber</h3>\n<p>Resultado 17 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>1,5m de raio, Ataque +16 (Esquiva), Corte +1</p>\n<h3>Interagir</h3>\n<p>Agilidade (Épica - 17), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Épica - 17), Dias: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva dias. Rolagem de Agilidade contra 17; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 20.000 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 10 — a de Perceber do Desafio menos 2 (15), −5 pelo dano menor (+1 em vez de +6); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (1,5m de raio; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 17)"
   },
   "gas": {
    "receita": {
     "nome": "Gás do Sono",
     "tipo": "magica",
     "desafio": 9,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3",
     "defesa": "vigor",
     "defesa2": "mente",
     "efeitos": [
      {
       "id": "inconsciente",
       "anula": "vigor"
      },
      {
       "id": "lento",
       "anula": "vigor",
       "duradouro": true
      },
      {
       "id": "menos_defesas",
       "quantos": 2,
       "anula": "mente"
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 1.500 Vo — Peso 1</p>\n<p><strong>Gás do Sono</strong> — Desafio 9</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4</p>\n<h3>Interagir</h3>\n<p>Mente (Difícil - 12), Ação: Desarmar a armadilha.</p>\n<p>Mente (Difícil - 12), De uma cena a uma hora: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica inconsciente até o fim da cena (Vigor anula), fica lento além da cena — só cuidados médicos ou uma magia o anulam e sofre −2 nas defesas até o fim da cena (Mente anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma cena a uma hora. Rolagem de Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 1.500 Vo; 4 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 24 — a de Perceber do Desafio menos 2 (10), +1 pela área (3m de raio), +14 pelas condições e efeitos (Inconsciente +10, Lento além da cena +2, −2 nas defesas +2), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; plantar: Mente contra 24 — na falha, à vista de todos; quem entra rola Percepção contra 11)"
   },
   "fio": {
    "receita": {
     "nome": "Fio de Alarme",
     "tipo": "mecanica",
     "desafio": 2,
     "dano": "",
     "efeitos": [
      {
       "id": "alarme"
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><strong>Fio de Alarme</strong> — Desafio 2</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +4 (Esquiva), sem dano</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido aciona um alarme.</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 5 — a de Perceber do Desafio menos 2 (7), +1 pelas condições e efeitos (Aciona um alarme +1), −3 por não causar dano (a tabela daria +3); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 5 — na falha, à vista de todos; quem entra rola Percepção contra 9)"
   }
  };
  for (const [ver, V] of [['0.43.0', V43], ['0.44.0', V44], ['0.45.0', V45], ['0.46.0', V46], ['0.47.0', V47]]) {
    for (const v of Object.values(V)) {
      const nova = T.itemDaArmadilha(v.receita);
      ok(T.fichaComAsRegrasDePlantar(v.description, v.receita) === nova.system.description
         && T.fichaComAsRegrasDePlantar(nova.system.description, v.receita) === nova.system.description
         && T.rotulosAntigosDoColocar(v.receita).includes(v.colocar),
         `a ficha da ${ver} (${v.receita.nome}) com as regras de agora fica igual à de agora — e a de agora não muda; o rótulo dela é reconhecido`);
    }
  }
  // A da 0.48.0 (desarmar e armar contra a da tabela): as ações e a ficha passam a usar a de plantar (02:43).
  const V48 = {
   "boca": {
    "receita": {
     "nome": "Boca de Lobo",
     "tipo": "mecanica",
     "desafio": 1,
     "dano": "perfuracao",
     "efeitos": [
      {
       "id": "agarrado",
       "anula": "forca"
      }
     ],
     "interacoes": [
      {
       "atributo": "forca",
       "dificuldade": "desarmar",
       "tempo": "acao",
       "texto": "Arrancar a mola."
      }
     ]
    },
    "description": "<p><strong>Mecânica</strong> — Preço 50 Vo — Peso 1</p>\n<p><strong>Boca de Lobo</strong> — Desafio 1</p>\n<h3>Perceber</h3>\n<p>Resultado 9 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Alvo)</h3>\n<p>Ataque +3 (Esquiva), Perfuração +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Fácil - 8), Ação: Desarmar a armadilha.</p>\n<p>Agilidade (Fácil - 8), De uma rodada a uma cena: Armar a armadilha.</p>\n<p>Força (Fácil - 8), Ação: Arrancar a mola.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica agarrado até o fim da cena (Força anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma rodada a uma cena. Rolagem de Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 50 Vo.</p>\n<p>Plantar no mapa: rolagem de Agilidade contra 10 — a de Perceber do Desafio (9), +1 pelas condições e efeitos (Agarrado +1); valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras). Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Explorador [Subterrâneos] (masmorras) (rolagem de Percepção). Desarmar: valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras).</em></p>",
    "colocar": "Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)",
    "acoes": [
     {
      "label": "Ataque da armadilha (Reação - Ação Única - Alvo): Ataque +3 (Esquiva), Perfuração +3",
      "fixedDifficulty": "8"
     },
     {
      "label": "Preparar a armadilha (Agilidade contra 8 — de uma rodada a uma cena; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras); cada falha perde de uma rodada a uma hora)",
      "fixedDifficulty": "8"
     },
     {
      "label": "Desarmar a armadilha (Agilidade contra 8; valem Lidar com Armadilhas, Ofícios e Explorador [Subterrâneos] (masmorras))",
      "fixedDifficulty": "8"
     },
     {
      "label": "Colocar no mapa (um espaço; plantar: Agilidade contra 10 — na falha, à vista de todos; quem entra rola Percepção contra 9)",
      "fixedDifficulty": "8"
     }
    ]
   },
   "gas": {
    "receita": {
     "nome": "Gás do Sono",
     "tipo": "magica",
     "desafio": 9,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3",
     "defesa": "vigor",
     "defesa2": "mente",
     "efeitos": [
      {
       "id": "inconsciente",
       "anula": "vigor"
      },
      {
       "id": "lento",
       "anula": "vigor",
       "duradouro": true
      },
      {
       "id": "menos_defesas",
       "quantos": 2,
       "anula": "mente"
      }
     ]
    },
    "description": "<p><strong>Mágica</strong> — Preço 1.500 Vo — Peso 1</p>\n<p><strong>Gás do Sono</strong> — Desafio 9</p>\n<h3>Perceber</h3>\n<p>Resultado 11 - O personagem encontra a armadilha.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4</p>\n<h3>Interagir</h3>\n<p>Mente (Difícil - 12), Ação: Desarmar a armadilha.</p>\n<p>Mente (Difícil - 12), De uma cena a uma hora: Armar a armadilha.</p>\n<h3>Efeito</h3>\n<p>O alvo atingido fica inconsciente até o fim da cena (Vigor anula), fica lento além da cena — só cuidados médicos ou uma magia o anulam e sofre −2 nas defesas até o fim da cena (Mente anula).</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Leva de uma cena a uma hora. Rolagem de Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano]. A cada falha, o armadilheiro perde de uma rodada até uma hora. Material: 1.500 Vo; 4 PMs a cada preparo.</p>\n<p>Plantar no mapa: rolagem de Mente contra 26 — a de Perceber do Desafio (12), +1 pela área (3m de raio), +14 pelas condições e efeitos (Inconsciente +10, Lento além da cena +2, −2 nas defesas +2), −1 pelas duas defesas; valem Lidar com Armadilhas e Conhecimento [Arcano]. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas e Conhecimento [Arcano] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas e Conhecimento [Arcano].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; plantar: Mente contra 26 — na falha, à vista de todos; quem entra rola Percepção contra 11)",
    "acoes": [
     {
      "label": "Ataque da armadilha (Reação - Ação Única - Área): 3m de raio, Ataque +10 (Vigor ou Mente), Veneno +4",
      "fixedDifficulty": "8"
     },
     {
      "label": "Preparar a armadilha (Mente contra 12 — de uma cena a uma hora; valem Lidar com Armadilhas e Conhecimento [Arcano]; cada falha perde de uma rodada a uma hora)",
      "fixedDifficulty": "12"
     },
     {
      "label": "Desarmar a armadilha (Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano])",
      "fixedDifficulty": "12"
     },
     {
      "label": "Colocar no mapa (3m de raio; plantar: Mente contra 26 — na falha, à vista de todos; quem entra rola Percepção contra 11)",
      "fixedDifficulty": "8"
     }
    ]
   },
   "musgo": {
    "receita": {
     "nome": "Musgo Venenoso",
     "tipo": "natural",
     "desafio": 7,
     "dano": "veneno",
     "alcance": "area",
     "tamanho": "3"
    },
    "description": "<p><strong>Ameaça Natural</strong> — Peso 1</p>\n<p><strong>Musgo Venenoso</strong> — Desafio 7</p>\n<h3>Perceber</h3>\n<p>Resultado 10 - O personagem encontra a ameaça.</p>\n<h3>Ataque (Reação - Ação Única - Área)</h3>\n<p>3m de raio, Ataque +9 (Esquiva), Veneno +3</p>\n<h3>Interagir</h3>\n<p>Agilidade (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<p>Mente (Normal - 11), Ação: Remover ou neutralizar a ameaça sem acioná-la.</p>\n<h3>Efeito</h3>\n<p>-</p>\n<h3>Gatilho</h3>\n<p>Entrar no espaço ocupado pela armadilha.</p>\n<h3>Preparação</h3>\n<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>\n<p><em>Perceber: valem Alerta (A), Lidar com Armadilhas, Sobrevivência e Conhecimento [Natureza] (rolagem de Percepção; a área — 3m de raio — tira 1 da dificuldade). Desarmar: valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno].</em></p>",
    "colocar": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 10)",
    "acoes": [
     {
      "label": "Ataque da armadilha (Reação - Ação Única - Área): 3m de raio, Ataque +9 (Esquiva), Veneno +3",
      "fixedDifficulty": "8"
     },
     {
      "label": "Desarmar a armadilha (Agilidade contra 11; valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno])",
      "fixedDifficulty": "11"
     },
     {
      "label": "Desarmar a armadilha (Mente contra 11; valem Lidar com Armadilhas, Sobrevivência e Explorador [do terreno])",
      "fixedDifficulty": "11"
     },
     {
      "label": "Colocar no mapa (3m de raio; quem entra rola Percepção contra 10)",
      "fixedDifficulty": "8"
     }
    ]
   }
  };
  for (const v of Object.values(V48)) {
    const nova = T.itemDaArmadilha(v.receita);
    const velhas = nova.system.actions.map((a, i) => ({ ...a, label: v.acoes[i].label, fixedDifficulty: v.acoes[i].fixedDifficulty }));
    const mig = T.acoesComDesarmarDeAgora(velhas, v.receita);
    const iguais = (mig ?? velhas).every((a, i) => a.label === nova.system.actions[i].label && a.fixedDifficulty === nova.system.actions[i].fixedDifficulty);
    ok(iguais && (v.receita.tipo === 'natural' ? mig === null : !!mig) && T.fichaComAsRegrasDePlantar(v.description, v.receita) === nova.system.description,
       `a ${v.receita.nome} da 0.48.0: preparar e desarmar ${v.receita.tipo === 'natural' ? 'ficam (a ameaça natural, a da tabela)' : `passam a ${T.dificuldadeDePlantar(v.receita)} (a de plantar)`} — nas ações e na ficha`);
  }
  ok(T.acoesComDesarmarDeAgora(T.itemDaArmadilha(V48.gas.receita).system.actions, V48.gas.receita) === null
     && T.acoesComDesarmarDeAgora([{ label: 'Desarmar a armadilha (Mente contra 12; valem Lidar com Armadilhas e Conhecimento [Arcano])', fixedDifficulty: '13' }], V48.gas.receita) === null,
     'a de agora não muda; a mudada à mão (a dificuldade) fica');
  const mexida = V44.pendulos.description.replace('<p>Resultado 11 - O personagem encontra a armadilha.</p>', '<p>Resultado 11 - Pêndulos no teto.</p>')
    .replace('Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.', 'Na falha, os pêndulos rangem.');
  const m = T.fichaComAsRegrasDePlantar(mexida, V44.pendulos.receita);
  ok(/Resultado 11 - Pêndulos no teto\./.test(m) && /Na falha, os pêndulos rangem\./.test(m) && m.split('<p>Plantar no mapa:').length === 2
     && /a área — 13,5 m² — tira 2 da dificuldade/.test(m) && !/tira 4/.test(m),
     'o que foi mudado à mão fica (a linha reescrita, o parágrafo de plantar mexido — sem outro em cima); o resto segue as regras (a nota: 2, não 4)');
}

console.log('6) Todas as combinações no validador, com a animação do ataque');
{
  const docs = [];
  let n = 0;
  for (const tipo of Object.keys(T.TIPOS)) {
    for (const frequencia of ['unica', 'continua']) {
      for (const [alcance, forma] of [['alvo', 'circulo'], ['area', 'circulo'], ['area', 'retangulo']]) {
        for (const dano of [...T.TIPOS[tipo].danos, '']) {
          const efeitos = T.efeitosDoTipo(tipo).map((e, i) => ({ id: e.id, anula: e.anula, duradouro: i % 3 === 0, quantos: 2 }));
          const d = T.itemDaArmadilha({ nome: `T${n}`, tipo, desafio: (n % 21) + 1, frequencia, alcance, forma, tamanho: '3', largura: n % 2 ? '1,5' : '4.5', dano, efeitos,
            perceberExtras: [{ texto: 'o painel', cd: 12 }], interacoes: [{ atributo: 'forca', texto: 'quebrar' }] });
          A.animarItem(d, { existe: A.chaveSegura });
          d._id = `armadilha${String(n++).padStart(7, '0')}`;
          docs.push(d);
        }
      }
    }
  }
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'armadilhas-'));
  fs.mkdirSync(path.join(tmpd, 'packs-source', 'equipamentos'), { recursive: true });
  docs.forEach((d, i) => fs.writeFileSync(path.join(tmpd, 'packs-source', 'equipamentos', `${String(i).padStart(5, '0')}.json`), JSON.stringify(d)));
  let saida = '';
  let cod = 0;
  try {
    saida = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(raiz, 'scripts'))}); import validate; sys.exit(validate.main(${JSON.stringify(tmpd)}))`], { encoding: 'utf8' });
  } catch (err) { cod = err.status; saida = `${err.stdout}${err.stderr}`; }
  fs.rmSync(tmpd, { recursive: true, force: true });
  ok(cod === 0 && docs.length === 168, `${docs.length} armadilhas (cada tipo, frequência, área e dano, com todos os efeitos do tipo): ${saida.trim().split('\n')[0]}`);
  if (cod) console.log(saida.split('\n').slice(0, 10).join('\n'));
  ok(docs.every((d) => A.acaoAnimada(d.system.actions[0])), 'nenhuma armadilha sem animação no ataque');
  ok(docs.every((d) => d.system.actions.slice(1).every((x) => !x.aaConfig)), 'preparar e desarmar não têm o que mostrar');
}

console.log('7) As animações da armadilha: o que ela faz');
{
  const d = T.itemDaArmadilha(BOCA);
  A.animarItem(d, { existe: A.chaveSegura });
  const [atq] = d.system.actions;
  ok(atq.aaConfig.metaData.chave === 'static.creature.bite.01.red' && atq.aaConfig.metaData.origem === MOD && !atq.aaConfig.metaData.area
     && atq.aaConfig.metaData.mecanismo === 'mandibulas',
     'Boca de Lobo: as mandíbulas no atingido (pelo nome e pelos "arcos de metal dentados")');
  ok(atq.appliesEffects[0].fxAaConfig?.metaData?.chave === 'static.chains.standard.loop.red', '…e as correntes do Agarrado enquanto durar');
  ok(A.ehArmadilha(d) && A.ehArmadilha({ type: 'equipamento', system: { category: 'Armadilha' } }) && !A.ehArmadilha({ type: 'equipamento', system: { category: 'Arma' } }),
     'é armadilha: o equipamento da categoria Armadilha');
  const p = T.itemDaArmadilha({ nome: 'Pólem', tipo: 'natural', desafio: 7, dano: 'veneno', alcance: 'area', tamanho: '1' });
  A.animarItem(p, { existe: A.chaveSegura });
  const ar = p.system.actions[0].aaConfig.metaData.area;
  ok(p.system.actions[0].aaConfig.metaData.mecanismo === 'esporos' && ar?.forma === 'circulo' && ar.impacto === 'static.spell.sleep.01.pink' && !ar.projetil,
     'Pólem: os esporos do tamanho da área (o pólen rosa do JB2A gratuito), onde ela foi posta — sem projétil');
  A.animarItem(p, { existe: () => true });
  ok(p.system.actions[0].aaConfig.metaData.area.impacto === 'static.spell.sleep.01.yellow', '…e o pólen amarelo com o JB2A Patreon');
  const l = T.itemDaArmadilha({ nome: 'Lanças', tipo: 'mecanica', desafio: 4, dano: 'perfuracao', frequencia: 'continua', alcance: 'area', tamanho: '3' });
  A.animarItem(l, { existe: A.chaveSegura });
  const la = l.system.actions[0].aaConfig.metaData.area;
  ok(l.system.actions[0].aaConfig.metaData.chave === 'static.ice.icespikes.01.white' && la?.impacto === 'static.ice.icespikes.01.white' && !la.persistente,
     'as lanças: as pontas que saem do chão — no atingido e do tamanho da área');
  const cl = l.system.actions[0].aaConfig;
  ok(cl.metaData.mecanismo === 'lancas' && cl.metaData.som?.id === 'golpeDeLanca' && cl.primary?.sound?.file === 'psfx.weapon-attacks.spear.v1',
     '…com o som da lança (PSFX), não o do gelo');
  const f = T.itemDaArmadilha({ nome: 'Gelo', tipo: 'magica', desafio: 9, dano: 'frio', alcance: 'area', tamanho: '3' });
  A.animarItem(f, { existe: (k) => true });
  ok(f.system.actions[0].aaConfig.metaData.area?.chao === 'static.impact.groundcrack.frost.blue', 'a de gelo congela o chão (com o JB2A Patreon)');
  const pen = T.itemDaArmadilha({ nome: 'Pêndulos', tipo: 'mecanica', desafio: 15, dano: 'corte', frequencia: 'continua', alcance: 'area', forma: 'linha', tamanho: '9' });
  A.animarItem(pen, { existe: A.chaveSegura });
  ok(pen.system.actions[0].aaConfig.metaData.chave === 'static.creature.claw.01.red' && !pen.system.actions[0].aaConfig.metaData.area,
     'os pêndulos: as lâminas em cada atingido');
  const dar = T.itemDaArmadilha({ nome: 'Corredor', descricao: 'Pequenos furos na parede disparam dardos.', tipo: 'mecanica', desafio: 3, dano: 'perfuracao' });
  A.animarItem(dar, { existe: A.chaveSegura });
  const md = dar.system.actions[0].aaConfig;
  ok(md.metaData.chave === 'range.weapon.arrow.regular.regular' && md.primary.video.dbSection === 'range' && md.metaData.mecanismo === 'dardos',
     'os dardos pela descrição: voam (na ficha, do token de quem tem a armadilha) — a flecha no JB2A gratuito');
  A.animarItem(dar, { existe: () => true });
  ok(dar.system.actions[0].aaConfig.metaData.chave === 'range.weapon.dart.01.white', '…o dardo com o JB2A Patreon');
  const esc = T.itemDaArmadilha({ ...BOCA, animacao: 'rede' });
  A.animarItem(esc, { existe: A.chaveSegura });
  ok(esc.system.actions[0].aaConfig.metaData.chave === 'static.spell.web.01.white' && esc.flags[MOD].armadilha.animacao === 'rede',
     'a animação escolhida na janela manda: a Boca de Lobo vira uma rede');
  const runa = T.itemDaArmadilha({ nome: 'Runa de Fogo', tipo: 'magica', desafio: 5, dano: 'fogo', alcance: 'area', tamanho: '3' });
  A.animarItem(runa, { existe: A.chaveSegura });
  ok(runa.system.actions[0].aaConfig.metaData.chave === 'static.fire.eruption.01.orange' && runa.system.actions[0].aaConfig.metaData.mecanismo === 'runa',
     'a runa de fogo: o golpe é o do elemento (a erupção de fogo)');
  const S = A.sugestaoDeMecanismo;
  ok(S({ nome: 'Armadilha', descricao: 'A placa lança uma nuvem de gás.', tipo: 'mecanica', dano: 'veneno' }).id === 'gas'
     && S({ nome: 'Fosso com estacas' }).id === 'lancas' && S({ nome: 'Corredor', descricao: 'exploradores desavisados' }).id !== 'explosao'
     && S({ nome: 'Clareira', descricao: 'no meio da floresta', tipo: 'natural', dano: 'veneno' }).pista === 'tipo'
     && S({ nome: 'Pedra chamada Juízo' }).id === 'pedras',
     'as pistas no texto: "lança uma nuvem" é gás (o verbo não é a lança), "exploradores" não explode, "floresta" não é flor, "chamada" não é chama');
  ok(S({ tipo: 'mecanica', dano: 'corte' }).id === 'laminas' && S({ tipo: 'natural', dano: 'veneno' }).id === 'esporos'
     && S({ tipo: 'magica', dano: 'veneno' }).id === 'gas' && S({ tipo: 'magica', dano: 'raio' }).id === 'eletrico'
     && S({ tipo: 'magica', dano: 'psiquico' }).id === 'runa' && S({ tipo: 'magica', dano: '' }).id === 'gatilho',
     'sem pista no texto, pelo tipo e pelo dano: corte → lâminas, natural de veneno → esporos, mágica de veneno → gás, raio → descarga, o resto da mágica → runa');
  const todos = A.ORDEM_DOS_MECANISMOS.every((id) => {
    const v = A.visualDaArmadilha({ canRoll: true, damageType: 'fogo' }, { animacao: id, dano: 'fogo' });
    return v?.meta?.mecanismo === id && v.lista.some((k) => A.chaveSegura(k));
  });
  ok(A.ORDEM_DOS_MECANISMOS.length === 20 && todos, 'os 20 mecanismos têm animação no JB2A gratuito e no Patreon');
}

console.log('8) Salvar na ficha e pagar o material');
{
  ok(JSON.stringify(J.pagarDaBolsa({ platina: 6, ouro: 2, prata: 3, cobre: 4 }, 50)) === JSON.stringify({ ok: true, coins: { platina: 1, ouro: 2, prata: 3, cobre: 4 }, faltam: 0 }),
     'pagar 50 Vo (5 platinas) de 6 platinas, 2 ouro, 3 prata e 4 cobre: sobra 1 platina, 2 ouro, 3 prata e 4 cobre');
  ok(!J.pagarDaBolsa({ ouro: 10 }, 50).ok && J.pagarDaBolsa({ ouro: 10 }, 50).faltam === 4000, 'sem dinheiro, nada sai (faltam 40 Vo)');
  const criados = [];
  const atualizacoes = [];
  const ator = (ouro) => ({ name: 'Lia', type: 'personagem', system: { coins: { platina: 0, ouro, prata: 0, cobre: 0 } },
    async createEmbeddedDocuments(t, d, o) { criados.push({ t, d, o }); return d.map((x) => ({ ...x, id: 'novo' })); },
    async update(u) { atualizacoes.push(u); } });
  let r = await J.salvarArmadilha(ator(200), { ...BOCA, pagar: true }, { existe: A.chaveSegura, animar: true });
  const [c] = criados;
  ok(c.t === 'Item' && c.d[0].system.category === 'Armadilha' && c.o.ligeiaArmadilha && A.acaoAnimada(c.d[0].system.actions[0]) && r.pago
     && atualizacoes[0]['system.coins'].platina === 15 && atualizacoes[0]['system.coins'].ouro === 0,
     'salva em Equipamentos, com a animação padrão, e paga 50 Vo da bolsa (de 200 Vo sobram 150, em 15 platinas — o troco do sistema)');
  r = await J.salvarArmadilha(ator(10), { ...BOCA, pagar: true }, { existe: A.chaveSegura, animar: false });
  ok(!r.pago && r.faltam === 4000 && atualizacoes.length === 1 && !criados[1].d[0].system.actions[0].aaConfig,
     'sem dinheiro: entra sem ser cobrada; com as animações desligadas, sai sem animação');
  r = await J.salvarArmadilha(ator(200), { ...BOCA, pagar: false }, { animar: false });
  ok(!r.pago && atualizacoes.length === 1, 'sem "pagar", a bolsa não muda');
  let erro = null;
  try { await J.salvarArmadilha(ator(200), { tipo: 'mecanica' }, { animar: false }); } catch (e) { erro = e; }
  ok(/nome/.test(erro?.message ?? ''), 'sem nome, não salva');
  const cfg = { attackAttrs: { forca: 'Força' } };
  ok(J.acrescentarAtributoNenhum(cfg) && cfg.attackAttrs.nenhum === 'Nenhum (só o bônus)' && !J.acrescentarAtributoNenhum(cfg) && !J.acrescentarAtributoNenhum(undefined),
     'a lista de atributos de ataque do sistema ganha "Nenhum (só o bônus)" (uma vez)');
}

console.log('9) A janela');
{
  const criados = [];
  const ator = { name: 'Lia', type: 'personagem', system: { coins: { ouro: 1000 } },
    async createEmbeddedDocuments(t, d) { criados.push(...d); return d; }, async update() {} };
  const app = new J.CriacaoArmadilhaApp(ator);
  ok(app.armadilha.pagar === true && new J.CriacaoArmadilhaApp({ ...ator, type: 'npc' }).armadilha.pagar === false && app.title === 'Criação de Armadilhas — Lia',
     'começa pagando da bolsa no personagem (no NPC, não)');
  app.definir('nome', 'Fosso');
  app.mudarDesafio(1); app.mudarDesafio(1);
  app.definir('tipo', 'magica');
  ok(app.armadilha.desafio === 3 && app.armadilha.tipo === 'magica' && app.armadilha.gatilho === T.TIPOS.magica.gatilho && app.armadilha.prepararAttr === 'mente',
     'o Desafio sobe de um em um; o tipo leva o gatilho e o peso de exemplo junto');
  app.definir('gatilho', 'Abrir a porta.');
  app.definir('tipo', 'mecanica');
  ok(app.armadilha.gatilho === 'Abrir a porta.', '…mas não o gatilho que você escreveu');
  app.marcarEfeito('agarrado', true); app.marcarEfeito('abalado', true);
  app.mudarEfeito('agarrado', 'duradouro', true);
  ok(app.armadilha.efeitos.map((e) => e.id).join() === 'abalado,agarrado' && app.armadilha.efeitos[1].duradouro,
     'as condições escolhidas, na ordem da tabela');
  app.marcarEfeito('abalado', false);
  app.acrescentar('perceber'); app.acrescentar('interacao');
  app.mudarLinha('interacao', 0, 'texto', 'Saltar o fosso.');
  app.mudarLinha('perceber', 0, 'cd', '14');
  ok(app.armadilha.efeitos.length === 1 && app.armadilha.perceberExtras[0].cd === 14 && app.armadilha.interacoes[0].texto === 'Saltar o fosso.'
     && app.armadilha.interacoes[0].tempo === 'movimento', 'linhas de perceber e de interagir: acrescentar e mudar');
  app.tirar('perceber', 0);
  app.definir('alcance', 'area'); app.definir('tamanho', '3');
  ok(app.armadilha.perceberExtras.length === 0 && app.armadilha.alcance === 'area', '…e tirar');
  app.acrescentar('perceber');
  ok(app.armadilha.perceberExtras[0].cd === 10 && T.dificuldadeDePerceber(app.armadilha) === 8,
     'o que mais se percebe nasce 2 acima da de perceber da armadilha (com os 3m de raio: 9 − 1 = 8, e ele 10)');
  app.tirar('perceber', 0);
  let html = (await app._renderHTML()).innerHTML;
  const opcoesDaForma = (h) => [...h.matchAll(/<select data-campo="forma"[^>]*>([\s\S]*?)<\/select>/g)].map((m) => m[1].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')).join();
  ok(/\|Círculo\|Retângulo\|/.test(opcoesDaForma(html)) && /Raio <input[^>]*data-campo="tamanho"/.test(html) && !/data-campo="largura"/.test(html),
     'a área: Círculo ou Retângulo; no círculo, o raio');
  app.definir('forma', 'retangulo');
  let h2 = (await app._renderHTML()).innerHTML;
  ok(/Largura <input[^>]*data-campo="largura"[\s\S]*Comprimento <input[^>]*data-campo="tamanho"/.test(h2) && /se encaixa nas casas da grade e gira de 90 em 90°/.test(h2)
     && /Ataque \(Reação - Ação Única - Área\)/.test(h2) && /retângulo de 1,5m × 3m/.test(h2.replace(/<[^>]+>/g, ' ')),
     '…no retângulo, a largura e o comprimento (a ficha diz "retângulo de 1,5m × 3m") e como ele vai para o mapa');
  app.definir('forma', 'circulo');
  for (let i = 0; i < 30; i++) app.mudarDesafio(1);
  h2 = (await app._renderHTML()).innerHTML;
  ok(app.armadilha.desafio === 21 && /data-campo="desafio" min="1" max="21"/.test(h2) && /data-acao="desafio" data-valor="1" disabled/.test(h2),
     'o Desafio para no 21 (o + trava)');
  for (let i = 0; i < 18; i++) app.mudarDesafio(-1);
  html = (await app._renderHTML()).innerHTML;
  ok(/<b>Desafio 3<\/b><\/span>/.test(html) && !/XP/.test(html) && /data-acao="salvar"/.test(html) && !/data-acao="salvar" disabled/.test(html)
     && /Pagar o material da bolsa \(50 Vo\)/.test(html) && /Ataque \+5 \(Esquiva\), Perfuração \+2/.test(html.replace(/<[^>]+>/g, ' ')),
     'o desenho: a barra com o Desafio (sem XP), a ficha ao lado, salvar liberado, pagar o material');
  // Plantar e perceber (24/12): o círculo de 3m de raio, Desafio 3 (Perceber 9 na tabela).
  const t3 = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  ok(/<b>Perceber<\/b> 8 · <b>Plantar e desarmar<\/b> 12 · <b>Interagir<\/b> 10/.test(html)
     && /No círculo, a cada 3m inteiros de raio, \+1 para plantar e −1 para perceber: 3m de raio — \+1 para plantar e −1 para perceber\./.test(t3)
     && /Preparar e plantar com/.test(html) && /Plantar no mapa : Agilidade contra 12 \(Difícil\)/.test(t3)
     && /A dificuldade de plantar é a de Perceber do Desafio \(9\), \+1 pela área \(3m de raio\), \+2 pelas condições e efeitos \(Agarrado além da cena \+2\) — e é a mesma de desarmar e de armar\. Quem tem a armadilha rola ao pô-la no mapa \(o Mestre também\)/.test(t3)
     && /Agarrado<small class="ar-peso"[^>]*>\+1<\/small>/.test(html) && /Inconsciente<small class="ar-peso"[^>]*>\+10<\/small>/.test(html)
     && /\+2 para plantar \(além da cena\)/.test(html) && /Agora: \+2 para plantar\./.test(t3)
     && /de \+1 \(Lento, Surdo, Abalado\.\.\.\) a \+5 \(Dominado, Transforma\.\.\.\), e o Inconsciente, \+10/.test(t3)
     && /Resultado 8: encontra a armadilha — a do Desafio \(9\), −1 pela área \(3m de raio\)\./.test(t3)
     && /Com uma segunda defesa, plantá-la fica mais fácil \(−1\)\./.test(t3) && /<option value="perceber"[^>]*>Perceber \(8\)<\/option>/.test(html)
     && /rolando Agilidade contra 12 para plantá-la; na falha, ela fica à vista de todos/.test(t3)
     && /— e é a mesma de desarmar e de armar\./.test(t3) && /preparar contra 12 \(Difícil\)/.test(t3)
     && /Desarmar \(Agilidade contra 12\) e armar \(Agilidade contra 12\) entram sozinhos/.test(t3)
     && /<option value="desarmar"[^>]*>Desarmar \(12\)<\/option>/.test(html),
     'plantar e perceber na janela: a barra (Perceber 8, Plantar e desarmar 12 = 9 + 1 do raio + 2 do Agarrado além da cena), a conta do raio, o peso de cada condição (+1 o Agarrado, +10 o Inconsciente; o escolhido, +2 além da cena), a de perceber, a dica das duas defesas');
  app.definir('defesa2', 'bloqueio');
  let h3 = (await app._renderHTML()).innerHTML;
  ok(/<b>Plantar e desarmar<\/b> 11/.test(h3) && /Com duas defesas, plantá-la fica mais fácil: −1\./.test(h3) && /−1 pelas duas defesas/.test(h3),
     'duas defesas: plantar 11 (−1), e a janela diz por quê');
  app.definir('defesa2', '');
  app.definir('forma', 'retangulo'); app.definir('largura', '1,5'); app.definir('tamanho', '3');
  h3 = (await app._renderHTML()).innerHTML;
  ok(/No retângulo, a cada 6 m² inteiros \(largura × comprimento\), \+1 para plantar e −1 para perceber: com 4,5 m², a área ainda não muda as dificuldades\./.test(h3)
     && /<b>Perceber<\/b> 9 · <b>Plantar e desarmar<\/b> 11/.test(h3),
     'o retângulo de 1,5m × 3m (4,5 m²): ainda não chega a 6 m²');
  app.definir('tamanho', '4');
  h3 = (await app._renderHTML()).innerHTML;
  ok(/: <b>6 m²<\/b> — <b>\+1<\/b> para plantar e <b>−1<\/b> para perceber\./.test(h3) && /<b>Perceber<\/b> 8 · <b>Plantar e desarmar<\/b> 12/.test(h3),
     '…o de 1,5m × 4m (6 m² certos): +1 e −1');
  app.definir('forma', 'circulo'); app.definir('tamanho', '3');
  app.definir('alcance', 'alvo');
  h3 = (await app._renderHTML()).innerHTML;
  ok(/<b>Perceber<\/b> 9 · <b>Plantar e desarmar<\/b> 11/.test(h3)
     && /Um alvo ocupa um espaço: a área não muda as dificuldades \(na área, \+1 para plantar e −1 para perceber a cada 3m de raio no círculo, ou a cada 6 m² no retângulo\)\./.test(h3),
     'um alvo: um espaço — perceber 9; plantar 9 + 2 do Agarrado além da cena');
  app.definir('tipo', 'natural');
  h3 = (await app._renderHTML()).innerHTML;
  ok(!/<b>Plantar e desarmar<\/b>/.test(h3) && /<b>Desarmar<\/b> 8/.test(h3) && /a ameaça natural vai sem rolagem/.test(h3) && /na área, −1 para perceber a cada 3m de raio no círculo/.test(h3)
     && !/class="ar-peso/.test(h3) && !/para plantar\./.test(h3.replace(/<[^>]+>/g, ' ')),
     'a ameaça natural: sem plantar (a área só mexe na de perceber; as condições não pesam); desarmar, a da tabela (8)');
  app.definir('tipo', 'mecanica');
  app.definir('alcance', 'area');
  // O dano escolhido (02:15): o círculo de 3m no Desafio 3, ação única em área — a tabela dá +2.
  h3 = (await app._renderHTML()).innerHTML;
  ok(/<select data-campo="danoValor" ><option value="" selected>\+2 \(o da tabela\)<\/option><option value="1" >\+1 \(−1 para plantar\)<\/option><\/select>/.test(h3)
     && /O dano se escolhe, de 1 até o da tabela \(\+2\): cada ponto a menos tira 1 da dificuldade de plantar; sem dano, −2\./.test(h3),
     'o dano: escolher de +2 (o da tabela) a +1 (−1 para plantar)');
  app.definir('danoValor', '1');
  h3 = (await app._renderHTML()).innerHTML;
  ok(app.armadilha.danoValor === 1 && /<b>Dano<\/b> \+1/.test(h3) && /<b>Plantar e desarmar<\/b> 11/.test(h3) && /<option value="1" selected>/.test(h3)
     && /Agora: −1 para plantar\./.test(h3) && /Perfuração \+1/.test(h3.replace(/<[^>]+>/g, ' ')),
     '…o +1: o dano na barra e na ficha, plantar 12 − 1 = 11');
  app.definir('danoValor', '');
  app.definir('dano', '');
  h3 = (await app._renderHTML()).innerHTML;
  ok(app.armadilha.danoValor === null && /<b>Plantar e desarmar<\/b> 10/.test(h3) && !/data-campo="danoValor"/.test(h3) && /Agora: −2 para plantar\./.test(h3)
     && /−2 por não causar dano \(a tabela daria \+2\)/.test(h3),
     '…sem dano: −2 (o da tabela inteiro) — plantar 10');
  app.definir('dano', 'perfuracao');
  ok(/<select data-campo="animacao">/.test(html) && /<option value="" selected>Automática — Fosso ou piso falso \(a queda\) \(pelo nome e pela descrição\)<\/option>/.test(html)
     && /Fosso ou piso falso \(a queda\): sai do chão, debaixo do atingido\./.test(html),
     'a animação: a sugerida pelo nome ("Fosso"), e a lista do que ela pode fazer');
  app.definir('animacao', 'pedras');
  html = (await app._renderHTML()).innerHTML;
  ok(app.armadilha.animacao === 'pedras' && /<option value="pedras" selected>/.test(html) && /Pedras ou teto que desaba: toca no atingido\./.test(html),
     '…e a escolhida (as pedras que caem)');
  await app.salvar();
  ok(criados.length === 1 && criados[0].name === 'Fosso' && app.fechada && avisos.at(-1)[1] === 'Lia: Fosso em Equipamentos — 50 Vo pagos da bolsa.',
     'salvar: a armadilha em Equipamentos, a janela fecha e avisa o que foi pago');
  const vazia = new J.CriacaoArmadilhaApp(ator);
  await vazia.salvar();
  ok(avisos.at(-1)[0] === 'warn' && /nome/.test(avisos.at(-1)[1]) && criados.length === 1, 'sem nome: avisa e não salva');
  ok(/data-acao="salvar" disabled/.test((await vazia._renderHTML()).innerHTML), '…e o botão fica travado');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
