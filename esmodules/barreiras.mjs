/**
 * LIGEIA — BARREIRAS NO MAPA (Livro do Jogador)
 * ===========================================================================
 * Sistema de 20/12: a ação marcada "esta ação é uma barreira" deixa uma área
 * ENTRE o golpe e quem está dentro dela (helpers/area-barrier.mjs do
 * sistema). Quem ataca alguém lá dentro, de fora, precisa vencer com a mesma
 * rolagem primeiro a rolagem congelada da área (a da conjuração) e depois a
 * defesa do alvo. Quem ela protege são as caixas da barreira (todos, só
 * aliados, só inimigos) — separadas do filtro de alvos da área: a Barreira
 * Arcana atinge os INIMIGOS (rola contra a Mente deles e os empurra para fora
 * pelo movimento da ação) e protege os ALIADOS (você conta como seu próprio
 * aliado). Uma ação só, uma área só.
 *
 * Este arquivo cuida do que o sistema não faz sozinho:
 *
 * 1. O VISUAL. Enquanto a barreira estiver de pé, uma cúpula (a Antilife
 *    Shell do JB2A) do TAMANHO DA ÁREA — o raio que ela tem de verdade no
 *    mapa —, presa ao token quando a área o acompanha (a aura). Cada tela
 *    toca a sua (localmente) e a refaz ao abrir a cena; some quando a área
 *    some. É a ÚNICA animação da barreira: a animação automática da ação é a
 *    própria cúpula — o Automated Animations não toca nada ao conjurar
 *    (visuais-de-area.mjs o interrompe) —, então ●/○ e a caixa "Sem
 *    animação" na ficha da magia desligam a cúpula, uma animação puxada do
 *    item toca no lugar dela, e a configuração "Cúpula das barreiras no
 *    mapa" desliga todas no mundo.
 *
 * 2. "METAMAGIAS QUE AFETAREM VOCÊ TAMBÉM AFETAM SEUS ALIADOS DENTRO DA
 *    BARREIRA" (o livro). A Criação de Magias põe essas metamagias numa ação
 *    "↳ … (você e os aliados na barreira)" que NÃO vai em cadeia: o sistema
 *    roda a cadeia de uma área a cada disparo dela (cada inimigo que entra,
 *    cada começo de turno), e cada disparo repetiria a metamagia nos aliados.
 *    Ela vem junto com a barreira, quando a barreira recebe a rolagem
 *    congelada (ao ser conjurada). Na ficha, essas ações não ganham botão.
 *
 *    EM QUEM, NA BARREIRA (pedido de 29/12, 13:40): cada metamagia escolhe —
 *    nos INIMIGOS dentro dela (em cadeia da barreira, a cada vez que ela os
 *    atinge), nos ALIADOS dentro dela, SÓ EM VOCÊ, ou EM VOCÊ E NOS ALIADOS
 *    (o livro). As três últimas viram uma ÁREA GÊMEA da barreira: o mesmo
 *    círculo, preso ao mesmo token, com a mesma duração — uma emanação do
 *    sistema que dispara a metamagia em quem ENTRA nela ou COMEÇA O TURNO
 *    dentro dela (aliados; você, se for o caso; "só em você": um círculo
 *    pequeno, no seu centro). Ela nasce aqui, quando a barreira é conjurada,
 *    já valendo para quem está dentro, e some quando a barreira some. A cura
 *    e a sobrevida valem a cada vez (ao entrar e a cada começo de turno); o
 *    que dura (Proteção, bônus, condições) vale ao entrar, e RENOVA em vez de
 *    acumular (os efeitos da barreira levam a marca "(na barreira)": de dois
 *    iguais na mesma ficha, fica o mais novo). O que pede clique (o
 *    teleporte da Planar, a forma da Metamórfica) e o que só tira (a
 *    Restauradora) vale uma vez, ao conjurar, em quem está dentro.
 *
 * 3. A COR DA CÚPULA: a da palavra de cada metamagia da magia (a Flamejante,
 *    de ignis, deixa a cúpula cor de fogo; a Curativa, de vitae, verde). Com
 *    duas cores, uma segunda cúpula, por dentro.
 *
 * Quem mexe nos documentos é o Mestre ativo (ou, sem Mestre na mesa, quem
 * fez a mudança). As áreas moram onde o sistema as põe (Region no V14,
 * MeasuredTemplate no V13): ler passa pelo helpers/areas.mjs do sistema. As
 * funções exportadas não dependem do Foundry (testes em Node).
 */

import { padraoAtivo, existeNoSequencer } from "./animacoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const ESCOPO = "ligeia-rpg";

/** A configuração que liga a cúpula no mundo todo. */
export const CONFIG_VISUAL = "visualDasBarreiras";

/**
 * A cúpula, em ordem: as chaves do Automated Animations (que registra o JB2A
 * no Sequencer), depois os caminhos do próprio JB2A. A primeira que existir
 * na mesa é a usada. A Antilife Shell é a mesma no JB2A gratuito e no Patreon.
 */
