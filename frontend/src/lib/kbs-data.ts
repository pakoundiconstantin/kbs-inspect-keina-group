export const EQUIPMENTS = [
  { key: "ria", name: "RIA", description: "Robinet d'incendie armé et coffret", code: "RIA" },
  {
    key: "extincteur",
    name: "Extincteur",
    description: "Équipements d'extinction portatifs ou mobiles",
    code: "EXT",
  },
  {
    key: "hydrant",
    name: "Hydrant",
    description: "Poteaux et équipements d'alimentation incendie",
    code: "HYD",
  },
  {
    key: "canon",
    name: "Canon incendie",
    description: "Systèmes de projection d'eau",
    code: "CAN",
  },
  { key: "tuyau", name: "Tuyau flexible", description: "Tuyaux et raccordements", code: "TUY" },
  {
    key: "lance",
    name: "Lance incendie",
    description: "Accessoires de projection et de diffusion",
    code: "LAN",
  },
] as const;

export type Equipment = (typeof EQUIPMENTS)[number];
export type EquipmentKey = Equipment["key"];

export function equipmentName(key: string) {
  return EQUIPMENTS.find((equipment) => equipment.key === key)?.name ?? key;
}

export function matchesEquipmentSearch(
  equipment: { name: string; description: string; code: string },
  query: string,
) {
  const normalize = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");
  return normalize(`${equipment.name} ${equipment.description} ${equipment.code}`).includes(
    normalize(query.trim()),
  );
}

export type Referential = {
  id: string;
  name: string;
  version: string;
  staticMin: number | null;
  dynamicMin: number | null;
  flowMin: number | null;
  clearanceCm: number | null;
  validated: boolean;
};

export const VISUAL_CHECKS = [
  { id: "degagement", label: "Dégagement", hint: "Accès libre et espace nécessaire respecté" },
  { id: "encombrement", label: "Encombrement", hint: "Aucun objet ne gêne l'accès" },
  { id: "etat", label: "État général", hint: "Rouille, détérioration ou dégradation" },
  { id: "etiquetage", label: "Étiquetage", hint: "Étiquettes présentes et lisibles" },
  { id: "porte", label: "Ouverture de la porte", hint: "Porte du coffret fonctionnelle" },
  { id: "robinet", label: "Manœuvre du robinet", hint: "Robinet manipulable correctement" },
];

export const COMPLEMENTARY_CHECKS = [
  {
    id: "lance",
    label: "Lance présente et en bon état",
    hint: "La lance est en place, propre et sans dommage visible",
  },
  {
    id: "signalisation",
    label: "Signalisation du coffret",
    hint: "Le repérage du RIA est visible depuis la circulation",
  },
  {
    id: "raccord",
    label: "Raccordements au repos",
    hint: "Aucun suintement ni desserrage visible robinet fermé",
  },
];

export const FUNCTION_CHECKS = [
  { id: "deroulement", label: "Le déroulement du tuyau est-il facile ?", okWhen: "yes" as const },
  {
    id: "fuite",
    label: "Une fuite d'eau est-elle présente pendant le déroulement ?",
    okWhen: "no" as const,
  },
  {
    id: "reenroulement",
    label: "Le réenroulement du tuyau est-il correct ?",
    okWhen: "yes" as const,
  },
];

/** Une mesure est conforme lorsqu'elle atteint au moins le seuil minimal du référentiel. */
export function isCompliant(value: number | null, min: number | null | undefined): boolean | null {
  if (value === null || Number.isNaN(value) || min == null) return null;
  return value >= min;
}
