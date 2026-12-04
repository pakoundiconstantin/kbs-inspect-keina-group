import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, Camera, ClipboardCheck } from "lucide-react";
import { AppHeader } from "@/components/kbs/brand";
import { AbandonInspectionDraftButton } from "@/components/kbs/abandon-inspection-draft-button";
import { OfflineDraftNotice } from "@/components/kbs/offline-draft-notice";
import {
  InspectionReviewOverview,
  InspectionReviewTable,
  type InspectionReviewRow,
} from "@/components/kbs/inspection-review-table";
import { TechnicianToolbar } from "@/components/kbs/session-menu";
import {
  detailedInspectionWorkflow,
  GENERIC_CHECKLISTS,
  inspectionSteps,
  type EquipmentChecklist,
} from "@/lib/inspection-checklists";
import { readInspectionPhoto } from "@/lib/inspection-photo";
import type { Equipment } from "@/lib/kbs-data";
import { ApiError, api } from "@/lib/api";
import {
  deleteInspectionDraft,
  loadInspectionDraft,
  newSubmissionId,
  queueInspection,
  saveInspectionDraft,
} from "@/lib/offline-inspections";

type CatalogEquipment = Exclude<Equipment, { key: "ria" }>;
type CheckItem = (typeof GENERIC_CHECKLISTS)[CatalogEquipment["key"]]["visual"][number];
type Answer = {
  value?: "yes" | "no" | "not_tested";
  comment?: string;
  photo?: string;
  photoData?: string;
};
type Measures = { statique: string; dynamique: string; debit: string };

const fieldClass =
  "h-11 w-full rounded-xl border border-input bg-background px-3 outline-hidden focus:ring-3 focus:ring-ring/30";

