import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/kbs/brand";
import { TechnicianToolbar } from "@/components/kbs/session-menu";
import { equipmentName } from "@/lib/kbs-data";
import { ApiError, api, type ApiInspection } from "@/lib/api";

export const Route = createFileRoute("/rapports")({
  head: () => ({
    meta: [
      { title: "Mes rapports — KBS Inspect" },
      { name: "description", content: "Consulter et télécharger mes rapports d'inspection." },
    ],
  }),
  component: Rapports,
});

function Rapports() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<ApiInspection[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [technician, setTechnician] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.me(), api.getInspections()])
      .then(([user, items]) => {
        if (!active) return;
        if (user.role !== "TECHNICIAN") {
          void navigate({ to: "/connexion", replace: true });
          return;
        }
        setTechnician(user.displayName);
        setReports(items);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          void navigate({ to: "/connexion" });
          return;
        }
        setError(cause instanceof Error ? cause.message : "Impossible de charger les rapports.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function downloadPdf(report: ApiInspection) {
    setDownloading(report.id);
    try {
      await api.downloadInspectionPdf(report.id, report.reference);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Impossible de télécharger le PDF.");
    } finally {
      setDownloading(null);
    }
  }

  async function retryEmail(report: ApiInspection) {
    setRetrying(report.id);
    try {
      const updated = await api.resendInspectionEmail(report.id);
      setReports((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      toast[updated.emailDeliveryStatus === "SENT" ? "success" : "warning"](
        updated.emailMessage ?? "État de l’email actualisé.",
      );
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Impossible de renvoyer le rapport.");
    } finally {
      setRetrying(null);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader>
        <TechnicianToolbar active="rapports" displayName={technician} />
      </AppHeader>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="font-display text-4xl font-bold uppercase">Historique des rapports</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Seuls les rapports de votre compte sont affichés.
        </p>
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {loading && <p className="mt-6 text-sm text-muted-foreground">Chargement…</p>}
        {!loading && !error && reports.length === 0 && (
          <p className="mt-6 rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
            Aucun rapport pour le moment. Une fois une inspection finalisée, elle apparaîtra ici.
          </p>
        )}
        <ul className="mt-6 grid gap-4">
          {reports.map((report) => (
            <li
              key={report.id}
              className="rounded-2xl border border-border bg-card p-5 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-display text-xl font-bold">{report.reference}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {report.company} · {report.site} · {equipmentName(report.equipmentKey)} n°
                    {report.equipmentNumber}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(report.createdAt).toLocaleString("fr-FR")} ·{" "}
                    {report.status === "APPROVED" ? "Finalisé par le technicien" : "Provisoire"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    report.emailDeliveryStatus === "SENT"
                      ? "bg-success/15 text-success"
                      : report.emailDeliveryStatus === "FAILED"
                        ? "bg-destructive/10 text-destructive"
                        : "bg-warning/15 text-foreground"
                  }`}
                >
                  {report.emailDeliveryStatus === "SENT"
                    ? "Email envoyé"
                    : report.emailDeliveryStatus === "FAILED"
                      ? "Email en échec"
                      : "À envoyer si souhaité"}
                </span>
              </div>
              {report.emailDeliveryStatus === "PENDING" && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Rapport enregistré. Vous pouvez le télécharger, l'envoyer par email ou le laisser
                  ici sans autre action.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={downloading === report.id}
                  onClick={() => void downloadPdf(report)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-fire px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  <Download className="size-4" />
                  {downloading === report.id ? "Téléchargement…" : "Télécharger le PDF"}
                </button>
                {report.emailDeliveryStatus !== "SENT" && (
                  <button
                    type="button"
                    disabled={retrying === report.id}
                    onClick={() => void retryEmail(report)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-50"
                  >
                    {report.emailDeliveryStatus === "PENDING" ? (
                      <Mail className="size-4" />
                    ) : (
                      <RefreshCw className="size-4" />
                    )}
                    {retrying === report.id ? "Envoi…" : "Envoyer le PDF par email"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
