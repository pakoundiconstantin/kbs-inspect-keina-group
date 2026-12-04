import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  X,
} from "lucide-react";
import { AppHeader } from "@/components/kbs/brand";
import { AbandonInspectionDraftButton } from "@/components/kbs/abandon-inspection-draft-button";
import { OfflineDraftNotice } from "@/components/kbs/offline-draft-notice";
import { CatalogInspection } from "@/components/kbs/catalog-inspection";
import {
  InspectionReviewOverview,
  InspectionReviewTable,
  type InspectionReviewRow,
} from "@/components/kbs/inspection-review-table";
import { TechnicianToolbar } from "@/components/kbs/session-menu";
import {
  COMPLEMENTARY_CHECKS,
  EQUIPMENTS,
  FUNCTION_CHECKS,
  VISUAL_CHECKS,
  isCompliant,
  type Equipment,
} from "@/lib/kbs-data";
import { readInspectionPhoto } from "@/lib/inspection-photo";
import { api, ApiError, type ApiReferential } from "@/lib/api";
import {
  deleteInspectionDraft,
  loadInspectionDraft,
  newSubmissionId,
  queueInspection,
  saveInspectionDraft,
} from "@/lib/offline-inspections";

export const Route = createFileRoute("/inspection/$type")({
  loader: ({ params }) => {
    const equipment = EQUIPMENTS.find((e) => e.key === params.type);
    if (!equipment) throw notFound();
    return { equipment };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `Contrôle ${loaderData?.equipment.name ?? ""} — KBS Inspect` },
      {
        name: "description",
        content: "Inspection pas à pas d'un équipement de sécurité incendie.",
      },
      {
        property: "og:title",
        content: `Contrôle ${loaderData?.equipment.name ?? ""} — KBS Inspect`,
      },
      { property: "og:description", content: "Inspection pas à pas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <h1 className="font-display text-3xl font-bold">Équipement inconnu</h1>
        <Link to="/equipements" className="mt-4 inline-block text-primary underline">
          Retour aux équipements
        </Link>
      </div>
    </div>
  ),
  errorComponent: () => <div className="p-10 text-center">Impossible de charger ce contrôle.</div>,
  component: Inspection,
});

const STEPS = [
  "Identification",
  "Référentiel",
  "Contrôle visuel",
  "Fonctionnalité",
  "Complémentaire",
  "Pression & débit",
  "Récapitulatif et validation",
];
type Answer = {
  value?: "ok" | "nok" | "yes" | "no";
  comment?: string;
  photo?: string;
  photoData?: string;
};

function Inspection() {
  const { equipment } = Route.useLoaderData();
  return equipment.key === "ria" ? (
    <RiaInspection equipment={equipment} />
  ) : (
    <CatalogInspection equipment={equipment} />
  );
}

