import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ClipboardCheck, Flame, Gauge, ShieldCheck, Users } from "lucide-react";
import { EQUIPMENTS } from "@/lib/kbs-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KBS Inspect — Contrôle des équipements incendie" },
      {
        name: "description",
        content:
          "KBS Inspect accompagne les techniciens dans les inspections des équipements de sécurité incendie.",
      },
      { property: "og:title", content: "KBS Inspect — KEINA GROUP" },
      {
        property: "og:description",
        content: "Inspections terrain des équipements de sécurité incendie.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: ClipboardCheck, title: "Contrôle RIA guidé", text: "Étapes et observations tracées" },
  { icon: Gauge, title: "Mesures terrain", text: "Seuils utilisés après validation technique" },
  { icon: Users, title: "Accès individuel", text: "Identité vérifiée par une session sécurisée" },
];

function Index() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-night text-secondary-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {[12, 28, 46, 63, 79, 90].map((left, i) => (
          <span
            key={left}
            className="animate-drift absolute bottom-0 size-1.5 rounded-full bg-primary-glow"
            style={{ left: `${left}%`, animationDelay: `${i * 0.7}s` }}
          />
        ))}
      </div>
      <main className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-16">
        <section>
          <div className="animate-rise inline-flex items-center gap-2 rounded-full border border-secondary-foreground/15 bg-secondary-foreground/5 px-3 py-1 text-xs font-medium text-secondary-foreground/80">
            <ShieldCheck className="size-3.5 text-primary-glow" /> Sécurité incendie · Inspection
            terrain
          </div>
          <h1
            className="animate-rise mt-5 font-display text-5xl font-bold uppercase leading-[0.95] tracking-tight sm:text-7xl"
            style={{ animationDelay: ".1s" }}
          >
            Chaque contrôle,
            <br />
            <span className="bg-fire bg-clip-text text-transparent">tracé et prouvé.</span>
          </h1>
          <p
            className="animate-rise mt-6 max-w-lg text-base text-secondary-foreground/70 sm:text-lg"
            style={{ animationDelay: ".2s" }}
          >
            KBS Inspect accompagne les techniciens du contrôle RIA à la finalisation et au
            téléchargement de leurs rapports d’intervention.
          </p>
          <div className="animate-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".3s" }}>
            <Link
              to="/connexion"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-fire px-6 font-semibold text-primary-foreground shadow-elegant transition-transform hover:-translate-y-0.5"
            >
              Se connecter <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/inscription"
              className="inline-flex h-12 items-center rounded-xl border border-secondary-foreground/20 px-6 font-semibold text-secondary-foreground"
            >
              Créer un compte technicien
            </Link>
          </div>
          <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                className="animate-rise rounded-xl border border-secondary-foreground/10 bg-secondary-foreground/5 p-3"
                style={{ animationDelay: `${0.4 + i * 0.08}s` }}
              >
                <f.icon className="size-5 text-primary-glow" />
                <div className="mt-2 text-sm font-semibold">{f.title}</div>
                <div className="text-xs text-secondary-foreground/60">{f.text}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="animate-rise relative" style={{ animationDelay: ".25s" }}>
          <div className="absolute -inset-6 rounded-[2rem] bg-primary/20 blur-3xl" aria-hidden />
          <div className="relative rounded-3xl border border-secondary-foreground/10 bg-secondary/80 p-6 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-widest text-secondary-foreground/50">
                  Équipements contrôlés
                </div>
                <div className="font-display text-2xl font-bold">6 catégories</div>
              </div>
              <span className="grid size-12 place-items-center rounded-2xl bg-fire">
                <Flame className="animate-flicker size-6" />
              </span>
            </div>
            <ul className="mt-6 grid gap-2">
              {EQUIPMENTS.map((e) => (
                <li
                  key={e.key}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-secondary-foreground/5 px-3 py-2.5"
                >
                  <span className="grid h-8 w-12 place-items-center rounded-md bg-primary/15 font-display text-sm font-bold text-primary-glow">
                    {e.code}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{e.name}</div>
                    <div className="truncate text-xs text-secondary-foreground/55">
                      {e.description}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