export const CUPULA = {
  nome: "Cúpula da barreira",
  caminhos: [
    "autoanimations.static.spell.antilifeshell.01.blue",
    "jb2a.antilife_shell.blue",
    "autoanimations.static.shieldspell.loop.01.blue",
    "jb2a.shield.01.loop.blue",
    "autoanimations.static.marker.bubble.01.blue",
    "jb2a.bubble.001.blue",
  ],
  opacidade: 0.75,
};

/* ------------------------------------------------------------------ */
/*  As ações                                                           */
/* ------------------------------------------------------------------ */

/** As formas de área (as que põem uma área no mapa). */
export const MODOS_DE_AREA = ["area", "aura", "cone", "line", "lineCustom"];

/** A ação é uma barreira de verdade (área que fica, com a rolagem que vira a barreira)? */
export const ehAcaoDeBarreira = (a) => !!a?.isBarrier && !!a.persistArea && !!a.canRoll && MODOS_DE_AREA.includes(a.targetMode);

/** O rótulo das metamagias "em você" que valem também nos aliados da barreira. */
export const NOS_ALIADOS_DA_BARREIRA = "(você e os aliados na barreira)";

/**
 * EM QUEM, NA BARREIRA (pedido de 29/12, 13:40): o valor de escolha.quem e o
 * que a janela mostra. "voce" é o do livro (você E os aliados lá dentro) —
 * o mesmo valor de antes, para as receitas guardadas continuarem iguais.
 */
export const RECEBE_NA_BARREIRA = {
  alvo: "Nos inimigos dentro da barreira (a cada vez que ela os atinge)",
  aliados: "Nos aliados dentro da barreira",
  soVoce: "Só em você",
  voce: "Em você e nos aliados dentro da barreira",
};
/** A marca, no rótulo, de cada ação que vem junto com a barreira. */
export const MARCAS_DA_BARREIRA = {
  voce: NOS_ALIADOS_DA_BARREIRA,
  aliados: "(os aliados na barreira)",
  soVoce: "(só você, na barreira)",
};
/** Nos EFEITOS da barreira: dois iguais na mesma ficha não acumulam — fica o mais novo. */
export const MARCA_DO_EFEITO = "(na barreira)";
/**
 * "Só em você": a área gêmea pequena, no seu centro (0,5m — só o seu token
 * está dentro; o de uma casa ao lado, não). Não menor: num grid hexagonal o
 * centro que a aura segue e o que o começo do turno confere podem não ser o
 * mesmo ponto.
 */
export const RAIO_SO_VOCE = 0.5;

/** Esta ação vem junto com a barreira (a metamagia nos aliados, em você, ou nos dois)? */
export const vemComABarreira = (a) => typeof a?.label === "string" && Object.values(MARCAS_DA_BARREIRA).some((m) => a.label.includes(m));

/** Para quem vai o que vem junto (pela marca no rótulo): "voce" (você e os aliados), "aliados" ou "soVoce". */
export function recebeDaAcao(a) {
  const r = String(a?.label ?? "");
  if (r.includes(MARCAS_DA_BARREIRA.soVoce)) return "soVoce";
  if (r.includes(MARCAS_DA_BARREIRA.voce)) return "voce";
  if (r.includes(MARCAS_DA_BARREIRA.aliados)) return "aliados";
  return null;
}

/** A ação que vem junto vira uma ÁREA GÊMEA da barreira (uma emanação; não roda só uma vez)? */
export const ehGemeaDaBarreira = (a) => vemComABarreira(a) && a?.targetMode === "aura" && !!a?.persistArea;

/** O rótulo de um efeito da barreira, com a marca (uma vez só). */
export const comMarcaDaBarreira = (rotulo) => {
  const r = String(rotulo ?? "").trim() || "Efeito";
  return r.endsWith(MARCA_DO_EFEITO) ? r : `${r} ${MARCA_DO_EFEITO}`;
};

/**
 * A COR DA CÚPULA por palavra (o matiz, em graus, na roda de cores; a cúpula
 * do JB2A é azul, ~210°). As palavras de forma (majesto, pluribus,
 * saeculorum) e a da própria barreira (forjuri) não mudam a cor.
 */
