import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";

export function SessionMenu({ displayName }: { displayName?: string }) {
  const navigate = useNavigate();

  async function signOut() {
    try {
      await api.logout();
      await navigate({ to: "/connexion" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de fermer la session.");
    }
  }

  return (
    <div className="flex items-center gap-2">
      {displayName ? (
        <span className="hidden max-w-36 truncate text-sm font-medium sm:inline">
          {displayName}
        </span>
      ) : null}
      <button
        type="button"
        onClick={signOut}
        className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-muted"
      >
        <LogOut className="size-4" /> Déconnexion
      </button>
    </div>
  );
}

export function TechnicianToolbar({
  active,
  displayName,
}: {
  active: "equipements" | "rapports";
  displayName?: string;
}) {
  return (
    <nav
      aria-label="Navigation technicien"
      className="flex flex-wrap items-center justify-end gap-2"
    >
      <ToolbarLink to="/equipements" current={active === "equipements"}>
        Équipements
      </ToolbarLink>
      <ToolbarLink to="/rapports" current={active === "rapports"}>
        Rapports
      </ToolbarLink>
      <SessionMenu {...(displayName ? { displayName } : {})} />
    </nav>
  );
}

function ToolbarLink({
  to,
  current,
  children,
}: {
  to: "/equipements" | "/rapports";
  current: boolean;
  children: string;
}) {
  return (
    <Link
      to={to}
      aria-current={current ? "page" : undefined}
      className={`inline-flex h-11 items-center rounded-xl px-3 text-sm font-semibold ${
        current
          ? "bg-accent text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </Link>
  );
}
