import { ToastRegion as SharedToastRegion } from "@skillcheck/ui";
import { useUIStore } from "../../stores/uiStore";
import { useOnlineStatus } from "./useOnlineStatus";
import { Notice } from "../components/PageElements";

export function ToastRegion() {
  const { toasts, language, removeToast } = useUIStore();
  const online = useOnlineStatus();
  return <div className="pointer-events-none fixed inset-x-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))]
    bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid gap-ui-xs sm:left-auto sm:w-96">
    {!online && <div className="justify-self-end">
      <Notice tone="warning">{language === "ES" ? "Sin conexión" : "Offline"}</Notice>
    </div>}
    <SharedToastRegion
      className="[&>.sc-ui-toast]:pointer-events-auto"
      label={language === "ES" ? "Notificaciones" : "Notifications"}
      toasts={toasts.map(({ id, message, type }) => ({ id, message, variant: type }))}
      onDismiss={removeToast}
    />
  </div>;
}
