import { useEffect, useState } from "react";

export function OfflineDraftNotice() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const updateStatus = () => setOnline(window.navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  return (
    <p role="status" className="mt-3 text-xs text-muted-foreground">
      {online
        ? "Brouillon enregistré automatiquement sur cet appareil."
        : "Hors connexion — le brouillon reste enregistré sur cet appareil."}
    </p>
  );
}