export const MATIZ_DA_CUPULA = 210;
export const TOM_DA_PALAVRA = {
  ignis: { matiz: 25, nome: "fogo" },
  glacios: { matiz: 190, nome: "gelo" },
  fulgur: { matiz: 55, nome: "raio" },
  acida: { matiz: 80, nome: "ácido" },
  noxia: { matiz: 110, nome: "veneno" },
  vitae: { matiz: 130, nome: "vida" },
  devena: { matiz: 95, nome: "natureza" },
  energio: { matiz: 255, nome: "energia" },
  mortis: { matiz: 285, nome: "morte" },
  tenebrae: { matiz: 265, nome: "trevas", brilho: 0.6 },
  lumo: { matiz: 48, nome: "luz", brilho: 1.3 },
  sankta: { matiz: 45, nome: "sagrado", brilho: 1.2 },
  carmo: { matiz: 320, nome: "mente" },
  traumato: { matiz: 330, nome: "psíquico" },
  sorcdiron: { matiz: 300, nome: "aprimoramento" },
  krucigon: { matiz: 275, nome: "planar" },
  iluzio: { matiz: 290, nome: "ilusão" },
  menso: { matiz: 175, nome: "telecinese" },
  sonigu: { matiz: 160, nome: "som" },
  sangon: { matiz: 0, nome: "sangue" },
  kreo: { matiz: 200, nome: "criação", brilho: 1.2 },
  inanis: { matiz: 235, nome: "vazio", brilho: 0.7 },
  exitium: { matiz: 350, nome: "ruína" },
  augurado: { matiz: 240, nome: "augúrio" },
};

/** As cores da cúpula para as palavras das metamagias (na ordem, sem repetir, até duas). */
export function tonsDaCupula(palavras = []) {
  const vistos = new Set();
  const tons = [];
  for (const p of palavras) {
    const t = TOM_DA_PALAVRA[p];
    if (!t || vistos.has(t.matiz)) continue;
    vistos.add(t.matiz);
    tons.push({ palavra: p, ...t });
    if (tons.length === 2) break;
  }
  return tons;
}

/** Quanto girar a cor da cúpula (graus, de −180 a 180) para chegar ao matiz. */
export function giroDoMatiz(matiz) {
  const d = (((Number(matiz) - MATIZ_DA_CUPULA) % 360) + 360) % 360;
  return d > 180 ? d - 360 : d;
}

/**
 * O mesmo efeito, de novo: o mesmo rótulo (todos os de uma magia levam o
 * nome dela), a mesma origem e o mesmo conteúdo (a condição, os
 * modificadores, o contínuo) — dois efeitos diferentes da mesma magia não
 * se confundem.
 */
const chaveDoEfeito = (ae) => JSON.stringify([ae?.label ?? "", ae?.source ?? "", ae?.conditionId ?? "", ae?.effects ?? [],
  ae?.tickDamage ?? null, ae?.tickHeal ?? null]);

/**
 * Os efeitos da barreira que se repetem numa ficha (a marca "(na barreira)"
 * e o mesmo efeito): fica o mais novo. Devolve a lista sem os repetidos, ou
 * null se não havia nada a tirar.
 */
export function efeitosRenovados(lista = []) {
  const daBarreira = (ae) => String(ae?.label ?? "").endsWith(MARCA_DO_EFEITO);
  const novo = new Map();
  for (const ae of lista) {
    if (!daBarreira(ae)) continue;
    const chave = chaveDoEfeito(ae);
    const atual = novo.get(chave);
    if (!atual || (Number(ae.appliedAt) || 0) >= (Number(atual.appliedAt) || 0)) novo.set(chave, ae);
  }
  let tirou = false;
  const fica = lista.filter((ae) => {
    if (!daBarreira(ae)) return true;
    const sim = novo.get(chaveDoEfeito(ae)) === ae;
    if (!sim) tirou = true;
    return sim;
  });
  return tirou ? fica : null;
}

/** Os índices das ações que vêm junto com a barreira de índice `indice` (as do mesmo item). */
export function acompanhantesDaBarreira(item, indice) {
  const acoes = item?.system?.actions ?? [];
  if (!ehAcaoDeBarreira(acoes[indice])) return [];
  return acoes.flatMap((a, k) => (k !== indice && vemComABarreira(a) ? [k] : []));
}

/** "@nivel" × k, "3*@nivel" × k, número × k; o resto, k*(…). */
function vezes(f, k) {
  const s = String(f ?? "").trim();
  if (k === 1) return s;
  let m;
  if (s === "@nivel") return `${k}*@nivel`;
  if ((m = s.match(/^(\d+)\*@nivel$/))) return `${k * Number(m[1])}*@nivel`;
  if (/^\d+(\.\d+)?$/.test(s)) return String(k * Number(s));
  return `${k}*(${s})`;
}

/**
 * A distância do EMPURRAR PARA FORA dobrada (n vezes) pela Magia Dimensional:
 * o alvo sai da área e para `margem` metros além da borda — de quem está no
 * centro, a distância é o raio mais a margem. Dobrar (n = 1) leva-o ao dobro
 * dessa distância; a margem nova é o que passa da borda:
 * (n + 1) × (raio + margem) − raio. O Empurrão Cinético (5m, margem 0) passa
 * a jogar até 10m de você; com @nivel de raio, a margem vira "@nivel".
 */
export function margemDoEmpurrao(raio, margem = "0", n = 1) {
  const r = String(raio ?? "").trim() || "0";
  const m = String(margem ?? "").trim() || "0";
  if (!(n > 0)) return m;
  const num = (x) => /^\d+(\.\d+)?$/.test(x);
  if (num(r) && num(m)) return String(Math.round(((n + 1) * (Number(r) + Number(m)) - Number(r)) * 100) / 100);
  const parteRaio = vezes(r, n);
  if (m === "0") return parteRaio;
  return `${parteRaio}+${num(m) ? String((n + 1) * Number(m)) : `${n + 1}*(${m})`}`;
}

