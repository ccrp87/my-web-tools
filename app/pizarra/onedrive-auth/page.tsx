"use client";

import { useEffect, useState } from "react";

/**
 * Página puente del login de Microsoft (MSAL v5). El popup de autenticación
 * vuelve aquí y esta página envía la respuesta a la ventana de la pizarra.
 * Debe registrarse como "Redirect URI" de tipo SPA en Microsoft Entra.
 */
export default function OneDriveAuthBridgePage(): React.JSX.Element {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    import("@azure/msal-browser/redirect-bridge")
      .then(({ broadcastResponseToMainFrame }) => broadcastResponseToMainFrame())
      .catch((error: unknown) => {
        setErrorMessage(error instanceof Error ? error.message : "No se pudo completar el inicio de sesión.");
      });
  }, []);

  return (
    <main className="flex h-screen items-center justify-center p-6 text-sm text-zinc-600 dark:text-zinc-300">
      {errorMessage ?? "Completando inicio de sesión con Microsoft..."}
    </main>
  );
}
