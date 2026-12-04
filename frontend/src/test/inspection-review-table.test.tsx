import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InspectionReviewTable } from "@/components/kbs/inspection-review-table";

describe("tableau récapitulatif du contrôle", () => {
  it("affiche les résultats et permet de revenir modifier une étape", () => {
    const onEdit = vi.fn();

    render(
      <InspectionReviewTable
        rows={[
          {
            section: "Contrôle visuel",
            label: "Corps sans dommage",
            result: "Oui — vérifié",
            editStep: 2,
          },
          {
            section: "Fonctionnement",
            label: "Essai de manœuvre",
            result: "Non — anomalie",
            detail: "Organe bloqué",
            editStep: 3,
          },
        ]}
        onEdit={onEdit}
      />,
    );

    const table = screen.getByRole("table");
    expect(within(table).getByText("Corps sans dommage")).toBeInTheDocument();
    expect(within(table).getByText("Organe bloqué")).toBeInTheDocument();
    const row = within(table).getByText("Essai de manœuvre").closest("tr");
    expect(row).not.toBeNull();
    if (!row) throw new Error("Ligne de récapitulatif introuvable.");
    fireEvent.click(within(row).getByRole("button", { name: "Modifier" }));
    expect(onEdit).toHaveBeenCalledWith(3);
  });
});
