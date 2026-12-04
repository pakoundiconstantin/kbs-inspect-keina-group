import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { CatalogInspection } from "@/components/kbs/catalog-inspection";
import { api } from "@/lib/api";
import { EQUIPMENTS } from "@/lib/kbs-data";
import {
  detailedInspectionWorkflow,
  GENERIC_CHECKLISTS,
  type EquipmentChecklist,
} from "@/lib/inspection-checklists";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useNavigate: () => navigate,
}));

vi.mock("@/components/kbs/brand", () => ({
  AppHeader: ({ children }: { children: ReactNode }) => <header>{children}</header>,
}));

vi.mock("@/components/kbs/session-menu", () => ({
  TechnicianToolbar: () => null,
}));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  api: {
    me: vi.fn().mockResolvedValue({
      displayName: "Technicien Test",
      role: "TECHNICIAN",
    }),
    createInspection: vi.fn().mockResolvedValue({ emailMessage: "Rapport enregistré." }),
  },
}));

const equipmentKeys = ["extincteur", "hydrant", "canon", "tuyau", "lance"] as const;

describe("récapitulatif des contrôles du catalogue", () => {
  it("exige un motif lorsqu'un essai autorisé du canon n'est pas réalisé", async () => {
    const equipment = EQUIPMENTS.find((item) => item.key === "canon");
    if (!equipment) {
      throw new Error("Équipement de test invalide : canon");
    }

    render(<CatalogInspection equipment={equipment} />);
    await screen.findByText("Technicien Test");
    for (const [label, value] of [
      ["Société", "Entreprise test"],
      ["Site", "Site test"],
      ["Numéro d'équipement", "CAN-01"],
      ["Position", "Entrée"],
    ] as const) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    nextStep();

    const checklist: EquipmentChecklist = GENERIC_CHECKLISTS.canon;
    const workflow = detailedInspectionWorkflow("canon");
    if (!workflow) throw new Error("Parcours détaillé du canon absent");
    const functionalStage = workflow[2];
    if (!functionalStage) throw new Error("Étape fonctionnelle du canon absente");
    const allChecks = [...checklist.visual, ...checklist.functional];
    for (const stage of workflow.slice(0, 2)) {
      answerChecks(
        stage.checkIds.map((id) => {
          const item = allChecks.find((check) => check.id === id);
          if (!item) throw new Error(`Critère absent de la liste : ${id}`);
          return item;
        }),
      );
      nextStep();
    }

    const functionalChecks = functionalStage.checkIds.map((id) => {
      const item = allChecks.find((check) => check.id === id);
      if (!item) throw new Error(`Critère absent de la liste : ${id}`);
      return item;
    });
    const firstFunctionalCheck = functionalChecks[0];
    if (!firstFunctionalCheck) throw new Error("Critère fonctionnel du canon absent");
    const unperformedGroup = screen.getByRole("radiogroup", {
      name: firstFunctionalCheck.label,
    });
    fireEvent.click(within(unperformedGroup).getByRole("radio", { name: "NON RÉALISÉ" }));
    for (const item of functionalChecks.slice(1)) {
      const group = screen.getByRole("radiogroup", { name: item.label });
      fireEvent.click(within(group).getByRole("radio", { name: "OUI" }));
    }
    expect(screen.getByRole("button", { name: "Suivant" })).toBeDisabled();

    fireEvent.change(
      screen.getByLabelText("Indiquez pourquoi le contrôle n'a pas été réalisé (obligatoire)"),
      { target: { value: "Essai non autorisé" } },
    );
    expect(screen.getByRole("button", { name: "Suivant" })).toBeEnabled();
  });

  it.each(equipmentKeys)(
    "affiche la page de récapitulatif avant validation pour %s",
    async (key) => {
      vi.mocked(api.createInspection).mockClear();
      navigate.mockClear();
      const equipment = EQUIPMENTS.find((item) => item.key === key);
      if (!equipment || equipment.key === "ria") {
        throw new Error(`Équipement de test invalide : ${key}`);
      }

      render(<CatalogInspection equipment={equipment} />);
      await screen.findByText("Technicien Test");

      for (const [label, value] of [
        ["Société", "Entreprise test"],
        ["Site", "Site test"],
        ["Numéro d'équipement", `${key}-01`],
        ["Position", "Entrée"],
      ] as const) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
      }
      nextStep();

      const checklist: EquipmentChecklist = GENERIC_CHECKLISTS[key];
      const workflow = detailedInspectionWorkflow(key);
      if (workflow) {
        const allChecks = [
          ...(checklist.accessibility ?? []),
          ...checklist.visual,
          ...checklist.functional,
        ];
        for (const stage of workflow) {
          if (stage.kind === "anomalies") {
            expect(
              screen.getByRole("heading", {
                level: 1,
                name: "Anomalies, résultat et recommandation",
              }),
            ).toBeVisible();
          } else {
            answerChecks(
              stage.checkIds.map((id) => {
                const item = allChecks.find((check) => check.id === id);
                if (!item) throw new Error(`Critère absent de la liste : ${id}`);
                return item;
              }),
            );
          }
          nextStep();
        }
      } else {
        if (checklist.accessibility) {
          answerChecks(checklist.accessibility);
          nextStep();
        }
        answerChecks(checklist.visual);
        nextStep();
        answerChecks(checklist.functional);

        if (key === "hydrant") {
          for (const [label, value] of [
            ["Pression statique (bar)", "4"],
            ["Pression dynamique (bar)", "3"],
            ["Débit (L/s)", "1.5"],
          ] as const) {
            fireEvent.change(screen.getByLabelText(label), { target: { value } });
          }
        }
        nextStep();
        if (key === "hydrant") nextStep();
      }

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Récapitulatif et validation",
        }),
      ).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Vue d’ensemble" })).toBeVisible();
      expect(screen.queryByText(/Appuyez sur « Modifier »/)).not.toBeInTheDocument();
      const table = screen.getByRole("table");
      expect(table).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Valider" })).toBeVisible();
      expect(api.createInspection).not.toHaveBeenCalled();
      expect(within(table).getAllByRole("button", { name: "Modifier" }).length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole("button", { name: "Valider" }));
      await waitFor(() => expect(api.createInspection).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/rapports" }));
    },
    30000,
  );
});

function answerChecks(items: { id: string; label: string }[]) {
  for (const item of items) {
    const group = screen.getByRole("radiogroup", { name: item.label });
    fireEvent.click(within(group).getByRole("radio", { name: "OUI" }));
  }
}

function nextStep() {
  const button = screen.getByRole("button", { name: "Suivant" });
  fireEvent.click(button);
}
