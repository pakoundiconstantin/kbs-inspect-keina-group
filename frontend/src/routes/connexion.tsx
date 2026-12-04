import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Lock, Mail } from "lucide-react";
import { AppHeader } from "@/components/kbs/brand";
import { PasswordVisibilityButton } from "@/components/kbs/password-visibility-button";
import { api, ApiError } from "@/lib/api";

export const Route = createFileRoute("/connexion")({
  head: () => ({
    meta: [
      { title: "Connexion — KBS Inspect" },
      {
        name: "description",
        content: "Connectez-vous pour réaliser vos inspections et télécharger vos rapports.",
      },
      { property: "og:title", content: "Connexion — KBS Inspect" },
      { property: "og:description", content: "Accès technicien à KBS Inspect." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Connexion,
});

function Connexion() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const setup = await api.setupRequired();
      if (!setup.accountExists) {
        setError("Aucun compte technicien n’existe encore. Créez votre compte pour commencer.");
        return;
      }
      const user = await api.login(email.trim(), pwd);
      if (user.role !== "TECHNICIAN") {
        setError(
          "L’accès est réservé aux techniciens. Les rapports sont envoyés à l’administrateur par email.",
        );
        return;
      }
      await navigate({ to: "/equipements" });
    } catch (loginError) {
      setError(
        loginError instanceof ApiError && loginError.status === 401
          ? "Email ou mot de passe incorrect."
          : loginError instanceof ApiError && loginError.status === 403
            ? "L’accès est réservé aux techniciens. L’administrateur reçoit les rapports par email."
            : loginError instanceof Error
              ? loginError.message
              : "Connexion impossible.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto grid max-w-md px-5 py-14">
        <div className="animate-rise rounded-3xl border border-border bg-card p-8 shadow-card">
          <Link
            to="/"
            aria-label="Retour à la page de présentation"
            title="Retour à la page de présentation"
            className="mb-2 inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Accès sécurisé
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold uppercase">Connexion</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bienvenue. Connectez-vous pour continuer.
          </p>
          <form onSubmit={submit} className="mt-8 grid gap-4">
            <div className="grid gap-1.5 text-sm font-medium">
              <label htmlFor="login-email">Adresse email</label>
              <span className="relative">
                <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="login-email"
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@entreprise.com"
                  className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-3 outline-hidden focus:ring-3 focus:ring-ring/30"
                />
              </span>
            </div>
            <div className="grid gap-1.5 text-sm font-medium">
              <label htmlFor="login-password">Mot de passe</label>
              <span className="relative">
                <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="login-password"
                  required
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={pwd}
                  onChange={(e) => setPwd(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-12 outline-hidden focus:ring-3 focus:ring-ring/30"
                />
                <PasswordVisibilityButton
                  visible={showPassword}
                  onToggle={() => setShowPassword((visible) => !visible)}
                />
              </span>
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-12 rounded-xl bg-fire font-semibold text-primary-foreground shadow-elegant transition-transform hover:-translate-y-0.5 disabled:opacity-50"
            >
              {submitting ? "Connexion…" : "Se connecter"}
            </button>
            <p className="text-center text-sm text-muted-foreground">
              Première visite ?{" "}
              <Link to="/inscription" className="font-semibold text-primary underline">
                Créer un compte technicien
              </Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
