package com.keinagroup.kbs.inspection;

import java.util.Map;

final class InspectionChecklistCatalog {
    private static final Map<String, Map<String, String>> CHECKS = Map.of(
            "extincteur",
            Map.of(
                    "access", "Acces et signalisation visibles",
                    "body", "Corps sans dommage apparent",
                    "security", "Goupille et scelle presents",
                    "pressure", "Indicateur dans la plage fabricant",
                    "hose_nozzle", "Tuyau et diffuseur en bon etat",
                    "label", "Etiquette d'identification lisible",
                    "leak", "Aucune fuite observee",
                    "maintenance", "Entretien verifie selon la procedure applicable"),
            "hydrant",
            Map.of(
                    "access", "Acces degage",
                    "sign", "Signalisation et identification lisibles",
                    "body", "Corps sans dommage apparent",
                    "caps", "Bouchons et raccords en bon etat",
                    "valve", "Organe de manoeuvre en bon etat",
                    "operation", "Essai de manoeuvre selon procedure autorisee",
                    "leak", "Aucune fuite anormale observee",
                    "drainage", "Drainage verifie si applicable"),
            "canon",
            Map.of(
                    "mount", "Support et fixation sans anomalie visible",
                    "body", "Corps, raccords et joints sans dommage visible",
                    "nozzle", "Buse propre, sans obstruction ni déformation",
                    "controls", "Commandes et organes de manœuvre présents",
                    "access", "Accès et zone de manœuvre dégagés",
                    "movement", "Orientation et verrouillage vérifiés",
                    "control_operation", "Commandes vérifiées selon procédure autorisée",
                    "water_pattern", "Jet et mode de diffusion vérifiés lors d'un essai autorisé",
                    "leak", "Aucune fuite anormale pendant l'essai autorisé"),
            "tuyau",
            Map.of(
                    "surface", "Gaine sans coupure, abrasion ni déformation",
                    "couplings", "Raccords, attaches et joints en bon état",
                    "identification", "Marquage et caractéristiques lisibles",
                    "storage", "Stockage et enroulement sans torsion ni écrasement",
                    "continuity", "Déroulement et ré-enroulement sans blocage",
                    "leak_test", "Essai d'étanchéité ou de pression consigné"),
            "lance",
            Map.of(
                    "identification", "Type et caractéristiques de la lance identifiables",
                    "body", "Corps et raccord en bon état apparent",
                    "nozzle", "Buse propre, sans obstruction ni dommage visible",
                    "control", "Commande et sélecteur présents et identifiables",
                    "seals", "Joints et éléments d'étanchéité présents",
                    "control_operation", "Commande vérifiée selon procédure autorisée",
                    "water_pattern", "Jet et modes de diffusion vérifiés lors d'un essai autorisé",
                    "leak", "Aucune fuite anormale pendant l'essai autorisé"));

    private InspectionChecklistCatalog() {}

    static Map<String, String> forEquipment(String equipmentKey) {
        return CHECKS.getOrDefault(equipmentKey, Map.of());
    }
}
