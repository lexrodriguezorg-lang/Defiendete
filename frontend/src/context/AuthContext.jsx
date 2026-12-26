import Landing from '../pages/Landing'
import {startDraft,clearDraft} from '../pages/draft'
import { createContext, useContext, useState, useEffect } from "react";
export const pilot = !!document.querySelector('meta[name="lina-piloto"]')
const invitation = pilot && new URLSearchParams(location.hash.slice(1)).get('invitar')
if (invitation) {
  history.replaceState(null, '', '/caso')
  sessionStorage.removeItem('df_session')
}
const AuthContext = createContext(null);
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const persist = (value) => {
    setUser(value);
    if (value) sessionStorage.setItem("df_session", JSON.stringify(value));
    else sessionStorage.removeItem("df_session");
  };
  useEffect(() => {
    let active = true;
    localStorage.removeItem("df_user");
    const restore = async () => {
      try {
        const saved = JSON.parse(
          sessionStorage.getItem("df_session") || "null",
        );
        if (!saved?.token) return;
        const response = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${saved.token}` },
        });
        if (response.ok && active)
          persist({ ...(await response.json()), token: saved.token });
        else sessionStorage.removeItem("df_session");
      } catch {
        sessionStorage.removeItem("df_session");
      } finally {
        if (active) setLoading(false);
      }
    };
    restore();
    return () => {
      active = false;
    };
  }, []);
  const authenticate = async (path, body) => {
    try {
      const response = await fetch(`/api/auth/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(path==="continuar"?{Authorization:"Bearer "+user.token}:{}) },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok)
        return {
          ok: false,
          error:
            typeof data.detail === "string"
              ? data.detail
              : "Revisa los datos de acceso.",
        };
      persist({ ...data.user, token: data.access_token });
      return { ok: true, role: data.user.role,thread:data.thread };
    } catch {
      return {
        ok: false,
        error:
          "No se pudo conectar con el servicio de acceso. Intenta nuevamente.",
      };
    }
  };
  const [joining,setJoining] = useState(false)
  const [notice,setNotice] = useState('')
  const [first,setFirst]=useState(null)
  const visit=async()=>{
    const result=await authenticate("visita",{})
    if(!result.ok)setNotice(result.error)
  }
  if (pilot && !user) return <div className="site-root pilot-home"><Landing invitation={{ready:!!invitation,loading,joining,notice,
    enter:async(text)=>{
      setJoining(true)
      const result=await authenticate('invitacion',{code:invitation})
      if(!result.ok)setNotice(result.error)
      else if(text)setFirst(startDraft(text))
      setJoining(false)
    }}}/></div>
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        visit,notice,first,clearFirst:()=>setFirst(null),
        claim: body=>authenticate("continuar",body),
        login: (email, password, role) =>
          authenticate("login", { email, password, role }),
        register: (data) => authenticate("register", data),
        logout: () => {
          if (user?.token && user.role==='ciudadano') {
            fetch(pilot?'/api/auth/salir':'/api/gmail/session',{method:'DELETE',keepalive:true,
              headers:{Authorization:'Bearer '+user.token}}).catch(()=>{})
          }
          setFirst(null)
          clearDraft()
          persist(null)
        },
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
export const useAuth = () => useContext(AuthContext);
