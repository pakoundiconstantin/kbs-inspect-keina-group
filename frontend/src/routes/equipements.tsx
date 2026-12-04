import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ChevronRight,
  Droplets,
  FireExtinguisher,
  Flame,
  Search,
  Waves,
  Wind,
  Zap,
} from "lucide-react";
import { AppHeader } from "@/components/kbs/brand";
import { TechnicianToolbar } from "@/components/kbs/session-menu";
import { matchesEquipmentSearch, type EquipmentKey } from "@/lib/kbs-data";
import { api, ApiError, type ApiEquipment } from "@/lib/api";
import { countTechnicianDrafts, syncQueuedInspections } from "@/lib/offline-inspections";

export const Route = createFileRoute("/equipements")({
  head: () => ({
    meta: [
      { title: "Équipements — KBS Inspect" },
      { name: "description", content: "Choisissez la catégorie d'équipement à contrôler." },
      { property: "og:title", content: "Équipements — KBS Inspect" },
      { property: "og:description", content: "Sélection des équipements de sécurité incendie." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Equipements,
});

const ICONS: Record<EquipmentKey, typeof Flame> = {
  ria: Droplets,
  extincteur: FireExtinguisher,
  hydrant: Zap,
  canon: Wind,
  tuyau: Waves,
  lance: Flame,
};

function Equipements() {
  const [tech, setTech] = useState("Technicien");
  const [equipments, setEquipments] = useState<ApiEquipment[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [offlineCounts, setOfflineCounts] = useState({ drafts: 0, queued: 0 });
  const [networkOnline, setNetworkOnline] = useState(true);
  const [syncError, setSyncError] = useState("");
  const navigate = useNavigate();

  const refreshOfflineState = useCallback(async (email: string) => {
    try {
      const result = await syncQueuedInspections(email);
      const counts = await countTechnicianDrafts(email);
      setOfflineCounts(counts);
      setSyncError("");
      if (result.synced > 0) {
        setSyncError(`${result.synced} inspection(s) synchronisée(s).`);
      }
    } catch (cause) {
      setSyncError(
        cause instanceof Error
          ? `Synchronisation en attente : ${cause.message}`
          : "Synchronisation impossible pour le moment.",
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    let technicianEmail = "";
    const handleOnline = () => {
      setNetworkOnline(true);
      if (technicianEmail) void refreshOfflineState(technicianEmail);
    };
    const handleOffline = () => setNetworkOnline(false);
    setNetworkOnline(window.navigator.onLine);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    Promise.all([api.me(), api.getEquipments()])
      .then(([user, catalog]) => {
        if (!active) return;
        if (user.role !== "TECHNICIAN") {
          void navigate({ to: "/connexion", replace: true });
          return;
        }
        setTech(user.displayName);
        technicianEmail = user.email ?? "";
        setEquipments(catalog);
        if (technicianEmail) void refreshOfflineState(technicianEmail);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          void navigate({ to: "/connexion" });
          return;
        }
        setError(cause instanceof Error ? cause.message : "Impossible de charger le catalogue.");
      });
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [navigate, refreshOfflineState]);
  const visibleEquipments = equipments.filter((equipment) =>
    matchesEquipmentSearch(equipment, query),
  );

  return (
    <div className="min-h-screen bg-background">
      <AppHeader>
        <TechnicianToolbar
          active="equipements"
          {...(tech !== "Technicien" ? { displayName: tech } : {})}
        />
      </AppHeader>
      <main className="mx-auto max-w-6xl px-5 py-10">
        <p className="text-sm text-muted-foreground">
          Bonjour, <span className="font-semibold text-foreground">{tech}</span>
        </p>
        <h1 className="mt-1 font-display text-4xl font-bold uppercase sm:text-5xl">
          Que contrôlez-vous ?
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Choisissez une catégorie pour ouvrir la fiche de contrôle. Vos rapports finalisés restent
          disponibles dans le menu Rapports.
        </p>
        {(offlineCounts.drafts > 0 || offlineCounts.queued > 0 || !networkOnline || syncError) && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
          >
            {!networkOnline
              ? "Hors connexion : les brouillons sont conservés sur cet appareil."
              : offlineCounts.queued > 0
                ? `${offlineCounts.queued} inspection(s) en attente de synchronisation.`
                : offlineCounts.drafts > 0
                  ? `${offlineCounts.drafts} brouillon(s) enregistré(s) sur cet appareil.`
                  : ""}
            {syncError ? ` ${syncError}` : ""}
          </p>
        )}
        <label className="mt-6 flex h-12 max-w-xl items-center gap-3 rounded-xl border border-input bg-card px-4 focus-within:ring-3 focus-within:ring-ring/30">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher par équipement, description ou code"
            aria-label="Rechercher dans le catalogue des équipements"
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-hidden"
          />
        </label>
        {error && (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEquipments.map((e, i) => {
            const Icon = ICONS[e.key as EquipmentKey] ?? Flame;
            return (
              <Link
                key={e.key}
                to="/inspection/$type"
                params={{ type: e.key as EquipmentKey }}
                aria-label={`Démarrer un contrôle : ${e.name}`}
                className="animate-rise group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-card transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-elegant focus-visible:outline-2 focus-visible:outline-ring"
                style={{ animationDelay: `${i * 0.06}s` }}
              >
                <div
                  className="absolute -right-6 -top-6 size-28 rounded-full bg-accent transition-transform group-hover:scale-125"
                  aria-hidden
                />
                <span className="relative grid size-14 place-items-center rounded-2xl bg-fire text-primary-foreground">
                  <Icon className="size-7" />
                </span>
                <h2 className="relative mt-5 font-display text-2xl font-bold uppercase">
                  {e.name}
                </h2>
                <p className="relative mt-1 text-sm text-muted-foreground">{e.description}</p>
                <span className="relative mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  Démarrer{" "}
                  <ChevronRight className="size-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
        {equipments.length > 0 && visibleEquipments.length === 0 && (
          <p
            role="status"
            className="mt-8 rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground"
          >
            Aucun équipement ne correspond à « {query} ».
          </p>
        )}
      </main>
    </div>
  );
}
