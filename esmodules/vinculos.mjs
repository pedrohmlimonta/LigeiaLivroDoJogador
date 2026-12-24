/**
 * LIGEIA — EFEITOS VINCULADOS (pedido de 23/12, 13:38)
 * ===========================================================================
 * O sistema de 23/12 ganhou o DEGRAU 0 do escalonamento: um efeito comum que
 * entra JUNTO com o efeito aplicado, no instante em que ele pousa no alvo, e
 * sai com ele. Com isso, o que uma ação aplica de uma vez e acaba de uma vez
 * — a mesma rolagem para se livrar, a mesma duração — vira UM efeito na ficha
 * do alvo, com os outros dentro (no degrau 0), e não vários, cada um com a
 * sua rolagem: a Armadura Arcana é um efeito, com a Proteção contra corte,
 * perfuração e concussão dentro; o Diminuir é um efeito, com a categoria de
 * tamanho e o 1D de Agilidade, que sai numa rolagem de Vigor só.
 *
 * Continua um efeito à parte:
 *   - o que tem outra rolagem para sair, outra duração, outra sustentação ou
 *     outra classe (positivo/negativo, mágico/natural) — menos o positivo e o
 *     negativo da ação "em si mesmo" (pedido de 23/12, 16:17): o preço que a
 *     habilidade cobra de quem a usa sai com ela — o −1D de Mente da Fúria,
 *     a vulnerabilidade a fogo da Poção de Pele de Árvore. O principal é o
 *     benefício (a não ser que haja condição), e um Restaurar não tira só o
 *     preço;
 *   - tudo numa ação de "escolher na hora" (aplicar todos desligado): cada
 *     efeito ali é uma opção, não uma parte;
 *   - a SEGUNDA condição: o sistema marca uma condição por efeito — a que
 *     sobra fica no seu próprio efeito;
 *   - o que não cabe num degrau: dano ou cura contínuos, barreira
 *     (sobrevida), itens concedidos, encantar, recuperar, empurrar, a luz, a
 *     visão, a emanação, o visual persistente, o efeito preso a uma ação de
 *     item — e o bônus de DANO, cujo alvo (a tipagem da arma, o tipo de
 *     criatura) o editor de degraus do sistema não tem como mostrar: ele vira
 *     o principal, e os outros entram nele;
 *   - o valor em fórmula com @ quando a ação atinge OUTROS: o degrau é
 *     resolvido com as @variáveis de quem o CARREGA, e o efeito aplicado com
 *     as de quem o aplicou. Na ação "em si mesmo" os dois são a mesma
 *     pessoa, e a fórmula entra no degrau (a Fúria, o Combater sem Armadura).
 *
 * O principal de cada grupo é a condição dele (se houver), senão o que tem
 * algo que só o principal leva (um visual, uma fórmula, um dano contínuo,
 * itens...), senão o primeiro. Ele fica no lugar, com o nome dele; cada
 * degrau guarda o nome do efeito que era. A marca de texto (um bônus 0, que
 * só diz o que acontece) entra como texto ("info").
 *
 * A SUSTENTAÇÃO cobra uma ação por rótulo: o que fica à parte numa ação
 * sustentada (duas condições, outra resistência) leva o mesmo rótulo — os
 * nomes juntos com " · " —, como antes; o que se vincula guarda o seu.
 *
 * Cada degrau que o vínculo cria leva a marca VINCULO no campo
 * `fromEscalation` — campo que o sistema só escreve quando o degrau ENTRA no
 * alvo (e aí troca a marca pelo número da falha). É por ela que DESVINCULAR
 * sabe o que desfazer: os degraus do veneno e os que a pessoa pôs à mão ficam
 * como estão. A Criação de Magias e o Encantamento leem do compêndio a magia
 * ou o item já vinculados, desvinculam, fazem o que fazem (metamagias,
 * peculiaridades, propriedades) e vinculam de novo ao gravar.
 *
 * O NOME (pedido de 23/12, 16:47 — nomes.mjs): depois de vincular, o efeito
 * aplicado leva o nome do item de onde veio (a magia, a habilidade, o
 * traço...); os degraus guardam o nome do que são. vincularItem nomeia, e
 * desvincularItem desfaz o nome antes (o efeito volta a dizer o que faz).
 *
 * Tudo aqui é puro: sem Foundry (os testes e o compile-packs o usam).
 */

