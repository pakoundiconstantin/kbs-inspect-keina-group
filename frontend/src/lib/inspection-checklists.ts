import type { EquipmentKey } from "@/lib/kbs-data";

type CheckItem = {
  id: string;
  label: string;
  hint: string;
};

export type EquipmentChecklist = {
  accessibility?: CheckItem[];
  visual: CheckItem[];
  functional: CheckItem[];
};

export type InspectionWorkflowStep = {
  title: string;
  checkIds: readonly string[];
  guidance: string;
  kind?: "checks" | "anomalies";
};

type DetailedWorkflowKey = "canon" | "tuyau" | "lance";

export const GENERIC_CHECKLISTS = {
  extincteur: {
    accessibility: [
      {
        id: "access",
        label: "Accès et signalisation visibles",
        hint: "L'appareil est visible, repérable et accessible sans obstacle.",
      },
    ],
    visual: [
      {
        id: "body",
        label: "Corps sans dommage apparent",
        hint: "Rechercher corrosion, choc ou déformation visible.",
      },
      {
        id: "security",
        label: "Goupille et scellé présents",
        hint: "Vérifier leur présence et leur état, si applicables.",
      },
      {
        id: "pressure",
        label: "Indicateur dans la plage fabricant",
        hint: "À vérifier uniquement si l'appareil possède un indicateur.",
      },
      {
        id: "hose_nozzle",
        label: "Tuyau et diffuseur en bon état",
        hint: "Vérifier leur présence, leur propreté et l'absence d'obstruction visible.",
      },
      {
        id: "label",
        label: "Étiquette d'identification lisible",
        hint: "Consulter les informations et la traçabilité d'entretien.",
      },
    ],
    functional: [
      {
        id: "leak",
        label: "Aucune fuite observée",
        hint: "Ne pas déclencher l'appareil; suivre la procédure autorisée.",
      },
      {
        id: "maintenance",
        label: "Entretien vérifié selon la procédure applicable",
        hint: "Consulter l'étiquette ou le registre d'entretien.",
      },
    ],
  },
  hydrant: {
    accessibility: [
      {
        id: "access",
        label: "Accès et repérage dégagés",
        hint: "L'hydrant est accessible et identifiable.",
      },
      {
        id: "sign",
        label: "Signalisation et identification lisibles",
        hint: "Consulter les repères disponibles sur site.",
      },
    ],
    visual: [
      {
        id: "body",
        label: "Corps sans dommage apparent",
        hint: "Rechercher corrosion, choc ou fuite visible.",
      },
      {
        id: "caps",
        label: "Bouchons et raccords en bon état",
        hint: "Vérifier leur présence et l'état visible des filetages.",
      },
      {
        id: "valve",
        label: "Organe de manœuvre en bon état",
        hint: "Vérifier qu'il n'est pas manquant ou visiblement endommagé.",
      },
    ],
    functional: [
      {
        id: "operation",
        label: "Essai de manœuvre réalisé selon la procédure autorisée",
        hint: "Ne réaliser cet essai que si vous y êtes autorisé; sinon, sélectionnez « Non réalisé ».",
      },
      {
        id: "leak",
        label: "Aucune fuite anormale observée",
        hint: "Évaluer uniquement lors d'un essai autorisé; indiquez si le contrôle n'a pas été réalisé.",
      },
      {
        id: "drainage",
        label: "Drainage vérifié si l'installation en est équipée",
        hint: "Suivre la procédure de l'installation; indiquez si le contrôle n'a pas été réalisé.",
      },
    ],
  },
  canon: {
    visual: [
      {
        id: "mount",
        label: "Support et fixation sans anomalie visible",
        hint: "Rechercher desserrage, corrosion ou dommage.",
      },
      {
        id: "body",
        label: "Corps, raccords et joints sans dommage visible",
        hint: "Rechercher corrosion, choc, usure, desserrage ou fuite.",
      },
      {
        id: "nozzle",
        label: "Buse propre, sans obstruction ni déformation",
        hint: "Vérifier l'orifice visible; ne pas démonter sans autorisation.",
      },
      {
        id: "controls",
        label: "Commandes et organes de manœuvre présents",
        hint: "Vérifier leur état visible et l'identification des positions.",
      },
      {
        id: "access",
        label: "Accès et zone de manœuvre dégagés",
        hint: "Vérifier l'absence d'obstacle autour de l'équipement.",
      },
    ],
    functional: [
      {
        id: "movement",
        label: "Orientation et verrouillage vérifiés",
        hint: "Manœuvrer et vérifier le maintien uniquement selon la procédure autorisée.",
      },
      {
        id: "control_operation",
        label: "Commandes vérifiées selon procédure autorisée",
        hint: "Tester les commandes sans réglage ou démontage non prévu.",
      },
      {
        id: "water_pattern",
        label: "Jet et mode de diffusion vérifiés lors d'un essai autorisé",
        hint: "Consigner le résultat sans appliquer de seuil non défini.",
      },
      {
        id: "leak",
        label: "Aucune fuite anormale pendant l'essai autorisé",
        hint: "Si l'essai n'est pas autorisé, choisir « Non réalisé » et indiquer pourquoi.",
      },
    ],
  },
  tuyau: {
    visual: [
      {
        id: "surface",
        label: "Gaine sans coupure, abrasion ni déformation",
        hint: "Examiner toute la longueur accessible; noter brûlure, boursouflure ou écrasement.",
      },
      {
        id: "couplings",
        label: "Raccords, attaches et joints en bon état",
        hint: "Vérifier l'usure, la déformation, la compatibilité et les pièces manquantes.",
      },
      {
        id: "identification",
        label: "Marquage et caractéristiques lisibles",
        hint: "Relever le type, le diamètre et la pression indiquée par le fabricant, si disponibles.",
      },
      {
        id: "storage",
        label: "Stockage et enroulement sans torsion ni écrasement",
        hint: "Rechercher les plis permanents et vérifier les conditions de rangement.",
      },
    ],
    functional: [
      {
        id: "continuity",
        label: "Déroulement et ré-enroulement sans blocage",
        hint: "Vérifier uniquement selon la procédure d'utilisation ou d'entretien applicable.",
      },
      {
        id: "leak_test",
        label: "Essai d'étanchéité ou de pression consigné",
        hint: "Essai réservé au personnel autorisé, selon le fabricant et la procédure applicable.",
      },
    ],
  },
  lance: {
    visual: [
      {
        id: "identification",
        label: "Type et caractéristiques de la lance identifiables",
        hint: "Vérifier le marquage disponible et la compatibilité avec le tuyau et l'installation.",
      },
      {
        id: "body",
        label: "Corps et raccord en bon état apparent",
        hint: "Rechercher dommage, corrosion, déformation ou desserrage.",
      },
      {
        id: "nozzle",
        label: "Buse propre, sans obstruction ni dommage visible",
        hint: "Vérifier l'orifice sans démontage non autorisé.",
      },
      {
        id: "control",
        label: "Commande et sélecteur présents et identifiables",
        hint: "Vérifier leur état apparent et les positions indiquées.",
      },
      {
        id: "seals",
        label: "Joints et éléments d'étanchéité présents",
        hint: "Vérifier leur état visible.",
      },
    ],
    functional: [
      {
        id: "control_operation",
        label: "Commande vérifiée selon procédure autorisée",
        hint: "Vérifier la commande et l'arrêt du débit uniquement avec autorisation.",
      },
      {
        id: "water_pattern",
        label: "Jet et modes de diffusion vérifiés lors d'un essai autorisé",
        hint: "Consigner le résultat sans appliquer de seuil non défini.",
      },
      {
        id: "leak",
        label: "Aucune fuite anormale pendant l'essai autorisé",
        hint: "Si l'essai n'est pas autorisé, choisir « Non réalisé » et indiquer pourquoi.",
      },
    ],
  },
} satisfies Record<Exclude<EquipmentKey, "ria">, EquipmentChecklist>;