/* ------------------------------------------------------------------ */
/*  Leitura das áreas                                                  */
/* ------------------------------------------------------------------ */

/** A flag do sistema numa área (documento vivo ou dados). */
export function ligDe(area) {
  if (!area) return null;
  try {
    const f = area.getFlag?.(ESCOPO);
    if (f) return f;
  } catch (e) { /* escopo não registrado: lê direto */ }
  return area.flags?.[ESCOPO] ?? null;
}

/** A emanação gravada numa área (ou null). */
export const emanacaoDe = (area) => ligDe(area)?.emanation ?? null;

/** Esta área é uma barreira? */
export const ehBarreira = (area) => !!emanacaoDe(area)?.isBarrier;

/** A marca deste módulo numa área. */
const marcaDe = (area) => area?.flags?.[MODULE_ID] ?? {};

/**
 * O item e a ação de uma área (pela emanação): { item, acao, indice } ou
 * null. Se o rótulo gravado não é o da ação daquele índice (o item mudou
 * depois), vale a ação com o rótulo; sem ela, nenhuma.
 */
export async function acaoDaArea(area, buscar = globalThis.fromUuid) {
  const ema = emanacaoDe(area);
  if (!ema?.itemUuid || typeof buscar !== "function") return null;
  let item = null;
  try { item = await buscar(ema.itemUuid); } catch (e) { return null; }
  const acoes = item?.system?.actions ?? [];
  let indice = Number(ema.actionIndex);
  if (ema.actionLabel && acoes[indice]?.label !== ema.actionLabel) indice = acoes.findIndex((a) => a?.label === ema.actionLabel);
  const acao = acoes[indice];
  return acao ? { item, acao, indice } : null;
}

/* ------------------------------------------------------------------ */
/*  Quem age                                                           */
/* ------------------------------------------------------------------ */

/**
 * Este cliente é o que mexe nos documentos? O Mestre ativo (ele pode tudo);
 * sem Mestre na mesa, quem fez a mudança.
 */
export function souQuemAge(userId, g = globalThis) {
  const game = g.game;
  if (!game?.user) return false;
  const ativo = game.users?.activeGM;
  if (ativo) return ativo.id === game.user.id;
  const mestres = (game.users?.filter?.((u) => u.isGM && u.active) ?? []);
  if (mestres.length) return game.user.isGM && mestres[0]?.id === game.user.id;
  return userId === game.user.id;
}

/* ------------------------------------------------------------------ */
/*  As funções do sistema                                              */
/* ------------------------------------------------------------------ */

const rota = (caminho) => (globalThis.foundry?.utils?.getRoute ? globalThis.foundry.utils.getRoute(caminho) : `/${caminho}`);
let importador = (caminho) => import(rota(`systems/ligeia-rpg/module/${caminho}`));

/** Troca o importador das funções do sistema (os testes). */
export function trocarImportador(fn) { importador = fn; }

/** Um módulo do sistema (helpers/areas.mjs...), ou null. */
export async function doSistema(caminho) {
  try { return await importador(caminho); } catch (e) { return null; }
}
const areasDoSistema = () => doSistema("helpers/areas.mjs");

/** As áreas da cena (pelo sistema; sem ele, as coleções diretas). */
async function areasDaCena(cena) {
  const sis = await areasDoSistema();
  if (typeof sis?.areasDaCena === "function") return sis.areasDaCena(cena);
  const col = cena?.regions?.size ? cena.regions : cena?.templates;
  return col ? Array.from(col) : [];
}

/**
 * A geometria de uma área no formato do template ({ t, x, y, distance,
 * direction, angle, width }, em metros e graus), pelo sistema; sem ele, o
 * próprio documento (V13) ou a flag `geo` (V14).
 */
export function geometria(area, sis = null) {
  if (typeof sis?.geometriaDe === "function") {
    const g = sis.geometriaDe(area);
    if (g) return g;
  }
  const de = (o) => ({ t: o.t || "circle", x: Number(o.x) || 0, y: Number(o.y) || 0, distance: Number(o.distance) || 0,
    direction: Number(o.direction) || 0, angle: Number(o.angle) || 0, width: Number(o.width) || 0 });
  if (Number.isFinite(Number(area?.distance))) return de(area);
  const geo = ligDe(area)?.geo;
  return geo ? de(geo) : null;
}

/* ------------------------------------------------------------------ */
/*  2. As metamagias em você e nos aliados da barreira                 */
/* ------------------------------------------------------------------ */

