/**
 * LIGEIA — O NOME DO EFEITO É O NOME DE ONDE ELE VEIO (pedido de 23/12, 16:47)
 * ===========================================================================
 * Na ficha de quem o recebe, o efeito aplicado leva o nome do item que o
 * aplicou — a magia (a criada na oficina também, com o nome que ela ganhou),
 * a habilidade, o traço, o equipamento, a complicação —, e não o do que ele
 * faz: a Armadura Arcana é "Armadura Arcana", com a Proteção de corte no
 * efeito e as de perfuração e concussão dentro, no degrau 0; quem conjurou
 * "Couraça do Dragão" vê "Couraça do Dragão". O que o efeito faz a ficha já
 * mostra ao lado (o resumo dos modificadores e os degraus); os degraus
 * guardam o nome do que são ("RD 1 perfuração"), sem repetir o do item.
 *
 * Fica outro texto ao lado do nome só onde ele é preciso:
 *   - o que uma regra procura PELO NOME do efeito: o dano contínuo de um tipo
 *     (os Anéis de Imunidade e a Marca da Mácula o recusam pelo nome) e os
 *     cuidados médicos (a Medicina, o Kit de Primeiros Socorros e o Remédio o
 *     tiram pelo nome) — "Esfera Ígnea (dano contínuo de fogo)",
 *     "Golpe Cegante (até cuidados médicos)";
 *   - o efeito que é só texto (o bônus 0 que diz o que acontece): o texto
 *     vai depois do nome — "Sela de Corrida (Maior): a montaria recebe +10m
 *     de Deslocamento";
 *   - a ação de ESCOLHER NA HORA (cada efeito é uma opção da caixa): "Força
 *     Repentina: +1 dado(s) em Força (cena)".
 * Os sustentados de uma ação levam o MESMO nome (a sustentação cobra uma
 * ação por nome): o nome do item, com o texto de todos eles.
 *
 * Fica como está: o veneno ("☠ …", já com o nome do veneno, e a mesa o acha
 * por ele) e o efeito que o próprio item tira pelo nome (o "Indefeso (Magia
 * Invisível)" da metamagia, tirado depois da rolagem).
 *
 * O caminho de volta (desnomear): a Criação de Magias e o Encantamento leem
 * do compêndio o item já com os nomes; o efeito que tem só o nome do item
 * volta a dizer o que faz ("RD 1 corte"), tirado dos dados dele, para as
 * metamagias, as peculiaridades, as propriedades e as descrições — e ganha o
 * nome novo ao gravar.
 *
 * Tudo aqui é puro: sem Foundry (o build, os testes e a mesa o usam).
 */

/** O degrau criado pelo vínculo (vinculos.mjs) — os outros (o veneno, os postos à mão) não se mexem. */
const VINCULO = "vinculo";
const ehVinculado = (d) => d?.fromEscalation === VINCULO && (parseInt(d?.failure, 10) || 0) === 0;

const vazio = (v) => v === undefined || v === null || ["", "0"].includes(String(v).trim());
const numero = (v) => /^[+-]?\d+(\.\d+)?$/.test(String(v ?? "").trim());

/** Sem acento, minúsculo, espaços simples — como o sistema compara nomes. */
export const dobrar = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .trim().toLowerCase().replace(/\s+/g, " ");

/* ------------------------------------------------------------------ */
/*  O que o efeito faz, em palavras (para o caminho de volta)          */
/* ------------------------------------------------------------------ */

export const ROTULO_DANO = Object.freeze({
  acido: "ácido", concussao: "concussão", corte: "corte", energia: "energia", fogo: "fogo", frio: "frio",
  necrotico: "necrótico", perfuracao: "perfuração", psiquico: "psíquico", radiante: "radiante", raio: "raio",
  sonico: "sônico", veneno: "veneno",
});

