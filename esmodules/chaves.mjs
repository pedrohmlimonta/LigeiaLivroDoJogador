/**
 * LIGEIA — HABILIDADES-CHAVE DE ESCOLHA (Livro do Jogador)
 * ===========================================================================
 * Cinco vocações têm uma habilidade-chave que é, na verdade, uma ESCOLHA: o
 * Bruxo escolhe o Pacto, o Clérigo o Primeiro Aspecto, o Mago a Escola
 * Arcana, o Paladino o Juramento e o Patrulheiro a Presa de Caça. Cada opção
 * é uma habilidade de subgrupo própria no compêndio — "Pacto [Abissal]",
 * "Primeiro Aspecto [Fogo]", "Escola Arcana [ignis]" — com os efeitos dela.
 *
 * O sistema dá a gratuidade da chave pelo NOME exato, comparando com o que a
 * vocação embutida na ficha guarda em keySkills. Por isso a vocação do
 * compêndio traz uma chave GENÉRICA ("Pacto [Único]", "Juramento
 * [Qualquer]"...) só como lugar marcado, e a escolha troca as duas coisas:
 *
 *   - a chave da vocação embutida passa a ser a habilidade escolhida (é o que
 *     a deixa de graça), e
 *   - a habilidade escolhida entra na ficha no lugar da genérica.
 *
 * Isso acontece em três caminhos:
 *   1. na Criação Rápida de Personagem (a janela pergunta no passo 1);
 *   2. ao arrastar a vocação para a ficha: o sistema cria a chave genérica e
 *      este gancho pergunta qual é a escolhida;
 *   3. ao arrastar uma das opções para uma ficha cuja vocação ainda tem a
 *      genérica (a escolha ficou para depois): ela vira a chave, de graça.
 *
 * As chaves das versões até a 0.11.0 ("Primeiro Aspecto", "Escola Arcana",
 * sem a marca) continuam reconhecidas como genéricas.
 *
 * UMA VEZ SÓ, MENOS A ESCOLA ARCANA (pedido de 27/12): o personagem tem um
 * Pacto, um Primeiro Aspecto, um Juramento e uma Presa de Caça — a outra
 * opção da família não se compra. A Escola Arcana é a única chave que se
 * compra várias vezes, uma por Palavra Arcana: a primeira é a chave (o
 * Básico de graça); as seguintes, habilidades da lista do Mago, pelo preço
 * normal. (Até a 0.49.0, a marca "[Qualquer]" do livro deixava repetir o
 * Juramento e a Presa de Caça, e a Escola Arcana, "[Único]", não.)
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

const MODULE_ID = "ligeia-livro-do-jogador";
const PACK_HABILIDADES = `${MODULE_ID}.habilidades`;

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const normalizar = (s) => semAcento(s).replace(/\s+/g, " ");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const semTags = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** A marca de escolha do livro no fim do nome: "[Único]" ou "[Qualquer]". */
const MARCA = /^(.+?)\s*\[\s*(único|unico|qualquer)\s*\]\s*$/i;
/** As chaves genéricas das versões até a 0.11.0, que não tinham a marca. */
export const CHAVES_ANTIGAS = ["Primeiro Aspecto", "Escola Arcana"];
const ANTIGAS = new Set(CHAVES_ANTIGAS.map(normalizar));

/**
 * A FAMÍLIA de uma chave genérica: "Pacto [Único]" → "Pacto";
 * "Primeiro Aspecto" (de antes da 0.12.0) → "Primeiro Aspecto". Para um nome
 * que não é chave genérica ("Pacto [Abissal]", "Fúria"), "".
 */
export function familiaDaChave(nome) {
  const s = String(nome ?? "").trim();
  const m = s.match(MARCA);
  if (m) return m[1].trim();
  if (ANTIGAS.has(normalizar(s))) return s;
  return "";
}

/** É uma chave genérica (um lugar marcado para a escolha)? */
export const eChaveDeEscolha = (nome) => !!familiaDaChave(nome);

/** As famílias de chave de escolha que se compram várias vezes (27/12): só a Escola Arcana, uma por palavra. */
export const CHAVES_QUE_SE_REPETEM = Object.freeze(["Escola Arcana"]);
/** Esta família se compra de novo, com outro subgrupo? */
export const familiaQueSeRepete = (familia) => CHAVES_QUE_SE_REPETEM.some((f) => normalizar(f) === normalizar(familia));

/**
 * A chave de escolha é de UMA VEZ SÓ (Pacto, Primeiro Aspecto, Juramento,
 * Presa de Caça — a outra opção da família não se compra)? A Escola Arcana
 * não: se compra de novo, uma por palavra (27/12). Um nome que não é chave
 * genérica: false.
 */