/**
 * A ÁREA GÊMEA da barreira para uma ação que vem junto (pedido de 29/12,
 * 13:40): o mesmo círculo (o raio de verdade, com a Ampliada e tudo), preso
 * ao mesmo token, com a mesma duração e a mesma marca de área mágica — mas
 * disparando ESTA ação, no filtro dela (aliados; você, se for o caso), em
 * quem entra ou começa o turno lá dentro. "Só em você": um círculo pequeno,
 * no seu centro. Os dados no formato de template; o sistema (criarAreas)
 * traduz para Region no V14.
 * @returns {object|null} os dados da área, ou null (a barreira sem geometria)
 */
export function dadosDaGemea(area, acao, indice, { sis = null, userId = null } = {}) {
  const geo = geometria(area, sis);
  if (!geo || !(geo.distance > 0)) return null;
  const recebe = recebeDaAcao(acao);
  const raio = recebe === "soVoce" ? RAIO_SO_VOCE : geo.distance;
  const lig = ligDe(area) ?? {};
  const emanation = {
    ...(lig.emanation ?? {}),
    actionLabel: acao.label, actionIndex: indice,
    affectsSelf: !!acao.persistAffectsSelf, rerollAttack: false,
    isBarrier: false, barrierAll: false, barrierAllies: false, barrierEnemies: false,
    trigger: acao.persistTrigger || "both", sustain: "", radius: raio, attackTotal: null,
  };
  const doSistema = { transient: false, emanation };
  if (lig.follow) doSistema.follow = lig.follow;
  if (lig.areaMagica) doSistema.areaMagica = true;
  return {
    t: "circle", user: userId, distance: raio, direction: 0, x: geo.x, y: geo.y,
    fillColor: area.fillColor ?? area.color ?? "#5ab0ff",
    // Escondida (o V13 lê aqui; no V14, a region fica só na camada das regions):
    // quem a mostra é a cúpula da barreira, na cor da metamagia.
    hidden: true,
    flags: { [ESCOPO]: doSistema, [MODULE_ID]: { daBarreira: area.id, recebe } },
  };
}

/** A region (V14) da área gêmea só aparece na camada das regions: no mapa, só a barreira. */
export const VISIBILIDADE_DA_GEMEA = () => globalThis.CONST?.REGION_VISIBILITY?.LAYER ?? 0;

/**
 * Põe a área gêmea na cena: no V14, a Region já escondida (só na camada das
 * regions — como as armadilhas escondidas, armadilhas-mapa.mjs); no V13, o
 * template escondido. Pelo sistema (helpers/areas.mjs). @returns {Promise<string|null>} o id
 */
async function criarGemea(cena, dados, sis) {
  if (typeof sis?.usaRegions === "function" && sis.usaRegions(cena) && typeof sis.dadosDeRegion === "function"
      && typeof cena?.createEmbeddedDocuments === "function") {
    const region = sis.dadosDeRegion(dados, cena);
    region.visibility = VISIBILIDADE_DA_GEMEA();
    const criadas = await cena.createEmbeddedDocuments("Region", [region]);
    return (Array.isArray(criadas) ? criadas[0] : criadas)?.id ?? null;
  }
  if (typeof sis?.criarAreas !== "function") return null;
  return (await sis.criarAreas(cena, [dados], { semRele: true }))?.[0]?.id ?? null;
}

/** As barreiras cujas metamagias estão entrando agora (nesta tela). */
const RODANDO = new WeakSet();

/**
 * A barreira recebeu a rolagem congelada (foi conjurada): as ações que vêm
 * junto com ela entram agora — UMA vez. As que viram ÁREA GÊMEA (a cura, a
 * sobrevida, os bônus...) nascem aqui e já valem para quem está dentro; daí
 * em diante o sistema as dispara em quem entra ou começa o turno nelas. As
 * outras (as de antes; o teleporte, a forma, o que só tira) rodam uma vez em
 * quem está dentro. Em quem: pela marca do rótulo (você e os aliados, só os
 * aliados, só você). A marca na área impede repetir (a rolagem de novo,
 * outra tela).
 * @returns {Promise<number>} quantas ações rodaram
 */
