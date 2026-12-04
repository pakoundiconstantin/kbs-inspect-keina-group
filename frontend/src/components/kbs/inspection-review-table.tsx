import { ClipboardCheck, Pencil } from "lucide-react";

export type InspectionReviewRow = {
  section: string;
  label: string;
  result: string;
  detail?: string;
  photoData?: string;
  editStep: number | null;
};

export function InspectionReviewOverview({
  company,
  site,
  equipmentName,
  equipmentNumber,
  itemCount,
}: {
  company: string;
  site: string;
  equipmentName: string;
  equipmentNumber: string;
  itemCount: number;
}) {
  const details = [
    { label: "Société", value: company },
    { label: "Site", value: site },
    { label: "Équipement", value: `${equipmentName} · ${equipmentNumber}` },
    { label: "Lignes à relire", value: String(itemCount) },
  ];

  return (
    <section
      aria-label="Vue d’ensemble du contrôle"
      className="relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-card via-card to-primary/5 p-4 shadow-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-14 size-36 rounded-full bg-primary/5 blur-2xl"
      />
      <div className="relative">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardCheck className="size-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Dossier de contrôle
            </p>
            <h2 className="mt-0.5 font-display text-base font-bold">Vue d’ensemble</h2>
          </div>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {details.map((detail) => (
            <div
              key={detail.label}
              className="min-w-0 rounded-xl border border-border/70 bg-background/75 px-2.5 py-2"
            >
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {detail.label}
              </dt>
              <dd className="mt-0.5 break-words text-xs font-semibold text-foreground">
                {detail.value || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function InspectionReviewTable({
  rows,
  onEdit,
}: {
  rows: InspectionReviewRow[];
  onEdit: (step: number) => void;
}) {
  return (
    <>
      <div className="grid gap-2 md:hidden">
        {rows.map((row, index) => {
          const editStep = row.editStep;
          return (
            <article
              key={`${row.section}-${row.label}-${index}`}
              className="rounded-xl border border-border bg-card p-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex max-w-[70%] rounded-md bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                  {row.section}
                </span>
                {editStep === null ? (
                  <span className="text-xs text-muted-foreground">Final</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEdit(editStep)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-semibold transition-colors hover:border-primary/30 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Pencil className="size-3" aria-hidden="true" />
                    Modifier
                  </button>
                )}
              </div>
              <h3 className="mt-2 text-[13px] font-semibold leading-snug text-foreground">
                {row.label}
              </h3>
              <ResultValue result={row.result} />
              {row.detail && (
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {row.detail}
                </p>
              )}
              {row.photoData && (
                <img
                  src={row.photoData}
                  alt={`Photo du contrôle : ${row.label}`}
                  className="mt-2 h-20 w-32 rounded-lg border border-border object-cover"
                />
              )}
            </article>
          );
        })}
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead className="bg-muted/70 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="w-[18%] px-3 py-2.5">
                  Partie
                </th>
                <th scope="col" className="w-[26%] px-3 py-2.5">
                  Contrôle / information
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Résultat
                </th>
                <th scope="col" className="w-28 px-3 py-2.5 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rows.map((row, index) => {
                const editStep = row.editStep;
                return (
                  <tr
                    key={`${row.section}-${row.label}-${index}`}
                    className="transition-colors even:bg-muted/20 hover:bg-primary/[0.03]"
                  >
                    <td className="px-3 py-2.5 align-top">
                      <span className="inline-flex rounded-md bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                        {row.section}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 align-top font-medium text-foreground">
                      {row.label}
                    </td>
                    <td className="px-3 py-2.5 align-top">
                      <ResultValue result={row.result} />
                      {row.detail && (
                        <p className="mt-1.5 whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
                          {row.detail}
                        </p>
                      )}
                      {row.photoData && (
                        <img
                          src={row.photoData}
                          alt={`Photo du contrôle : ${row.label}`}
                          className="mt-2 h-16 w-24 rounded-lg border border-border object-cover"
                        />
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right align-top">
                      {editStep === null ? (
                        <span className="text-xs text-muted-foreground">Final</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEdit(editStep)}
                          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:border-primary/30 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Pencil className="size-3" aria-hidden="true" />
                          Modifier
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function ResultValue({ result }: { result: string }) {
  const normalized = result.trim().toLocaleLowerCase("fr");
  const tone =
    normalized.includes("à confirmer") || normalized.includes("non réalisé")
      ? "warning"
      : normalized.includes("non conforme") ||
          /^non(?:\s|$)/.test(normalized) ||
          /^[1-9]\d* anomalie/.test(normalized)
        ? "danger"
        : /^(oui(?:\s|$)|conforme(?:\s|$)|aucune anomalie|0 anomalie)/.test(normalized)
          ? "success"
          : "neutral";

  const toneClass = {
    danger: "border-destructive/20 bg-destructive/10 text-destructive",
    success: "border-success/20 bg-success/10 text-success",
    warning: "border-warning/30 bg-warning/10 text-foreground",
    neutral: "border-border bg-muted/50 text-foreground",
  }[tone];

  return (
    <span
      className={`inline-flex max-w-full rounded-md border px-2 py-1 text-xs font-medium leading-snug ${toneClass}`}
    >
      {result}
    </span>
  );
}
