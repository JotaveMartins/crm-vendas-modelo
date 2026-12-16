import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { rememberOrigin } from "@/lib/back-to";

/** Registra de qual tela a pessoa abriu um projeto (Dashboard, Tarefas, Projetos...). */
export function RouteOriginTracker() {
  const location = useLocation();
  const prev = useRef<{ path: string; full: string } | null>(null);
  useEffect(() => {
    rememberOrigin(prev.current?.path ?? null, prev.current?.full ?? null, location.pathname);
    prev.current = { path: location.pathname, full: location.pathname + location.search };
  }, [location.pathname, location.search]);
  return null;
}