export const ROTULO_CONDICAO = Object.freeze({
  abalado: "Abalado", agarrado: "Agarrado", atordoado: "Atordoado", caido: "Caído",
  cobertura_parcial: "Cobertura Parcial", cobertura_completa: "Cobertura Completa", cego: "Cego",
  dano_continuo: "Dano Contínuo", dominado: "Dominado", enfeiticado: "Enfeitiçado", enfraquecido: "Enfraquecido",
  exausto: "Exausto", imobilizado: "Imobilizado", inconsciente: "Inconsciente", indefeso: "Indefeso",
  intangivel: "Intangível", invisivel: "Invisível", lento: "Lento", oculto: "Oculto", paralisado: "Paralisado",
  pasmo: "Pasmo", vendo_invisivel: "Vendo Invisível", vendo_oculto: "Vendo Oculto", surdo: "Surdo",
  surpreso: "Surpreso", telecinese: "Telecinese",
});

const ATRIBUTO = {
  forca: "Força", agilidade: "Agilidade", vigor: "Vigor", mente: "Mente", percepcao: "Percepção",
  conjuracao: "Conjuração", esquiva: "Esquiva", bloqueio: "Bloqueio", iniciativa: "Iniciativa",
};
const ALVO = {
  ...ATRIBUTO, all: "todas as rolagens", attack: "ataques", attackMelee: "ataques corpo a corpo",
  attackRanged: "ataques à distância", defense: "Defesa", defenseMelee: "Defesa (corpo a corpo)",
  defenseRanged: "Defesa (à distância)", defenseMagia: "Defesa (magia)",
  esquivaMelee: "Esquiva (corpo a corpo)", esquivaRanged: "Esquiva (à distância)", esquivaMagia: "Esquiva (magia)",
  bloqueioMelee: "Bloqueio (corpo a corpo)", bloqueioRanged: "Bloqueio (à distância)", bloqueioMagia: "Bloqueio (magia)",
  hp: "PV máximo", mp: "PM máximo", heroic: "PH máximo", deslocamento: "Deslocamento",
  percepcao_passiva: "Percepção Passiva",
};
const ACAO = { turno: "turno", standard: "ação padrão", movement: "ação de movimento", simple: "ação simples", reaction: "reação" };
const RECURSO = { hp: "PV", mp: "PM", heroic: "PH", hpTemp: "de sobrevida" };
const VARIAVEL = { ...ATRIBUTO, nivel: "Nível", deslocamento: "Deslocamento", gasto: "o gasto" };

/** "ceil(@nivel/2)" → "metade do Nível"; "@mente" → "Mente"; "2*@nivel" → "2 × Nível". */
export function formulaEmPalavras(f) {
  return String(f ?? "").trim()
    .replace(/(ceil|floor)\(@nivel\s*\/\s*2\)/g, "metade do Nível")
    .replace(/@(\w+)/g, (_, v) => VARIAVEL[v] ?? v)
    .replace(/\s*\*\s*/g, " × ");
}

/** O alvo de um modificador, em palavras. */
export function alvoEmPalavras(t) {
  const s = String(t ?? "");
  if (ALVO[s]) return ALVO[s];
  if (s.startsWith("conjuracao:")) return `Conjuração (${s.slice(11)})`;
  if (s.startsWith("resistir:")) return `resistir a ${ROTULO_CONDICAO[s.slice(9)] ?? s.slice(9)}`;
  if (s === "arma") return "armas";
  if (s.startsWith("arma:")) return s.length > 5 ? `armas (${s.slice(5)})` : "armas";
  if (s.startsWith("item:")) return s.slice(5);
  if (s === "criatura") return "contra criaturas";
  if (s.startsWith("criatura:")) {
    const [, tipo, raca] = s.split(":");
    return `contra ${raca || tipo || "criaturas"}`;
  }
  if (s.startsWith("acao:")) return ACAO[s.slice(5)] ?? s.slice(5);
  return s;
}

const comSinal = (v) => {
  const s = formulaEmPalavras(v);
  return /^[+\-−]/.test(s) ? s : `+${s}`;
};

