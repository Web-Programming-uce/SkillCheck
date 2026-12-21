import { Button, Select, useTheme, type Theme } from "@skillcheck/ui";
import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../features/auth/authStore";

export function Layout() {
  const { user, signOut } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      main.current?.focus({ preventScroll: true });
      document.scrollingElement?.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [pathname]);

  return (
    <>
      <a
        className="sr-only z-10 rounded-ui-md bg-ui-surface p-ui-sm font-ui-semibold text-ui-link focus:not-sr-only focus:fixed focus:top-3 focus:left-4"
        href="#contenido"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Saltar al contenido
      </a>

      <header className="border-b border-ui-divider bg-ui-surface pt-[env(safe-area-inset-top)]">
        <div className="page-width grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-ui-md gap-y-ui-xs py-ui-sm lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <Link to="/" className="sc-ui-brand justify-self-start">
            <span className="sc-ui-brand-mark" aria-hidden="true" />
            SkillCheck
          </Link>

          <nav aria-label="Navegación principal" className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-ui-xs lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:justify-center">
            <NavLink className="sc-ui-nav-link" to="/" end>Catálogo</NavLink>
            {user ? <>
              <NavLink className="sc-ui-nav-link" to="/panel">Panel</NavLink>
              <NavLink className="sc-ui-nav-link" to="/historial">Historial</NavLink>
              <NavLink className="sc-ui-nav-link" to="/perfil">Perfil</NavLink>
              {user.roles.includes("ADMIN") && <NavLink className="sc-ui-nav-link" to="/admin/retos">Administrar retos</NavLink>}
              <Button variant="ghost" size="sm" onClick={() => void signOut().catch(() => undefined)}>
                Cerrar sesión
              </Button>
            </> : <NavLink className="sc-ui-nav-link" to="/login">Iniciar sesión</NavLink>}
          </nav>

          <div className="col-start-2 row-start-1 text-ui-sm lg:col-start-3">
            <Select label="Tema" value={theme} onChange={(event) => setTheme(event.target.value as Theme)}>
              <option value="system">Sistema</option>
              <option value="light">Claro</option>
              <option value="dark">Oscuro</option>
            </Select>
          </div>
        </div>
      </header>

      <main id="contenido" tabIndex={-1} ref={main} className="page-width pt-[clamp(1.25rem,4vw,3rem)] pb-[max(3rem,env(safe-area-inset-bottom))] focus:outline-none">
        <Outlet />
      </main>
    </>
  );
}