export function escolhaUnica(nome) {
  const familia = familiaDaChave(nome);
  return !!familia && !familiaQueSeRepete(familia);
}

/** O subgrupo de um nome com colchetes: "Pacto [Abissal]" → "Abissal". */
export function subgrupoDe(nome) {
  const m = String(nome ?? "").match(/\[([^\]]+)\]\s*$/);
  return m ? m[1].trim() : "";
}

/** Este nome é uma das opções da família? ("Pacto [Abissal]" é de "Pacto"; "Pacto [Único]", não.) */
export function daFamilia(nome, familia) {
  if (!familia || eChaveDeEscolha(nome)) return false;
  return normalizar(nome).startsWith(`${normalizar(familia)} [`);
}

/**
 * As famílias de que o personagem tem UMA só: o Primeiro, o Segundo e o
 * Terceiro Aspecto e as chaves de escolha das vocações que não se repetem
 * (o Pacto, o Juramento, a Presa de Caça... — a Escola Arcana se repete,
 * uma por palavra: ver escolhaUnica). vocacoes: as do compêndio, as do
 * mundo, as da ficha — o que tiver system.keySkills.
 */
export function familiasDeUmaSo(vocacoes = []) {
  const out = new Set(["Primeiro Aspecto", "Segundo Aspecto", "Terceiro Aspecto"]);
  for (const voc of vocacoes ?? []) {
    for (const k of voc?.system?.keySkills ?? []) {
      const f = familiaDaChave(k?.name);
      if (f && escolhaUnica(k.name)) out.add(f);
    }
  }
  return out;
}

/**
 * A família de uma só que esta habilidade repetiria — o personagem já tem
 * (ou já leva) outra opção dela: o nome da família, ou "".
 */
export function familiaJaTomada(nome, nomesQueTem, familias) {
  const este = normalizar(nome);
  for (const f of familias ?? []) {
    if (!daFamilia(nome, f)) continue;
    if ([...(nomesQueTem ?? [])].some((n) => n && normalizar(n) !== este && daFamilia(n, f))) return f;
  }
  return "";
}

/** As opções de uma família numa lista de habilidades (entradas do catálogo ou documentos), em ordem. */
export function variantesDaFamilia(familia, habilidades) {
  return [...(habilidades ?? [])].filter((h) => daFamilia(h?.name, familia))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"));
}

/** A chave genérica de uma vocação (o snapshot em keySkills), ou null. */
export function chaveGenericaDa(vocacao) {
  for (const k of vocacao?.system?.keySkills ?? []) if (eChaveDeEscolha(k?.name)) return k;
  return null;
}

/**
 * O instantâneo de uma habilidade para o keySkills da vocação, como o
 * sistema guarda (nome, imagem, system e a origem no compêndio).
 */
export function snapshotDaHabilidade(h) {
  const o = typeof h?.toObject === "function" ? h.toObject() : (h ?? {});
  // A do compêndio: a do próprio documento, a chave do catálogo ou — numa
  // habilidade já embutida na ficha — a origem que o Foundry guardou.
  const candidatos = [h?.uuid, h?.chave, o?._stats?.compendiumSource, h?._stats?.compendiumSource, o?.flags?.core?.sourceId];
  const uuid = candidatos.find((u) => /^Compendium\./.test(String(u ?? ""))) ?? "";
  return {
    name: o.name ?? h?.name ?? "",
    img: o.img || h?.img || "icons/svg/book.svg",
    system: clone(o.system ?? h?.system ?? {}),
    sourceUuid: String(uuid),
  };
}

/** O keySkills com a chave genérica trocada pela escolhida. */
export function trocarChave(keySkills, generica, snap) {
  const alvo = normalizar(generica);
  let trocou = false;
  const out = (keySkills ?? []).map((k) => {
    if (!trocou && normalizar(k?.name) === alvo) { trocou = true; return clone(snap); }
    return clone(k);
  });
  if (!trocou) out.push(clone(snap));
  return out;
}

/* ------------------------------------------------------------------ */
/*  Na ficha: a escolha ao arrastar a vocação                           */
/* ------------------------------------------------------------------ */