import { nomearAcoes, desnomearAcoes, rotuloDosDados } from "./nomes.mjs";

/** A marca dos degraus criados pelo vínculo (no campo fromEscalation). */
export const VINCULO = "vinculo";

/** Os tipos que podem ir num degrau como o que são (um efeito comum dentro do principal). */
export const TIPOS_DE_DEGRAU = Object.freeze(new Set([
  "bonus", "dice", "rollDice", "attr", "stat", "set", "rd", "vuln", "reroll1", "reroll6", "crit", "fumble",
  "autocrit", "immune", "action", "areaFilter", "size", "adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf",
]));
/** Os que nunca entram num vínculo (não viram efeito na ficha, ou têm vida própria no sistema). */
const NUNCA = new Set(["restore", "pushOut", "emanation", "light", "vision", "visionBlock"]);
const ADJ = new Set(["adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf"]);
const REROLL = new Set(["reroll1", "reroll6"]);
/** Nestes, o alvo do efeito é um tipo de dano, e ele vai também em damageType (como o sistema faz ao aplicar). */
const POR_TIPO_DE_DANO = new Set(["damage", "rd", "vuln"]);
const SEM_CONTA = new Set(["scene", "permanent"]);

const clonar = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const vazio = (v) => v === undefined || v === null || ["", "0"].includes(String(v).trim());
const numero = (v) => /^[+-]?\d+(\.\d+)?$/.test(String(v ?? "0").trim());
const temVisual = (ap) => !vazio(ap?.fxFile)
  || (!!ap?.fxAaConfig && typeof ap.fxAaConfig === "object" && Object.keys(ap.fxAaConfig).length > 0);
const polaridade = (v) => (["positive", "negative"].includes(v) ? v : "none");
const natureza = (v) => (["magical", "natural"].includes(v) ? v : "none");
/** Uma marca de texto: o bônus 0 que só diz o que acontece (no sistema, ele não muda nada). */
const ehMarca = (ap) => ap?.fxType === "bonus" && numero(ap.fxValue ?? "0") && Number(ap.fxValue ?? 0) === 0 && !ap.fxAll;

/** A ação atinge só quem a usa (as @variáveis de quem aplica e de quem carrega são as mesmas)? */
export const soEmSiMesmo = (acao) => String(acao?.targetMode ?? "") === "self";

/**
 * A rolagem que encerra o efeito e o tempo dele, a sustentação e a classe:
 * quem tem a mesma chave entra e sai junto. `emSi` (a ação "em si mesmo"):
 * o positivo e o negativo andam juntos — o preço da habilidade.
 */
export function chaveDoVinculo(ap, { emSi = false } = {}) {
  const r = !!ap?.resist;
  const modo = String(ap?.durationMode ?? "scene");
  return JSON.stringify([
    r, r ? String(ap.resistAttr || "vigor") : "", r ? !!ap.resistVsCast : false,
    r && !ap.resistVsCast ? String(ap.resistDc ?? "0").trim() : "", r ? !!ap.resistReroll : false,
    modo, SEM_CONTA.has(modo) ? "" : String(ap?.durationRounds ?? "1").trim(),
    String(ap?.fxSustain || "none"), emSi ? "*" : polaridade(ap?.fxPolarity), natureza(ap?.fxNature),
  ]);
}

/** Vira efeito na ficha do alvo e pode levar outros dentro (ser o principal)? */
export function podeHospedar(ap) {
  if (!ap || typeof ap !== "object" || NUNCA.has(ap.fxType)) return false;
  if (ap.fxEnchant || ap.fxLightArea) return false;
  // O que VIAJA no encantamento (sistema de 23/12, 21:37) vai como está: o
  // sistema o leva para o item, e a mesa tira dele a marca do dano no item.
  if (ap.fxViaEnchant) return false;
  // A barreira acaba quando a sobrevida acaba: levaria junto o que não é dela.
  if (!vazio(ap.grantTempHp)) return false;
  // O que já tem degraus seus (o veneno, os postos à mão) fica como está: o
  // veneno sai da arma pelo rótulo, e levaria junto o que entrasse nele.
  if ((ap.escalation ?? []).some((d) => !ehVinculado(d))) return false;
  return true;
}

