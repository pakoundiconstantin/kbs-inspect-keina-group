import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Lock, Mail } from "lucide-react";
import { AppHeader } from "@/components/kbs/brand";
import { PasswordVisibilityButton } from "@/components/kbs/password-visibility-button";
import { ApiError, api } from "@/lib/api";

export const Route = createFileRoute("/inscription")({
  head: () => ({
    meta: [
      { title: "Créer un compte technicien — KBS Inspect" },
      { name: "description", content: "Créer un compte technicien KBS Inspect." },
    ],
  }),
  component: Inscription,
});

function Inscription() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.registerTechnician({ displayName, email, password });
      await navigate({ to: "/equipements" });
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? "Cette adresse email est déjà utilisée."
          : cause instanceof Error
            ? cause.message
            : "Impossible de créer le compte.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto grid max-w-md px-5 py-14">
        <div className="rounded-3xl border border-border bg-card p-8 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Accès technicien
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold uppercase">Créer mon compte</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            L’adresse email figure sur vos rapports d’intervention.
          </p>
          <form onSubmit={submit} className="mt-6 grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium">
              Nom complet
              <input
                required
                minLength={2}
                maxLength={160}
                autoComplete="name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background px-3 outline-hidden focus:ring-3 focus:ring-ring/30"
              />
            </label>
            <Field
              id="technician-email"
              label="Email professionnel"
              icon={<Mail className="size-4" />}
            >
              <input
                id="technician-email"
                required
                type="email"
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-3 outline-hidden focus:ring-3 focus:ring-ring/30"
              />
            </Field>
            <Field
              id="technician-password"
              label="Mot de passe (8 caractères minimum)"
              icon={<Lock className="size-4" />}
            >
              <input
                id="technician-password"
                required
                type={showPassword ? "text" : "password"}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-12 outline-hidden focus:ring-3 focus:ring-ring/30"
              />
              <PasswordVisibilityButton
                visible={showPassword}
                onToggle={() => setShowPassword((visible) => !visible)}
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="h-12 rounded-xl bg-fire font-semibold text-primary-foreground disabled:opacity-50"
            >
              {submitting ? "Création…" : "Créer le compte et continuer"}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            Déjà inscrit ?{" "}
            <Link to="/connexion" className="font-semibold text-primary underline">
              Se connecter
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function Field({
  id,
  label,
  icon,
  children,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <span className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          {icon}
        </span>
        {children}
      </span>
    </div>
  );
}