/** As opções da família: as do compêndio e as do mundo (a do mundo vale no lugar da de mesmo nome). */
export async function opcoesDaFamilia(familia, g = globalThis.game) {
  const porNome = new Map();
  const pack = g?.packs?.get?.(PACK_HABILIDADES);
  if (pack) {
    try {
      const indice = await pack.getIndex({ fields: ["type", "img", "system.descBasic"] });
      for (const e of indice) {
        if (e.type && e.type !== "habilidade") continue;
        if (!daFamilia(e.name, familia)) continue;
        porNome.set(normalizar(e.name), {
          name: e.name, img: e.img, uuid: e.uuid ?? `Compendium.${PACK_HABILIDADES}.Item.${e._id}`,
          resumo: semTags(e.system?.descBasic),
        });
      }
    } catch (e) {
      console.warn("Ligeia — Livro do Jogador | não li as habilidades do compêndio:", e);
    }
  }
  for (const i of g?.items ?? []) {
    if (i.type !== "habilidade" || !daFamilia(i.name, familia)) continue;
    porNome.set(normalizar(i.name), { name: i.name, img: i.img, uuid: i.uuid, resumo: semTags(i.system?.descBasic) });
  }
  return [...porNome.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** As palavras arcanas que a ficha tem (para a Escola Arcana mostrar quais já servem). */
function palavrasDaFicha(actor) {
  const out = new Set();
  for (const i of actor?.items ?? []) {
    const m = i.type === "habilidade" && String(i.name).match(/^Palavra Arcana\s*\[([^\]]+)\]$/i);
    if (m) out.add(semAcento(m[1]));
  }
  return out;
}

/** A caixa da escolha. Devolve a uuid escolhida, ou null ("depois"). */
async function perguntarEscolha(actor, vocacao, familia, opcoes) {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.wait || !opcoes.length) return null;
  const escola = normalizar(familia) === "escola arcana";
  const palavras = escola ? palavrasDaFicha(actor) : new Set();
  const opts = opcoes.map((o, i) => {
    const tem = escola && palavras.has(semAcento(subgrupoDe(o.name)));
    return `<option value="${i}">${esc(subgrupoDe(o.name) || o.name)}${tem ? " ✓ (você tem a palavra)" : ""}</option>`;
  }).join("");
  const resumo = (o) => esc(o.resumo.length > 520 ? `${o.resumo.slice(0, 520)}…` : o.resumo);
  const content = `<div class="ligeia-chave-escolha">
      <p><b>${esc(vocacao.name)}</b>: a habilidade-chave é uma escolha — <b>${esc(familia)}</b>.
        A escolhida entra na ficha de graça, como chave da vocação.</p>
      ${escola ? "<p><em>A Escola Arcana é de uma Palavra Arcana que você tenha aprendido. As outras escolas (de outras palavras) se compram depois, pelo preço normal.</em></p>" : ""}
      <select name="opcao" style="width:100%">${opts}</select>
      <p class="ligeia-chave-resumo" style="max-height:220px;overflow-y:auto;font-size:0.92em;opacity:0.85">${resumo(opcoes[0])}</p>
    </div>`;
  const indice = await DialogV2.wait({
    window: { title: `${vocacao.name} — escolha ${familia}` },
    content,
    buttons: [
      { action: "ok", label: "Escolher", icon: "fa-solid fa-check", default: true,
        callback: (ev, button, dialog) => Number(button?.form?.elements?.opcao?.value
          ?? (dialog?.element ?? dialog)?.querySelector?.('select[name="opcao"]')?.value ?? 0) },
      { action: "depois", label: "Depois", icon: "fa-solid fa-clock", callback: () => null },
    ],
    render: (ev, dialog) => {
      const raiz = dialog?.element ?? dialog;
      const sel = raiz?.querySelector?.('select[name="opcao"]');
      const alvo = raiz?.querySelector?.(".ligeia-chave-resumo");
      sel?.addEventListener?.("change", () => { if (alvo) alvo.innerHTML = resumo(opcoes[Number(sel.value)] ?? opcoes[0]); });
    },
    rejectClose: false,
    close: () => null,
  }).catch(() => null);
  return Number.isInteger(indice) && opcoes[indice] ? opcoes[indice].uuid : null;
}

/** Os dados para criar a habilidade escolhida na ficha (com a origem do compêndio). */
function dadosDaEscolhida(doc, g = globalThis.game) {
  if (/^Compendium\./.test(doc?.uuid ?? "") && typeof g?.items?.fromCompendium === "function") {
    const dados = g.items.fromCompendium(doc, { clearFolder: true });
    delete dados.folder;
    dados._stats = { ...(dados._stats ?? {}), compendiumSource: doc.uuid };
    return dados;
  }
  const dados = clone(typeof doc?.toObject === "function" ? doc.toObject() : doc);
  for (const k of ["_id", "folder", "sort", "ownership"]) delete dados[k];
  return dados;
}

/**
 * Troca a chave genérica da vocação pela escolhida: a vocação embutida passa
 * a dizer que a chave é a escolhida (é o que a deixa de graça), a escolhida
 * entra na ficha (se ainda não estiver) e a genérica sai.
 */