export async function rodarAcompanhantes(area, { buscar = globalThis.fromUuid, g = globalThis } = {}) {
  const ema = emanacaoDe(area);
  if (!ema?.isBarrier || ema.attackTotal == null || marcaDe(area).acompanhantes) return 0;
  // Duas atualizações seguidas da mesma barreira (a marca ainda não voltou): uma vez só.
  if (RODANDO.has(area)) return 0;
  RODANDO.add(area);
  const origem = await acaoDaArea(area, buscar);
  if (!origem) return 0;
  const indices = acompanhantesDaBarreira(origem.item, origem.indice);
  if (!indices.length) return 0;
  const dice = await doSistema("helpers/dice.mjs");
  if (typeof dice?.rollItemAction !== "function") return 0;
  const ator = origem.item?.actor ?? origem.item?.parent ?? null;
  if (!ator) return 0;
  try { await area.update?.({ [`flags.${MODULE_ID}.acompanhantes`]: true }); } catch (e) { return 0; }
  const sis = await areasDoSistema();
  const geo = geometria(area, sis);
  const dentro = (tk) => {
    const c = typeof sis?.centroDeToken === "function" ? sis.centroDeToken(tk) : tk?.center;
    return !!c && (typeof sis?.pontoNaGeometria === "function" ? sis.pontoNaGeometria(geo, c) : true);
  };
  const aliado = (alvo) => (typeof dice.passesAreaFilter === "function" ? dice.passesAreaFilter(ator, alvo, "allies") : alvo === ator);
  // Os tokens da cena DA ÁREA (o Mestre pode estar olhando outra cena); sem ela, os da tela.
  const cena = area.parent ?? g.canvas?.scene;
  const tokens = cena?.tokens ? Array.from(cena.tokens) : (g.canvas?.tokens?.placeables ?? []);
  const naBarreira = [...new Set(tokens.filter((tk) => tk?.actor && dentro(tk)).map((tk) => tk.actor))];
  const aliadosDentro = naBarreira.filter((a) => a !== ator && aliado(a));
  const quemRecebe = (recebe) => (recebe === "soVoce" ? [ator] : recebe === "aliados" ? aliadosDentro
    : [...(naBarreira.includes(ator) || aliado(ator) ? [ator] : []), ...aliadosDentro]);
  const hidden = ator.system?.rollHidden ?? false;
  let n = 0;
  for (const k of indices) {
    const acao = origem.item.system.actions[k];
    const recebe = recebeDaAcao(acao) ?? "voce";
    try {
      // A área gêmea (numa barreira que acompanha você, ou nos aliados de qualquer uma).
      let areaId = null;
      const gemea = ehGemeaDaBarreira(acao) && (recebe !== "soVoce" || !!ligDe(area)?.follow);
      if (gemea) {
        const dados = dadosDaGemea(area, acao, k, { sis, userId: g.game?.user?.id ?? null });
        if (dados) areaId = await criarGemea(cena, dados, sis);
      }
      // Agora, em quem já está dentro — um disparo da área, como os de
      // depois: sem a caixa de rolagem (quem roda é o Mestre), sem cobrar.
      const alvos = quemRecebe(recebe);
      if (alvos.length) {
        // (Uma cópia da ação: o índice vai junto, para o sistema a reconhecer no item.)
        await dice.rollItemAction({ actor: ator, item: origem.item, action: { ...acao, autoTrigger: true, _actionIndex: k }, overrideTargets: alvos, hidden,
          ...(areaId ? { areaId } : {}) });
      }
      if (areaId || alvos.length) n++;
    } catch (e) {
      console.warn(`${MODULE_ID} | a metamagia que vem junto com a barreira falhou:`, e);
    }
  }
  return n;
}

/** A barreira saiu do mapa: as áreas gêmeas dela também. @returns {Promise<number>} quantas saíram */
export async function apagarGemeas(barreira, { sis = null } = {}) {
  const cena = barreira?.parent;
  if (!cena || !barreira?.id) return 0;
  const helpers = sis ?? await areasDoSistema();
  const lista = typeof helpers?.areasDaCena === "function" ? helpers.areasDaCena(cena) : await areasDaCena(cena);
  const ids = (lista ?? []).filter((a) => marcaDe(a).daBarreira === barreira.id).map((a) => a.id);
  if (!ids.length) return 0;
  try {
    if (typeof helpers?.apagarAreas === "function") await helpers.apagarAreas(cena, ids);
    else await cena.deleteEmbeddedDocuments?.(cena.regions?.size ? "Region" : "MeasuredTemplate", ids);
  } catch (e) {
    console.warn(`${MODULE_ID} | as áreas que vinham com a barreira não saíram:`, e);
    return 0;
  }
  return ids.length;
}

/** Os efeitos da barreira repetidos numa ficha: fica o mais novo (o Mestre ativo cuida). */
export async function renovarEfeitosDaBarreira(ator, mudancas, userId, g = globalThis) {
  if (!mudancas?.system || !("appliedEffects" in mudancas.system)) return false;
  if (!souQuemAge(userId, g)) return false;
  const fica = efeitosRenovados(ator?.system?.appliedEffects ?? []);
  if (!fica) return false;
  try { await ator.update({ "system.appliedEffects": fica }); return true; }
  catch (e) { console.warn(`${MODULE_ID} | não foi possível renovar o efeito da barreira:`, e); return false; }
}

/* ------------------------------------------------------------------ */
/*  1. O visual                                                        */
/* ------------------------------------------------------------------ */

/** A configuração "Cúpula das barreiras no mapa" está ligada? */
function visualLigado(g = globalThis) {
  try { return g.game.settings.get(MODULE_ID, CONFIG_VISUAL) !== false; }
  catch (e) { return true; } // configuração ainda não registrada
}

/** O nome do visual de uma área (para encerrá-lo depois). */
export const nomeDoVisual = (id) => `ligeia-ldj-barreira-${id}`;

/**
 * O que tocar numa barreira: o arquivo, o tamanho (o diâmetro da área, em
 * casas do grid), onde (o token que ela acompanha, ou o centro) — ou null
 * (não é barreira, círculo sem raio, sem a cúpula na mesa).
 *
 * @param {object} area
 * @param {object} ctx  { db, gridDistance, sis }
 */