/** A que se é imune: "dano:fogo" → "dano de fogo"; "condicao:cego" → "Cego"; "efeito:x" → "x". */
function imunidadeEmPalavras(t) {
  const s = String(t ?? "");
  const i = s.indexOf(":");
  const [tipo, chave] = i > 0 ? [s.slice(0, i), s.slice(i + 1)] : ["dano", s];
  if (tipo === "condicao") return ROTULO_CONDICAO[chave] ?? chave;
  if (tipo === "efeito") return chave;
  if (tipo === "item") return `efeitos de ${chave}`;
  return `dano de ${ROTULO_DANO[chave] ?? chave}`;
}

/**
 * Os tipos em que o dano contínuo se diz com o adjetivo ("dano contínuo
 * necrótico") — os mesmos em que a imunidade pelo nome também o procura
 * assim (encantamento.mjs, imunidadeAoContinuo); nos outros, "de fogo".
 */
const ADJETIVO_DO_CONTINUO = { necrotico: "necrótico", psiquico: "psíquico", sonico: "sônico" };

/** O dano contínuo do efeito ("dano contínuo de fogo"), ou "" se ele não tem. */
export function danoContinuoDe(ap) {
  const temTick = !vazio(ap?.tickAmount) || (ap?.fxType === "condition" && ap?.fxTarget === "dano_continuo");
  if (!temTick) return "";
  const tipo = String(ap?.tickType ?? "").trim();
  if (!tipo) return "dano contínuo";
  return ADJETIVO_DO_CONTINUO[tipo] ? `dano contínuo ${ADJETIVO_DO_CONTINUO[tipo]}` : `dano contínuo de ${ROTULO_DANO[tipo] ?? tipo}`;
}

const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * O que um efeito aplicável faz, em poucas palavras, tirado dos dados dele
 * ("RD 1 corte", "1D Força", "+1 Bloqueio", "Lento", "Dano contínuo de fogo").
 */
export function descreverAplicavel(ap) {
  if (!ap || typeof ap !== "object") return "Efeito";
  const t = String(ap.fxTarget ?? "");
  const v = String(ap.fxValue ?? "0").trim() || "0";
  const continuo = danoContinuoDe(ap);
  let s;
  switch (ap.fxType) {
    case "condition":
      s = t === "dano_continuo" ? maiuscula(continuo || "dano contínuo") : (ROTULO_CONDICAO[t] ?? t ?? "Condição");
      break;
    case "bonus": s = numero(v) && Number(v) === 0 && !ap.fxAll ? String(ap.label ?? "") : `${comSinal(v)} ${alvoEmPalavras(t)}`; break;
    case "dice": s = `${formulaEmPalavras(v)}D ${alvoEmPalavras(t)}`; break;
    case "rollDice": s = `${comSinal(v)}D em ${alvoEmPalavras(t)}`; break;
    case "attr":
    case "stat": s = `${comSinal(v)} ${alvoEmPalavras(t)}`; break;
    case "set": s = /^@\w+$/.test(v) ? `${alvoEmPalavras(t)} com ${formulaEmPalavras(v)}` : `${alvoEmPalavras(t)} = ${formulaEmPalavras(v)}`; break;
    case "damage": s = `${comSinal(v)} de dano${t && t !== "all" ? ` (${ROTULO_DANO[t] ?? alvoEmPalavras(t)})` : ""}`; break;
    case "rd": s = `RD ${formulaEmPalavras(v)}${t && t !== "all" ? ` ${ROTULO_DANO[t] ?? t}` : ""}`; break;
    case "vuln": s = `vulnerável a ${t && t !== "all" ? (ROTULO_DANO[t] ?? t) : "todo dano"} (${ap.fxAll ? `${formulaEmPalavras(v)}%` : comSinal(v)})`; break;
    case "reroll1": s = `rerrola os 1${ap.fxAll ? "" : ` (${formulaEmPalavras(v)})`}`; break;
    case "reroll6": s = `rerrola os 6${ap.fxAll ? "" : ` (${formulaEmPalavras(v)})`}`; break;
    case "crit": s = `${comSinal(v)} na margem de crítico`; break;
    case "fumble": s = `${comSinal(v)} na margem de falha`; break;
    case "autocrit": s = `crítico automático em ${alvoEmPalavras(t)}`; break;
    case "immune": s = `imune a ${imunidadeEmPalavras(t)}`; break;
    case "action": s = t === "corrida" ? "corre sem gastar a ação padrão" : `${comSinal(v)} ${alvoEmPalavras(t)}`; break;
    case "areaFilter": s = t === "allies" ? "áreas só nos aliados" : "áreas só nos inimigos"; break;
    case "size": s = t === "shift" ? `${comSinal(v)} categoria(s) de tamanho` : `tamanho ${t}`; break;
    case "granted": s = `concede ${(ap.grants ?? []).map((g) => g?.itemName).filter(Boolean).join(", ") || "itens"}`; break;
    case "adjAlliesSelf": s = `${comSinal(v)} ${alvoEmPalavras(t)} por aliado adjacente`; break;
    case "adjEnemiesSelf": s = `${comSinal(v)} ${alvoEmPalavras(t)} por inimigo adjacente`; break;
    case "adjAlliesFoe": s = `${comSinal(v)} ${alvoEmPalavras(t)} por aliado adjacente ao alvo`; break;
    case "vision": s = t === "keep" ? `enxerga até ${v}m` : `visão (${t})${numero(v) && Number(v) ? ` ${v}m` : ""}`; break;
    case "visionBlock": s = `sem visão (${t})`; break;
    case "light": s = `luz de ${formulaEmPalavras(v)}m`; break;
    case "pushOut": s = "empurra para fora"; break;
    case "emanation": s = `aura de ${formulaEmPalavras(v)}m`; break;
    case "restore": s = `recupera ${formulaEmPalavras(v)} ${RECURSO[t] ?? ACAO[t] ?? t}`; break;
    // A regeneração do sistema (29/12): sem valor — 1 por rodada, não acumula.
    case "regen": s = `regeneração (1 ${RECURSO[t] ?? "PV"} por rodada, não acumula)`; break;
    default: s = String(ap.label ?? "") || String(ap.fxType ?? "Efeito");
  }
  const partes = [String(s ?? "").trim()];
  if (continuo && ap.fxType !== "condition") partes.push(continuo);
  if (!vazio(ap.tickHealAmount)) {
    partes.push(`cura contínua (${formulaEmPalavras(ap.tickHealAmount)} ${RECURSO[ap.tickHealResource] ?? "PV"} por turno)`);
  }
  return maiuscula(partes.filter(Boolean).join(" · ")) || "Efeito";
}