/** Cabe num degrau (um efeito comum, sem nada que só o principal leva)? */
export function podeSerDegrau(ap, { emSi = false } = {}) {
  if (!podeHospedar(ap)) return false;
  if (!TIPOS_DE_DEGRAU.has(ap.fxType)) return false;
  if (!vazio(ap.tickAmount) || !vazio(ap.tickHealAmount)) return false;
  if ((ap.grants ?? []).length || temVisual(ap)) return false;
  if (String(ap.fxTargetAction ?? "").trim()) return false;
  if ((ap.escalation ?? []).length) return false;
  if (ehMarca(ap)) return true;
  // Valor 0 sem "todos": o sistema não aplica nada (só o nome) — fica como está.
  const v = String(ap.fxValue ?? "0").trim();
  if (numero(v)) return Number(v) !== 0 || !!ap.fxAll;
  // Fórmula: só quando quem aplica é quem carrega.
  return emSi && /@/.test(v) && !/\b\d*d\d/i.test(v.replace(/@\w+/g, ""));
}

/** Um efeito aplicável como degrau 0 do principal (o formato dos efeitos comuns, como o sistema o aplicaria). */
export function degrauDe(ap) {
  const tipo = ehMarca(ap) ? "info" : ap.fxType;
  const d = {
    type: tipo, target: String(ap.fxTarget || "all"), value: String(ap.fxValue ?? "0").trim() || "0",
    // O texto que saiu dos dados (desnomear) é refeito: o efeito pode ter mudado de valor depois.
    label: ap._rotuloDerivado ? rotuloDosDados(ap) : String(ap.label ?? ""), enabled: true, level: "all", damageType: "", rerollAll: false, vulnPercent: false,
    enchant: false, targetAction: "", polarity: polaridade(ap.fxPolarity), nature: natureza(ap.fxNature),
    failure: "0", fromEscalation: VINCULO,
  };
  if (tipo === "info") { d.target = "all"; d.value = "0"; }
  if (POR_TIPO_DE_DANO.has(tipo)) d.damageType = String(ap.fxTarget || "");
  if (tipo === "vuln") d.vulnPercent = !!ap.fxAll;
  if (REROLL.has(tipo)) d.rerollAll = !!ap.fxAll;
  if (ADJ.has(tipo)) d.per = String(ap.fxPer ?? "1");
  if (ap.conditional?.enabled) d.conditional = clonar(ap.conditional);
  return d;
}

/** Os campos do principal que o degrau herda ao voltar a ser um efeito aplicável. */
const HERDADOS = ["durationMode", "durationRounds", "resist", "resistAttr", "resistVsCast", "resistDc", "resistReroll", "fxSustain"];

/** Um degrau 0 de volta a efeito aplicável, com a rolagem, a duração e a sustentação do principal. */
export function aplicavelDe(d, principal) {
  const marca = d.type === "info";
  const tipo = marca ? "bonus" : d.type;
  const ap = {
    label: String(d.label ?? ""), fxType: tipo,
    fxTarget: marca ? "all" : String(d.target || "all"),
    fxValue: marca ? "0" : String(d.value ?? "0"),
    fxAll: tipo === "vuln" ? !!d.vulnPercent : REROLL.has(tipo) ? !!d.rerollAll : false,
    tickAmount: "0", tickType: "", tickResource: "hp", tickHealAmount: "0", tickHealResource: "hp",
    fxFile: "", fxScale: "1", fxAaConfig: null, fxAaName: "", fxAaPersist: true, fxEnchant: false, grantTempHp: "0",
    fxPolarity: d.polarity && d.polarity !== "none" ? d.polarity : (principal.fxPolarity ?? "none"),
    fxNature: d.nature && d.nature !== "none" ? d.nature : (principal.fxNature ?? "none"),
    escalation: [], grants: [],
  };
  for (const k of HERDADOS) if (k in principal) ap[k] = clonar(principal[k]);
  if (ADJ.has(tipo)) ap.fxPer = String(d.per ?? "1");
  if (d.conditional?.enabled) ap.conditional = clonar(d.conditional);
  return ap;
}

