import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  isAdmin: boolean;
  permissions: string[];
  loading: boolean;
  permissionsLoaded: boolean;
  /** Senha provisória gerada pelo admin ou link de "Esqueci minha senha": precisa definir uma senha nova. */
  mustChangePassword: boolean;
  /** Chama depois de trocar a senha, para recarregar a sessão sem a marca de troca obrigatória. */
  passwordChanged: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAdmin: false,
  permissions: [],
  loading: true,
  permissionsLoaded: false,
  mustChangePassword: false,
  passwordChanged: async () => {},
  signIn: async () => ({ error: null }),
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [recovering, setRecovering] = useState(false);

  const fetchUserData = async (userId: string) => {
    try {
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if (rolesError) console.error("[auth] roles fetch error", rolesError);

      const admin = roles?.some((r) => r.role === "admin") ?? false;
      setIsAdmin(admin);

      if (admin) {
        setPermissions(["vendas"]);
      } else {
        const { data: perms, error: permsError } = await supabase
          .from("dashboard_permissions")
          .select("dashboard_key")
          .eq("user_id", userId);
        if (permsError) console.error("[auth] permissions fetch error", permsError);
        setPermissions(perms?.map((p) => p.dashboard_key) ?? []);
      }
    } catch (e) {
      console.error("[auth] fetchUserData failed", e);
      setIsAdmin(false);
      setPermissions([]);
    } finally {
      setPermissionsLoaded(true);
    }
  };

  useEffect(() => {
    const currentUserId = { value: null as string | null };
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "PASSWORD_RECOVERY") setRecovering(true);
        const sessionUserId = session?.user?.id ?? null;
        if (session?.user) {
          const sameUser = currentUserId.value === sessionUserId;
          currentUserId.value = sessionUserId;
          setUser(session.user);
          // Token refresh / initial session for the same user must not
          // re-trigger permission loading (avoids a "refresh" flash when
          // the user switches back to this browser tab).
          if (!sameUser) {
            setPermissionsLoaded(false);
            setTimeout(() => fetchUserData(session.user.id), 0);
          }
        } else {
          currentUserId.value = null;
          setUser(null);
          setRecovering(false);
          setIsAdmin(false);
          setPermissions([]);
          setPermissionsLoaded(true);
        }
        setLoading(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchUserData(session.user.id);
      } else {
        setPermissionsLoaded(true);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const passwordChanged = async () => {
    const { data } = await supabase.auth.refreshSession();
    if (data.session?.user) setUser(data.session.user);
    setRecovering(false);
  };

  const mustChangePassword = !!user && (recovering || user.app_metadata?.must_change_password === true);

  return (
    <AuthContext.Provider value={{ user, isAdmin, permissions, loading, permissionsLoaded, mustChangePassword, passwordChanged, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