export function visualDaBarreira(area, { db = globalThis.Sequencer?.Database, gridDistance = 1, sis = null } = {}) {
  if (!ehBarreira(area)) return null;
  const g = geometria(area, sis);
  if (!g || !(g.distance > 0)) return null;
  // A cúpula é redonda: só o círculo (a aura, a área redonda) ganha o visual.
  if (g.t && g.t !== "circle") return null;
  const arquivo = CUPULA.caminhos.find((c) => { try { return existeNoSequencer(c, db); } catch (e) { return false; } });
  if (!arquivo) return null;
  const casas = (2 * g.distance) / (Number(gridDistance) || 1);
  return { arquivo, casas, x: g.x, y: g.y, token: ligDe(area)?.follow || null, opacidade: CUPULA.opacidade };
}

/** O visual desta área já está tocando nesta tela? */
function tocando(nome, g = globalThis) {
  try { return (g.Sequencer?.EffectManager?.getEffects?.({ name: nome }) ?? []).length > 0; }
  catch (e) { return false; }
}

/**
 * Toca a cúpula de uma barreira nesta tela (localmente), se a ação que a
 * ergue tem a animação ligada e a configuração deixa.
 * @returns {Promise<boolean>} tocou?
 */
export async function tocarVisual(area, { g = globalThis, buscar = g.fromUuid } = {}) {
  if (!ehBarreira(area) || !visualLigado(g)) return false;
  if (typeof g.Sequence !== "function" || !g.Sequencer?.Database) return false;
  const cena = area.parent ?? g.canvas?.scene;
  if (!cena || (g.canvas?.scene?.id && cena.id && cena.id !== g.canvas.scene.id)) return false;
  const nome = nomeDoVisual(area.id);
  if (tocando(nome, g)) return false;
  // A animação PADRÃO da ação da barreira é a cúpula: ●/○ e a caixa "Sem
  // animação" a desligam, e uma animação puxada do item toca no lugar dela.
  const origem = await acaoDaArea(area, buscar);
  if (!origem || !padraoAtivo(origem.acao)) return false;
  const sis = await areasDoSistema();
  const v = visualDaBarreira(area, { db: g.Sequencer.Database, gridDistance: g.canvas?.grid?.distance ?? cena?.grid?.distance, sis });
  if (!v) return false;
  // A COR: a das palavras das metamagias da magia (a Criação de Magias grava).
  const tons = origem.item?.flags?.[MODULE_ID]?.barreira?.tons ?? [];
  try {
    const seq = new g.Sequence();
    const token = v.token ? g.canvas?.tokens?.get?.(v.token) : null;
    const camada = (tom, { escala = 1, opacidade = v.opacidade, nomeDaCamada = nome } = {}) => {
      const fx = seq.effect().file(v.arquivo);
      if (token) fx.attachTo(token, { bindVisibility: false });
      else fx.atLocation({ x: v.x, y: v.y });
      fx.size(v.casas * escala, { gridUnits: true })
        .opacity(opacidade)
        .fadeIn(600).fadeOut(600)
        .persist()
        .name(nomeDaCamada)
        .locally();
      if (tom && typeof fx.filter === "function") {
        fx.filter("ColorMatrix", { hue: giroDoMatiz(tom.matiz), ...(tom.brilho ? { brightness: tom.brilho } : {}) });
      }
      if (typeof fx.scaleIn === "function") fx.scaleIn(0.15, 700, { ease: "easeOutCubic" });
      return fx;
    };
    camada(tons[0] ?? null);
    // A segunda cor: outra cúpula, por dentro.
    if (tons[1]) camada(tons[1], { escala: 0.86, opacidade: Math.round(v.opacidade * 0.7 * 100) / 100, nomeDaCamada: `${nome}-2` });
    seq.play()?.catch?.((e) => console.warn(`${MODULE_ID} | a cúpula da barreira falhou:`, e));
    return true;
  } catch (e) {
    console.warn(`${MODULE_ID} | não foi possível tocar a cúpula da barreira:`, e);
    return false;
  }
}

/** Encerra a cúpula de uma área nesta tela (e a de dentro, da segunda cor). */
export function encerrarVisual(id, g = globalThis) {
  for (const nome of [nomeDoVisual(id), `${nomeDoVisual(id)}-2`]) {
    try { g.Sequencer?.EffectManager?.endEffects?.({ name: nome }); }
    catch (e) { /* sem Sequencer: nada a encerrar */ }
  }
}