const DETAILED_INSPECTION_WORKFLOWS = {
  canon: [
    {
      title: "Accessibilité et installation",
      checkIds: ["access", "mount"],
      guidance: "Vérifiez la zone, le support et les fixations sans déplacer l'équipement.",
    },
    {
      title: "État visible et composants",
      checkIds: ["body", "nozzle", "controls"],
      guidance: "Inspectez les pièces accessibles sans démontage ni réglage non autorisé.",
    },
    {
      title: "Essais fonctionnels autorisés",
      checkIds: ["movement", "control_operation", "water_pattern", "leak"],
      guidance:
        "N'effectuez les manœuvres ou essais d'eau que si vous y êtes autorisé et selon la procédure du site et du fabricant.",
    },
    {
      title: "Anomalies, résultat et recommandation",
      checkIds: [],
      guidance: "",
      kind: "anomalies",
    },
  ],
  tuyau: [
    {
      title: "Identification et état sur toute la longueur",
      checkIds: ["identification", "surface"],
      guidance: "Parcourez toute la longueur accessible et relevez les marquages disponibles.",
    },
    {
      title: "Raccords et conditions de rangement",
      checkIds: ["couplings", "storage"],
      guidance:
        "Contrôlez les deux extrémités, les joints et l'absence de torsion ou d'écrasement.",
    },
    {
      title: "Déroulement et essai autorisé",
      checkIds: ["continuity", "leak_test"],
      guidance:
        "Un essai d'étanchéité ou de pression ne se fait que par une personne autorisée, selon la procédure applicable.",
    },
    {
      title: "Anomalies, résultat et recommandation",
      checkIds: [],
      guidance: "",
      kind: "anomalies",
    },
  ],
  lance: [
    {
      title: "Identification et caractéristiques",
      checkIds: ["identification", "control"],
      guidance:
        "Vérifiez le type de lance, les indications disponibles et les commandes présentes.",
    },
    {
      title: "État du corps, de la buse et des joints",
      checkIds: ["body", "nozzle", "seals"],
      guidance: "Examinez les éléments accessibles sans démontage non autorisé.",
    },
    {
      title: "Essais fonctionnels autorisés",
      checkIds: ["control_operation", "water_pattern", "leak"],
      guidance:
        "N'effectuez les essais de débit ou de diffusion que si vous y êtes autorisé et selon la procédure applicable.",
    },
    {
      title: "Anomalies, résultat et recommandation",
      checkIds: [],
      guidance: "",
      kind: "anomalies",
    },
  ],
} satisfies Record<DetailedWorkflowKey, readonly InspectionWorkflowStep[]>;