function RiaInspection({ equipment }: { equipment: Extract<Equipment, { key: "ria" }> }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [tech, setTech] = useState("");
  const [techEmail, setTechEmail] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const pendingSave = useRef<Promise<void> | null>(null);
  const [submissionId, setSubmissionId] = useState(newSubmissionId);
  const [ident, setIdent] = useState({ societe: "", site: "", numero: "", position: "" });
  const [refId, setRefId] = useState("");
  const [referentials, setReferentials] = useState<ApiReferential[]>([]);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([api.me(), api.getReferentials()])
      .then(async ([user, items]) => {
        if (!active) return;
        if (user.role !== "TECHNICIAN") {
          void navigate({ to: "/connexion", replace: true });
          return;
        }
        setTech(user.displayName);
        const email = user.email ?? "";
        setTechEmail(email);
        setReferentials(items);
        const draft = email ? await loadInspectionDraft(email, equipment.key) : undefined;
        if (draft) {
          const details = draft.payload.details;
          setSubmissionId(draft.payload.clientSubmissionId ?? newSubmissionId());
          setIdent({
            societe: draft.payload.company,
            site: draft.payload.site,
            numero: draft.payload.equipmentNumber,
            position: draft.payload.position,
          });
          setRefId(draft.payload.referentialId ?? items[0]?.id ?? "");
          const savedAnswers = details["answers"];
          if (savedAnswers && typeof savedAnswers === "object" && !Array.isArray(savedAnswers)) {
            setAnswers(savedAnswers as Record<string, Answer>);
          }
          const savedMeasures = details["measures"];
          if (savedMeasures && typeof savedMeasures === "object" && !Array.isArray(savedMeasures)) {
            setMeasures(savedMeasures as typeof measures);
          }
          if (typeof details["recommendation"] === "string") setReco(details["recommendation"]);
          if (typeof details["draftStep"] === "number") setStep(details["draftStep"]);
          toast.info("Votre brouillon a été restauré sur cet appareil.");
        } else {
          setRefId(items[0]?.id ?? "");
        }
        setDraftReady(true);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          void navigate({ to: "/connexion" });
          return;
        }
        setLoadError(
          cause instanceof Error ? cause.message : "Impossible de charger le référentiel.",
        );
      });
    return () => {
      active = false;
    };
  }, [equipment.key, navigate]);
  const ref = referentials.find((r) => r.id === refId);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [measures, setMeasures] = useState({ statique: "", dynamique: "", debit: "" });
  const [reco, setReco] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!draftReady || !techEmail || abandoning) return;
    const timer = window.setTimeout(() => {
      saveTimer.current = null;
      const saving = saveInspectionDraft(techEmail, equipment.key, {
        equipmentKey: equipment.key,
        referentialId: refId || null,
        company: ident.societe,
        site: ident.site,
        equipmentNumber: ident.numero,
        position: ident.position,
        clientSubmissionId: submissionId,
        details: { answers, measures, recommendation: reco, draftStep: step },
      });
      pendingSave.current = saving;
      void saving
        .catch((cause: unknown) =>
          setLoadError(
            cause instanceof Error ? cause.message : "Impossible d’enregistrer le brouillon local.",
          ),
        )
        .finally(() => {
          if (pendingSave.current === saving) pendingSave.current = null;
        });
    }, 350);
    saveTimer.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (saveTimer.current === timer) saveTimer.current = null;
    };
  }, [
    answers,
    abandoning,
    draftReady,
    equipment.key,
    ident,
    measures,
    reco,
    refId,
    step,
    submissionId,
    techEmail,
  ]);

  const setA = (id: string, patch: Answer) =>
    setAnswers((a) => ({ ...a, [id]: { ...a[id], ...patch } }));
  const goToStep = (targetStep: number) => {
    setStep(targetStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

  const anomalies = useMemo(() => {
    const list: { point: string; detail: string }[] = [];
    VISUAL_CHECKS.forEach(
      (c) =>
        answers[c.id]?.value === "nok" &&
        list.push({ point: c.label, detail: answers[c.id]?.comment || "Non conforme" }),
    );
    FUNCTION_CHECKS.forEach((c) => {
      const v = answers[c.id]?.value;
      if (v && v !== c.okWhen)
        list.push({ point: c.label, detail: answers[c.id]?.comment || "Non conforme" });
    });
    COMPLEMENTARY_CHECKS.forEach(
      (c) =>
        answers[c.id]?.value === "nok" &&
        list.push({ point: c.label, detail: answers[c.id]?.comment || "Non conforme" }),
    );
    const m: [string, string, number | null, string][] = [
      ["Pression statique", measures.statique, ref?.staticMin ?? null, "bar"],
      ["Pression dynamique", measures.dynamique, ref?.dynamicMin ?? null, "bar"],
      ["Débit", measures.debit, ref?.flowMin ?? null, "L/s"],
    ];
    m.forEach(([label, v, min, u]) => {
      if (ref?.validated && isCompliant(num(v), min) === false) {
        list.push({ point: label, detail: `${v} ${u} mesurés pour ${min} ${u} minimum` });
      }
    });
    return list;
  }, [answers, measures, ref]);

  const validMeasures = Object.values(measures).every((value) => {
    const parsed = num(value);
    return parsed !== null && Number.isFinite(parsed) && parsed >= 0;
  });
  const hasCommentForFailure = (answer: Answer | undefined, expected: string) =>
    answer?.value === expected || Boolean(answer?.comment?.trim());
  const canNext =
    step === 0
      ? Object.values(ident).every((v) => v.trim())
      : step === 1
        ? Boolean(ref)
        : step === 2
          ? VISUAL_CHECKS.every(
              (c) => answers[c.id]?.value && hasCommentForFailure(answers[c.id], "ok"),
            )
          : step === 3
            ? FUNCTION_CHECKS.every(
                (c) => answers[c.id]?.value && hasCommentForFailure(answers[c.id], c.okWhen),
              )
            : step === 4
              ? COMPLEMENTARY_CHECKS.every(
                  (c) => answers[c.id]?.value && hasCommentForFailure(answers[c.id], "ok"),
                )
              : step === 5
                ? validMeasures
                : true;
  const reviewRows: InspectionReviewRow[] = [
    { section: "Identification", label: "Société", result: ident.societe, editStep: 0 },
    { section: "Identification", label: "Site", result: ident.site, editStep: 0 },
    {
      section: "Identification",
      label: "Équipement",
      result: `${equipment.name} n°${ident.numero}`,
      editStep: 0,
    },
    { section: "Identification", label: "Position", result: ident.position, editStep: 0 },
    { section: "Identification", label: "Technicien", result: tech, editStep: 0 },
    {
      section: "Référentiel",
      label: "Référentiel sélectionné",
      result: ref ? `${ref.name} (${ref.version})` : "Indéfini",
      detail: ref?.validated ? "Seuils validés" : "Seuils à confirmer techniquement",
      editStep: 1,
    },
    ...VISUAL_CHECKS.map((check) =>
      riaAnswerReviewRow("Contrôle visuel", check.label, answers[check.id], "ok", 2),
    ),
    ...FUNCTION_CHECKS.map((check) =>
      riaAnswerReviewRow("Fonctionnalité", check.label, answers[check.id], check.okWhen, 3),
    ),
    ...COMPLEMENTARY_CHECKS.map((check) =>
      riaAnswerReviewRow("Contrôle complémentaire", check.label, answers[check.id], "ok", 4),
    ),
    ...(
      [
        ["statique", "Pression statique", "bar", ref?.staticMin ?? null],
        ["dynamique", "Pression dynamique", "bar", ref?.dynamicMin ?? null],
        ["debit", "Débit", "L/s", ref?.flowMin ?? null],
      ] as const
    ).map(([key, label, unit, threshold]) => {
      const value = num(measures[key]);
      const minimum = ref?.validated ? threshold : null;
      const result = isCompliant(value, minimum);
      return {
        section: "Pression et débit",
        label,
        result: `${measures[key]} ${unit} · ${
          result === null ? "À confirmer" : result ? "Conforme" : "Non conforme"
        }`,
        ...(minimum === null ? {} : { detail: `Seuil de référence : ${minimum} ${unit}` }),
        editStep: 5,
      };
    }),
    {
      section: "Recommandation",
      label: "Recommandation technique",
      result: reco.trim() || "Aucune",
      editStep: 5,
    },
    {
      section: "Résultat",
      label: "Anomalies détectées",
      result: anomalies.length ? `${anomalies.length} anomalie(s)` : "Aucune anomalie détectée",
      editStep: null,
    },
  ];

  async function submitInspection() {
    if (!ref) {
      toast.error("Sélectionnez un référentiel avant de continuer.");
      return;
    }
    const details = {
      answers,
      measures,
      recommendation: reco,
      anomalies,
    };
    const payload = {
      equipmentKey: equipment.key,
      referentialId: ref.id,
      company: ident.societe,
      site: ident.site,
      equipmentNumber: ident.numero,
      position: ident.position,
      details,
      clientSubmissionId: submissionId,
    };
    setSubmitting(true);
    try {
      const report = await api.createInspection(payload);
      if (techEmail) await deleteInspectionDraft(techEmail, equipment.key);
      toast.success(
        report.emailMessage ??
          "Rapport final enregistré. Vous pouvez choisir une action dans Rapports.",
      );
      await navigate({ to: "/rapports" });
    } catch (error) {
      if (error instanceof TypeError) {
        try {
          await queueInspection(payload, techEmail);
          if (techEmail) await deleteInspectionDraft(techEmail, equipment.key);
          toast.warning(
            "Inspection enregistrée sur cet appareil. Elle sera synchronisée au retour du réseau.",
          );
          await navigate({ to: "/equipements" });
          return;
        } catch (queueError) {
          toast.error(
            queueError instanceof Error
              ? queueError.message
              : "Impossible de conserver l’inspection hors connexion.",
          );
          return;
        }
      }
      toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer le rapport");
    } finally {
      setSubmitting(false);
    }
  }

  async function abandonDraft() {
    setAbandoning(true);
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    try {
      await pendingSave.current?.catch(() => undefined);
      if (techEmail) await deleteInspectionDraft(techEmail, equipment.key);
      toast.info("Le brouillon a été supprimé de cet appareil.");
      await navigate({ to: "/equipements" });
    } catch (cause) {
      setAbandoning(false);
      throw cause;
    }
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      <AppHeader>
        <TechnicianToolbar active="equipements" {...(tech ? { displayName: tech } : {})} />
      </AppHeader>
      <div className={`mx-auto ${step === STEPS.length - 1 ? "max-w-4xl" : "max-w-3xl"} px-5 pt-6`}>
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/equipements"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Équipements
          </Link>
          <AbandonInspectionDraftButton onConfirm={abandonDraft} />
        </div>
        <div className="mt-4 flex items-center justify-between text-xs font-semibold uppercase tracking-widest">
          <span className="text-primary">
            Étape {step + 1} / {STEPS.length}
          </span>
          <span className="text-muted-foreground">{STEPS[step]}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-fire transition-all duration-500"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <OfflineDraftNotice />

        {loadError && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
          >
            {loadError}
          </p>
        )}
        <section
          key={step}
          className={`animate-rise mt-6 rounded-3xl border border-border bg-card shadow-card ${
            step === STEPS.length - 1 ? "p-4 sm:p-5" : "p-6 sm:p-8"
          }`}
        >
          <h1
            className={`font-display font-bold uppercase ${
              step === STEPS.length - 1 ? "text-2xl" : "text-3xl"
            }`}
          >
            {STEPS[step]}
          </h1>

          {step === 0 && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {(["societe", "site", "numero", "position"] as const).map((k) => (
                <Field
                  key={k}
                  label={
                    { societe: "Société", site: "Site", numero: "Numéro", position: "Position" }[k]
                  }
                >
                  <input
                    value={ident[k]}
                    onChange={(e) => setIdent({ ...ident, [k]: e.target.value })}
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 outline-hidden focus:ring-3 focus:ring-ring/30"
                  />
                </Field>
              ))}
              <Field label="Type d'équipement">
                <div className="flex h-11 items-center rounded-xl bg-muted px-3 font-medium">
                  {equipment.name}
                </div>
              </Field>
              <Field label="Technicien">
                <div className="flex h-11 items-center rounded-xl bg-muted px-3 font-medium">
                  {tech}
                </div>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {referentials.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRefId(r.id)}
                  className={`rounded-2xl border-2 p-4 text-left transition-all ${r.id === refId ? "border-primary bg-accent" : "border-border hover:border-primary/40"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xl font-bold">{r.name}</span>
                    {r.id === refId && <CheckCircle2 className="size-5 text-primary" />}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Version {r.version} ·{" "}
                    {r.validated ? "Seuils validés" : "Seuils à valider techniquement"}
                  </div>
                  {r.validated && (
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <Stat
                        k="P. stat."
                        v={r.staticMin == null ? "Non défini" : `≥ ${r.staticMin} bar`}
                      />
                      <Stat
                        k="P. dyn."
                        v={r.dynamicMin == null ? "Non défini" : `≥ ${r.dynamicMin} bar`}
                      />
                      <Stat k="Débit" v={r.flowMin == null ? "Non défini" : `≥ ${r.flowMin} L/s`} />
                    </div>
                  )}
                </button>
              ))}
              {referentials.some((r) => !r.validated) && (
                <p className="rounded-xl bg-warning/10 p-3 text-sm text-muted-foreground">
                  Les références non validées restent informatives. Aucune conformité normative ne
                  sera calculée sur leurs seuils.
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="mt-6 grid gap-3">
              {VISUAL_CHECKS.map((c) => (
                <CheckRow
                  key={c.id}
                  label={c.label}
                  hint={
                    c.id === "degagement" && ref?.validated && ref.clearanceCm != null
                      ? `${c.hint} (${ref.clearanceCm} cm selon ${ref.name})`
                      : c.hint
                  }
                  options={[
                    { v: "ok", l: "OK" },
                    { v: "nok", l: "NON OK" },
                  ]}
                  bad="nok"
                  answer={answers[c.id]}
                  onChange={(p) => setA(c.id, p)}
                />
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="mt-6 grid gap-3">
              {FUNCTION_CHECKS.map((c) => (
                <CheckRow
                  key={c.id}
                  label={c.label}
                  hint={`Réponse attendue : ${c.okWhen === "yes" ? "OUI" : "NON"}`}
                  options={[
                    { v: "yes", l: "OUI" },
                    { v: "no", l: "NON" },
                  ]}
                  bad={c.okWhen === "yes" ? "no" : "yes"}
                  answer={answers[c.id]}
                  onChange={(p) => setA(c.id, p)}
                />
              ))}
            </div>
          )}

          {step === 4 && (
            <div className="mt-6 grid gap-3">
              <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                Contrôlez les éléments qui complètent le RIA avant les mesures de pression et de
                débit.
              </p>
              {COMPLEMENTARY_CHECKS.map((c) => (
                <CheckRow
                  key={c.id}
                  label={c.label}
                  hint={c.hint}
                  options={[
                    { v: "ok", l: "OK" },
                    { v: "nok", l: "NON OK" },
                  ]}
                  bad="nok"
                  answer={answers[c.id]}
                  onChange={(p) => setA(c.id, p)}
                />
              ))}
            </div>
          )}

          {step === 5 && (
            <div className="mt-6 grid gap-4">
              {(
                [
                  [
                    "statique",
                    "Pression statique",
                    "Sans écoulement d'eau",
                    ref?.staticMin ?? null,
                    "bar",
                  ],
                  [
                    "dynamique",
                    "Pression dynamique",
                    "Tuyau et lance ouverts",
                    ref?.dynamicMin ?? null,
                    "bar",
                  ],
                  ["debit", "Débit", "Débit mesuré", ref?.flowMin ?? null, "L/s"],
                ] as const
              ).map(([k, label, hint, min, unit]) => {
                const validMin = ref?.validated ? min : null;
                const ok = isCompliant(num(measures[k]), validMin);
                return (
                  <div
                    key={k}
                    className="grid gap-3 rounded-2xl border border-border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold">{label}</div>
                      <div className="text-xs text-muted-foreground">
                        {hint} ·{" "}
                        {validMin == null
                          ? "seuil de référence à valider"
                          : `référence ≥ ${validMin} ${unit} (${ref?.name})`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          inputMode="decimal"
                          aria-label={label}
                          value={measures[k]}
                          onChange={(e) => setMeasures({ ...measures, [k]: e.target.value })}
                          className="h-12 w-28 rounded-xl border border-input bg-background pl-3 pr-10 text-lg font-semibold outline-hidden focus:ring-3 focus:ring-ring/30"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                          {unit}
                        </span>
                      </div>
                      {ok !== null && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${ok ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`}
                        >
                          {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                          {ok ? "Conforme" : "Non conforme"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              <Field label="Recommandation technique">
                <textarea
                  value={reco}
                  onChange={(e) => setReco(e.target.value)}
                  rows={3}
                  placeholder="ex. Vérifier le surpresseur du réseau"
                  className="w-full rounded-xl border border-input bg-background p-3 outline-hidden focus:ring-3 focus:ring-ring/30"
                />
              </Field>
            </div>
          )}

          {step === 6 && (
            <div className="mt-4 grid gap-3">
              <InspectionReviewOverview
                company={ident.societe}
                site={ident.site}
                equipmentName={equipment.name}
                equipmentNumber={ident.numero}
                itemCount={reviewRows.length}
              />
              <div
                role="status"
                className={`flex items-center gap-3 rounded-xl border p-3 sm:p-4 ${anomalies.length ? "border-destructive/20 bg-destructive/5" : ref?.validated ? "border-success/20 bg-success/5" : "border-warning/30 bg-warning/10"}`}
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background/80">
                  {anomalies.length ? (
                    <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />
                  ) : ref?.validated ? (
                    <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="size-4 text-warning" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Statut de l’inspection
                  </p>
                  <div className="mt-0.5 font-display text-base font-bold">
                    {anomalies.length
                      ? "Non conforme"
                      : ref?.validated
                        ? "Conforme"
                        : "Résultat à confirmer"}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {anomalies.length} anomalie(s) détectée(s)
                  </div>
                </div>
                <span className="hidden rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] font-semibold sm:inline-flex">
                  {ref?.validated ? "Référentiel validé" : "À valider"}
                </span>
              </div>
              <InspectionReviewTable rows={reviewRows} onEdit={goToStep} />
            </div>
          )}
        </section>
      </div>

      <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-background/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div
          className={`mx-auto flex ${step === STEPS.length - 1 ? "max-w-4xl" : "max-w-3xl"} items-center justify-between gap-3 px-4 py-3`}
        >
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={() => goToStep(step - 1)}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-border px-4 font-semibold disabled:opacity-40 sm:flex-none"
          >
            <ArrowLeft className="size-4" /> Précédent
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={!canNext || Boolean(loadError)}
              onClick={() => goToStep(step + 1)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-fire px-4 font-semibold text-primary-foreground shadow-elegant disabled:opacity-40 sm:flex-none sm:px-6"
            >
              Suivant
              <ArrowRight className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitInspection}
              disabled={Boolean(loadError) || !ref || submitting}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-fire px-4 font-semibold text-primary-foreground shadow-elegant disabled:opacity-50 sm:flex-none sm:px-6"
            >
              <ClipboardCheck className="size-4" />
              {submitting ? "Enregistrement…" : "Valider"}
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}

function riaAnswerReviewRow(
  section: string,
  label: string,
  answer: Answer | undefined,
  expected: string,
  editStep: number,
): InspectionReviewRow {
  const actual = answer?.value?.toUpperCase();
  return {
    section,
    label,
    result: actual
      ? `${answer?.value === expected ? "Conforme" : "Non conforme"} (${actual})`
      : "Non renseigné",
    ...(answer?.comment?.trim() ? { detail: answer.comment.trim() } : {}),
    ...(answer?.photoData ? { photoData: answer.photoData } : {}),
    editStep,
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</dt>
      <dd className="truncate font-semibold">{v}</dd>
    </div>
  );
}

function CheckRow({
  label,
  hint,
  options,
  bad,
  answer,
  onChange,
}: {
  label: string;
  hint: string;
  options: { v: "ok" | "nok" | "yes" | "no"; l: string }[];
  bad: string;
  answer: Answer | undefined;
  onChange: (p: Answer) => void;
}) {
  const isBad = answer?.value === bad;
  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${isBad ? "border-destructive/40 bg-destructive/5" : "border-border"}`}
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <div className="font-semibold">{label}</div>
          <div className="text-xs text-muted-foreground">{hint}</div>
        </div>
        <div role="radiogroup" aria-label={label} className="flex gap-2">
          {options.map((o) => {
            const sel = answer?.value === o.v;
            const danger = o.v === bad;
            return (
              <button
                key={o.v}
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => onChange({ value: o.v })}
                className={`h-11 min-w-20 rounded-xl border-2 px-4 text-sm font-bold transition-all ${sel ? (danger ? "border-destructive bg-destructive text-destructive-foreground" : "border-success bg-success text-success-foreground") : "border-border hover:border-foreground/30"}`}
              >
                {o.l}
              </button>
            );
          })}
        </div>
      </div>
      {isBad && (
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input
            value={answer?.comment ?? ""}
            onChange={(e) => onChange({ comment: e.target.value })}
            placeholder="Décrivez le problème…"
            className="h-11 rounded-xl border border-input bg-background px-3 text-sm outline-hidden focus:ring-3 focus:ring-ring/30"
          />
          <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold">
            <Camera className="size-4" /> {answer?.photoData ? "Photo jointe" : "Photo"}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                void readInspectionPhoto(file)
                  .then((photo) => onChange({ photo: photo.name, photoData: photo.dataUrl }))
                  .catch((cause: unknown) =>
                    toast.error(cause instanceof Error ? cause.message : "Photo refusée."),
                  );
              }}
            />
          </label>
          {answer?.photoData && (
            <img
              src={answer.photoData}
              alt="Aperçu du constat"
              className="col-span-full h-28 w-full rounded-xl object-cover sm:h-36"
            />
          )}
        </div>
      )}
    </div>
  );
}
