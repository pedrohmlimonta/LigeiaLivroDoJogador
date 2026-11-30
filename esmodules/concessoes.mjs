/**
 * LIGEIA — O QUE OS EFEITOS CONCEDEM (Livro do Jogador)
 * ===========================================================================
 * Sistema build 38: um efeito aplicado pode CONCEDER itens — habilidades,
 * traços, equipamentos, magias — que entram na ficha enquanto ele durar e
 * saem com ele. É o que o ritual do Pacto do Bruxo usa: cada benefício do
 * pacto é um efeito, e o das habilidades traz a habilidade junto, até o
 * próximo descanso.
 *
 * Este arquivo completa a concessão com duas regras do livro:
 *
 *  - PACTO AVANÇADO: "Quando você escolhe uma habilidade da lista do pacto,
 *    você tem acesso a ela no nível Avançado" — e a Palavra Arcana
 *    (majesto) ou (exitium) do ritual de 2 PV vem no Avançado também. A
 *    habilidade concedida nasce no Avançado quando o Pacto da ficha está no
 *    Avançado (ou no Épico) e é ele quem a lista.
 *
 *  - PALAVRA ARCANA EMPRESTADA: quem ganha a Palavra Arcana [x] recebe as
 *    magias menores da palavra (ver criacao.mjs). Se a palavra veio de uma
 *    concessão, as magias vêm marcadas como concedidas e saem da ficha junto
 *    com ela — a palavra emprestada não deixa as magias para trás.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

const MODULE_ID = "ligeia-livro-do-jogador";
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const normalizar = (s) => semAcento(s).replace(/\s+/g, " ");
const temTexto = (h) => {
  const t = String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return !!t && t !== "—" && t !== "-";
};

/** Os nomes que as ações de um item concedem (por efeito ou pela ação, o formato antigo). */
export function nomesConcedidos(item) {
  const out = new Set();
  for (const a of item?.system?.actions ?? []) {
    for (const g of a?.grants ?? []) if (g?.itemName) out.add(normalizar(g.itemName));
    for (const ae of a?.appliesEffects ?? []) {
      for (const g of ae?.grants ?? []) if (g?.itemName) out.add(normalizar(g.itemName));
    }
  }
  return out;
}

/** O Pacto da ficha, no Avançado ou no Épico, que lista esta habilidade — ou null. */
export function pactoAvancadoQueConcede(actor, nome) {
  const alvo = normalizar(nome);
  for (const i of actor?.items ?? []) {
    if (i.type !== "habilidade" || !/^pacto\s*\[/.test(normalizar(i.name))) continue;
    if (!["A", "E"].includes(i.system?.level)) continue;
    if (nomesConcedidos(i).has(alvo)) return i;
  }
  return null;
}

/**
 * A habilidade que está sendo concedida deve nascer no Avançado? Só a
 * concedida (system.granted), ainda no Básico, que tenha um Avançado de
 * verdade e venha da lista de um Pacto Avançado da ficha.
 * @param {Actor} actor
 * @param {object} dados  os dados de criação do item
 */
export function deveNascerAvancada(actor, dados) {
  if (dados?.type !== "habilidade" || !dados?.system?.granted?.enabled) return false;
  if (["A", "E"].includes(dados.system?.level)) return false;
  if (!temTexto(dados.system?.descAdvanced)) return false;
  return !!pactoAvancadoQueConcede(actor, dados.name);
}

/** As magias que uma Palavra Arcana concedida deixou na ficha (as que levam a marca dela). */
export function magiasDaPalavraConcedida(actor, palavraId) {
  if (!palavraId) return [];
  return [...(actor?.items ?? [])].filter((i) => i.type === "magia"
    && i.flags?.[MODULE_ID]?.daPalavra === palavraId && i.system?.granted?.enabled);
}

globalThis.Hooks?.on?.("preCreateItem", (item, data, options, userId) => {
  const g = globalThis.game;
  if (userId && g?.user?.id && userId !== g.user.id) return;
  const actor = item?.parent;
  if (actor?.documentName !== "Actor") return;
  const dados = typeof item.toObject === "function" ? item.toObject() : data;
  if (!deveNascerAvancada(actor, dados)) return;
  item.updateSource({ "system.level": "A" });
});

globalThis.Hooks?.on?.("deleteItem", (item, options, userId) => {
  const g = globalThis.game;
  if (userId && g?.user?.id && userId !== g.user.id) return;
  const actor = item?.parent;
  if (actor?.documentName !== "Actor" || item.type !== "habilidade" || !item.system?.granted?.enabled) return;
  const magias = magiasDaPalavraConcedida(actor, item.id);
  if (!magias.length) return;
  actor.deleteEmbeddedDocuments("Item", magias.map((m) => m.id))
    .then(() => globalThis.ui?.notifications?.info?.(`${actor.name}: saíram junto com ${item.name} — ${magias.map((m) => m.name).join(", ")}.`))
    .catch((e) => console.error("Ligeia — Livro do Jogador | magias da palavra concedida:", e));
});
