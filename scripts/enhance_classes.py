# -*- coding: utf-8 -*-
"""Classificação dos efeitos (sistema de 29/11): polaridade × natureza.

Toda dissipação do sistema lê a CLASSE do efeito que vai anular — Cancelar
Magia anula os MÁGICOS, Restaurar os NEGATIVOS, o Rompimento (inanis) os
POSITIVOS do alvo. Sem classe, o efeito escapa de todas elas. Por isso todo
efeito que uma ação do compêndio aplica — e todo efeito de item — sai daqui
classificado:

  natureza   magical — magias, o Efeito Colateral das palavras arcanas e as
                       habilidades de natureza mágica (as que gastam PM, as
                       arcanas, as divinas, os pactos, os juramentos, os
                       espíritos)
             natural — o resto: técnicas, venenos, ferimentos, equipamentos
  polaridade positive — o que ajuda quem recebe (bônus, dados, Proteção,
                        sobrevida, regeneração, ação a mais, Invisível,
                        Intangível, cobertura...)
             negative — o que atrapalha (as condições ruins, penalidades,
                        dano contínuo, vulnerabilidade, ação a menos)
             none     — o que não é nem um nem outro (o filtro de área)
             O que o alvo RESISTE ("Vigor anula") atrapalha quem recebe,
             seja o que for: o Aumentar posto num alvo involuntário é
             negativo para ele (e Restaurar o encerra).

Um valor escrito nos dados é respeitado: só o vazio é decidido aqui. O mesmo
critério está em esmodules/classes.mjs (magias criadas e itens encantados).

Aqui também ficam os campos novos das ações (aplicar todos os efeitos ou
escolher na hora, transformação) e das regras de anular (polaridade, natureza,
perguntar) com os valores de sempre, para o validador conferir tudo — e a
regra da ROLAGEM ÚNICA: uma ação contra CD fixa não rola também a defesa do
alvo (o sistema rola a defesa sempre que canRoll está ligado e exigia as duas:
o Curar contra CD 10 E a Esquiva de quem recebe a cura). É uma ou a outra.
"""
import re
import unicodedata

# Condições do sistema que ajudam quem as tem.
COND_POSITIVAS = {"cobertura_parcial", "cobertura_completa", "intangivel", "invisivel",
                  "oculto", "vendo_invisivel", "vendo_oculto"}

POLARIDADES = {"none", "positive", "negative"}
NATUREZAS = {"none", "magical", "natural"}

# Tipos de efeito que só ajudam / só atrapalham, seja qual for o valor.
# Sistema 0.2.0: a visão sempre ajuda, impedir um modo sempre atrapalha; a
# luz depende de quem a recebe (a tocha em você ajuda, a Marca Luminosa no
# inimigo atrapalha) e cai na regra do contexto, lá embaixo.
# Sistema de 29/12: a regeneração ("regen") sempre ajuda.
_SEMPRE_POSITIVO = {"rd", "immune", "restore", "autocrit", "reroll1", "reroll6", "emanation", "tempHp",
                    "vision", "regen"}
_SEMPRE_NEGATIVO = {"vuln", "fumble", "visionBlock", "pushOut"}
# Tipos cujo sinal do valor decide (a adjacência também: +1 por aliado em
# volta ajuda, -2 por inimigo em volta atrapalha).
_PELO_SINAL = {"bonus", "dice", "rollDice", "attr", "stat", "action", "damage", "crit", "set", "size",
               "adjAlliesFoe", "adjAlliesSelf", "adjEnemiesSelf"}

# Habilidades de natureza mágica pelo nome (além das que gastam PM).
_RE_MAGICA = re.compile(r"(divin|sagrad|guerra santa|arcan|magia|magic|espirito guardiao|espiritos|juramento|"
                        r"pacto|manifestacao|palavra arcana|ritual|feiti|encant)")
# Nomes que o critério acima pegaria e não são magia.
_NAO_MAGICAS = re.compile(r"^(conhecimento|mestre do conhecimento|espirito inovador)")


def _norm(s):
    s = unicodedata.normalize("NFD", str(s or ""))
    return "".join(c for c in s if unicodedata.category(c) != "Mn").lower().strip()


def _sinal(v):
    """+1/-1/0 de um valor ou fórmula ("ceil(@nivel/2)" → +1; "-1" → -1)."""
    s = str(v if v is not None else "").strip()
    if not s:
        return 0
    try:
        n = float(s)
        return (n > 0) - (n < 0)
    except ValueError:
        return -1 if s.startswith("-") else 1


def gasta_pm(sysd):
    if any(c.get("resource") == "mp" and str(c.get("value", "0")) not in ("0", "") for c in sysd.get("costs") or []):
        return True
    return any(str(a.get("costMp", "0")) not in ("0", "") for a in sysd.get("actions") or [])


def natureza(doc_tipo, nome, sysd):
    """A natureza dos efeitos de um item do compêndio."""
    n = _norm(nome)
    if doc_tipo == "magia":
        return "magical"
    if doc_tipo == "complicacao":
        return "magical" if n.startswith("efeito colateral") else "natural"
    if doc_tipo == "habilidade":
        if _NAO_MAGICAS.search(n):
            return "natural"
        if _RE_MAGICA.search(n) or gasta_pm(sysd):
            return "magical"
        return "natural"
    return "natural"


