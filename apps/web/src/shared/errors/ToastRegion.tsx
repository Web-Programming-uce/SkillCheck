import { ToastRegion as SharedToastRegion } from "@skillcheck/ui";
import { useUIStore } from "../../stores/uiStore";
import { useOnlineStatus } from "./useOnlineStatus";

export function ToastRegion() {
  const { toasts, language, removeToast } = useUIStore();
  const online = useOnlineStatus();
  return <>
    {!online && <p className="fixed bottom-4 left-4 z-40 rounded-lg bg-ui-primary px-4 py-2 text-ui-on-primary" role="status">
      {language === "ES" ? "Sin conexión" : "Offline"}
    </p>}
    <SharedToastRegion
      label={language === "ES" ? "Notificaciones" : "Notifications"}
      toasts={toasts.map(({ id, message, type }) => ({ id, message, variant: type }))}
      onDismiss={removeToast}
    />
  </>;
}