/* ------------------------------------------------------------------ */
/*  O nome                                                             */
/* ------------------------------------------------------------------ */

/** O texto que as regras procuram pelo nome do efeito: o dano contínuo de um tipo e os cuidados médicos. */
export function marcasDoNome(ap, rotulo = ap?.label) {
  const out = [];
  const continuo = danoContinuoDe(ap);
  if (continuo) out.push(continuo);
  if (/cuidados medicos/.test(dobrar(rotulo))) out.push("até cuidados médicos");
  return out;
}

const MARCA_RE = /^(dano contínuo( .+)?|até cuidados médicos)$/;

/** O nome só com as marcas: "Esfera Ígnea (dano contínuo de fogo)". */
function nomeComMarcas(nome, marcas) {
  return marcas.length ? `${nome} (${marcas.join("; ")})` : nome;
}

/** O rótulo é o nome do item, sozinho ou com as marcas (o que nomear deixou)? */
export function ehNomeDoItem(rotulo, nome) {
  // A marca dos efeitos de uma barreira (barreiras.mjs) vem depois do nome: não é parte dele.
  const r = String(rotulo ?? "").trim().replace(/ \(na barreira\)$/, "");
  const n = String(nome ?? "").trim();
  if (!n || !r) return false;
  if (r === n) return true;
  if (!r.startsWith(`${n} (`) || !r.endsWith(")")) return false;
  return r.slice(n.length + 2, -1).split("; ").every((p) => MARCA_RE.test(p));
}

/** O texto começa pelo nome do item (sem acento nem maiúscula, e o nome inteiro)? */
export function comecaPeloNome(texto, nome) {
  const t = dobrar(texto);
  const n = dobrar(nome);
  if (!n || !t.startsWith(n)) return false;
  const depois = t.slice(n.length, n.length + 1);
  return !depois || !/[a-z0-9]/.test(depois);
}