def polaridade_aplicavel(ap, acao=None, irmaos=()):
    """A polaridade de um efeito que a ação aplica."""
    acao = acao or {}
    t = ap.get("fxType")
    if t == "condition":
        alvo = ap.get("fxTarget", "")
        # A condição boa posta à força ("Vigor anula": a Forma Etérea num alvo
        # involuntário) atrapalha quem recebe, como todo efeito resistido.
        return "positive" if alvo in COND_POSITIVAS and not ap.get("resist") else "negative"
    if ap.get("resist"):
        # "X anula": quem recebe quer se livrar dele — atrapalha.
        return "negative"
    if _sinal(ap.get("tickAmount")) > 0:
        return "negative"
    if _sinal(ap.get("tickHealAmount")) > 0 or _sinal(ap.get("grantTempHp")) > 0:
        return "positive"
    if t in _SEMPRE_NEGATIVO:
        return "negative"
    if t in _SEMPRE_POSITIVO:
        return "positive"
    if t == "areaFilter":
        return "none"
    if t == "size":
        # Mudar de tamanho acompanha o resto da magia (Diminuir dá Agilidade:
        # é uma ajuda, mesmo encolhendo).
        outros = [polaridade_aplicavel(x, acao) for x in irmaos if x is not ap and x.get("fxType") != "size"]
        if "positive" in outros:
            return "positive"
        if "negative" in outros:
            return "negative"
        return "positive" if _sinal(ap.get("fxValue")) >= 0 else "negative"
    if t in _PELO_SINAL:
        s = _sinal(ap.get("fxValue"))
        if s > 0:
            return "positive"
        if s < 0:
            return "negative"
    # Lembrete (valor 0): pelo que a ação faz — resistido, ou contra a defesa
    # de alguém, atrapalha; em você ou num aliado, ajuda.
    contra_alguem = acao.get("canRoll") and not acao.get("vsDifficulty") \
        and acao.get("targetMode") not in ("self", "none") and acao.get("areaFilter") != "allies"
    if ap.get("resist") or contra_alguem:
        return "negative"
    return "positive"


def polaridade_efeito(e):
    """A polaridade de um efeito de item (system.effects)."""
    t = e.get("type")
    if t == "condition":
        return "positive" if e.get("target", "") in COND_POSITIVAS else "negative"
    if t in _SEMPRE_NEGATIVO:
        return "negative"
    if t in _SEMPRE_POSITIVO:
        return "positive"
    if t in ("areaFilter", "info"):
        return "none"
    s = _sinal(e.get("value"))
    if s < 0:
        return "negative"
    return "positive"


# Os campos novos com os valores de sempre (o schema os daria, mas o validador
# confere o documento como ele sai daqui).
_ACAO_PADRAO = {"applyAllEffects": True, "transformRounds": "0", "transformKeepHp": False,
                # Build 35: o modo da duração da área persistente e da
                # transformação (rodadas é o de antes).
                "persistDurationMode": "rounds", "transformDurationMode": "rounds"}
_REMOCAO_PADRAO = {"polarity": "any", "nature": "any", "ask": False}


def exige_cd_e_defesa(a):
    """O ATAQUE que também precisa da CD (sistema de 07/12): a ação que causa
    dano e é contra CD — o objeto da Criar, criado E arremessado, tem de
    existir (10 + Dureza) e de acertar (a Esquiva). O sistema exige as duas,
    e aqui é o que o livro quer."""
    return bool(str(a.get("damage", "") or "").strip())


def rolagem_unica(a):
    """CD fixa OU a defesa do alvo, nunca as duas: com a CD, a ação rola sem
    pedir a defesa (o sistema rola quando há CD, mesmo sem canRoll) — salvo o
    ataque que também precisa da CD (exige_cd_e_defesa)."""
    if a.get("vsDifficulty") and a.get("canRoll") and not exige_cd_e_defesa(a):
        a["canRoll"] = False


def classificar(doc_tipo, nome, sysd):
    """Classifica os efeitos de um item e completa os campos novos."""
    nat = natureza(doc_tipo, nome, sysd)
    for a in sysd.get("actions") or []:
        rolagem_unica(a)
        for k, v in _ACAO_PADRAO.items():
            a.setdefault(k, v)
        a.setdefault("transforms", [])
        for x in a.get("summons") or []:
            x.setdefault("durationMode", "rounds")
        aps = a.get("appliesEffects") or []
        for ap in aps:
            if ap.get("fxPolarity") not in POLARIDADES:
                ap["fxPolarity"] = polaridade_aplicavel(ap, a, aps)
            if ap.get("fxNature") not in NATUREZAS:
                ap["fxNature"] = nat
        for r in a.get("removesEffects") or []:
            for k, v in _REMOCAO_PADRAO.items():
                r.setdefault(k, v)
    for e in sysd.get("effects") or []:
        if e.get("polarity") not in POLARIDADES:
            e["polarity"] = polaridade_efeito(e)
        if e.get("nature") not in NATUREZAS:
            e["nature"] = nat
    if "mode" in sysd and "autoActivate" not in sysd:
        sysd["autoActivate"] = {"enabled": False, "kind": "resource", "target": "hp", "op": "lte",
                                "value": "0", "percent": False, "off": True}
