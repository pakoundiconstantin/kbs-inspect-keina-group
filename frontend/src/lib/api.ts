export type ApiEquipment = {
  key: string;
  name: string;
  description: string;
  code: string;
};

export type ApiReferential = {
  id: string;
  name: string;
  version: string;
  staticMin: number | null;
  dynamicMin: number | null;
  flowMin: number | null;
  clearanceCm: number | null;
  validated: boolean;
};

export type AuthenticatedUser = {
  displayName: string;
  email?: string | null;
  role: "ADMIN" | "TECHNICIAN";
};

export type ApiInspection = {
  id: string;
  reference: string;
  equipmentKey: string;
  referentialId: string | null;
  company: string;
  site: string;
  equipmentNumber: string;
  position: string;
  technician: string;
  compliant: boolean | null;
  status: "PROVISIONAL" | "CORRECTION" | "APPROVED";
  emailDeliveryStatus: "PENDING" | "SENT" | "FAILED";
  details: Record<string, unknown>;
  createdAt: string;
  emailMessage?: string | null;
};

export type CreateInspection = {
  equipmentKey: string;
  referentialId: string | null;
  company: string;
  site: string;
  equipmentNumber: string;
  position: string;
  details: Record<string, unknown>;
  clientSubmissionId?: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method?.toUpperCase() ?? "GET";
  if (method !== "GET" && typeof document !== "undefined") {
    await api.prepareCsrf();
  }
  const csrfToken =
    method === "GET" || typeof document === "undefined" ? undefined : readCsrfCookie();
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-XSRF-TOKEN": decodeURIComponent(csrfToken) } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new ApiError(message || `Erreur API (${response.status})`, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function readCsrfCookie() {
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("XSRF-TOKEN="))
    ?.slice("XSRF-TOKEN=".length);
}

export const api = {
  prepareCsrf: () => apiRequest<{ headerName: string; token: string }>("/auth/csrf"),
  setupRequired: () => apiRequest<{ accountExists: boolean }>("/auth/needs-setup"),
  login: async (email: string, password: string) => {
    return apiRequest<AuthenticatedUser>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },
  registerTechnician: async (body: { displayName: string; email: string; password: string }) => {
    return apiRequest<AuthenticatedUser>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  me: () => apiRequest<AuthenticatedUser>("/auth/me"),
  logout: async () => {
    await apiRequest("/auth/logout", { method: "POST" });
  },
  getEquipments: () => apiRequest<ApiEquipment[]>("/equipments"),
  getReferentials: () => apiRequest<ApiReferential[]>("/referentials"),
  createInspection: async (body: CreateInspection) => {
    try {
      return await apiRequest<ApiInspection>("/inspections", {
        method: "POST",
        body: JSON.stringify(body),
      });
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 403) {
        throw new ApiError(
          "Accès refusé. Déconnectez-vous puis reconnectez-vous avec un compte technicien.",
          403,
        );
      }
      throw cause;
    }
  },
  getInspections: () => apiRequest<ApiInspection[]>("/inspections"),
  resendInspectionEmail: (id: string) =>
    apiRequest<ApiInspection>(`/inspections/${encodeURIComponent(id)}/email`, {
      method: "POST",
    }),
  downloadInspectionPdf: async (id: string, reference: string) => {
    const response = await fetch(`/api/v1/inspections/${encodeURIComponent(id)}/pdf`, {
      credentials: "same-origin",
    });
    if (!response.ok) {
      const message = await response.text();
      throw new ApiError(message || "Impossible de télécharger le PDF.", response.status);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reference}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