export function CatalogInspection({ equipment }: { equipment: CatalogEquipment }) {
  const navigate = useNavigate();
  const [technician, setTechnician] = useState("");
  const [technicianEmail, setTechnicianEmail] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const pendingSave = useRef<Promise<void> | null>(null);
  const [submissionId, setSubmissionId] = useState(newSubmissionId);
  const [company, setCompany] = useState("");
  const [site, setSite] = useState("");
  const [number, setNumber] = useState("");
  const [position, setPosition] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [measures, setMeasures] = useState<Measures>({ statique: "", dynamique: "", debit: "" });
  const [recommendation, setRecommendation] = useState("");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checklist: EquipmentChecklist = GENERIC_CHECKLISTS[equipment.key];
  const steps = inspectionSteps(equipment.key);
  const workflow = detailedInspectionWorkflow(equipment.key);
  const isExtinguisher = equipment.key === "extincteur";
  const isHydrant = equipment.key === "hydrant";
  const checklistItems = [
    ...(checklist.accessibility ?? []),
    ...checklist.visual,
    ...checklist.functional,
  ];
  const accessStep = isExtinguisher || isHydrant ? 1 : -1;
  const visualStep = isExtinguisher || isHydrant ? 2 : workflow ? -1 : 1;
  const functionalStep = isExtinguisher || isHydrant ? 3 : workflow ? -1 : 2;
  const anomaliesStep = isHydrant || workflow ? 4 : -1;
  const reportStep = steps.length - 1;
  const currentWorkflowStep = workflow?.[step - 1];
  const currentWorkflowItems = (currentWorkflowStep?.checkIds ?? [])
    .map((id) => checklistItems.find((item) => item.id === id))
    .filter((item): item is CheckItem => item !== undefined);
  const hydrantTestPerformed =
    answers["operation"]?.value === "yes" || answers["operation"]?.value === "no";
  const measuresComplete = Object.values(measures).every((value) => {
    const parsed = Number(value.replace(",", "."));
    return value.trim() !== "" && Number.isFinite(parsed) && parsed >= 0;
  });
  const findings = useMemo(
    () =>
      [...(checklist.accessibility ?? []), ...checklist.visual, ...checklist.functional]
        .filter(
          (item) => answers[item.id]?.value === "no" || answers[item.id]?.value === "not_tested",
        )
        .map((item) => ({
          label:
            answers[item.id]?.value === "not_tested"
              ? `${item.label} (contrôle non réalisé)`
              : item.label,
          comment: answers[item.id]?.comment?.trim() ?? "",
        })),
    [answers, checklist],
  );
  const editStepForCheck = (item: CheckItem) => {
    if (workflow) {
      const stageIndex = workflow.findIndex((stage) => stage.checkIds.includes(item.id));
      return stageIndex >= 0 ? stageIndex + 1 : reportStep;
    }
    if (checklist.accessibility?.some((check) => check.id === item.id)) return accessStep;
    return checklist.functional.some((check) => check.id === item.id) ? functionalStep : visualStep;
  };
  const reviewSectionForCheck = (item: CheckItem, fallback: string) =>
    workflow?.find((stage) => stage.checkIds.includes(item.id))?.title ?? fallback;
  const reviewRows: InspectionReviewRow[] = [
    { section: "Identification", label: "Société", result: company, editStep: 0 },
    { section: "Identification", label: "Site", result: site, editStep: 0 },
    {
      section: "Identification",
      label: "Équipement",
      result: `${equipment.name} n°${number}`,
      editStep: 0,
    },
    { section: "Identification", label: "Position", result: position, editStep: 0 },
    { section: "Identification", label: "Technicien", result: technician, editStep: 0 },
    ...(checklist.accessibility ?? []).map((item) =>
      answerReviewRow(
        reviewSectionForCheck(item, "Accessibilité et installation"),
        item,
        answers[item.id],
        editStepForCheck(item),
      ),
    ),
    ...checklist.visual.map((item) =>
      answerReviewRow(
        reviewSectionForCheck(item, "État visuel"),
        item,
        answers[item.id],
        editStepForCheck(item),
      ),
    ),
    ...checklist.functional.map((item) =>
      answerReviewRow(
        reviewSectionForCheck(item, "Essais et fonctionnement"),
        item,
        answers[item.id],
        editStepForCheck(item),
      ),
    ),
    ...(isHydrant
      ? [
          {
            section: "Essai et mesures",
            label: "Pression statique",
            result: hydrantTestPerformed ? `${measures.statique} bar` : "Essai non réalisé",
            editStep: functionalStep,
          },
          {
            section: "Essai et mesures",
            label: "Pression dynamique",
            result: hydrantTestPerformed ? `${measures.dynamique} bar` : "Essai non réalisé",
            editStep: functionalStep,
          },
          {
            section: "Essai et mesures",
            label: "Débit",
            result: hydrantTestPerformed ? `${measures.debit} L/s` : "Essai non réalisé",
            editStep: functionalStep,
          },
        ]
      : []),
    {
      section: "Recommandation",
      label: "Recommandation technique",
      result: recommendation.trim() || "Aucune",
      editStep: isHydrant || workflow ? anomaliesStep : reportStep,
    },
    {
      section: "Résultat",
      label: "Conclusion technique",
      result: "À confirmer selon le référentiel et la procédure applicables",
      editStep: null,
    },
  ];

  useEffect(() => {
    let active = true;
    api
      .me()
      .then(async (user) => {
        if (!active) return;
        if (user.role !== "TECHNICIAN") {
          void navigate({ to: "/connexion", replace: true });
          return;
        }
        setTechnician(user.displayName);
        const email = user.email ?? "";
        setTechnicianEmail(email);
        const draft = email ? await loadInspectionDraft(email, equipment.key) : undefined;
        if (draft) {
          const details = draft.payload.details;
          setSubmissionId(draft.payload.clientSubmissionId ?? newSubmissionId());
          setCompany(draft.payload.company);
          setSite(draft.payload.site);
          setNumber(draft.payload.equipmentNumber);
          setPosition(draft.payload.position);
          const savedAnswers = details["answers"];
          if (savedAnswers && typeof savedAnswers === "object" && !Array.isArray(savedAnswers)) {
            setAnswers(savedAnswers as Record<string, Answer>);
          }
          const savedMeasures = details["measures"];
          if (savedMeasures && typeof savedMeasures === "object" && !Array.isArray(savedMeasures)) {
            setMeasures(savedMeasures as Measures);
          }
          if (typeof details["recommendation"] === "string") {
            setRecommendation(details["recommendation"]);
          }
          if (typeof details["draftStep"] === "number") setStep(details["draftStep"]);
          toast.info("Votre brouillon a été restauré sur cet appareil.");
        }
        setDraftReady(true);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          void navigate({ to: "/connexion" });
          return;
        }
        setError(cause instanceof Error ? cause.message : "Impossible de vérifier la session.");
      });
    return () => {
      active = false;
    };
  }, [equipment.key, navigate]);

  useEffect(() => {
    if (!draftReady || !technicianEmail || abandoning) return;
    const timer = window.setTimeout(() => {
      saveTimer.current = null;
      const saving = saveInspectionDraft(technicianEmail, equipment.key, {
        equipmentKey: equipment.key,
        referentialId: null,
        company,
        site,
        equipmentNumber: number,
        position,
        clientSubmissionId: submissionId,
        details: {
          answers,
          measures,
          recommendation,
          draftStep: step,
          checklistVersion: 1,
        },
      });
      pendingSave.current = saving;
      void saving
        .catch((cause: unknown) =>
          setError(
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
    company,
    draftReady,
    equipment.key,
    measures,
    number,
    position,
    recommendation,
    site,
    step,
    submissionId,
    technicianEmail,
  ]);

  const setAnswer = (id: string, patch: Answer) =>
    setAnswers((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  const goToStep = (targetStep: number) => {
    setStep(targetStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const complete = (items: CheckItem[]) =>
    items.every(
      (item) =>
        answers[item.id]?.value &&
        (answers[item.id]?.value === "yes" || Boolean(answers[item.id]?.comment?.trim())),
    );
  const canContinue = (() => {
    if (step === 0) {
      return Boolean(company.trim() && site.trim() && number.trim() && position.trim());
    }
    if (currentWorkflowStep?.kind === "anomalies") return true;
    if (currentWorkflowStep) return complete(currentWorkflowItems);
    if (step === accessStep) return complete(checklist.accessibility ?? []);
    if (step === visualStep) return complete(checklist.visual);
    if (step === functionalStep) {
      return (
        complete(checklist.functional) && (!isHydrant || !hydrantTestPerformed || measuresComplete)
      );
    }
    return true;
  })();

  async function saveInspection() {
    setSubmitting(true);
    const payload = {
      equipmentKey: equipment.key,
      referentialId: null,
      company,
      site,
      equipmentNumber: number,
      position,
      clientSubmissionId: submissionId,
      details: {
        answers,
        anomalies: findings,
        ...(isHydrant ? { measures } : {}),
        recommendation,
        checklistVersion: 1,
        complianceNote: isHydrant
          ? "Les résultats dépendent de la procédure et des seuils locaux. Un essai non réalisé n'est pas déclaré conforme."
          : "Liste de contrôle qualitative; aucune conformité normative n'est déterminée sans référentiel technique validé.",
      },
    };
    try {
      const report = await api.createInspection(payload);
      if (technicianEmail) await deleteInspectionDraft(technicianEmail, equipment.key);
      toast.success(
        report.emailMessage ??
          "Rapport final enregistré. Vous pouvez choisir une action dans Rapports.",
      );
      await navigate({ to: "/rapports" });
    } catch (cause) {
      if (cause instanceof TypeError) {
        try {
          await queueInspection(payload, technicianEmail);
          if (technicianEmail) await deleteInspectionDraft(technicianEmail, equipment.key);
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
      toast.error(cause instanceof Error ? cause.message : "Impossible d'enregistrer le rapport.");
    } finally {
      setSubmitting(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void saveInspection();
  }

  async function abandonDraft() {
    setAbandoning(true);
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    try {
      await pendingSave.current?.catch(() => undefined);
      if (technicianEmail) await deleteInspectionDraft(technicianEmail, equipment.key);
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
        <TechnicianToolbar
          active="equipements"
          {...(technician ? { displayName: technician } : {})}
        />
      </AppHeader>
      <main className={`mx-auto ${step === reportStep ? "max-w-4xl" : "max-w-3xl"} px-5 pt-6`}>
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/equipements"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Catalogue des équipements
          </Link>
          <AbandonInspectionDraftButton onConfirm={abandonDraft} />
        </div>
        <div className="mt-4 flex items-center justify-between text-xs font-semibold uppercase tracking-widest">
          <span className="text-primary">
            Étape {step + 1} / {steps.length}
          </span>
          <span className="text-muted-foreground">{steps[step]}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-fire transition-all duration-500"
            style={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>
        <OfflineDraftNotice />
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <section
          key={step}
          className={`animate-rise mt-6 rounded-3xl border border-border bg-card shadow-card ${
            step === reportStep ? "p-4 sm:p-5" : "p-6 sm:p-8"
          }`}
        >
          <h1
            className={`font-display font-bold uppercase ${
              step === reportStep ? "text-2xl" : "text-3xl"
            }`}
          >
            {steps[step]}
          </h1>
          {step === 0 && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Société">
                <input
                  className={fieldClass}
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                />
              </Field>
              <Field label="Site">
                <input
                  className={fieldClass}
                  value={site}
                  onChange={(event) => setSite(event.target.value)}
                />
              </Field>
              <Field label="Numéro d'équipement">
                <input
                  className={fieldClass}
                  value={number}
                  onChange={(event) => setNumber(event.target.value)}
                />
              </Field>
              <Field label="Position">
                <input
                  className={fieldClass}
                  value={position}
                  onChange={(event) => setPosition(event.target.value)}
                />
              </Field>
              <Field label="Type d'équipement">
                <div className="flex h-11 items-center rounded-xl bg-muted px-3 font-medium">
                  {equipment.name}
                </div>
              </Field>
              <Field label="Technicien">
                <div className="flex h-11 items-center rounded-xl bg-muted px-3 font-medium">
                  {technician || "Chargement…"}
                </div>
              </Field>
            </div>
          )}
          {currentWorkflowStep && currentWorkflowStep.kind !== "anomalies" && (
            <div className="mt-6 grid gap-3">
              <p className="rounded-xl bg-warning/10 p-3 text-sm text-muted-foreground">
                {currentWorkflowStep.guidance}
              </p>
              {currentWorkflowItems.map((item) => (
                <CheckRow
                  key={item.id}
                  item={item}
                  answer={answers[item.id]}
                  onChange={(patch) => setAnswer(item.id, patch)}
                  allowNotTested={checklist.functional.some((check) => check.id === item.id)}
                />
              ))}
            </div>
          )}
          {step === accessStep && (
            <div className="mt-6 grid gap-3">
              <p className="rounded-xl bg-warning/10 p-3 text-sm text-muted-foreground">
                {isHydrant
                  ? "Vérifiez que le poteau ou la bouche d'incendie est accessible, dégagé et correctement signalé."
                  : "Vérifiez que l'extincteur est repérable et qu'aucun obstacle n'empêche son accès."}
              </p>
              {(checklist.accessibility ?? []).map((item) => (
                <CheckRow
                  key={item.id}
                  item={item}
                  answer={answers[item.id]}
                  onChange={(patch) => setAnswer(item.id, patch)}
                />
              ))}
            </div>
          )}
          {step === visualStep && (
            <div className="mt-6 grid gap-3">
              <p className="rounded-xl bg-warning/10 p-3 text-sm text-muted-foreground">
                Répondez selon l'équipement observé et la procédure applicable; signalez toute
                anomalie avec un commentaire.
              </p>
              {checklist.visual.map((item) => (
                <CheckRow
                  key={item.id}
                  item={item}
                  answer={answers[item.id]}
                  onChange={(patch) => setAnswer(item.id, patch)}
                />
              ))}
            </div>
          )}
          {step === functionalStep && (
            <div className="mt-6 grid gap-3">
              <p className="rounded-xl bg-warning/10 p-3 text-sm text-muted-foreground">
                {isExtinguisher
                  ? "Ne déclenchez pas et n'ouvrez pas l'extincteur. Vérifiez visuellement l'absence de fuite et consultez l'étiquette ou le registre d'entretien."
                  : isHydrant
                    ? "N'effectuez les essais que si vous y êtes autorisé, selon la procédure du site. Si l'essai n'a pas été réalisé, indiquez-le; aucun seuil de conformité n'est configuré ici."
                    : "N'effectuez un essai que s'il est autorisé et conformément à la procédure du site et du fabricant. L'application n'applique aucun seuil réglementaire pour cette catégorie."}
              </p>
              {checklist.functional.map((item) => (
                <CheckRow
                  key={item.id}
                  item={item}
                  answer={answers[item.id]}
                  onChange={(patch) => setAnswer(item.id, patch)}
                  allowNotTested={isHydrant}
                />
              ))}
              {isHydrant && (
                <div className="grid gap-3 rounded-2xl border border-border p-4 sm:grid-cols-3">
                  <p className="text-sm text-muted-foreground sm:col-span-3">
                    Saisissez les mesures relevées uniquement si l'essai a été réalisé. Les seuils
                    applicables dépendent de la procédure locale.
                  </p>
                  <MeasurementField
                    label="Pression statique (bar)"
                    value={measures.statique}
                    disabled={!hydrantTestPerformed}
                    onChange={(value) =>
                      setMeasures((current) => ({ ...current, statique: value }))
                    }
                  />
                  <MeasurementField
                    label="Pression dynamique (bar)"
                    value={measures.dynamique}
                    disabled={!hydrantTestPerformed}
                    onChange={(value) =>
                      setMeasures((current) => ({ ...current, dynamique: value }))
                    }
                  />
                  <MeasurementField
                    label="Débit (L/s)"
                    value={measures.debit}
                    disabled={!hydrantTestPerformed}
                    onChange={(value) => setMeasures((current) => ({ ...current, debit: value }))}
                  />
                </div>
              )}
            </div>
          )}
          {step === anomaliesStep && (
            <div className="mt-6 grid gap-5">
              <div className="rounded-2xl border border-border p-4">
                <h2 className="font-semibold">Anomalies relevées</h2>
                {findings.length ? (
                  <ul className="mt-3 grid gap-2">
                    {findings.map((finding) => (
                      <li
                        key={finding.label}
                        className="rounded-xl border border-border p-3 text-sm"
                      >
                        <span className="font-semibold">{finding.label}</span>
                        <span className="text-muted-foreground"> — {finding.comment}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Aucune anomalie n'a été signalée dans les réponses saisies.
                  </p>
                )}
              </div>
              <Field label="Recommandation technique (facultatif)">
                <textarea
                  value={recommendation}
                  onChange={(event) => setRecommendation(event.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-input bg-background p-3 outline-hidden focus:ring-3 focus:ring-ring/30"
                />
              </Field>
            </div>
          )}
          {step === reportStep && (
            <form id="catalog-inspection-form" onSubmit={submit} className="mt-4 grid gap-3">
              <InspectionReviewOverview
                company={company}
                site={site}
                equipmentName={equipment.name}
                equipmentNumber={number}
                itemCount={reviewRows.length}
              />
              <div
                role="status"
                className={`flex items-center gap-3 rounded-xl border p-3 sm:p-4 ${
                  findings.length
                    ? "border-destructive/20 bg-destructive/5"
                    : "border-warning/30 bg-warning/10"
                }`}
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background/80">
                  <AlertTriangle
                    className={`size-4 ${findings.length ? "text-destructive" : "text-warning"}`}
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Statut de l’inspection
                  </p>
                  <div className="mt-0.5 font-display text-base font-bold">
                    Résultat à confirmer
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {findings.length
                      ? `${findings.length} élément(s) à vérifier`
                      : "Aucune anomalie signalée"}
                  </div>
                </div>
                <span className="hidden rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] font-semibold sm:inline-flex">
                  À valider
                </span>
              </div>
              {!isHydrant && !workflow && (
                <Field label="Recommandation technique (facultatif)">
                  <textarea
                    value={recommendation}
                    onChange={(event) => setRecommendation(event.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-input bg-background p-3 outline-hidden focus:ring-3 focus:ring-ring/30"
                  />
                </Field>
              )}
              <InspectionReviewTable rows={reviewRows} onEdit={goToStep} />
            </form>
          )}
        </section>
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-background/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div
          className={`mx-auto flex ${step === reportStep ? "max-w-4xl" : "max-w-3xl"} items-center justify-between gap-3 px-4 py-3`}
        >
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={() => goToStep(step - 1)}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-border px-4 font-semibold disabled:opacity-40 sm:flex-none"
          >
            <ArrowLeft className="size-4" /> Précédent
          </button>
          {step < reportStep ? (
            <button
              type="button"
              disabled={!canContinue || Boolean(error)}
              onClick={() => goToStep(step + 1)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-fire px-4 font-semibold text-primary-foreground shadow-elegant disabled:opacity-40 sm:flex-none sm:px-6"
            >
              Suivant
              <ArrowRight className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void saveInspection()}
              disabled={Boolean(error) || submitting}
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

function CheckRow({
  item,
  answer,
  onChange,
  allowNotTested = false,
}: {
  item: CheckItem;
  answer: Answer | undefined;
  onChange: (patch: Answer) => void;
  allowNotTested?: boolean;
}) {
  const failed = answer?.value === "no";
  const notTested = answer?.value === "not_tested";
  const options = allowNotTested
    ? (["yes", "no", "not_tested"] as const)
    : (["yes", "no"] as const);
  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        failed ? "border-destructive/40 bg-destructive/5" : "border-border"
      }`}
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <div className="font-semibold">{item.label}</div>
          <div className="text-xs text-muted-foreground">{item.hint}</div>
        </div>
        <div role="radiogroup" aria-label={item.label} className="flex gap-2">
          {options.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={answer?.value === value}
              onClick={() => onChange({ value })}
              className={`h-11 min-w-20 rounded-xl border-2 px-4 text-sm font-bold transition-all ${
                answer?.value === value
                  ? value === "no"
                    ? "border-destructive bg-destructive text-destructive-foreground"
                    : value === "yes"
                      ? "border-success bg-success text-success-foreground"
                      : "border-muted bg-muted text-foreground"
                  : "border-border hover:border-foreground/30"
              }`}
            >
              {value === "yes" ? "OUI" : value === "no" ? "NON" : "NON RÉALISÉ"}
            </button>
          ))}
        </div>
      </div>
      {(failed || notTested) && (
        <>
          <label className="mt-3 grid gap-1.5 text-sm font-medium">
            {notTested
              ? "Indiquez pourquoi le contrôle n'a pas été réalisé (obligatoire)"
              : "Décrivez l'anomalie (obligatoire)"}
            <input
              required
              value={answer?.comment ?? ""}
              onChange={(event) => onChange({ comment: event.target.value })}
              className="h-11 rounded-xl border border-input bg-background px-3 text-sm font-normal outline-hidden focus:ring-3 focus:ring-ring/30"
            />
          </label>
          {failed && (
            <>
              <label className="mt-2 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold">
                <Camera className="size-4" />{" "}
                {answer?.photoData ? "Photo jointe" : "Ajouter une photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    void readInspectionPhoto(file)
                      .then((photo) => onChange({ photo: photo.name, photoData: photo.dataUrl }))
                      .catch((cause: unknown) =>
                        toast.error(cause instanceof Error ? cause.message : "Photo refusée."),
                      );
                  }}
                />
              </label>
              {answer?.photoData ? (
                <img
                  src={answer.photoData}
                  alt="Aperçu du constat"
                  className="mt-2 h-28 w-full rounded-xl object-cover"
                />
              ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="truncate font-semibold">{value}</dd>
    </div>
  );
}

function answerReviewRow(
  section: string,
  item: CheckItem,
  answer: Answer | undefined,
  editStep: number,
): InspectionReviewRow {
  return {
    section,
    label: item.label,
    result: reviewAnswerLabel(answer?.value),
    ...(answer?.comment?.trim() ? { detail: answer.comment.trim() } : {}),
    ...(answer?.photoData ? { photoData: answer.photoData } : {}),
    editStep,
  };
}

function reviewAnswerLabel(value: Answer["value"]) {
  if (value === "yes") return "Oui — vérifié";
  if (value === "no") return "Non — anomalie";
  if (value === "not_tested") return "Contrôle non réalisé";
  return "Non renseigné";
}

function MeasurementField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        min="0"
        step="any"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldClass} disabled:bg-muted disabled:text-muted-foreground`}
      />
    </Field>
  );
}
