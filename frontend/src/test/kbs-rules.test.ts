import { describe, expect, it } from "vitest";
import { EQUIPMENTS, isCompliant, matchesEquipmentSearch } from "@/lib/kbs-data";
import {
  detailedInspectionWorkflow,
  GENERIC_CHECKLISTS,
  inspectionSteps,
  type EquipmentChecklist,
} from "@/lib/inspection-checklists";

describe("comparaison des mesures", () => {
  it("signale une non-conformité sous le seuil minimal", () => {
    expect(isCompliant(3, 4)).toBe(false);
  });

  describe("catalogue des équipements", () => {
    it("recherche par nom, description ou code sans tenir compte des accents", () => {
      const extinguisher = EQUIPMENTS.find((item) => item.key === "extincteur")!;
      expect(matchesEquipmentSearch(extinguisher, "EXT")).toBe(true);
      expect(matchesEquipmentSearch(extinguisher, "equipements d'extinction")).toBe(true);
      expect(matchesEquipmentSearch(extinguisher, "RIA")).toBe(false);
      expect(matchesEquipmentSearch(extinguisher, "   ")).toBe(true);
    });

    it("fournit des points visuels et fonctionnels pour les cinq autres catégories", () => {
      for (const equipment of Object.values(GENERIC_CHECKLISTS)) {
        expect(equipment.visual.length).toBeGreaterThan(0);
        expect(equipment.functional.length).toBeGreaterThan(0);
      }
    });

    it("organise le contrôle d'un extincteur en cinq étapes distinctes", () => {
      const extinguisher = GENERIC_CHECKLISTS.extincteur;

      expect(inspectionSteps("extincteur")).toHaveLength(5);
      expect(extinguisher.accessibility?.map((check) => check.id)).toEqual(["access"]);
      expect(extinguisher.visual.map((check) => check.id)).toContain("security");
      expect(extinguisher.functional.map((check) => check.id)).toEqual(["leak", "maintenance"]);
      expect(inspectionSteps("extincteur").slice(-1)).toEqual(["Récapitulatif et validation"]);
    });

    it("termine chaque autre fiche qualitative par le récapitulatif", () => {
      for (const equipmentKey of ["canon", "tuyau", "lance"] as const) {
        expect(inspectionSteps(equipmentKey).slice(-1)).toEqual(["Récapitulatif et validation"]);
      }
    });

    it.each(["canon", "tuyau", "lance"] as const)(
      "organise %s en étapes dédiées couvrant tous ses critères",
      (equipmentKey) => {
        const checklist: EquipmentChecklist = GENERIC_CHECKLISTS[equipmentKey];
        const workflow = detailedInspectionWorkflow(equipmentKey);
        if (!workflow) throw new Error(`Parcours détaillé absent : ${equipmentKey}`);

        const checklistIds = [
          ...(checklist.accessibility ?? []),
          ...checklist.visual,
          ...checklist.functional,
        ]
          .map((check) => check.id)
          .sort();
        const workflowIds = workflow.flatMap((stage) => stage.checkIds).sort();

        expect(inspectionSteps(equipmentKey)).toEqual([
          "Identification et localisation",
          ...workflow.map((stage) => stage.title),
          "Récapitulatif et validation",
        ]);
        expect(inspectionSteps(equipmentKey)).toHaveLength(6);
        expect(workflowIds).toEqual(checklistIds);
        expect(workflow.at(-1)?.kind).toBe("anomalies");
      },
    );

    it("organise le contrôle d'un hydrant en six étapes avec les vérifications séparées", () => {
      const hydrant = GENERIC_CHECKLISTS.hydrant;

      expect(inspectionSteps("hydrant")).toEqual([
        "Identification et localisation",
        "Accessibilité et signalisation",
        "État visible, raccords et protections",
        "Essai autorisé et mesures de pression/débit",
        "Anomalies",
        "Récapitulatif et validation",
      ]);
      expect(hydrant.accessibility?.map((check) => check.id)).toEqual(["access", "sign"]);
      expect(hydrant.visual.map((check) => check.id)).toEqual(["body", "caps", "valve"]);
      expect(hydrant.functional.map((check) => check.id)).toEqual([
        "operation",
        "leak",
        "drainage",
      ]);
    });
  });
  it("est conforme au seuil exact", () => {
    expect(isCompliant(4, 4)).toBe(true);
  });
  it("ne juge pas une mesure non saisie", () => {
    expect(isCompliant(null, 4)).toBeNull();
  });
  it("ne juge pas une mesure quand le seuil n'a pas été validé", () => {
    expect(isCompliant(4, null)).toBeNull();
  });
});
