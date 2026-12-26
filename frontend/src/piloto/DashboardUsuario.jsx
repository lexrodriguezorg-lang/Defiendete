import {bridgeFetch as fetch} from '../bridge'
import {useAuth} from '../context/AuthContext'
import {useEffect,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {FileText} from 'lucide-react'
import {getCase} from './expediente20'
import Seguimiento from './Seguimiento'
import './Expediente.css'
const pilot=true
const empty = {
  title: "Mi expediente",
  revision: 0,
  processes: [],
  files: [],
  reviews: [],
  lawyers: [],
};
const uid = () => crypto.randomUUID();
function download(data, name) {
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DashboardUsuario() {
  const { user, logout } = useAuth();
  const [data, setData] = useState(empty);
  const [params,setParams]=useSearchParams()
  const initial = params.get("caso")
  const [selected, setSelected] = useState(initial||"");
  const view=params.get("vista")
  const allowed=["inicio","casos","chats","estrategia","resumen","cronologia","tramites","pruebas",...(!pilot?["revision"]:[])]
  const [tab, setTab] = useState(allowed.includes(view)?view:"inicio");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const process = getCase(data.processes,selected)
  const thread=data.processes.find(x=>x.id===selected&&x.case_id===process?.id)?.id||process?.id
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>setNotice(""),3500)
    return ()=>clearTimeout(timer)
  },[notice,data.revision])
  useEffect(()=>{
    if(!loading&&process&&(!pilot||tab!=="revision"))
      setParams({caso:thread,vista:tab},{replace:true})
  },[thread,tab,loading])
  const api = async (path = "", options = {}) => {
    const response = await fetch(`/api/workspace${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${user.token}`,
        ...(options.body
          ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
    if(response.status===401)logout()
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(
        typeof body.detail === "string"
          ? body.detail
          : `No se pudo completar la operación (${response.status}).`,
      );
    }
    return response;
  };
  const refresh = async () =>
    setData(
      await (
        await api("")
      ).json(),
    );
  const run = async (task) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api("")
      .then((r) => r.json())
      .then((value) => {
        if (alive) setData(value);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user.token]);
  const save = async (value) => {
    const saved = await (
      await api("", {
        method: "PUT",
        body: JSON.stringify({
          title: value.title,
          revision: data.revision,
          processes: value.processes,
        }),
      })
    ).json();
    setData(saved);
    setNotice("Cambios guardados");
  };
  const editProcess = async (changes) =>
    save({
      ...data,
      processes: data.processes.map((p) =>
        p.id === process.id ? { ...p, ...changes } : p,
      ),
    });
  const addProcess = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(async () => {
      const item = {
        id: uid(),
        title: form.get("title").trim(),
        authority: "",
        reference: "",
        verification: "Por verificar",
        role: "Por confirmar",
        summary: "",
        sources: [],
        pending: [],
        actions: [],
      };
      if(!item.title)throw Error("Escribe el nombre del caso.")
      await save({ ...data, processes: [...data.processes, item] });
      setSelected(item.id);setTab("inicio");
    });
    event.currentTarget.reset();
  };
  const detail=process&&<div key={process.id+":"+data.revision}>
                {tab === "resumen" && (
                  <div className="exp-summary">
                    <p className="exp-story">
                      {process.summary ||
                        "Registra el contexto y el objetivo de esta actuación."}
                    </p>
                    {process.relation&&<p>Relación con otra actuación · {process.relation}</p>}
                    {process.evidence && <p>Soporte indicado por ti · {process.evidence}</p>}
                    <div className="exp-columns">
                      <div>
                        <h3>Fuentes registradas</h3>
                        {process.sources.map((s, i) => (
                          <p key={i} className="exp-line">
                            <FileText size={15} />
                            {s}
                          </p>
                        ))}
                        {!process.sources.length && (
                          <p>Pendiente de aportar fuentes.</p>
                        )}
                      </div>
                      <div>
                        <h3>Falta establecer</h3>
                        {process.pending.map((s, i) => (
                          <p key={i} className="exp-question">
                            {s}
                          </p>
                        ))}
                        {!process.pending.length && (
                          <p>Sin pendientes registrados.</p>
                        )}
                      </div>
                    </div>
                    <details>
                        <summary>Editar datos y fuentes</summary>
                        <form
                          key={process.id + data.revision}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            run(() =>
                              editProcess({
                                title:f.get("title"),
                                authority: f.get("authority"),
                                reference: f.get("reference"),
                                role: f.get("role"),
                                verification: f.get("verification"),
                                relation: f.get("relation"),
                                evidence: f.get("evidence"),
                                summary: f.get("summary"),
                                sources: f
                                  .get("sources")
                                  .split("\n")
                                  .filter(Boolean),
                                pending: f
                                  .get("pending")
                                  .split("\n")
                                  .filter(Boolean),
                              }),
                            );
                          }}
                          className="exp-form"
                        >
                          <label>Nombre del caso<input name="title" defaultValue={process.title} required maxLength={200}/></label>
                          {[
                            "authority",
                            "reference",
                            "role",
                            "verification",
                          ].map((key, i) => (
                            <label key={key}>
                              {
                                [
                                  "Autoridad",
                                  "Radicado o referencia",
                                  "Calidad procesal",
                                  "Estado indicado por ti",
                                ][i]
                              }
                              <input
                                name={key}
                                defaultValue={process[key]}
                                required={key === "verification"}
                              />
                            </label>
                          ))}
                          <label>
                            Posible relación con otra actuación
                            <input name="relation" maxLength={600} defaultValue={process.relation} placeholder="Deja vacío si está por establecer" />
                          </label>
                          <label>
                            Soporte del vínculo, documento y fecha
                            <input name="evidence" maxLength={500} defaultValue={process.evidence} />
                          </label>
                          <label>
                            Contexto
                            <textarea
                              name="summary"
                              defaultValue={process.summary}
                              rows={5}
                            />
                          </label>
                          <label>
                            Fuentes, una por línea
                            <textarea
                              name="sources"
                              defaultValue={process.sources.join("\n")}
                            />
                          </label>
                          <label>
                            Preguntas pendientes, una por línea
                            <textarea
                              name="pending"
                              defaultValue={process.pending.join("\n")}
                            />
                          </label>
                          <button disabled={busy}>Guardar datos</button>
                        </form>
                      </details>
                  </div>
                )}
                {tab === "pruebas" && <div className="exp-pane">
                  <p>En la prueba puedes anotar las referencias de tus documentos en Hechos y fuentes. Usa únicamente datos ficticios.</p>
                  <button onClick={()=>setTab("resumen")}>Revisar hechos y fuentes</button>
                </div>}
  </div>
  return <div className="portal20">
    {error&&<div role="alert" className="dd-toast">{error}<button onClick={()=>run(refresh)}>Recargar</button></div>}
    {notice&&<button className="dd-toast" onClick={()=>setNotice("")}>{notice} ×</button>}
    {loading?<p>Cargando expediente…</p>:<Seguimiento data={data} item={process} thread={thread} select={setSelected} files={[]} tab={tab}
      go={t=>{setTab(t);setNotice("");window.scrollTo(0,0)}} busy={busy} run={run} edit={editProcess}
      addProcess={addProcess}
      exportCase={()=>download(new Blob([JSON.stringify({...data,processes:data.processes.filter(x=>x.kind!=="chat")},null,2)],{type:"application/json"}),"expediente-privado.json")}>
      {detail}
    </Seguimiento>}
  </div>
}