const contemFrase = (todo, parte) => (` ${todo} `).replace(/[^a-z0-9]+/g, " ").includes(` ${parte.replace(/[^a-z0-9]+/g, " ").trim()} `);

/**
 * Tira do texto o prefixo "X: " (ou "✦ X: ") que repete o nome do item — ou
 * o de onde ele veio (a magia de base, o item antes do encantamento): o
 * degrau "Armadura Arcana: RD 1 perfuração" dentro da Armadura Arcana é
 * "RD 1 perfuração".
 */
export function semPrefixoDoNome(texto, nome, prefixos = []) {
  const s = String(texto ?? "").trim();
  const m = s.match(/^(✦\s*)?([^:]{2,}?):\s+(\S.*)$/);
  if (!m) return s;
  // "✦ X: …" é sempre uma propriedade do próprio item (o Encantamento).
  if (m[1]) return m[3].trim();
  const x = dobrar(m[2]);
  // "Pele de Escamas (A): …" também: o nível entre parênteses não muda de onde veio.
  const xSemNivel = x.replace(/\s*\([^()]*\)$/, "");
  const nomes = [nome, ...prefixos].map(dobrar).filter(Boolean);
  if (nomes.includes(x) || nomes.includes(xSemNivel) || (x.length >= 4 && nomes.some((n) => contemFrase(n, x)))) return m[3].trim();
  return s;
}

/** O que a ação tira pelo nome (os removesEffects "label" do item): esses efeitos ficam com o nome que têm. */
function tiradosPeloNome(acoes) {
  const out = [];
  for (const a of acoes ?? []) {
    for (const r of a?.removesEffects ?? []) {
      if ((r?.mode ?? "label") === "label" && r?.enabled !== false && String(r?.value ?? "").trim()) out.push(dobrar(r.value));
    }
  }
  return out;
}

const ehVeneno = (ap) => String(ap?.label ?? "").startsWith("☠");
const sustentado = (ap) => !!ap?.fxSustain && ap.fxSustain !== "none";
/** O efeito que é só texto: o bônus 0 sem nada além do nome (no sistema, ele não muda nada). */
export const soTexto = (ap) => ap?.fxType === "bonus" && numero(ap.fxValue ?? "0") && Number(ap.fxValue ?? 0) === 0 && !ap.fxAll
  && vazio(ap.tickAmount) && vazio(ap.tickHealAmount) && !(ap.grants ?? []).length;

/**
 * Os efeitos aplicáveis das ações com o nome do item (mutação in-place).
 * `prefixos`: outros nomes a tirar da frente dos textos (a magia de base, o
 * item antes do encantamento). @returns {number} quantos rótulos mudaram
 */
export function nomearAcoes(acoes, nome, { prefixos = [] } = {}) {
  const n = String(nome ?? "").trim();
  if (!n || !Array.isArray(acoes)) return 0;
  const tirados = tiradosPeloNome(acoes);
  const fica = (ap) => !ap || typeof ap !== "object" || ehVeneno(ap)
    || tirados.some((v) => dobrar(ap.label).includes(v));
  let mudou = 0;
  for (const a of acoes) {
    const aps = a?.appliesEffects;
    if (!Array.isArray(aps) || !aps.length) continue;
    const escolha = a.applyAllEffects === false;
    // Os sustentados de uma ação: o mesmo nome (a sustentação cobra uma ação
    // por nome) — também numa de escolher na hora: sustentar a magia é uma
    // ação, quantas opções forem marcadas (a caixa as distingue pelo resumo).
    const sustentados = aps.filter((ap) => !fica(ap) && sustentado(ap));
    const juntos = sustentados.length > 1 ? sustentados : [];
    const marcasJuntas = [...new Set(juntos.flatMap((ap) => marcasDoNome(ap)))];
    for (const ap of aps) {
      if (fica(ap)) continue;
      const antes = String(ap.label ?? "");
      for (const d of ap.escalation ?? []) {
        if (ehVinculado(d)) d.label = semPrefixoDoNome(d.label, n, prefixos) || d.label;
      }
      let novo;
      if (juntos.includes(ap)) {
        novo = nomeComMarcas(n, marcasJuntas);
      } else if (escolha || soTexto(ap)) {
        // O texto fica, com o nome na frente (o que já começa por ele fica como está).
        const texto = comecaPeloNome(antes, n) ? antes : semPrefixoDoNome(antes, n, prefixos);
        novo = comecaPeloNome(texto, n) ? texto : (texto && !ehNomeDoItem(texto, n) ? `${n}: ${texto}` : n);
      } else {
        novo = nomeComMarcas(n, marcasDoNome(ap, antes));
      }
      if (novo !== antes) { ap.label = novo; mudou++; }
      delete ap._rotuloDerivado;
    }
  }
  return mudou;
}

