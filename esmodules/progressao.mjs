/**
 * LIGEIA — O DOBRO DA LISTA DE PROGRESSÃO (Livro do Jogador)
 * ===========================================================================
 * A habilidade da Lista de Progressão da vocação custa o DOBRO quando paga
 * com o XP de criação — mas só quando essa é a ÚNICA lista em que ela está.
 * Se ela estiver também na lista inicial de outra definição do personagem
 * (a raça, a herança, a nação), custa o preço normal: o Anão das Montanhas
 * Bárbaro compra o Vigor de Aço na criação por 20, como qualquer habilidade
 * da lista do anão.
 *
 * O sistema (build 38) dobra pela Lista de Progressão da vocação embutida na
 * ficha, sem olhar as outras listas. Então o módulo acerta a lista que ele
 * lê: tira da Lista de Progressão da vocação da ficha o que está na lista
 * inicial de outra definição dela — a habilidade continua acessível pela
 * outra lista, e pelo preço normal — e guarda o que tirou em
 * flags.ligeia-livro-do-jogador.foraDaProgressao. Quando a outra definição
 * sai (a raça troca, a herança sai), o que ela segurava volta para a Lista de
 * Progressão, e volta a dobrar na criação.
 *
 * Roda ao entrar, sair ou mudar uma definição na ficha (raça, herança,
 * vocação, nação), na Criação Rápida e, ao abrir o mundo, em todas
 * as fichas de personagem (só o Mestre ativo). Nunca encarece nada: só tira
 * da progressão o que tem preço normal por outra lista.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

const MODULE_ID = "ligeia-livro-do-jogador";
/**
 * As definições cujas listas iniciais seguram uma habilidade fora da
 * progressão: as que o sistema lê para dar acesso (collectAccessLists). A
 * carreira fica de fora de propósito — o sistema não lê a lista dela, e tirar
 * da progressão o que só a carreira tem deixaria a habilidade fora de todas
 * as listas (o dobro com o XP de progresso).
 */
export const DEFINICOES = ["raca", "heranca", "vocacao", "organizacao"];

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
/** O nome como o sistema compara (sem acento, sem caixa, sem o "(...)" final). */
const normalizar = (s) => semAcento(s).replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " ");
const nomes = (x) => (Array.isArray(x) ? x.filter((n) => typeof n === "string" && n.trim()) : []);
const iguais = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);

/**
 * A Lista de Progressão como o sistema deve lê-la nesta ficha.
 *
 * Primeiro volta o que a sincronização anterior tirou; depois sai o que está
 * na lista inicial de alguma das outras definições.
 *
 * @param {object} vocacao  a vocação (item ou dados)
 * @param {object[]} outras  as outras definições da ficha
 * @returns {{progressao:string[], tiradas:string[], mudou:boolean}}
 */
export function progressaoEfetiva(vocacao, outras = []) {
  const atual = nomes(vocacao?.system?.progressionList);
  const antes = nomes(vocacao?.flags?.[MODULE_ID]?.foraDaProgressao);
  const vistos = new Set(atual.map(normalizar));
  const completa = [...atual];
  for (const n of antes) {
    if (vistos.has(normalizar(n))) continue;
    vistos.add(normalizar(n));
    completa.push(n);
  }
  const base = new Set();
  for (const d of outras ?? []) {
    if (!d || d === vocacao) continue;
    for (const n of nomes(d.system?.skillList)) base.add(normalizar(n));
  }
  const progressao = completa.filter((n) => !base.has(normalizar(n)));
  const tiradas = completa.filter((n) => base.has(normalizar(n)));
  return { progressao, tiradas, mudou: !iguais(progressao, atual) || !iguais(tiradas, antes) };
}

/** A atualização da vocação para a ficha onde ela está (ou null, se nada muda). */
export function atualizacaoDaProgressao(vocacao, outras = []) {
  const { progressao, tiradas, mudou } = progressaoEfetiva(vocacao, outras);
  if (!mudou) return null;
  return { "system.progressionList": progressao, [`flags.${MODULE_ID}.foraDaProgressao`]: tiradas };
}

/** Acerta a Lista de Progressão das vocações de uma ficha. Devolve quantas mudaram. */
export async function sincronizarProgressao(actor) {
  if (actor?.documentName !== "Actor" || actor.type !== "personagem") return 0;
  const itens = [...(actor.items ?? [])];
  const defs = itens.filter((i) => DEFINICOES.includes(i.type));
  let n = 0;
  for (const voc of defs.filter((i) => i.type === "vocacao")) {
    if (typeof voc.update !== "function") continue;
    const upd = atualizacaoDaProgressao(voc, defs.filter((d) => d !== voc));
    if (!upd) continue;
    await voc.update(upd, { ligeiaProgressao: true });
    n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  Na ficha: ao entrar, sair ou mudar uma definição                   */
/* ------------------------------------------------------------------ */

// Uma troca de raça é um "sai a antiga, entra a nova": os ganchos chegam em
// sequência, e a conta tem de ser feita UMA vez, com a ficha já no fim da
// troca. Por isso cada ficha espera um instante e acerta uma vez só.
const agendadas = new Map();
function agendar(actor) {
  if (!actor?.id) return;
  clearTimeout(agendadas.get(actor.id));
  agendadas.set(actor.id, setTimeout(() => {
    agendadas.delete(actor.id);
    sincronizarProgressao(actor).catch((e) => console.error("Ligeia — Livro do Jogador | Lista de Progressão:", e));
  }, 150));
}

function mudouDefinicao(item, options, userId) {
  const g = globalThis.game;
  if (userId && g?.user?.id && userId !== g.user.id) return null;
  if (options?.ligeiaProgressao || options?.ligeiaCriacao) return null;
  if (!DEFINICOES.includes(item?.type)) return null;
  const actor = item.parent;
  return actor?.documentName === "Actor" && actor.type === "personagem" ? actor : null;
}

globalThis.Hooks?.on?.("createItem", (item, options, userId) => {
  const actor = mudouDefinicao(item, options, userId);
  if (actor) agendar(actor);
});
globalThis.Hooks?.on?.("deleteItem", (item, options, userId) => {
  const actor = mudouDefinicao(item, options, userId);
  if (actor) agendar(actor);
});
globalThis.Hooks?.on?.("updateItem", (item, changes, options, userId) => {
  const actor = mudouDefinicao(item, options, userId);
  if (!actor) return;
  const tem = (k) => globalThis.foundry?.utils?.hasProperty?.(changes, k);
  if (tem("system.skillList") || tem("system.progressionList")) agendar(actor);
});

/** Ao abrir o mundo, o Mestre ativo acerta todas as fichas de personagem. */
export async function sincronizarMundo(g = globalThis.game) {
  const gm = g?.users?.activeGM;
  if (!g?.user?.isGM || (gm && gm.id !== g.user.id)) return 0;
  let n = 0;
  for (const actor of g.actors ?? []) {
    try {
      n += await sincronizarProgressao(actor);
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não acertei a Lista de Progressão de ${actor?.name}:`, e);
    }
  }
  if (n) {
    globalThis.ui?.notifications?.info?.(`Livro do Jogador: ${n} ficha(s) com a Lista de Progressão acertada — o que também está na lista inicial da raça, da herança ou da nação custa o preço normal na criação.`);
  }
  return n;
}

globalThis.Hooks?.once?.("ready", () => {
  sincronizarMundo().catch((e) => console.error("Ligeia — Livro do Jogador | Lista de Progressão do mundo:", e));
});