/** É um degrau que o vínculo criou? */
export const ehVinculado = (d) => d?.fromEscalation === VINCULO && (parseInt(d?.failure, 10) || 0) === 0;

/**
 * Os efeitos aplicáveis de UMA ação, vinculados: os do mesmo grupo (a mesma
 * chave) viram um principal com os outros no degrau 0. Devolve uma lista
 * nova (a de entrada não muda). `emSi`: a ação é "em si mesmo".
 */
export function vincularEfeitos(aps, { emSi = false } = {}) {
  const lista = (aps ?? []).map(clonar);
  const grupos = new Map();
  lista.forEach((ap, i) => {
    if (!podeHospedar(ap)) return;
    const k = chaveDoVinculo(ap, { emSi });
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(i);
  });
  const sai = new Set();
  const degraus = new Map();
  for (const idx of grupos.values()) {
    if (idx.length < 2) continue;
    const cabe = (i) => podeSerDegrau(lista[i], { emSi });
    // Com o positivo e o negativo juntos (em si mesmo), o principal é o
    // benefício: o efeito na ficha é a habilidade, e o preço vai dentro.
    const principal = idx.find((i) => lista[i].fxType === "condition")
      ?? idx.find((i) => !cabe(i))
      ?? idx.find((i) => !ehMarca(lista[i]) && polaridade(lista[i].fxPolarity) === "positive")
      ?? idx.find((i) => !ehMarca(lista[i]))
      ?? idx[0];
    const juntos = idx.filter((i) => i !== principal && cabe(i));
    if (!juntos.length) continue;
    degraus.set(principal, juntos.map((i) => degrauDe(lista[i])));
    for (const i of juntos) sai.add(i);
  }
  const out = [];
  lista.forEach((ap, i) => {
    if (sai.has(i)) return;
    if (degraus.has(i)) ap.escalation = [...(ap.escalation ?? []), ...degraus.get(i)];
    out.push(ap);
  });
  return out;
}

/** O caminho de volta: cada degrau que o vínculo criou vira de novo um efeito à parte, logo depois do principal. */
export function desvincularEfeitos(aps) {
  const out = [];
  for (const ap0 of aps ?? []) {
    const ap = clonar(ap0);
    const esc = Array.isArray(ap?.escalation) ? ap.escalation : [];
    const voltam = esc.filter(ehVinculado);
    if (!voltam.length) { out.push(ap); continue; }
    ap.escalation = esc.filter((d) => !ehVinculado(d));
    out.push(ap, ...voltam.map((d) => aplicavelDe(d, ap)));
  }
  return out;
}

/**
 * Numa ação sustentada, o que ficou à parte leva o mesmo rótulo — os nomes
 * juntos com " · ": a sustentação cobra uma ação por rótulo (dice.mjs do
 * sistema), e a magia que põe Caído e Dano Contínuo de ácido é UMA
 * sustentação. Mutação in-place; devolve a lista.
 */
export function juntarSustentados(aps) {
  const sus = (aps ?? []).filter((ap) => ap && ap.fxSustain && ap.fxSustain !== "none");
  if (sus.length < 2) return aps;
  const junto = [...new Set(sus.map((ap) => String(ap.label ?? "")).filter(Boolean))].join(" · ");
  for (const ap of sus) ap.label = junto;
  return aps;
}

/**
 * O caminho de volta do rótulo comum, para os itens de antes da 0.38.0 (que
 * juntavam os nomes de TODOS os sustentados da ação, vinculados ou não): se
 * todos têm o mesmo rótulo e ele se parte em um nome por efeito, cada um
 * volta a ter o seu. Mutação in-place; devolve a lista.
 */
export function desjuntarSustentados(aps) {
  const sus = (aps ?? []).filter((ap) => ap && ap.fxSustain && ap.fxSustain !== "none");
  if (sus.length < 2) return aps;
  const rotulo = String(sus[0].label ?? "");
  if (!sus.every((ap) => String(ap.label ?? "") === rotulo)) return aps;
  const partes = rotulo.split(" · ");
  if (partes.length !== sus.length) return aps;
  sus.forEach((ap, i) => { ap.label = partes[i]; });
  return aps;
}