/**
 * O caminho de volta: o efeito que tem só o nome do item (com ou sem as
 * marcas) volta a dizer o que faz, tirado dos dados dele — as metamagias, as
 * peculiaridades e as propriedades mexem nele, e as descrições o contam. A
 * marca `_rotuloDerivado` diz que o texto saiu dos dados (o vínculo o refaz,
 * se ele virar degrau depois de mudar). Mutação in-place. @returns {number}
 */
export function desnomearAcoes(acoes, nome) {
  const n = String(nome ?? "").trim();
  if (!n || !Array.isArray(acoes)) return 0;
  let mudou = 0;
  for (const a of acoes) {
    for (const ap of a?.appliesEffects ?? []) {
      if (!ap || typeof ap !== "object" || ehVeneno(ap) || !ehNomeDoItem(ap.label, n)) continue;
      ap.label = rotuloDosDados(ap, ap.label);
      ap._rotuloDerivado = true;
      mudou++;
    }
  }
  return mudou;
}

/** O texto tirado dos dados — com os cuidados médicos, se o rótulo os tinha (é por eles que a Medicina o acha). */
export function rotuloDosDados(ap, rotulo = ap?.label) {
  const base = descreverAplicavel({ ...ap, label: "" }) || "Efeito";
  return /cuidados medicos/.test(dobrar(rotulo)) && !/cuidados medicos/.test(dobrar(base)) ? `${base} (até cuidados médicos)` : base;
}

/** O item inteiro (toObject) com os nomes. Mutação in-place; devolve os dados. */
export function nomearItem(dados, opcoes = {}) {
  if (Array.isArray(dados?.system?.actions)) nomearAcoes(dados.system.actions, dados.name, opcoes);
  return dados;
}

/** O item inteiro de volta (o que tem só o nome volta a dizer o que faz). Mutação in-place; devolve os dados. */
export function desnomearItem(dados) {
  if (Array.isArray(dados?.system?.actions)) desnomearAcoes(dados.system.actions, dados.name);
  return dados;
}

/**
 * O item mudou de nome: os efeitos que começavam pelo nome velho passam a
 * começar pelo novo ("Velho", "Velho (marcas)", "Velho: texto", "Velho —
 * texto"). Os que a pessoa renomeou à mão ficam. Mutação in-place.
 * @returns {number}
 */
export function renomearEfeitos(acoes, velho, novo) {
  const v = String(velho ?? "").trim();
  const n = String(novo ?? "").trim();
  if (!v || !n || v === n || !Array.isArray(acoes)) return 0;
  let mudou = 0;
  for (const a of acoes) {
    for (const ap of a?.appliesEffects ?? []) {
      if (!ap || typeof ap !== "object" || ehVeneno(ap)) continue;
      const r = String(ap.label ?? "");
      // O nome inteiro na frente, e depois dele o fim, "(", ":" ou "—": "Pele"
      // não pega "Pele de Escamas" (o nome de outra coisa).
      const resto = r.slice(v.length);
      if (!r.startsWith(v) || (resto && !/^\s*[(:—–·-]/.test(resto))) continue;
      ap.label = n + r.slice(v.length);
      mudou++;
    }
  }
  return mudou;
}