export async function aplicarEscolhaDaChave(actor, vocacao, generica, doc, { criar = true } = {}) {
  const snap = snapshotDaHabilidade(doc);
  await vocacao.update({ "system.keySkills": trocarChave(vocacao.system?.keySkills, generica, snap) });
  const jaTem = [...(actor.items ?? [])].some((i) => i.type === "habilidade" && normalizar(i.name) === normalizar(snap.name));
  if (criar && !jaTem) await actor.createEmbeddedDocuments("Item", [dadosDaEscolhida(doc)], { ligeiaChaveEscolhida: true });
  const lugar = [...(actor.items ?? [])].filter((i) => i.type === "habilidade" && normalizar(i.name) === normalizar(generica));
  if (lugar.length) await actor.deleteEmbeddedDocuments("Item", lugar.map((i) => i.id), { ligeiaChaveEscolhida: true });
  return snap;
}

/** A vocação da ficha que ainda guarda esta chave genérica (ou a de uma família). */
function vocacaoComGenerica(actor, { generica = null, familia = null } = {}) {
  for (const v of actor?.items ?? []) {
    if (v.type !== "vocacao") continue;
    for (const k of v.system?.keySkills ?? []) {
      if (!eChaveDeEscolha(k?.name)) continue;
      if (generica && normalizar(k.name) === normalizar(generica)) return { vocacao: v, generica: k.name };
      if (familia && normalizar(familiaDaChave(k.name)) === normalizar(familia)) return { vocacao: v, generica: k.name };
    }
  }
  return null;
}

/** A família de uma OPÇÃO (não genérica) pelas vocações da ficha: "Pacto [Abissal]" → "Pacto". */
function familiaDaOpcao(actor, nome) {
  for (const v of actor?.items ?? []) {
    if (v.type !== "vocacao") continue;
    for (const k of v.system?.keySkills ?? []) {
      const fam = familiaDaChave(k?.name);
      if (fam && daFamilia(nome, fam)) return fam;
    }
  }
  return "";
}

/** O gancho: chave genérica criada (caminho 2) ou opção arrastada com a genérica ainda na vocação (caminho 3). */
export async function aoCriarHabilidade(item, options = {}, userId = null, g = globalThis.game) {
  if (userId && g?.user?.id && userId !== g.user.id) return null;
  if (options?.ligeiaCriacao || options?.ligeiaChaveEscolhida) return null;
  const actor = item?.parent;
  if (actor?.documentName !== "Actor" || item.type !== "habilidade") return null;
  if (item.system?.granted?.enabled) return null;

  // 2) A genérica acabou de entrar com a vocação: pergunta qual é.
  const familia = familiaDaChave(item.name);
  if (familia) {
    const achada = vocacaoComGenerica(actor, { generica: item.name });
    if (!achada) return null;
    const opcoes = await opcoesDaFamilia(familia, g);
    const uuid = await perguntarEscolha(actor, achada.vocacao, familia, opcoes);
    if (!uuid) {
      globalThis.ui?.notifications?.info?.(`${actor.name}: ${item.name} fica como chave por escolher — arraste depois a opção (${familia} [...]) para a ficha e ela vira a chave, de graça.`);
      return null;
    }
    const doc = await globalThis.fromUuid?.(uuid);
    if (!doc) return null;
    const snap = await aplicarEscolhaDaChave(actor, achada.vocacao, achada.generica, doc);
    globalThis.ui?.notifications?.info?.(`${actor.name}: ${snap.name} é a habilidade-chave de ${achada.vocacao.name} (de graça).`);
    return snap;
  }

  // 3) Uma opção chegou e a vocação ainda espera a escolha: ela é a escolha.
  const fam = familiaDaOpcao(actor, item.name);
  if (!fam) return null;
  const achada = vocacaoComGenerica(actor, { familia: fam });
  if (!achada) return null;
  const snap = await aplicarEscolhaDaChave(actor, achada.vocacao, achada.generica, item, { criar: false });
  globalThis.ui?.notifications?.info?.(`${actor.name}: ${item.name} virou a habilidade-chave de ${achada.vocacao.name} (de graça); ${achada.generica} saiu.`);
  return snap;
}

globalThis.Hooks?.on?.("createItem", (item, options, userId) => {
  // Depois do lote: a vocação e a chave genérica entram juntas, e a escolha
  // precisa da vocação já na ficha.
  setTimeout(() => {
    aoCriarHabilidade(item, options, userId).catch((e) => console.error("Ligeia — Livro do Jogador | chave de escolha:", e));
  }, 0);
});