/** Ao abrir a cena (ou recarregar a tela): as cúpulas das barreiras que estão de pé. */
export async function sincronizarVisuais(cena = globalThis.canvas?.scene, g = globalThis) {
  if (!cena) return 0;
  let n = 0;
  for (const area of await areasDaCena(cena)) {
    if (ehBarreira(area) && await tocarVisual(area, { g })) n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  3. A ficha: o que vem junto com a barreira não ganha botão         */
/* ------------------------------------------------------------------ */

/**
 * Tira da ficha do personagem o botão das ações que vêm junto com a barreira
 * (🎲 "↳ … (você e os aliados na barreira)"): elas rodam sozinhas quando a
 * barreira é conjurada. O sistema esconde o que vem em cadeia; elas não vêm
 * (ver o cabeçalho), então quem esconde é aqui.
 * @returns {number} quantos botões saíram
 */
export function esconderAcompanhantes(app, html) {
  const El = globalThis.HTMLElement;
  const el = El && app?.element instanceof El ? app.element : (html?.[0] ?? html ?? app?.element);
  const actor = app?.document ?? app?.actor;
  if (!el?.querySelectorAll || !actor?.items) return 0;
  let n = 0;
  for (const btn of Array.from(el.querySelectorAll('[data-action="itemRoll"]'))) {
    const itemId = btn.closest?.("[data-item-id]")?.dataset?.itemId;
    const item = actor.items.get?.(itemId);
    const k = Number(btn.dataset?.actionIndex);
    const acoes = item?.system?.actions ?? [];
    if (Number.isInteger(k) && vemComABarreira(acoes[k]) && acoes.some(ehAcaoDeBarreira)) { btn.remove?.(); n++; }
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  Ganchos                                                            */
/* ------------------------------------------------------------------ */

const ehArea = (doc) => !!ligDe(doc);
const CAMPOS_DA_FORMA = ["shapes", "x", "y", "distance", "direction", "angle", "width"];
const mudouAForma = (m) => CAMPOS_DA_FORMA.some((c) => c in (m ?? {})) || !!m?.flags?.[ESCOPO]?.geo;

async function aoCriar(doc) {
  if (ehArea(doc) && ehBarreira(doc)) await tocarVisual(doc);
}

async function aoAtualizar(doc, mudancas, userId) {
  if (!ehArea(doc) || !ehBarreira(doc)) return;
  // A rolagem congelada chegou: as metamagias em você e nos aliados da barreira, uma vez.
  const toca = mudancas?.flags?.[ESCOPO]?.emanation && "attackTotal" in mudancas.flags[ESCOPO].emanation;
  if (toca && souQuemAge(userId)) await rodarAcompanhantes(doc);
  // A barreira mudou de lugar ou de tamanho (fora da aura que acompanha o token): refaz a cúpula.
  if (mudouAForma(mudancas) && !ligDe(doc)?.follow) {
    encerrarVisual(doc.id);
    await tocarVisual(doc);
  }
}

function aoApagar(doc, userId) {
  if (!ehArea(doc)) return;
  encerrarVisual(doc.id);
  // A barreira saiu: as áreas gêmeas dela também (quem age, uma vez).
  if (ehBarreira(doc) && souQuemAge(userId)) apagarGemeas(doc);
}

globalThis.Hooks?.once?.("init", () => {
  globalThis.game.settings.register(MODULE_ID, CONFIG_VISUAL, {
    name: "Cúpula das barreiras no mapa",
    hint: "Enquanto uma barreira (a Barreira Arcana, ou qualquer ação marcada como barreira) estiver de pé, "
      + "uma cúpula do JB2A do tamanho da área fica em volta dela — presa ao token quando ela o acompanha. "
      + "É a animação padrão da barreira. Precisa do Sequencer e do JB2A. Na ficha da magia, desligar (●/○) "
      + "a animação da ação da barreira, ou marcar \"Sem animação\" nela, também desliga a cúpula dela; com uma "
      + "animação puxada do item na ação, toca a puxada no lugar da cúpula.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: (v) => {
      const cena = globalThis.canvas?.scene;
      if (!cena) return;
      if (v) sincronizarVisuais(cena);
      else areasDaCena(cena).then((lista) => lista.filter(ehBarreira).forEach((a) => encerrarVisual(a.id)));
    },
  });
});
for (const doc of ["Region", "MeasuredTemplate"]) {
  globalThis.Hooks?.on?.(`create${doc}`, (d) => { aoCriar(d); });
  globalThis.Hooks?.on?.(`update${doc}`, (d, mudancas, _o, userId) => { aoAtualizar(d, mudancas, userId); });
  globalThis.Hooks?.on?.(`delete${doc}`, (d, _o, userId) => { aoApagar(d, userId); });
}
// Os efeitos da barreira renovam em vez de acumular (o mesmo, de novo, na mesma ficha).
globalThis.Hooks?.on?.("updateActor", (ator, mudancas, _o, userId) => { renovarEfeitosDaBarreira(ator, mudancas, userId); });
globalThis.Hooks?.on?.("renderActorSheetV2", esconderAcompanhantes);
globalThis.Hooks?.on?.("renderActorSheet", esconderAcompanhantes);
globalThis.Hooks?.once?.("ready", () => { sincronizarVisuais(); });
globalThis.Hooks?.on?.("canvasReady", () => { if (globalThis.game?.ready) sincronizarVisuais(); });
