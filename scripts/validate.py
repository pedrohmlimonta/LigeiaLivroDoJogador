# -*- coding: utf-8 -*-
"""Validação dos documentos gerados contra o schema do sistema ligeia-rpg
(build 31): choices de todos os campos enumerados, tipos string/número/bool,
fórmulas e @variáveis, condições e alvos de efeito (imunidade, resistência,
item), dreno, efeitos removidos, ações em cadeia (inclusive o alvo escolhido na
hora), custo escolhido na ativação (@gasto), criaturas invocadas (cardápio),
economia de ações (a ação que cada ação gasta, a sustentação de efeitos,
áreas, criaturas e itens, efeitos que dão ações ou criam emanações), que todo
item de jogo tem ação e as referências entre ações.

Rodado pelo generate.py ao final; também pode rodar sozinho:
    python3 scripts/validate.py
Sai com código 1 se houver erro.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from enhance_dano import escalonamento_da_magia  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# A duração do item ligado (sistema de 29/12): os modos que acabam sozinhos.
DURACAO_LIGADO = {"", "rounds", "turns", "hour", "day", "week", "month", "year"}
EFFECT_TYPES = {"dice", "rollDice", "bonus", "attr", "stat", "set", "damage", "rd",
                "vuln", "reroll1", "reroll6", "crit", "fumble", "autocrit", "immune",
                "action", "emanation", "tempHp", "areaFilter", "condition", "size",
                "restore", "info", "regen"}
APPLIES_TYPES = {"bonus", "dice", "rollDice", "attr", "stat", "set", "damage", "rd",
                 "vuln", "reroll1", "reroll6", "crit", "fumble", "autocrit", "immune",
                 "action", "emanation", "restore", "condition", "size", "granted", "regen"}
# Sistema 0.2.0: quem está em volta (adjacência), visão e luz do token.
ADJ_TYPES = {"adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf"}
VISION_FX = {"vision", "light", "visionBlock"}
EFFECT_TYPES |= ADJ_TYPES | VISION_FX
APPLIES_TYPES |= ADJ_TYPES | VISION_FX | {"areaFilter"}
# Sistema de 20/12: EMPURRAR PARA FORA DA ÁREA (o valor é a folga em metros).
APPLIES_TYPES |= {"pushOut"}
# Os modos de visão e as animações de luz que o Foundry traz de fábrica (o
# sistema lê a lista do mundo; o compêndio fica nos de fábrica, que existem
# em toda mesa). "keep" = muda só o alcance.
VISION_MODES = {"basic", "darkvision", "monochromatic", "tremorsense", "lightAmplification", "blindness"}
LIGHT_ANIMS = {"none", "torch", "flame", "pulse", "chroma", "wave", "fog", "sunburst", "dome",
               "emanation", "hexa", "ghost", "energy", "roiling", "hole", "vortex", "witchwave",
               "rainbowswirl", "radialrainbow", "starlight", "smokepatch", "grid", "fairy"}
COR = re.compile(r"^#[0-9a-fA-F]{6}$")
# Sistema de 07/12: a ESCURIDÃO usa as animações do registro de escuridão.
DARK_ANIMS = {"none", "magicalGloom", "roiling", "hole"}
DEFENSE_VS = {"any", "magic", "mundane"}
# Sistema de 07/12 (12:40): o GATILHO POR ROLAGEM da ação.
TRIGGER_OPS = {"lte", "lt", "gte", "gt", "eq"}
ITEM_SUMMON_WHERE = {"self", "target", "ground"}
# "turns" (sistema de 14/12): a vez de uma criatura — desce sempre que a iniciativa anda.
SUMMON_DURATION_MODES = {"rounds", "turns", "scene", "hour", "day", "week", "month", "year", "permanent"}
# Sistema build 38: os tipos de criatura (os efeitos "contra" um tipo miram
# "criatura:<tipo>:", com a raça ou herança opcional depois dos dois-pontos)
# e os itens que um efeito aplicado pode conceder.
CREATURE_TYPES = {"aberracao", "besta", "construto", "dragao", "extraplanar", "fada", "fera",
                  "inseto", "gigante", "humanoide", "morto_vivo", "planta"}
GRANTABLE_TYPES = {"habilidade", "traco", "equipamento", "magia"}
GRANT_PACKS = {"habilidade": {"habilidades"}, "traco": {"tracos"}, "magia": {"magias"},
               "equipamento": {"equipamentos", "itens-magicos"}}
LEVELS = {"all", "B", "A", "E"}
COST_LEVELS = LEVELS | {"A+", "E+"}
COST_RES = {"mp", "hp", "hpTemp", "heroic"}
RES3 = {"hp", "mp", "heroic"}
TARGET_MODES = {"none", "self", "target", "area", "aura", "line", "cone", "lineCustom"}
AREA_FILTERS = {"all", "allies", "enemies"}
MOVE_KINDS = {"teleport", "push", "pull", "lateral", "place", "outOfArea"}
CONDS = {"abalado", "agarrado", "atordoado", "caido", "cego", "cobertura_parcial",
         "cobertura_completa", "dano_continuo", "dominado", "enfeiticado",
         "enfraquecido", "exausto", "imobilizado", "inconsciente", "indefeso",
         "intangivel", "invisivel", "lento", "oculto", "paralisado", "pasmo",
         "surdo", "surpreso", "telecinese", "vendo_invisivel", "vendo_oculto"}
DMG = {"acido", "concussao", "corte", "energia", "fogo", "frio", "necrotico",
       "perfuracao", "psiquico", "radiante", "raio", "sonico", "veneno"}
ROLL_TARGETS = {"all", "forca", "agilidade", "vigor", "mente", "percepcao",
                "conjuracao", "esquiva", "bloqueio", "iniciativa", "attack",
                "defense", "attackMelee", "attackRanged", "defenseMelee",
                "defenseRanged", "defenseMagia"} | {
                    f"{a}{o}" for a in ("esquiva", "bloqueio") for o in ("Melee", "Ranged", "Magia")}
STAT_TARGETS = {"hp", "mp", "heroic", "deslocamento"}
SET_TARGETS = {"forca", "agilidade", "vigor", "mente", "percepcao", "bloqueio", "esquiva",
               "conjuracao", "iniciativa", "deslocamento", "percepcao_passiva"}
ATTACK_ATTRS = {"forca", "agilidade", "vigor", "mente", "percepcao", "conjuracao",
                "bloqueio", "esquiva"}
DEFENSE_ATTRS = ATTACK_ATTRS | {""}
VARS = {"nivel", "forca", "agilidade", "vigor", "mente", "percepcao", "bloqueio",
        "esquiva", "conjuracao", "iniciativa", "deslocamento", "pv", "pvmax", "pm",
        "pmmax", "ph", "phmax", "sobrevida"}
FORMULA = re.compile(r"^[0-9@a-z\.\+\-\*\/\(\) ,_]*$")
SIZES = {"minusculo", "diminuto", "miudo", "pequeno", "medio", "grande", "enorme",
         "imenso", "colossal", "continental"}
MODULO = "ligeia-livro-do-jogador"
PLAY_ON = {"source", "target", "default", "both"}
DRAIN_FROM = {"base", "scaling", "both"}
REMOVE_MODES = {"label", "condition", "mine", "all"}
CHAIN_WHEN = {"always", "hit", "miss", "crit", "damage", "heal"}
CHAIN_TARGETS = {"same", "hitOnly", "own", "pick"}
REF_KINDS = {"item", "effect", "action"}
SUMMON_DISPOSITIONS = {"same", "friendly", "neutral", "hostile", "secret"}
# Economia de ações (build 31): o que uma ação gasta, o que sustenta.
ACTION_COSTS = {"none", "standard", "movement", "simple", "reaction", "free"}
# Build 32: "acao:turno" — um turno inteiro a mais (soma em todos os tipos).
ACTION_EFFECT_TARGETS = {"acao:standard", "acao:movement", "acao:simple", "acao:reaction", "acao:turno",
                         "standard", "movement", "simple", "reaction", "turno", "corrida"}
# Os itens de jogo que têm de ter ao menos uma ação (para executar o efeito ou
# fazer a rolagem); raças, heranças, vocações, carreiras e organizações são
# conjuntos — os traços e habilidades delas é que têm.
TIPOS_COM_ACAO = {"habilidade", "magia", "equipamento", "traco", "complicacao"}
VC_BONUS = ("damageBonus", "healBonus", "areaBonus", "rangeBonus", "rollBonus")
# Alvos de imunidade: "dano:<tipo>", "condicao:<id>", "efeito:<trecho do nome>",
# "item:<nome>"; sem prefixo, é tipo de dano.
IMMUNE_KINDS = {"dano", "condicao", "efeito", "item"}
# Sistema de 29/11 — a CLASSE dos efeitos (dois eixos de polos opostos), o que
# a dissipação filtra, os efeitos condicionais / a ativação automática, a
# escolha dos efeitos e a transformação.
POLARIDADES = {"none", "positive", "negative"}
NATUREZAS = {"none", "magical", "natural"}
REMOVE_POLARIDADES = POLARIDADES | {"any"}
REMOVE_NATUREZAS = NATUREZAS | {"any"}
COND_KINDS = {"resource", "attribute", "condition", "itemActive", "itemUsed"}
COND_OPS = {"lte", "lt", "eq", "gte", "gt", "ne"}
COND_WHO = {"self", "caster"}
COND_RESOURCES = {"hp", "mp", "heroic", "hpTemp"}
# Condições que AJUDAM quem as tem (as demais atrapalham): a polaridade de um
# efeito de condição tem de bater com isto (enhance_classes.py / classes.mjs).
COND_POSITIVAS = {"cobertura_parcial", "cobertura_completa", "intangivel", "invisivel",
                  "oculto", "vendo_invisivel", "vendo_oculto"}
# Build 35: as durações — rodadas, cena e o relógio do mundo (hora, dia,
# semana, mês, ano) ou permanente; a quantidade vai ao lado.
DURACOES = {"rounds", "turns", "scene", "hour", "day", "week", "month", "year", "permanent"}
# O que a Recuperação de recurso devolve: os recursos e (sistema de 14/12) as
# ações já gastas no turno — padrão, movimento, simples e reação.
RESTORE_TARGETS = {"hp", "mp", "heroic", "standard", "movement", "simple", "reaction"}


def ler_ref(ref):
    """"tipo|id|índice|nome" (parsePreActivation do sistema)."""
    partes = str(ref or "").split("|")
    if len(partes) < 4:
        return None
    try:
        indice = int(partes[2] or 0)
    except ValueError:
        return None
    return {"tipo": partes[0], "id": partes[1], "indice": indice, "nome": "|".join(partes[3:])}


def _chaves_jb2a():
    """Chaves do Automated Animations presentes no JB2A gratuito E no Patreon."""
    caminho = os.path.join(ROOT, "scripts", "aa-chaves.json")
    try:
        cat = json.load(open(caminho, encoding="utf-8"))
    except OSError:
        return None
    return set(cat["free"]) & set(cat["patreon"])


AMBOS = _chaves_jb2a()


class V:
    def __init__(self):
        self.erros = []

    def err(self, onde, msg):
        self.erros.append(f"{onde}: {msg}")

    def choice(self, onde, campo, valor, opcoes):
        if valor not in opcoes:
            self.err(onde, f"{campo}={valor!r} fora das opções {sorted(opcoes)}")

    def string(self, onde, campo, valor):
        if not isinstance(valor, str):
            self.err(onde, f"{campo} deveria ser string (é {type(valor).__name__}: {valor!r})")

    def formula(self, onde, campo, valor, gasto=False):
        """gasto=True: a fórmula aceita @gasto (o que foi escolhido na
        ativação) — só nos campos do custo escolhido e das invocações. O
        sistema troca @gasto pelo número antes do resto, então "@gastod6"
        vale (vira "3d6")."""
        self.string(onde, campo, valor)
        if not isinstance(valor, str):
            return
        if valor and not FORMULA.match(valor):
            self.err(onde, f"{campo} com fórmula inválida {valor!r}")
        texto = valor.replace("@gasto", "1") if gasto else valor
        for var in re.findall(r"@(\w+)", texto):
            if var not in VARS:
                self.err(onde, f"{campo} usa @{var} (inexistente"
                         + ("" if var != "gasto" else "; @gasto só vale no custo escolhido e nas invocações") + ")")


def _alvo_criatura(t):
    """"criatura" (qualquer tipo), "criatura:<tipo>" ou "criatura:<tipo>:<raça ou herança>"."""
    t = str(t or "")
    if t == "criatura":
        return True
    if not t.startswith("criatura:"):
        return False
    tipo = t[len("criatura:"):].split(":", 1)[0]
    return tipo in CREATURE_TYPES


def _alvo_rolagem(t):
    if t.startswith("resistir:"):
        return t[len("resistir:"):] in CONDS
    if t.startswith("item:"):
        return bool(t[len("item:"):].strip())
    return (t in ROLL_TARGETS or t.startswith("arma:") or t == "arma" or t.startswith("conjuracao:")
            or _alvo_criatura(t))


def _alvo_de_dano(t):
    """O sistema soma dano de efeito por tipagem de arma, por item e por tipo de criatura."""
    t = str(t or "")
    return t == "arma" or t.startswith("arma:") or (t.startswith("item:") and bool(t[5:].strip())) or _alvo_criatura(t)


def _erro_imunidade(t):
    """Mensagem de erro para um alvo de imunidade inválido (ou "")."""
    t = str(t or "").strip()
    if not t:
        return "imunidade sem alvo"
    tipo, _, chave = t.partition(":") if ":" in t else ("dano", "", t)
    if tipo not in IMMUNE_KINDS:
        return f"imunidade com prefixo {tipo!r} (use dano:, condicao:, efeito: ou item:)"
    if not chave.strip():
        return f"imunidade {t!r} sem o que"
    if tipo == "dano" and chave not in DMG:
        return f"imunidade a dano {chave!r} (tipo inexistente)"
    if tipo == "condicao" and chave not in CONDS:
        return f"imunidade à condição {chave!r} (inexistente)"
    return ""


def validar_condicional(v, onde, c, campo="conditional", auto=False):
    """A circunstância de um efeito condicional (ou da ativação automática do
    item): o que se observa, como compara, de quem é."""
    if c is None:
        return
    if not isinstance(c, dict):
        v.err(onde, f"{campo} deveria ser objeto")
        return
    if not isinstance(c.get("enabled", False), bool):
        v.err(onde, f"{campo}.enabled deveria ser bool")
    kind = c.get("kind", "resource")
    v.choice(onde, f"{campo}.kind", kind, COND_KINDS)
    v.choice(onde, f"{campo}.op", c.get("op", "lte"), COND_OPS)
    if auto:
        if not isinstance(c.get("off", True), bool):
            v.err(onde, f"{campo}.off deveria ser bool")
    else:
        v.choice(onde, f"{campo}.who", c.get("who", "self"), COND_WHO)
    if not isinstance(c.get("percent", False), bool):
        v.err(onde, f"{campo}.percent deveria ser bool")
    if not c.get("enabled"):
        return
    t = c.get("target", "")
    if kind == "resource":
        v.choice(onde, f"{campo}.target", t, COND_RESOURCES)
        v.formula(onde, f"{campo}.value", c.get("value", "0"))
    elif kind == "attribute":
        v.choice(onde, f"{campo}.target", t, set(ROLL_TARGETS) - {"all"})
        v.formula(onde, f"{campo}.value", c.get("value", "0"))
        if c.get("percent"):
            v.err(onde, f"{campo}: porcentagem só vale para recurso (PV, PM...)")
    elif kind == "condition":
        if t not in CONDS:
            v.err(onde, f"{campo} pela condição {t!r} (inexistente)")
    elif not str(t).strip():
        v.err(onde, f"{campo} por item sem o nome do item: valeria qualquer item da ficha")


def _num(valor):
    try:
        return float(str(valor).strip())
    except ValueError:
        return None


def validar_visao_luz_adj(v, onde, tp, t, valor, campos, pre):
    """Adjacência, visão e luz — os tipos do sistema 0.2.0. `campos` é o
    efeito (ou o aplicado) e `pre` o prefixo dos campos ("" no efeito de item:
    per, lightDim...; "fx" no aplicado: fxPer, fxLightDim...)."""
    nome = (lambda k: k[0].lower() + k[1:]) if not pre else (lambda k: pre + k)
    if tp in ADJ_TYPES:
        # O sistema só soma a adjacência em "all", no atributo rolado e nas
        # categorias da rolagem (adjacencyMods): "arma:" e "conjuracao:" não
        # seriam lidos nunca.
        if t not in ROLL_TARGETS:
            v.err(onde, f"{tp} com alvo {t!r}: a adjacência só vale em 'all', num atributo ou numa categoria de rolagem")
        per = campos.get(nome("Per"), "1")
        v.formula(onde, nome("Per"), per)
        n = _num(per)
        if n is not None and n < 1:
            v.err(onde, f"{nome('Per')}={per!r}: o 'a cada' é de 1 criatura para cima")
        if _num(valor) == 0:
            v.err(onde, f"{tp} com valor 0 não soma nada")
    elif tp == "vision":
        if t not in VISION_MODES | {"keep"}:
            v.err(onde, f"visão com modo {t!r} (de fábrica: {sorted(VISION_MODES)} ou 'keep')")
        n = _num(valor)
        if n is not None and n < 0:
            v.err(onde, f"visão com alcance negativo {valor!r}")
    elif tp == "visionBlock":
        if t not in VISION_MODES:
            v.err(onde, f"impedir visão com modo {t!r}")
    elif tp == "light":
        escura = campos.get(nome("LightDark"), False)
        if not isinstance(escura, bool):
            v.err(onde, f"{nome('LightDark')} deveria ser bool")
        # A animação de luz numa fonte de escuridão é ignorada pelo Foundry (e
        # vice-versa): cada uma da sua lista.
        if escura and t not in DARK_ANIMS:
            v.err(onde, f"escuridão com animação {t!r} (as de escuridão: {sorted(DARK_ANIMS)})")
        elif not escura and t not in LIGHT_ANIMS:
            v.err(onde, f"luz com animação {t!r}")
        pri = campos.get(nome("LightPriority"), "0")
        v.formula(onde, nome("LightPriority"), pri)
        n_pri = _num(pri)
        if n_pri is not None and n_pri < 0:
            v.err(onde, f"{nome('LightPriority')}={pri!r}: a prioridade é de 0 para cima")
        forte = _num(valor)
        dim = campos.get(nome("LightDim"), "")
        v.formula(onde, nome("LightDim"), dim)
        if forte is not None and forte <= 0 and _num(dim) in (None, 0) and not str(dim).strip():
            v.err(onde, "luz sem raio nenhum (nem forte nem fraca): não acende")
        cor = campos.get(nome("LightColor"), "")
        if cor and not COR.match(str(cor)):
            v.err(onde, f"{nome('LightColor')}={cor!r} (#rrggbb ou vazio)")
        for k, lo, hi in (("LightAlpha", 0, 1), ("LightSpeed", 0, 10), ("LightIntensity", 1, 10)):
            x = campos.get(nome(k), "")
            v.formula(onde, nome(k), x)
            n = _num(x)
            if n is not None and not (lo <= n <= hi):
                v.err(onde, f"{nome(k)}={x!r} fora de {lo}–{hi}")


def validar_efeito(v, onde, e, leveled, degrau=False):
    v.choice(onde, "effect.type", e.get("type"), EFFECT_TYPES)
    v.choice(onde, "effect.polarity", e.get("polarity", "none"), POLARIDADES)
    v.choice(onde, "effect.nature", e.get("nature", "none"), NATUREZAS)
    if e.get("type") == "condition" and e.get("polarity") in ("positive", "negative"):
        esperado = "positive" if e.get("target") in COND_POSITIVAS else "negative"
        if e.get("polarity") != esperado:
            v.err(onde, f"efeito de condição {e.get('target')!r} com polaridade {e.get('polarity')!r} (é {esperado})")
    validar_condicional(v, onde, e.get("conditional"), "effect.conditional")
    v.choice(onde, "effect.level", e.get("level", "all"), LEVELS)
    v.formula(onde, "effect.value", e.get("value"))
    t, tp = e.get("target", "all"), e.get("type")
    if tp in ("bonus", "dice", "rollDice", "attr", "reroll1", "reroll6", "crit", "fumble", "autocrit"):
        if not _alvo_rolagem(t):
            v.err(onde, f"efeito {tp} com alvo de rolagem inválido {t!r}")
        if tp == "autocrit" and str(t).startswith("resistir:"):
            v.err(onde, "crítico automático numa resistência não faz nada")
    elif tp == "immune":
        msg = _erro_imunidade(t)
        if msg:
            v.err(onde, msg)
    elif tp == "action" and t not in ACTION_EFFECT_TARGETS:
        v.err(onde, f"efeito de ações com alvo {t!r} (acao:standard/movement/simple/reaction/turno ou corrida)")
    elif tp == "emanation" and not str(t).startswith("emanacao:"):
        v.err(onde, f"emanação com alvo {t!r} (emanacao:<ação que a aura dispara>)")
    elif tp == "stat" and t not in STAT_TARGETS:
        v.err(onde, f"efeito stat com alvo {t!r}")
    # A regeneração (sistema de 29/12): o recurso que volta 1 por rodada.
    elif tp == "regen" and t not in RES3:
        v.err(onde, f"regeneração com alvo {t!r} (hp, mp ou heroic)")
    elif tp in ("rd", "vuln"):
        dt = e.get("damageType", "")
        if dt not in DMG | {"", "all"}:
            v.err(onde, f"efeito {tp} com damageType {dt!r}")
        # No degrau (sistema de 23/12), o tipo vai também no alvo — é como o
        # sistema grava a RD de um efeito aplicado, e como a ficha a mostra.
        if t not in ("all", "") and not (degrau and t == dt):
            v.err(onde, f"efeito {tp}: o tipo de dano vai em damageType, não em target ({t!r})")
    elif tp == "damage":
        if not _alvo_de_dano(t):
            v.err(onde, f"efeito damage com alvo {t!r}: o sistema só soma dano de efeitos por tipagem de arma ('arma:<tag>'), item ('item:<nome>') ou tipo de criatura ('criatura:<tipo>:')")
    elif tp == "condition" and t not in CONDS:
        v.err(onde, f"efeito condition com condição {t!r}")
    elif tp in ADJ_TYPES | VISION_FX:
        validar_visao_luz_adj(v, onde, tp, t, e.get("value"), e, "")
    # Sistema de 07/12: "ação" restringe o alvo de ITEM a uma ação dele.
    if str(e.get("targetAction", "") or "").strip() and not str(t).startswith("item:"):
        v.err(onde, f"targetAction {e.get('targetAction')!r} num efeito sem alvo de item ({t!r})")


def validar_custo(v, onde, c):
    v.choice(onde, "cost.resource", c.get("resource"), COST_RES)
    v.choice(onde, "cost.level", c.get("level", "all"), COST_LEVELS)
    v.formula(onde, "cost.value", c.get("value"))


# A MARCA DO DANO NO ITEM da 0.41.0 ("ligeia:dano-no-item|<tipo>|<fórmula>|
# <recurso>" em fxTargetAction, num efeito que viajava no encantamento): desde
# o sistema de 23/12, 23:33, o dano que o encantamento faz as ações do item
# causarem é do próprio encantamento (fxEnchantDamage, no efeito que encanta).
# A marca não sai mais da oficina — a mesa e a migração a trocam pelo dano do
# encantamento.
MARCA_DANO_NO_ITEM = "ligeia:dano-no-item"


def validar_marca_de_dano(v, onde, ap, ta):
    v.err(onde, f"marca do dano no item da 0.41.0 ({ta!r}): o dano que o item passa a causar vai em fxEnchantDamage, no efeito que encanta")


def validar_parcelas(v, onde, campo, lista):
    """Parcelas de dano extra (a da ação e a do encantamento): fórmula, tipo, recurso, escalonamento."""
    if not isinstance(lista, list):
        v.err(onde, f"{campo} deveria ser uma lista")
        return
    for i, ex in enumerate(lista):
        if not isinstance(ex, dict):
            v.err(onde, f"{campo}[{i}] deveria ser um objeto")
            continue
        recurso = ex.get("resource", "hp")
        v.choice(onde, f"{campo}[{i}].resource", recurso, {"hp", "mp", "heroic"})
        if recurso == "hp" and ex.get("type", "") not in DMG | {"final", ""}:
            v.err(onde, f"{campo}[{i}].type {ex.get('type')!r}")
        if not isinstance(ex.get("scaling", False), bool):
            v.err(onde, f"{campo}[{i}].scaling deveria ser bool")
        if not str(ex.get("formula", "") or "").strip():
            v.err(onde, f"{campo}[{i}] sem fórmula")
        else:
            v.formula(onde, f"{campo}[{i}].formula", ex.get("formula"))


def validar_aplicavel(v, onde, ap, em_si=False):
    v.choice(onde, "applies.fxType", ap.get("fxType"), APPLIES_TYPES)
    v.choice(onde, "applies.fxPolarity", ap.get("fxPolarity", "none"), POLARIDADES)
    v.choice(onde, "applies.fxNature", ap.get("fxNature", "none"), NATUREZAS)
    if ap.get("fxType") == "condition" and ap.get("fxPolarity") in ("positive", "negative"):
        # A condição boa posta à força (resistida: "Vigor anula") atrapalha quem recebe.
        esperado = "positive" if ap.get("fxTarget") in COND_POSITIVAS and not ap.get("resist") else "negative"
        if ap.get("fxPolarity") != esperado:
            v.err(onde, f"applies de condição {ap.get('fxTarget')!r} com polaridade {ap.get('fxPolarity')!r} (é {esperado})")
    validar_condicional(v, onde, ap.get("conditional"), "applies.conditional")
    v.choice(onde, "applies.durationMode", ap.get("durationMode"), DURACOES)
    v.choice(onde, "applies.tickResource", ap.get("tickResource", "hp"), RES3)
    v.choice(onde, "applies.tickHealResource", ap.get("tickHealResource", "hp"), RES3)
    for f in ("fxValue", "durationRounds", "resistDc", "tickAmount", "tickHealAmount", "grantTempHp"):
        v.formula(onde, f"applies.{f}", ap.get(f, "0"))
    tp, t = ap.get("fxType"), ap.get("fxTarget", "")
    if tp == "condition" and t not in CONDS:
        v.err(onde, f"applies condition com condição {t!r}")
    if tp in ("rd", "vuln") and t not in DMG | {"all", ""}:
        v.err(onde, f"applies {tp} com tipo {t!r}")
    if tp == "damage" and not _alvo_de_dano(t):
        v.err(onde, f"applies damage com alvo {t!r} (use 'arma:<tag>', 'item:<nome>' ou 'criatura:<tipo>:')")
    # Sistema build 38: o efeito que CONCEDE itens.
    grants = ap.get("grants", [])
    if not isinstance(grants, list):
        v.err(onde, "applies.grants deveria ser lista")
        grants = []
    for j, g in enumerate(grants):
        if not isinstance(g, dict):
            v.err(onde, f"grants[{j}] deveria ser objeto")
            continue
        for f in ("enabled", "permanent"):
            if not isinstance(g.get(f, False), bool):
                v.err(onde, f"grants[{j}].{f} deveria ser bool")
        if g.get("itemType") not in GRANTABLE_TYPES:
            v.err(onde, f"grants[{j}] de tipo {g.get('itemType')!r} (o sistema concede {sorted(GRANTABLE_TYPES)})")
        if not re.match(r"^Compendium\.ligeia-livro-do-jogador\.[\w-]+\.Item\.\w{16}$", str(g.get("itemUuid", ""))):
            v.err(onde, f"grants[{j}].itemUuid {g.get('itemUuid')!r} não aponta para um item do compêndio")
        if not str(g.get("itemName", "")).strip() or not str(g.get("img", "")).strip():
            v.err(onde, f"grants[{j}] sem itemName ou img (o generate.py resolve)")
    if tp == "granted" and not grants:
        v.err(onde, "applies 'Aplicar item' (granted) sem itens para conceder")
    if grants and tp != "granted" and not ap.get("label"):
        v.err(onde, "applies que concede itens sem rótulo")
    # A REGENERAÇÃO é o efeito do sistema de 29/12 (pedido de 29/12, 17:43):
    # 1 ponto por rodada, que não acumula. A de antes (o tickHeal do efeito,
    # que soma de cada efeito) não volta para o compêndio.
    if str(ap.get("tickHealAmount", "0")).strip() not in ("0", ""):
        v.err(onde, f"applies.tickHealAmount={ap.get('tickHealAmount')!r}: a regeneração é o efeito \"regen\" do sistema (1 por rodada, não acumula)")
    if tp == "regen" and t not in RES3:
        v.err(onde, f"applies regen com alvo {t!r} (hp, mp ou heroic)")
    # Dano contínuo nunca passa de 1 por turno (regra da
    # mesa): nem mais, nem fórmula. A exceção é o VENENO da Criação de
    # Venenos (pedido de 23/12): o dano dele é o Dano do veneno a cada turno
    # — um número inteiro, de veneno, no efeito "☠ …" com a resistência.
    veneno = (str(ap.get("label", "")).startswith("☠ ") and ap.get("tickType") == "veneno"
              and ap.get("resist") is True and ap.get("fxTarget") == "dano_continuo")
    for campo in ("tickAmount",):
        valor = str(ap.get(campo, "0")).strip()
        if campo == "tickAmount" and veneno:
            if not re.fullmatch(r"[1-9]\d*", valor):
                v.err(onde, f"applies.tickAmount={ap.get(campo)!r}: o dano do veneno é um número inteiro, 1 ou mais")
            continue
        if valor not in ("0", "1", ""):
            v.err(onde, f"applies.{campo}={ap.get(campo)!r}: contínuo é sempre 1 por turno (ou 0)")
    # Sistema de 23/12: o ESCALONAMENTO — degraus que entram a cada falha na
    # resistência. Cada um é um efeito comum, com a falha em que entra (1 ou
    # mais) — ou 0 (sistema de 23/12, 13:38): entra JUNTO com o efeito, sem
    # falha nenhuma; é o vínculo (vinculos.mjs) e o de imediato do veneno. Os
    # que esperam uma falha só valem num efeito que pede resistência.
    degraus = ap.get("escalation", [])
    if not isinstance(degraus, list):
        v.err(onde, "applies.escalation deveria ser lista")
        degraus = []
    esperam = [d for d in degraus if isinstance(d, dict) and str(d.get("failure", "")) not in ("0",)]
    if esperam and not ap.get("resist"):
        v.err(onde, "applies com degraus que esperam uma falha, sem resistência por rodada (só o degrau 0 vale sem ela)")
    for j, d in enumerate(degraus):
        if not isinstance(d, dict):
            v.err(onde, f"escalation[{j}] deveria ser objeto")
            continue
        validar_efeito(v, f"{onde} escalation[{j}]", d, False, degrau=True)
        if not re.fullmatch(r"0|[1-9]\d*", str(d.get("failure", ""))):
            v.err(onde, f"escalation[{j}].failure={d.get('failure')!r}: a falha em que o degrau entra (0 = junto com o efeito; 1 ou mais)")
        marca = str(d.get("fromEscalation", "") or "")
        if marca not in ("", "vinculo"):
            v.err(onde, f"escalation[{j}] já marcado como entrado (fromEscalation={marca!r}) numa ação")
        if marca == "vinculo" and str(d.get("failure", "")) != "0":
            v.err(onde, f"escalation[{j}]: o vinculado entra junto com o efeito (falha 0)")
        # O degrau é resolvido com as @variáveis de quem o CARREGA: só na
        # ação "em si mesmo" (quem aplica é quem carrega) a fórmula vale igual.
        if "@" in str(d.get("value", "")) and not em_si:
            v.err(onde, f"escalation[{j}].value={d.get('value')!r}: fórmula num degrau de ação que atinge outros (o degrau usa as @variáveis de quem o carrega)")
        if d.get("type") == "condition" and not (str(ap.get("label", "")).startswith("☠ ") and ap.get("tickType") == "veneno"):
            v.err(onde, f"escalation[{j}]: condição num degrau fora do veneno (o sistema marca uma condição por efeito: ela tomaria o lugar da principal)")
    if tp == "restore" and t not in RESTORE_TARGETS:
        v.err(onde, f"applies restore com alvo {t!r} (PV, PM, PH ou uma ação a devolver)")
    if tp in ("bonus", "dice", "rollDice", "attr", "reroll1", "reroll6", "crit", "fumble", "autocrit") and not _alvo_rolagem(t):
        v.err(onde, f"applies {tp} com alvo {t!r}")
    if tp == "immune":
        msg = _erro_imunidade(t)
        if msg:
            v.err(onde, f"applies: {msg}")
    if tp == "action" and t not in ACTION_EFFECT_TARGETS:
        v.err(onde, f"applies de ações com alvo {t!r}")
    if tp == "emanation" and not str(t).startswith("emanacao:"):
        v.err(onde, f"applies de emanação com alvo {t!r}")
    v.choice(onde, "applies.fxSustain", ap.get("fxSustain", "none"), ACTION_COSTS)
    if tp == "stat" and t not in STAT_TARGETS:
        v.err(onde, f"applies stat com alvo {t!r}")
    if tp == "set" and t not in SET_TARGETS:
        v.err(onde, f"applies set (definir valor) com alvo {t!r}")
    # Sistema de 23/12, 21:37: o ENCANTAMENTO que faz as ações do item
    # aplicarem efeitos — o efeito que viaja (fxViaEnchant) vai dentro do
    # encantamento, com a duração e os usos dele. O de valor 0 sem nada que
    # viaje na ação cai na aplicação normal (validar_acao confere).
    for f in ("fxEnchant", "fxViaEnchant"):
        if not isinstance(ap.get(f, False), bool):
            v.err(onde, f"applies.{f} deveria ser bool")
    v.choice(onde, "applies.fxEnchantDurMode", ap.get("fxEnchantDurMode", ""), DURACOES | {""})
    v.choice(onde, "applies.fxEnchantSpendOn", ap.get("fxEnchantSpendOn", "use"), {"use", "hit"})
    for f in ("fxEnchantCount", "fxEnchantDurRounds", "fxEnchantUses"):
        v.formula(onde, f"applies.{f}", ap.get(f, "1") or "0")
    # Sistema de 23/12, 23:33: o DANO DO ENCANTAMENTO — parcelas com tipo que
    # as ações do item que causam dano passam a causar. Só no efeito que encanta.
    dano_enc = ap.get("fxEnchantDamage", [])
    if dano_enc:
        validar_parcelas(v, onde, "applies.fxEnchantDamage", dano_enc)
        if not ap.get("fxEnchant"):
            v.err(onde, "fxEnchantDamage num efeito que não encanta (o dano do encantamento só vale com fxEnchant)")
    if tp in ADJ_TYPES | VISION_FX:
        validar_visao_luz_adj(v, onde, tp, t, ap.get("fxValue"), ap, "fx")
    ta = str(ap.get("fxTargetAction", "") or "").strip()
    if ta.startswith(MARCA_DANO_NO_ITEM + "|"):
        validar_marca_de_dano(v, onde, ap, ta)
    elif ta and not str(t).startswith("item:"):
        v.err(onde, f"fxTargetAction {ap.get('fxTargetAction')!r} num efeito sem alvo de item ({t!r})")
    if not isinstance(ap.get("fxLightArea", False), bool):
        v.err(onde, "applies.fxLightArea deveria ser bool")
    if ap.get("fxLightArea") and tp != "light":
        v.err(onde, "fxLightArea marcado num efeito que não é luz")


def validar_animacao(v, onde, cfg, persistente):
    """Animação automática guardada como animação puxada (Automated Animations v8)."""
    if not isinstance(cfg, dict):
        v.err(onde, f"animação deveria ser objeto (é {type(cfg).__name__})")
        return
    menu = cfg.get("menu")
    v.choice(onde, "animação.menu", menu, {"ontoken", "range", "melee"})
    if cfg.get("version") != 5:
        v.err(onde, f"animação com version {cfg.get('version')!r}: o Automated Animations ignora flags abaixo da 5")
    if cfg.get("isEnabled") is not True or cfg.get("isCustomized") is not True:
        v.err(onde, "animação precisa de isEnabled e isCustomized verdadeiros (senão o AA a ignora)")
    if (cfg.get("metaData") or {}).get("origem") != MODULO:
        v.err(onde, "animação sem metaData.origem do módulo (a Criação de Magias não a reconheceria)")
    prim = cfg.get("primary") or {}
    vid = prim.get("video") or {}
    partes = [vid.get(k) for k in ("dbSection", "menuType", "animation", "variant", "color")]
    if not all(isinstance(x, str) and x for x in partes):
        v.err(onde, f"animação com vídeo incompleto {vid!r}")
        return
    chave = ".".join(partes)
    if AMBOS is not None and chave not in AMBOS:
        v.err(onde, f"animação {chave!r} não existe nas duas versões do JB2A (gratuito e Patreon)")
    esperado = {"range": "range", "melee": "melee"}.get(partes[0], "ontoken")
    if menu != esperado:
        v.err(onde, f"animação {chave!r} com menu {menu!r} (esperado {esperado!r})")
    if menu == "melee":
        # A troca por projétil precisa ser explícita: o padrão do AA ("on")
        # procuraria um arremesso que pode não existir no JB2A gratuito.
        troca = cfg.get("meleeSwitch") or {}
        tipo = (troca.get("options") or {}).get("switchType")
        v.choice(onde, "animação.meleeSwitch.switchType", tipo, {"off", "custom"})
        if tipo == "custom":
            tv = troca.get("video") or {}
            tchave = ".".join(str(tv.get(k, "")) for k in ("dbSection", "menuType", "animation", "variant", "color"))
            if AMBOS is not None and tchave not in AMBOS:
                v.err(onde, f"arremesso {tchave!r} não existe nas duas versões do JB2A")
    if vid.get("enableCustom"):
        v.err(onde, "animação automática não deve usar caminho personalizado")
    op = prim.get("options") or {}
    if menu == "ontoken":
        v.choice(onde, "animação.playOn", op.get("playOn"), PLAY_ON)
        if not (isinstance(op.get("size"), (int, float)) and op.get("size") > 0):
            v.err(onde, f"animação com tamanho {op.get('size')!r}")
    if persistente and not (menu == "ontoken" and op.get("persistent") is True):
        v.err(onde, "visual de efeito precisa ser no token e persistente (dura enquanto o efeito durar)")


def validar_acao(v, onde, a):
    v.choice(onde, "action.level", a.get("level", "all"), LEVELS)
    v.choice(onde, "action.targetMode", a.get("targetMode"), TARGET_MODES)
    v.choice(onde, "action.areaFilter", a.get("areaFilter", "all"), AREA_FILTERS)
    v.choice(onde, "action.damageResource", a.get("damageResource", "hp"), RES3)
    v.choice(onde, "action.healResource", a.get("healResource", "hp"), RES3 | {"hpTemp"})
    v.choice(onde, "action.persistTrigger", a.get("persistTrigger", "both"), {"turn", "enter", "both"})
    v.choice(onde, "action.animPlacement", a.get("animPlacement", "target"), {"cast", "target", "ranged"})
    if a.get("canRoll") or a.get("vsDifficulty"):
        # "nenhum": a rolagem é só 2d6 + o bônus da ação — o ataque das
        # armadilhas (o módulo acrescenta a opção à lista do sistema).
        v.choice(onde, "action.rollAttr", a.get("rollAttr"), ATTACK_ATTRS | {"nenhum"})
    # CD fixa OU a defesa do alvo: com as duas, o sistema exige as duas (o
    # Curar contra CD 10 e também contra a Esquiva de quem recebe a cura). Só
    # o ATAQUE que também precisa da CD (com dano: o objeto da Criar, criado e
    # arremessado, tem de existir e de acertar) pede as duas.
    if a.get("canRoll") and a.get("vsDifficulty") and not str(a.get("damage", "") or "").strip():
        v.err(onde, "ação contra CD fixa que também rola a defesa do alvo (canRoll e vsDifficulty juntos): é uma ou a outra")
    v.choice(onde, "action.defenseAttr", a.get("defenseAttr", "esquiva"), DEFENSE_ATTRS)
    v.choice(onde, "action.defenseAttr2", a.get("defenseAttr2", ""), DEFENSE_ATTRS)
    dt = a.get("damageType", "")
    if dt not in DMG | {"", "final"}:
        v.err(onde, f"action.damageType {dt!r}")
    for f in ("rollBonus", "rollDice", "fixedDifficulty", "damage", "heal", "range", "area",
              "costMp", "costHp", "costHeroic", "persistRounds", "lineWidth", "coneAngle"):
        v.formula(onde, f"action.{f}", a.get(f, ""))
    mv = a.get("movement", {})
    v.choice(onde, "movement.kind", mv.get("kind", "push"), MOVE_KINDS)
    v.choice(onde, "movement.who", mv.get("who", "targets"), {"self", "targets"})
    v.choice(onde, "movement.lateralSide", mv.get("lateralSide", "right"), {"left", "right"})
    v.formula(onde, "movement.distance", mv.get("distance", "0"))
    for ex in a.get("extraDamage", []):
        v.choice(onde, "extraDamage.resource", ex.get("resource", "hp"), RES3)
        v.formula(onde, "extraDamage.formula", ex.get("formula", ""))
    dr = a.get("drain")
    if dr is not None:
        if not isinstance(dr, dict):
            v.err(onde, "drain deveria ser objeto")
        else:
            v.choice(onde, "drain.resource", dr.get("resource", "mp"), COST_RES)
            v.choice(onde, "drain.from", dr.get("from", "both"), DRAIN_FROM)
            v.formula(onde, "drain.ratio", dr.get("ratio", "1"))
            if dr.get("enabled") and str(a.get("damage", "")).strip() == "" and not a.get("extraDamage"):
                v.err(onde, "dreno ligado numa ação que não causa dano: não há o que drenar")
    for i, rm in enumerate(a.get("removesEffects", [])):
        modo = rm.get("mode", "label")
        v.choice(onde, f"removesEffects[{i}].mode", modo, REMOVE_MODES)
        v.formula(onde, f"removesEffects[{i}].count", rm.get("count", ""))
        v.choice(onde, f"removesEffects[{i}].polarity", rm.get("polarity", "any"), REMOVE_POLARIDADES)
        v.choice(onde, f"removesEffects[{i}].nature", rm.get("nature", "any"), REMOVE_NATUREZAS)
        if not isinstance(rm.get("ask", False), bool):
            v.err(onde, f"removesEffects[{i}].ask deveria ser bool")
        if modo == "condition" and rm.get("value") not in CONDS:
            v.err(onde, f"removesEffects[{i}] pela condição {rm.get('value')!r} (inexistente)")
        if modo == "label" and not str(rm.get("value", "")).strip():
            v.err(onde, f"removesEffects[{i}] pelo nome, mas sem nome: não removeria nada")
    if "showInSheet" in a and not isinstance(a.get("showInSheet"), bool):
        v.err(onde, "action.showInSheet deveria ser bool")
    # Aplicar todos os efeitos, ou perguntar quais (29/11).
    if not isinstance(a.get("applyAllEffects", True), bool):
        v.err(onde, "action.applyAllEffects deveria ser bool")
    elif a.get("applyAllEffects") is False and len(a.get("appliesEffects", [])) < 2:
        v.err(onde, "ação que pergunta quais efeitos aplicar com menos de dois: não há o que escolher")
    # Transformação (29/11): o cardápio de formas, a duração e os PV.
    tfs = a.get("transforms", [])
    if not isinstance(tfs, list):
        v.err(onde, "action.transforms deveria ser lista")
        tfs = []
    for j, tf in enumerate(tfs):
        if not isinstance(tf, dict):
            v.err(onde, f"transforms[{j}] deveria ser objeto")
            continue
        v.string(onde, f"transforms[{j}].actorUuid", tf.get("actorUuid", ""))
        v.string(onde, f"transforms[{j}].actorName", tf.get("actorName", ""))
        if tf.get("actorUuid") and not re.match(r"^(Compendium\.|Actor\.)", tf["actorUuid"]):
            v.err(onde, f"transforms[{j}].actorUuid {tf['actorUuid']!r} não parece um UUID de ficha")
        if not isinstance(tf.get("enabled", True), bool):
            v.err(onde, f"transforms[{j}].enabled deveria ser bool")
    v.formula(onde, "action.transformRounds", a.get("transformRounds", "0"))
    v.choice(onde, "action.transformDurationMode", a.get("transformDurationMode", "rounds"), DURACOES)
    v.choice(onde, "action.persistDurationMode", a.get("persistDurationMode", "rounds"), DURACOES)
    if a.get("persistSustain", "none") != "none" and a.get("persistDurationMode", "rounds") not in ("rounds", "scene"):
        v.err(onde, "área sustentada com duração de tempo: o que é sustentado dura enquanto se paga a ação (cena)")
    if not isinstance(a.get("transformKeepHp", False), bool):
        v.err(onde, "action.transformKeepHp deveria ser bool")
    validar_custo_escolhido(v, onde, a)
    validar_invocacoes(v, onde, a)
    if "actionCost" not in a:
        v.err(onde, "ação sem actionCost (a ação da rodada que ela gasta — none, se nenhuma)")
    v.choice(onde, "action.actionCost", a.get("actionCost", "none"), ACTION_COSTS)
    v.choice(onde, "action.persistSustain", a.get("persistSustain", "none"), ACTION_COSTS)
    if a.get("persistSustain", "none") != "none" and not a.get("persistArea"):
        v.err(onde, "sustentação de emanação numa ação sem área persistente")
    # REAÇÕES AO SER ATACADO (sistema 0.2.0): custam a reação (a ficha impõe
    # o custo ao editar — o compêndio já nasce certo); o atributo da defesa é
    # um dos de rolagem; "a mesma rolagem dispara" só existe na de defesa.
    for campo in ("isDefense", "isReaction", "defenseRollTriggers"):
        if campo in a and not isinstance(a[campo], bool):
            v.err(onde, f"{campo} deveria ser bool")
    if a.get("isDefense") or a.get("isReaction"):
        if a.get("actionCost") != "reaction":
            v.err(onde, f"reação ao ser atacado com custo {a.get('actionCost')!r} (é sempre 'reaction')")
        if a.get("autoTrigger"):
            v.err(onde, "reação ao ser atacado numa ação de disparo automático")
    dra = a.get("defenseRollAttr", "")
    if dra and dra not in ATTACK_ATTRS:
        v.err(onde, f"defenseRollAttr {dra!r} não é atributo de rolagem")
    if (dra or a.get("defenseRollTriggers")) and not a.get("isDefense"):
        v.err(onde, "atributo/rolagem de defesa numa ação que não é reação de defesa")
    # Luz NA ÁREA (sistema de 07/12): acende no centro da área e fica presa a
    # um efeito na ficha de quem a acendeu, pela duração dele — a área pode
    # sumir na hora. Sem área no mapa, não tem onde acender.
    REGIOES = ("area", "aura", "cone", "line", "lineCustom")
    if any(ap.get("fxLightArea") for ap in a.get("appliesEffects", [])):
        if a.get("targetMode") not in REGIOES:
            v.err(onde, "luz na área numa ação sem área: não tem onde acender")
    # ANTI-MAGIA: vale na forma que a ação já tem — precisa de uma área.
    if "isAntiMagic" in a and not isinstance(a["isAntiMagic"], bool):
        v.err(onde, "isAntiMagic deveria ser bool")
    if a.get("isAntiMagic") and a.get("targetMode") not in REGIOES:
        v.err(onde, "anti-magia numa ação sem área: não tem zona para valer")
    # EMPURRAR PARA FORA (sistema de 20/12): o alvo sai da área que disparou a
    # ação — a que ela pôs no mapa, ou a emanação dela. Sem área, não há de
    # onde empurrar.
    if any(ap.get("fxType") == "pushOut" for ap in a.get("appliesEffects", [])):
        if a.get("targetMode") not in REGIOES:
            v.err(onde, "empurrar para fora numa ação sem área: não há de onde empurrar")
    # O mesmo, no bloco de movimento (o caminho normal desde o sistema de 20/12,
    # build _11): a área é a que esta ação cria.
    mv = a.get("movement") or {}
    if mv.get("enabled") and mv.get("kind") == "outOfArea" and a.get("targetMode") not in REGIOES:
        v.err(onde, "movimento para fora da área numa ação sem área: não há de onde empurrar")
    # BARREIRA (sistema de 20/12): a área fica entre o golpe e quem está
    # dentro — precisa da emanação contínua (sem área não há casca) e da
    # rolagem da conjuração (é ela que fica congelada e vira a barreira).
    if "isBarrier" in a and not isinstance(a["isBarrier"], bool):
        v.err(onde, "isBarrier deveria ser bool")
    for caixa in ("barrierAll", "barrierAllies", "barrierEnemies"):
        if caixa in a and not isinstance(a[caixa], bool):
            v.err(onde, f"{caixa} deveria ser bool")
    if a.get("isBarrier"):
        if not a.get("persistArea") or a.get("targetMode") not in REGIOES:
            v.err(onde, "barreira sem emanação contínua: sem área no mapa não há casca")
        if not a.get("canRoll"):
            v.err(onde, "barreira sem rolagem: o sistema congela a rolagem da conjuração — sem ela, a barreira não barra nada")
    # "Serve contra": só faz sentido numa reação oferecida no ataque.
    dvs = a.get("defenseVs", "any")
    if dvs not in DEFENSE_VS:
        v.err(onde, f"defenseVs {dvs!r} (any/magic/mundane)")
    elif dvs != "any" and not (a.get("isDefense") or a.get("isReaction")):
        v.err(onde, f"defenseVs {dvs!r} numa ação que não é reação ao ser atacado")
    # GATILHO POR ROLAGEM: a ação dispara sozinha quando uma rolagem sai de um
    # lado do número (o Efeito Colateral: Conjuração ≤ 12 com a palavra).
    validar_gatilho(v, onde, a.get("rollTrigger"))
    # CONJURAR EQUIPAMENTOS.
    conj = a.get("itemSummons", [])
    if not isinstance(conj, list):
        v.err(onde, "itemSummons deveria ser lista")
        conj = []
    if conj:
        v.formula(onde, "itemSummonCount", a.get("itemSummonCount", "1"))
    for k, x in enumerate(conj):
        o = f"{onde} › equipamento {k}"
        if not isinstance(x, dict):
            v.err(o, "entrada de equipamento deveria ser objeto")
            continue
        if x.get("where", "self") not in ITEM_SUMMON_WHERE:
            v.err(o, f"onde {x.get('where')!r} (self/target/ground)")
        if x.get("durationMode", "scene") not in SUMMON_DURATION_MODES:
            v.err(o, f"duração {x.get('durationMode')!r}")
        for campo in ("count", "rounds"):
            v.formula(o, campo, x.get(campo, "0"))
        if not str(x.get("itemUuid", "") or "").strip() and not str(x.get("itemName", "") or "").strip():
            v.err(o, "equipamento sem código nem nome (um marcador precisa dizer o que cabe ali)")
        if x.get("where") == "target" and a.get("targetMode") in ("self", "none"):
            v.err(o, "equipamento na ficha do alvo numa ação sem alvo")
    v.formula(onde, "action.summonCount", a.get("summonCount", "1"), gasto=True)
    for i, elo in enumerate(a.get("chainActions", [])):
        v.choice(onde, f"chainActions[{i}].when", elo.get("when", "hit"), CHAIN_WHEN)
        v.choice(onde, f"chainActions[{i}].targets", elo.get("targets", "own"), CHAIN_TARGETS)
        r = ler_ref(elo.get("ref"))
        if r is None or r["tipo"] != "action":
            v.err(onde, f"chainActions[{i}] com referência {elo.get('ref')!r}: a cadeia só encadeia ações (\"action|id|índice|nome\")")
    for i, pre in enumerate(a.get("preActivations", [])):
        r = ler_ref(pre.get("ref"))
        if r is None or r["tipo"] not in REF_KINDS:
            v.err(onde, f"preActivations[{i}] com referência {pre.get('ref')!r} fora do formato \"tipo|id|índice|nome\"")
    if a.get("aaConfig"):
        validar_animacao(v, f"{onde} › animação", a["aaConfig"], False)
        if a.get("aaEnabled") is not True or not a.get("aaName"):
            v.err(onde, "ação com animação automática precisa de aaEnabled e aaName")
    viajam = [ap for ap in a.get("appliesEffects", []) if ap.get("fxViaEnchant")]
    if viajam and not any(ap.get("fxEnchant") for ap in a.get("appliesEffects", [])):
        v.err(onde, "efeito \"aplicar pelas ações do item encantado\" sem nenhum efeito que encante na ação: ele não chega a lugar nenhum")
    for i, ap in enumerate(a.get("appliesEffects", [])):
        tem_dano = any(str((x or {}).get("formula", "") or "").strip() for x in (ap.get("fxEnchantDamage") or []))
        if ap.get("fxEnchant") and not viajam and not tem_dano and str(ap.get("fxValue", "0")) in ("0", ""):
            v.err(onde, f"aplica[{i}]: encantamento com valor 0, sem dano e nada que viaje nele é descartado pelo sistema")
        validar_aplicavel(v, f"{onde} › aplica[{i}] {ap.get('label', '')[:30]}", ap, em_si=a.get("targetMode") == "self")
        if ap.get("fxAaConfig"):
            validar_animacao(v, f"{onde} › aplica[{i}] › visual", ap["fxAaConfig"], True)
            if not ap.get("fxAaName") or ap.get("fxAaPersist") is not True:
                v.err(onde, f"aplica[{i}] com visual automático precisa de fxAaName e fxAaPersist")
        # Sem rolagem, a "CD = resultado da conjuração/ataque" vira 0 e a
        # condição cai no primeiro teste: use CD fixa ou "refazer a cada rodada".
        if (ap.get("resist") and ap.get("resistVsCast") and not ap.get("resistReroll")
                and not (a.get("canRoll") or a.get("vsDifficulty"))):
            v.err(onde, f"aplica {ap.get('label', '')[:30]!r} com resistência contra a rolagem, "
                        "mas a ação não rola: a CD seria 0")


def validar_gatilho(v, onde, g):
    if g is None:
        return
    if not isinstance(g, dict):
        v.err(onde, "rollTrigger deveria ser {enabled, attr, op, value, word, magicOnly, anyItem}")
        return
    for b in ("enabled", "magicOnly", "anyItem"):
        if b in g and not isinstance(g[b], bool):
            v.err(onde, f"rollTrigger.{b} deveria ser bool")
    v.choice(onde, "rollTrigger.attr", g.get("attr", ""), ATTACK_ATTRS | {""})
    v.choice(onde, "rollTrigger.op", g.get("op", "lte"), TRIGGER_OPS)
    v.formula(onde, "rollTrigger.value", g.get("value", "12"))
    w = g.get("word", "")
    if not isinstance(w, str) or (w and not re.fullmatch(r"[a-z]+", w)):
        v.err(onde, f"rollTrigger.word {w!r}: o id da palavra arcana (minúsculas, sem acento), ou vazio")
    elif w and g.get("enabled") and not g.get("magicOnly"):
        v.err(onde, "rollTrigger com palavra arcana sem 'só vindo de magia' (só magia tem palavra)")


def validar_custo_escolhido(v, onde, a):
    """variableCost (build 30): o recurso que se escolhe gastar na ativação e
    o que cada ponto amplia (fórmulas com @gasto)."""
    vc = a.get("variableCost")
    if vc is None:
        return
    if not isinstance(vc, dict):
        v.err(onde, "variableCost deveria ser objeto")
        return
    if not isinstance(vc.get("enabled", False), bool):
        v.err(onde, "variableCost.enabled deveria ser bool")
    v.choice(onde, "variableCost.resource", vc.get("resource", "mp"), COST_RES)
    for f in ("min", "max"):
        v.formula(onde, f"variableCost.{f}", vc.get(f, ""))
    v.string(onde, "variableCost.label", vc.get("label", ""))
    for f in VC_BONUS:
        v.formula(onde, f"variableCost.{f}", vc.get(f, ""), gasto=True)
    if not vc.get("enabled"):
        return
    bonus = {f: str(vc.get(f, "")).strip() for f in VC_BONUS}
    if not any(bonus.values()) and not str(vc.get("label", "")).strip():
        v.err(onde, "custo escolhido ligado que não amplia nada e não explica o gasto")
    for f in ("areaBonus", "rangeBonus", "rollBonus"):
        if re.search(r"\d*d\d", bonus[f].replace("@gasto", "1")):
            v.err(onde, f"variableCost.{f} com dados ({bonus[f]!r}): só dano e cura aceitam dados")
    if bonus["areaBonus"] and a.get("targetMode") not in ("area", "aura", "line", "cone", "lineCustom"):
        v.err(onde, f"custo escolhido amplia a área, mas a ação é de alvo {a.get('targetMode')!r}")


def validar_invocacoes(v, onde, a):
    """summons (build 30): as criaturas que a ação invoca. Sem ficha (actorUuid
    vazio) a entrada é um marcador — tem de dizer, no nome, o que cabe ali."""
    lista = a.get("summons", [])
    if not isinstance(lista, list):
        v.err(onde, "summons deveria ser lista")
        return
    for i, sm in enumerate(lista):
        lugar = f"{onde} › invoca[{i}]"
        if not isinstance(sm, dict):
            v.err(lugar, "invocação deveria ser objeto")
            continue
        v.string(lugar, "summons.actorUuid", sm.get("actorUuid", ""))
        v.string(lugar, "summons.actorName", sm.get("actorName", ""))
        v.choice(lugar, "summons.disposition", sm.get("disposition", "same"), SUMMON_DISPOSITIONS)
        v.formula(lugar, "summons.count", sm.get("count", "1"), gasto=True)
        v.formula(lugar, "summons.rounds", sm.get("rounds", "0"), gasto=True)
        for f in ("giveControl", "hidden", "enabled", "useGlobalCount", "ownSheet"):
            if not isinstance(sm.get(f, True), bool):
                v.err(lugar, f"summons.{f} deveria ser bool")
        v.choice(lugar, "summons.sustain", sm.get("sustain", "none"), ACTION_COSTS)
        v.choice(lugar, "summons.durationMode", sm.get("durationMode", "rounds"), DURACOES)
        if not sm.get("actorUuid") and not str(sm.get("actorName", "")).strip():
            v.err(lugar, "marcador de invocação sem nome: ninguém saberia que ficha arrastar")
        if sm.get("actorUuid") and not re.match(r"^(Compendium\.|Actor\.)", sm["actorUuid"]):
            v.err(lugar, f"summons.actorUuid {sm['actorUuid']!r} não parece um UUID de ficha")


TIPOS_DANO_ROTULO = ("Corte", "Perfuração", "Concussão", "Ácido", "Fogo", "Frio", "Raio", "Veneno",
                     "Energia", "Necrótico", "Radiante", "Sônico", "Psíquico")
_ROTULO_ESCALONADO = re.compile(r"(?:=|\()\s*(?:%s)\s\+(?:\d+|Nível)" % "|".join(TIPOS_DANO_ROTULO))


def validar_escalonamento(v, onde, tipo, s):
    """Dano escalonado ("+N" no livro) — ver enhance_dano.py."""
    escala_magia = escalonamento_da_magia(s.get("description", "")) if tipo == "magia" else None
    for i, a in enumerate(s.get("actions", [])):
        if str(a.get("damage", "")).strip() == "" or a.get("damageResource", "hp") != "hp":
            continue
        lugar = f"{onde} › ação[{i}] {a.get('label', '')[:34]}"
        esc = bool(a.get("scalingDamage"))
        if a.get("damageType") == "final":
            if esc:
                v.err(lugar, "dano final não escala")
            continue
        if tipo == "equipamento" and (a.get("isWeapon") or a.get("label", "").startswith("Ataque —")) and not esc:
            v.err(lugar, "ataque de arma sem dano escalonado (o livro dá \"Dano Base: Tipo +N\")")
        # O que a magia dispara ("↳": o raio em volta do alvo do Relâmpago, dano bruto) não é a linha "Dano:".
        if escala_magia is not None and esc != escala_magia and not str(a.get("label", "")).startswith("↳"):
            v.err(lugar, f"dano {'escalonado' if escala_magia else 'fixo'} na descrição, "
                         f"{'escalonado' if esc else 'fixo'} na ação")
        if _ROTULO_ESCALONADO.search(a.get("label", "")) and not esc:
            v.err(lugar, "o rótulo diz \"Tipo +N\" mas o dano não está escalonado")


def _dobrar(s):
    """Sem acento, minúsculo, espaços simples (como o sistema compara nomes de efeito)."""
    import unicodedata
    t = "".join(c for c in unicodedata.normalize("NFD", str(s or "")) if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", t.strip().lower())


def validar_nomes(v, onde, doc):
    """O NOME DOS EFEITOS (pedido de 23/12, 16:47 — esmodules/nomes.mjs): todo efeito
    aplicado começa pelo nome do item de onde vem — menos o veneno ("☠ …") e o que o
    próprio item tira pelo nome. Vale no item e nos traços e habilidades-chave que ele
    traz (o "antes" de um encantamento é o item como ele era, e fica como era)."""
    itens = [doc] + list((doc.get("system") or {}).get("grantedTraits") or []) + list((doc.get("system") or {}).get("keySkills") or [])
    for it in itens:
        nome = _dobrar(it.get("name"))
        acoes = (it.get("system") or {}).get("actions") or []
        tirados = [_dobrar(r.get("value")) for a in acoes for r in (a.get("removesEffects") or [])
                   if (r.get("mode") or "label") == "label" and str(r.get("value") or "").strip()]
        for i, a in enumerate(acoes):
            for ap in a.get("appliesEffects") or []:
                rot = str(ap.get("label") or "")
                if rot.startswith("☠") or any(t and t in _dobrar(rot) for t in tirados):
                    continue
                r = _dobrar(rot)
                if not (r.startswith(nome) and (len(r) == len(nome) or not r[len(nome)].isalnum())):
                    v.err(f"{onde} › {it.get('name')} › ação[{i}]", f"o efeito {rot[:40]!r} não tem o nome do item (nomes.mjs)")


def validar_auto_refs(v, onde, doc):
    """As ações que o item dispara nele mesmo (antes da rolagem ou em cadeia):
    a referência leva o id do PRÓPRIO item — senão o select da ficha não marca a
    opção e a primeira edição da ficha a apaga —, aponta para uma ação que
    existe, não para a própria, e a ação disparada não cobra mana (a principal
    já cobrou)."""
    s = doc.get("system") or {}
    acoes = s.get("actions", [])
    nome = str(doc.get("name", "")).replace("|", "/")
    meu_id = doc.get("_id", "")
    for i, a in enumerate(acoes):
        elos = [("preActivations", e) for e in a.get("preActivations", [])] + \
               [("chainActions", e) for e in a.get("chainActions", [])]
        for campo, elo in elos:
            r = ler_ref(elo.get("ref"))
            if r is None or r["tipo"] != "action":
                continue
            if r["nome"] != nome and r["id"] != meu_id:
                continue
            lugar = f"{onde} › ação[{i}] › {campo}"
            if meu_id and r["id"] != meu_id:
                v.err(lugar, f"referência à própria ação sem o id do item ({r['id']!r} em vez de {meu_id!r})")
            if r["nome"] != nome:
                v.err(lugar, f"referência à própria ação com o nome {r['nome']!r} em vez de {nome!r}")
            if not 0 <= r["indice"] < len(acoes):
                v.err(lugar, f"referência à ação {r['indice']}, que não existe (o item tem {len(acoes)})")
                continue
            if r["indice"] == i:
                v.err(lugar, "a ação dispara a si mesma")
            alvo = acoes[r["indice"]]
            # Exceção: o gatilho do GOLPE CRÍTICO de um item (Senhor dos
            # Ventos, Senhor dos Mares) — o livro cobra 1 PM a cada vez que a
            # magia sai do crítico, e o ataque em si não cobrou mana nenhuma.
            critico = campo == "chainActions" and elo.get("when") == "crit"
            if str(alvo.get("costMp", "0")) not in ("0", "") and not critico:
                v.err(lugar, f"a ação disparada {alvo.get('label', '')[:30]!r} cobra {alvo.get('costMp')} PM: a mana sai só na ação que se usa")


def validar_conjuracao(v, onde, s):
    """Sessão 11: "Para conjurar uma magia você deve rolar Conjuração contra um
    alvo 10 ou oposta a uma rolagem específica dos alvos (descrita na magia)".
    A ação que CONJURA (gasta a mana da magia ou a ação de conjurar) rola: contra
    a defesa dos alvos, contra a CD que o texto descreve ou contra 10. Ficam de
    fora o que vem junto ("↳", e o que outra ação dispara) e o que só mexe no
    que a magia deixou de pé ("Remoldar ...", com o movimento e sem PM)."""
    acoes = s.get("actions", [])
    disparadas = set()
    for a in acoes:
        for elo in (a.get("preActivations") or []) + (a.get("chainActions") or []):
            r = ler_ref((elo or {}).get("ref"))
            if r and r["tipo"] == "action":
                disparadas.add(r["indice"])
    for i, a in enumerate(acoes):
        if i in disparadas or a.get("canRoll") or a.get("vsDifficulty"):
            continue
        rotulo = str(a.get("label", ""))
        if rotulo.startswith("↳") or rotulo.startswith("Remoldar "):
            continue
        if str(a.get("costMp", "0")).strip() not in ("", "0") or a.get("actionCost") not in (None, "none", "free"):
            v.err(f"{onde} › ação[{i}] {rotulo[:34]}",
                  "magia que se conjura sem rolagem: a Conjuração rola contra 10 ou oposta a uma rolagem dos alvos (Sessão 11)")


def validar_classes(v, onde, tipo, s):
    """Todo efeito do compêndio sai CLASSIFICADO (sistema de 29/11): sem
    classe, ele escapa de Cancelar Magia, de Restaurar e do Rompimento. O que
    uma magia aplica é mágico; "none" na polaridade só no que não ajuda nem
    atrapalha (o filtro de área, o lembrete)."""
    for i, a in enumerate(s.get("actions", [])):
        for j, ap in enumerate(a.get("appliesEffects", [])):
            lugar = f"{onde} › ação[{i}] › aplica[{j}] {ap.get('label', '')[:30]}"
            if ap.get("fxNature") not in ("magical", "natural"):
                v.err(lugar, f"efeito sem natureza (fxNature {ap.get('fxNature')!r}): nenhuma dissipação por natureza o alcança")
            elif tipo == "magia" and ap.get("fxNature") != "magical":
                v.err(lugar, "efeito de magia que não é mágico: Cancelar Magia não o anularia")
            if ap.get("fxPolarity") not in ("positive", "negative") and ap.get("fxType") != "areaFilter":
                v.err(lugar, f"efeito sem polaridade (fxPolarity {ap.get('fxPolarity')!r}): Restaurar e o Rompimento não o veem")
    for e in s.get("effects", []):
        lugar = f"{onde} › efeito {e.get('label', '')[:30]}"
        if e.get("nature") not in ("magical", "natural"):
            v.err(lugar, f"efeito de item sem natureza ({e.get('nature')!r})")
        elif tipo == "magia" and e.get("nature") != "magical":
            v.err(lugar, "efeito de magia que não é mágico")
        if e.get("polarity") not in ("positive", "negative") and e.get("type") not in ("areaFilter", "info"):
            v.err(lugar, f"efeito de item sem polaridade ({e.get('polarity')!r})")


def validar_sistema(v, onde, tipo, s):
    validar_escalonamento(v, onde, tipo, s)
    leveled = tipo in ("habilidade", "complicacao")
    if tipo in ("habilidade", "complicacao"):
        v.choice(onde, "level", s.get("level"), {"B", "A", "E"})
    campos_xp = {"habilidade": ("costBasic", "costAdvanced", "costSpecial"),
                 "complicacao": ("xp",)}.get(tipo, ())
    for c in campos_xp:
        v.formula(onde, c, s.get(c))
    if tipo == "complicacao":
        # Sistema build 36: UM valor de XP (o de criação), sempre escrito —
        # vazio é o padrão do sistema (20), e há complicações de 10.
        if not str(s.get("xp", "")).strip():
            v.err(onde, "complicação sem XP escrito (vazio vira o padrão do sistema)")
        for velho in ("xpBasic", "xpAdvanced", "xpSpecial"):
            if velho in s:
                v.err(onde, f"{velho}: a complicação tem um XP só (system.xp) desde o build 36")
    if tipo == "magia":
        v.choice(onde, "tier", s.get("tier"), {"Menor", "Intermediária", "Maior"})
        validar_conjuracao(v, onde, s)
    if "mode" in s:
        v.choice(onde, "mode", s.get("mode"), {"passive", "active"})
        if not isinstance(s.get("active"), bool):
            v.err(onde, "active deveria ser bool")
        v.choice(onde, "actionCost (ligar o item)", s.get("actionCost", "none"), ACTION_COSTS)
        sus = s.get("sustain") or {}
        if not isinstance(sus, dict) or not isinstance(sus.get("enabled", False), bool):
            v.err(onde, "sustain do item deveria ser {enabled, action}")
        else:
            v.choice(onde, "sustain.action", sus.get("action", "simple"), ACTION_COSTS)
        # Ativação automática (29/11): o item se liga sozinho — só faz sentido
        # num item que se liga (modo ativo).
        auto = s.get("autoActivate")
        validar_condicional(v, onde, auto, "autoActivate", auto=True)
        if isinstance(auto, dict) and auto.get("enabled") and s.get("mode") != "active":
            v.err(onde, "ativação automática num item passivo (ele não liga nem desliga)")
        # Sistema de 29/12: a DURAÇÃO LIGADO — o item ativável desliga sozinho
        # ao fim dela. Vazio = sem duração (até alguém desligar); cena e
        # permanente não acabam sozinhos (são o "sem duração").
        dur = s.get("activeDurMode", "")
        v.choice(onde, "activeDurMode (duração ligado)", dur, DURACAO_LIGADO)
        if dur:
            if s.get("mode") != "active":
                v.err(onde, "duração ligado num item passivo (ele não liga nem desliga)")
            v.formula(onde, "activeDurRounds", s.get("activeDurRounds", "1"))
        # O prazo é marcado pelo sistema AO LIGAR: no compêndio fica zerado.
        if s.get("activeRemaining", 0) not in (0, None) or s.get("activeUntil") is not None:
            v.err(onde, "activeRemaining/activeUntil: o prazo é do sistema, marcado ao ligar (no compêndio, 0 e vazio)")
    if tipo in TIPOS_COM_ACAO and not s.get("actions"):
        v.err(onde, "item sem nenhuma ação (todo item de jogo tem a dele: executar o efeito ou rolar)")
    for e in s.get("effects", []):
        validar_efeito(v, f"{onde} › efeito {e.get('label', '')[:30]}", e, leveled)
    for c in s.get("costs", []):
        validar_custo(v, f"{onde} › custo", c)
    for i, a in enumerate(s.get("actions", [])):
        validar_acao(v, f"{onde} › ação[{i}] {a.get('label', '')[:34]}", a)
    # Um gatilho que só olha o PRÓPRIO item, num item que não rola nada,
    # nunca dispara (o Efeito Colateral mora na complicação e olha a magia).
    rola = any(a.get("canRoll") or a.get("vsDifficulty") for a in s.get("actions", []))
    for i, a in enumerate(s.get("actions", [])):
        g = a.get("rollTrigger") or {}
        if isinstance(g, dict) and g.get("enabled") and not g.get("anyItem") and not rola:
            v.err(f"{onde} › ação[{i}] {a.get('label', '')[:34]}",
                  "gatilho por rolagem que só olha este item, num item que não rola: nunca dispara (marque 'qualquer item da ficha')")
    validar_classes(v, onde, tipo, s)
    if tipo == "equipamento":
        if not isinstance(s.get("qty"), int):
            v.err(onde, "qty deveria ser inteiro")
        # Sistema de 07/12: a DUREZA do equipamento (2d6 + dureza no chão;
        # cada acerto tira 1; em 0 quebra). Inteiro de 0 a 20.
        if "dureza" in s and (not isinstance(s["dureza"], int) or isinstance(s["dureza"], bool)
                              or not 0 <= s["dureza"] <= 20):
            v.err(onde, f"dureza {s['dureza']!r}: inteiro de 0 a 20")
        if not isinstance(s.get("tags"), list):
            v.err(onde, "tags deveria ser lista")
        # Sistema build 37: o preço é o CUSTO nas quatro peças (o que a ficha
        # cobra ao arrastar). O texto livre de antes fica vazio — com conteúdo,
        # a ficha o mostra como "preço antigo".
        custo = s.get("cost")
        if (not isinstance(custo, dict) or set(custo) != {"platina", "ouro", "prata", "cobre"}
                or not all(isinstance(x, int) and not isinstance(x, bool) and x >= 0 for x in custo.values())):
            v.err(onde, f"cost deveria ser {{platina, ouro, prata, cobre}} em inteiros ≥ 0: {custo!r}")
        if str(s.get("price", "")).strip():
            v.err(onde, f"price em texto ({s.get('price')!r}): desde o build 37 o preço é o cost em moedas")
    if tipo == "heranca":
        v.formula(onde, "cost (XP de criação)", s.get("cost"))
    if tipo == "raca":
        v.choice(onde, "size", s.get("size"), SIZES)
        v.formula(onde, "moveBonus", s.get("moveBonus"))
        v.formula(onde, "creationXp (XP de raça)", s.get("creationXp"))
    if tipo in ("vocacao", "carreira"):
        # Sistema de 16/12: a carreira concede PV e PM como a vocação. O bônus
        # vai nos campos da definição (somam-se e saem junto com ela), não num
        # traço concedido — esse fica na ficha mesmo sem a definição.
        v.formula(onde, "hpBonus", s.get("hpBonus"))
        v.formula(onde, "mpBonus", s.get("mpBonus"))
        for snap in s.get("grantedTraits", []):
            for e in (snap.get("system") or {}).get("effects") or []:
                if e.get("type") == "stat" and e.get("target") in ("hp", "mp"):
                    v.err(f"{onde} ⟶ traço {snap.get('name')}",
                          "PV/PM máximos num traço concedido: vão nos Bônus de PV/PM da vocação ou da carreira")
    if tipo == "vocacao":
        prog = s.get("progressionList")
        if not isinstance(prog, list) or not all(isinstance(x, str) and x for x in prog):
            v.err(onde, "progressionList deveria ser uma lista de nomes")
        elif not prog:
            v.err(onde, "vocação sem Lista de Progressão (o livro dá uma a cada vocação)")
        else:
            dup = set(prog) & set(s.get("skillList", []))
            if dup:
                v.err(onde, f"habilidade nas duas listas (custaria o dobro na criação): {sorted(dup)}")
    elif "progressionList" in s:
        v.err(onde, "progressionList fora da vocação: o sistema só lê a da vocação")
    if tipo in ("raca", "heranca", "vocacao", "organizacao", "carreira"):
        if not isinstance(s.get("skillList"), list):
            v.err(onde, "skillList deveria ser lista")
    for snap in s.get("grantedTraits", []):
        validar_sistema(v, f"{onde} ⟶ traço {snap['name']}", "traco", snap["system"])
    for snap in s.get("keySkills", []):
        validar_sistema(v, f"{onde} ⟶ chave {snap['name']}", "habilidade", snap["system"])


def main(root=ROOT):
    v = V()
    total = 0
    src = os.path.join(root, "packs-source")
    por_uuid = {}
    docs = []
    for pack in sorted(os.listdir(src)):
        for fn in sorted(os.listdir(os.path.join(src, pack))):
            d = json.load(open(os.path.join(src, pack, fn), encoding="utf-8"))
            total += 1
            docs.append((pack, d))
            por_uuid[f"Compendium.ligeia-livro-do-jogador.{pack}.Item.{d['_id']}"] = d
            validar_sistema(v, f"{pack}/{d['name']}", d["type"], d["system"])
            validar_auto_refs(v, f"{pack}/{d['name']}", d)
            validar_nomes(v, f"{pack}/{d['name']}", d)
            # O dado de melhoria da raça (a Criação Rápida de Personagem o oferece).
            if d["type"] == "raca":
                dados = ((d.get("flags") or {}).get("ligeia-livro-do-jogador") or {}).get("dadoDeMelhoria")
                if (not isinstance(dados, list) or not dados
                        or not set(dados) <= {"forca", "agilidade", "vigor", "mente", "percepcao"}):
                    v.err(f"{pack}/{d['name']}", f"raça sem dado de melhoria válido nas flags: {dados!r}")
            # A animação fica nas ações: uma animação no ITEM tocaria como
            # reserva e voltaria depois de removida da ação.
            if (d.get("flags") or {}).get("autoanimations"):
                v.err(f"{pack}/{d['name']}", "flags.autoanimations no item (use a animação da ação)")
    # Os itens que os efeitos concedem (build 38) existem, no compêndio do tipo
    # deles, com o mesmo nome.
    for pack, d in docs:
        for a in d["system"].get("actions", []):
            for ap in a.get("appliesEffects", []):
                for g in ap.get("grants", []):
                    alvo = por_uuid.get(g.get("itemUuid", ""))
                    lugar = f"{pack}/{d['name']} › {ap.get('label', '')[:40]}"
                    if alvo is None:
                        v.err(lugar, f"concede {g.get('itemName')!r}, que não existe ({g.get('itemUuid')})")
                    elif alvo["name"] != g.get("itemName") or alvo["type"] != g.get("itemType"):
                        v.err(lugar, f"concede {g.get('itemName')!r} ({g.get('itemType')}), mas o item é {alvo['name']!r} ({alvo['type']})")
                    elif not any(g["itemUuid"].startswith(f"Compendium.ligeia-livro-do-jogador.{pk}.") for pk in GRANT_PACKS.get(alvo["type"], ())):
                        v.err(lugar, f"concede {g.get('itemName')!r} de um compêndio que não é o do tipo dele")
    # Instantâneos (traços concedidos e habilidades-chave) que apontam para um
    # item do compêndio têm de ser idênticos a ele: é o que a ficha recria.
    for pack, d in docs:
        for campo in ("grantedTraits", "keySkills"):
            for snap in d["system"].get(campo, []):
                uuid = snap.get("sourceUuid")
                if not uuid:
                    continue
                alvo = por_uuid.get(uuid)
                if alvo is None:
                    v.err(f"{pack}/{d['name']}", f"{campo} {snap['name']!r} aponta para {uuid} inexistente")
                elif alvo["name"] != snap["name"] or json.dumps(alvo["system"], sort_keys=True) != json.dumps(snap["system"], sort_keys=True):
                    v.err(f"{pack}/{d['name']}", f"{campo} {snap['name']!r} difere do item do compêndio")
    if v.erros:
        print(f"VALIDAÇÃO: {len(v.erros)} erro(s) em {total} documentos")
        for e in v.erros[:60]:
            print("  !", e)
        if len(v.erros) > 60:
            print(f"  ... +{len(v.erros) - 60}")
        return 1
    print(f"Validação OK: {total} documentos conferidos contra o schema do sistema.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
