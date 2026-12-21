"""Keyword-based category assignment for Spanish exam questions.

Rules are checked in order; the first match wins. Categories match the ones
used in data/mandatory/*.json.
"""

import re
import unicodedata


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


RULES = [
    ("alcohol_drugs", r"alcohol|alcoholemia|droga|estupefaciente|psicoactiv|medicament|sangre"),
    ("health_first_aid", r"primeros auxilios|herid|victima|lesion|fatiga|cansancio|sueno|somnolencia"
                         r"|vision|salud|medic|hemorragia|reanimacion|rcp|fractura|desmay|quemadura|accidentado"),
    ("signs", r"senal|cartel|demarcacion|semaforo|marca vial|linea (blanca|amarilla|continua|discontinua)"
              r"|agente de transito|indica la senal|pictograma"),
    ("right_of_way", r"prioridad|ceder el paso|cede el paso|rotonda|encrucijada|interseccion|bocacalle"),
    ("overtaking", r"adelant|sobrepas"),
    ("speed_distance", r"velocidad|km/h|distancia|segundos|metros|frenado"),
    ("parking_maneuvers", r"estacion|marcha atras|retroceso|giro|girar|maniobra|detener|detencion"),
    ("documents_law", r"licencia|document|cedula|seguro|multa|infraccion|ley |ley\b|articulo|art\.|sancion"
                      r"|responsabilidad|plazo|tarjeta|verificacion tecnica|rto|vtv|juzgado|puntos"),
    ("vehicle_safety", r"cinturon|airbag|apoyacabeza|neumatic|frenos|amortiguador|luces|luz |luz\b|faro"
                       r"|seguridad (activa|pasiva)|sistema de retencion|silla|butaca|matafuego|incendi|mantenimiento"),
    ("vulnerable_users", r"peaton|ciclista|bicicleta|moto|monopatin|ninos?\b|nino|discapacid|adulto mayor|escolar"),
    ("road_safety_general", r"estrella amarilla|estadistic|siniestr|organizacion mundial|observatorio|conducta|actitud"
                            r"|riesgo|movilidad|via publica|usuarios"),
]


def categorize(question_es: str, options_es: str = "") -> str:
    q = _norm(question_es)
    for name, pattern in RULES:
        if re.search(pattern, q):
            return name
    o = _norm(options_es)
    for name, pattern in RULES:
        if re.search(pattern, o):
            return name
    return "driving_rules"
