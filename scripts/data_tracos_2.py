# -*- coding: utf-8 -*-
"""Traços adicionais: raças/heranças que faltavam."""
from builders import traco
from data_tracos import IMG_RACA, IMG_HERANCA

TRACOS_2 = [
    traco("Filhos de Éllon", "race",
          "Agraciados pelo príncipe dos faérian, seu criador, seu povo possui uma resistência à magia herdada do próprio Éllon. Você recebe 1D em rolagens para se defender, evitar e resistir a magias.\n\nRaça: alto elfo.",
          img=IMG_RACA),
    traco("Talentoso", "race",
          "Escolha uma habilidade que te dê 1D em uma rolagem fora de combate. Você recebe um bônus igual a metade do seu nível em todas as rolagens que adicionar esse dado de melhoria.\n\nRaça: meio-elfo.",
          img=IMG_RACA),
    traco("Conjuração Celestial", "heritage",
          "Quando você conjura magias compostas pela Palavra Arcana (vitae), elas curam 1 ponto de vida adicional.\n\nHerança: celestial.",
          img=IMG_HERANCA),
]
# As características das carreiras (o "+N PV/PM máximos" do livro) eram
# traços concedidos até a 0.26.0; desde o sistema de 16/12 vão nos Bônus de
# PV/PM da própria carreira (data_vocacoes_carreiras.py).