const GENERAL_STEPS = [
  "Identification",
  "État visuel",
  "Fonctionnement",
  "Récapitulatif et validation",
] as const;

const EXTINGUISHER_STEPS = [
  "Identification",
  "Accès et signalisation",
  "État visuel et sécurité",
  "Disponibilité et entretien",
  "Récapitulatif et validation",
] as const;

const HYDRANT_STEPS = [
  "Identification et localisation",
  "Accessibilité et signalisation",
  "État visible, raccords et protections",
  "Essai autorisé et mesures de pression/débit",
  "Anomalies",
  "Récapitulatif et validation",
] as const;

export function inspectionSteps(equipmentKey: Exclude<EquipmentKey, "ria">) {
  if (equipmentKey === "extincteur") return EXTINGUISHER_STEPS;
  if (equipmentKey === "hydrant") return HYDRANT_STEPS;
  const workflow = detailedInspectionWorkflow(equipmentKey);
  if (workflow) {
    return [
      "Identification et localisation",
      ...workflow.map((step) => step.title),
      "Récapitulatif et validation",
    ];
  }
  return GENERAL_STEPS;
}

export function detailedInspectionWorkflow(
  equipmentKey: Exclude<EquipmentKey, "ria">,
): readonly InspectionWorkflowStep[] | undefined {
  if (equipmentKey === "canon" || equipmentKey === "tuyau" || equipmentKey === "lance") {
    return DETAILED_INSPECTION_WORKFLOWS[equipmentKey];
  }
  return undefined;
}