/** As ações com os efeitos vinculados (a de "escolher na hora" só tem os sustentados com o mesmo rótulo). */
export function vincularAcoes(acoes) {
  return (acoes ?? []).map((a) => {
    if (!a || (a.appliesEffects ?? []).length < 2) return a;
    const fx = a.applyAllEffects === false
      ? a.appliesEffects.map(clonar)
      : vincularEfeitos(a.appliesEffects, { emSi: soEmSiMesmo(a) });
    juntarSustentados(fx);
    return JSON.stringify(fx) === JSON.stringify(a.appliesEffects) ? a : { ...a, appliesEffects: fx };
  });
}

/** As ações de volta, desvinculadas. */
export function desvincularAcoes(acoes) {
  return (acoes ?? []).map((a) => {
    if (!a || !(a.appliesEffects ?? []).some((ap) => (ap?.escalation ?? []).some(ehVinculado))) return a;
    return { ...a, appliesEffects: desvincularEfeitos(a.appliesEffects) };
  });
}

/**
 * Os dados de um item (toObject), com as ações vinculadas e os efeitos com o
 * nome do item (nomes.mjs). `prefixos`: os nomes de onde ele veio (a magia de
 * base, o item antes do encantamento), que saem da frente dos textos. O que
 * já tinha o nome volta a dizer o que faz antes de vincular — vincular de
 * novo dá o mesmo. Muda no lugar e devolve.
 */
export function vincularItem(dados, { prefixos = [] } = {}) {
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes)) return dados;
  const nome = String(dados.name ?? "").trim();
  if (nome) desnomearAcoes(acoes, nome);
  dados.system.actions = vincularAcoes(acoes);
  if (nome) nomearAcoes(dados.system.actions, nome, { prefixos });
  return dados;
}

/** Os dados de um item, com as ações desvinculadas (e o efeito que só tinha o nome do item dizendo o que faz). Muda no lugar e devolve. */
export function desvincularItem(dados) {
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes)) return dados;
  const nome = String(dados.name ?? "").trim();
  if (nome) desnomearAcoes(acoes, nome);
  dados.system.actions = desvincularAcoes(acoes);
  return dados;
}

/**
 * A PROTEÇÃO DOS DEGRAUS na ficha do item (sistema de 23/12, 13:38): a ficha
 * do item refaz as ações a partir do formulário a cada campo mudado, e os
 * degraus do escalonamento — desenhados fechados, só o resumo, sem campos —
 * não vêm nele. Sem isto, digitar a descrição de uma Armadura Arcana
 * vinculada apagava a Proteção de perfuração e de concussão (e os degraus de
 * um veneno). Na gravação que vem do formulário, o efeito aplicável chega sem
 * a lista; esta função a devolve do item como estava — só nesse caso (a
 * canetinha e o ✕ dos degraus gravam a lista inteira, e passam direto), e só
 * com a lista de efeitos da ação do mesmo tamanho (o mesmo efeito no mesmo
 * lugar). Mutação in-place de `novas`. @returns {number} quantas listas voltaram
 */
export function guardarDegraus(atuais, novas) {
  let n = 0;
  if (!Array.isArray(novas) || !Array.isArray(atuais)) return 0;
  novas.forEach((a, i) => {
    const fxs = a?.appliesEffects;
    const velhos = atuais[i]?.appliesEffects;
    if (!Array.isArray(fxs) || !Array.isArray(velhos) || fxs.length !== velhos.length) return;
    fxs.forEach((ap, j) => {
      if (!ap || typeof ap !== "object" || ap.escalation !== undefined) return;
      const esc = velhos[j]?.escalation;
      if (!Array.isArray(esc) || !esc.length) return;
      ap.escalation = clonar(esc);
      n++;
    });
  });
  return n;
}

/** Quantos efeitos à parte o vínculo juntou num item (para os avisos e os testes). */
export function quantosVinculou(dados) {
  return (dados?.system?.actions ?? []).reduce((n, a) => n + (a?.appliesEffects ?? [])
    .reduce((m, ap) => m + (ap?.escalation ?? []).filter(ehVinculado).length, 0), 0);
}
