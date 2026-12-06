import React, { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useOutletContext } from 'react-router-dom'
import { LuActivity, LuChartNoAxesCombined, LuPackage, LuSettings, LuTruck, LuBuilding2, LuCalendarCheck, LuHouse, LuLogOut, LuPlus, LuSearch, LuUsers } from 'react-icons/lu'
import { fechaLegible, listarPersonal } from './api'
import { Avatar, Badge, ErrorBox, Field, Header, Logo, Stats, Table } from './ui'

const menu = [
  ['/inicio', 'Inicio', LuHouse], ['/proyectos', 'Proyectos', LuBuilding2],
  ['/materiales', 'Materiales', LuPackage], ['/proveedores', 'Proveedores', LuTruck],
  ['/actividad', 'Actividad', LuActivity], ['/personal', 'Personal', LuUsers],
  ['/asistencia', 'Asistencia', LuCalendarCheck], ['/reportes', 'Reportes', LuChartNoAxesCombined],
  ['/configuracion', 'Configuración', LuSettings],
]

export function Workspace({ api, user, logout }) {
  const admin = ['administrador', 'gerente'].includes(user.rol)
  const asistencia = admin || user.rol === 'residente'
  const finanzas = admin || user.rol === 'finanzas'
  return <div className="workspace">
    <aside className="sidebar"><Logo /><span className="menu-caption">Menú principal</span><nav aria-label="Menú de trabajo">
      {menu.filter(([path]) => (path !== '/asistencia' || asistencia) && (path !== '/reportes' || finanzas)).map(([path, title, Icon]) =>
        <NavLink key={path} to={path}><Icon aria-hidden="true" />{title}</NavLink>)}
    </nav></aside>
    <div className="workspace-main">
      <header className="topbar"><span className="topbar-title">Civixor <span>/</span> Espacio de trabajo</span>
        <div className="account"><Badge value={user.rol} /><button className="button secondary" onClick={logout}><LuLogOut /> Cerrar sesión</button></div>
      </header>
      <main className="content"><Outlet context={{ api, admin, asistencia, finanzas, user }} /></main>
    </div>
  </div>
}

export function useData(load, dependency, enabled = true) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  const current = result?.dependency === dependency && result?.version === version ? result : null
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ dependency, version, data }) },
      (error) => { if (!controller.signal.aborted) setResult({ dependency, version, error: error.message }) },
    )
    return () => controller.abort()
  }, [dependency, version, enabled]) // Cada clave representa todos los parámetros de la lectura.
  return { data: current?.data ?? [], error: current?.error, loading: enabled && !current, reload: () => setVersion((value) => value + 1) }
}

export function Inicio() {
  const { api, admin, asistencia } = useOutletContext()
  const obras = useData((signal) => api('/proyectos', { signal }), 'inicio-obras')
  const personas = useData((signal) => listarPersonal(api, signal), 'inicio-personal')
  const total = (resource, value) => resource.loading || resource.error ? '—' : value
  return <>
    <Header title="Inicio" description="Resumen de tus obras y tu equipo." action={admin && <Link className="button" to="/proyectos/nuevo"><LuPlus /> Nuevo proyecto</Link>} />
    <Stats items={[
      ['Proyectos registrados', total(obras, obras.data.length)],
      ['Obras en curso', total(obras, obras.data.filter((o) => o.estado === 'en_curso').length)],
      ['Total de personal', total(personas, personas.data.length)],
      ['Personal asignado', total(personas, personas.data.filter((p) => p.estado_asignacion === 'asignado').length)],
    ]} />
    <ErrorBox error={obras.error || personas.error} />
    <div className="dashboard-grid">
      <section className="card section-card"><div className="section-heading"><h2>Proyectos</h2><Link to="/proyectos">Ver todos →</Link></div>
        {obras.loading ? <p>Cargando…</p> : !obras.error && !obras.data.length ? <p>Aún no hay proyectos registrados.</p> : obras.data.slice(0, 5).map((o) =>
          <div className="project-line" key={o.id}><Avatar text={o.nombre} /><div><Link to={'/proyectos/' + o.id}><strong>{o.nombre}</strong></Link><small>{o.ubicacion}</small></div><Badge value={o.estado} /></div>)}
      </section>
      <section className="card section-card"><h2>Accesos rápidos</h2>
        <div className="quick"><Link to="/personal"><LuUsers /> Ver personal</Link>{asistencia && <Link to="/asistencia"><LuCalendarCheck /> Pasar lista</Link>}</div>
      </section>
    </div>
  </>
}

export function Proyectos() {
  const { api, admin } = useOutletContext()
  const obras = useData((signal) => api('/proyectos', { signal }), 'proyectos')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('nombre')
  const visibles = obras.data.filter((o) => (!filter || filter === o.estado)
    && `${o.nombre} ${o.ubicacion}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => sort === 'entrega' ? a.fecha_entrega_estimada.localeCompare(b.fecha_entrega_estimada) : a.nombre.localeCompare(b.nombre, 'es'))
  return <>
    <Header title="Proyectos" description="Consulta el estado y las fechas de tus obras." action={admin && <Link className="button" to="/proyectos/nuevo"><LuPlus /> Nuevo proyecto</Link>} />
    <div className="toolbar"><label className="search"><LuSearch /><input aria-label="Buscar proyecto" placeholder="Buscar por nombre o ubicación…" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <div className="filters">{[['', 'Todos'], ['planificado', 'Planificados'], ['en_curso', 'En curso'], ['finalizado', 'Finalizados'], ['pausado', 'Pausados'], ['cancelado', 'Cancelados']].map(([value, title]) =>
        <button type="button" key={title} className={value === filter ? 'selected' : ''} aria-pressed={value === filter} onClick={() => setFilter(value)}>{title}</button>)}</div>
      <select aria-label="Ordenar proyectos" value={sort} onChange={(e) => setSort(e.target.value)}><option value="nombre">Ordenar por nombre</option><option value="entrega">Ordenar por entrega</option></select>
    </div>
    <ErrorBox error={obras.error} />
    <Table headings={['Proyecto', 'Ubicación', 'Inicio', 'Entrega', 'Estado']} loading={obras.loading} empty={!visibles.length && (obras.error ? 'Datos no disponibles.' : 'No se encontraron proyectos.')}>
      {visibles.map((o) => <tr key={o.id}><td><span className="identity"><Avatar text={o.nombre} /><Link to={'/proyectos/' + o.id}><strong>{o.nombre}</strong></Link></span></td><td>{o.ubicacion}</td><td>{fechaLegible(o.fecha_inicio)}</td><td>{fechaLegible(o.fecha_entrega_estimada)}</td><td><Badge value={o.estado} /></td></tr>)}
    </Table>
  </>
}

export function NuevoProyecto() {
  const { api, admin } = useOutletContext()
  const navigate = useNavigate()
  const responsables = useData((signal) => listarPersonal(api, signal), 'proyecto-responsables', admin)
  const etapasIniciales = ['Planificación', 'Cimentación', 'Estructura', 'Instalaciones', 'Acabados']
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!admin) return <ErrorBox error="Tu rol no permite crear proyectos." />
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(form)
    delete body.etapa
    body.responsable_id = body.responsable_id || null
    body.etapas = form.getAll('etapa').map((nombre, index) => ({ nombre, orden: index + 1 }))
    if (body.fecha_entrega_estimada < body.fecha_inicio) return setError('La fecha de entrega debe ser igual o posterior al inicio.')
    setBusy(true)
    setError('')
    try {
      await api('/proyectos', { method: 'POST', body: { ...body, descripcion: body.descripcion.trim() || null } })
      navigate('/proyectos')
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <>
    <Link className="back" to="/proyectos">← Proyectos</Link>
    <Header title="Nuevo proyecto" description="Completa los datos principales para registrar la obra." />
    <form className="card section-card edit-form" onSubmit={submit}>
      <h2>Información general</h2><ErrorBox error={error} />
      <div className="fields two">
        <Field label="Nombre del proyecto" name="nombre" maxLength={150} required /><Field label="Cliente o empresa" name="cliente" maxLength={150} required />
        <Field label="Ubicación" name="ubicacion" maxLength={200} required /><Field label="Tipo de obra" name="tipo_obra" maxLength={100} required />
      </div>
      <h2>Presupuesto y fechas</h2>
      <div className="fields two">
        <Field label="Presupuesto estimado (L)" name="presupuesto" type="number" min="0" max="999999999999.99" step="0.01" required />
        <Field label="Responsable de obra"><select name="responsable_id">
          <option value="">{responsables.loading ? 'Cargando personal…' : 'Sin responsable'}</option>
          {responsables.data.map((p) => <option key={p.id} value={p.id}>{p.nombre_completo}</option>)}
        </select></Field>
        <Field label="Fecha de inicio" name="fecha_inicio" type="date" required /><Field label="Fecha estimada de entrega" name="fecha_entrega_estimada" type="date" required />
      </div>
      <Field label="Descripción (opcional)"><textarea name="descripcion" rows={4} maxLength={2000} /></Field>
      <ErrorBox error={responsables.error} />
      <fieldset className="etapas-iniciales"><legend>Etapas iniciales</legend>
        {etapasIniciales.map((nombre, i) => <label className="checkbox" key={nombre}>
          <input type="checkbox" name="etapa" value={nombre} defaultChecked={i < 4} />{nombre}
        </label>)}
      </fieldset>
      <div className="actions end"><Link className="button secondary" to="/proyectos">Cancelar</Link><button className="button" disabled={busy}>{busy ? 'Guardando…' : 'Crear proyecto'}</button></div>
    </form>
  </>
}

export function Personal() {
  const { api, admin, asistencia } = useOutletContext()
  const personas = useData((signal) => listarPersonal(api, signal), 'personal')
  const proyectos = useData((signal) => api('/proyectos', { signal }), 'personal-proyectos', admin)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [editor, setEditor] = useState(null)
  const [notice, setNotice] = useState('')
  const visibles = personas.data.filter((p) => (!filter || filter === p.estado_asignacion)
    && `${p.nombre_completo} ${p.cargo}`.toLowerCase().includes(query.trim().toLowerCase()))
  const count = (value) => personas.loading || personas.error ? '—' : value

  function saved(message) {
    setEditor(null)
    setNotice(message)
    personas.reload()
  }

  return <>
    <Header title="Personal" description="Gestiona a los trabajadores y sus asignaciones." action={<div className="actions">
      {asistencia && <Link className="button secondary" to="/asistencia"><LuCalendarCheck /> Asistencia</Link>}
      {admin && <button className="button" onClick={() => { setNotice(''); setEditor('alta') }}><LuPlus /> Agregar persona</button>}
    </div>} />
    <Stats items={[
      ['Total de personal', count(personas.data.length)],
      ['Asignados', count(personas.data.filter((p) => p.estado_asignacion === 'asignado').length)],
      ['Disponibles', count(personas.data.filter((p) => p.estado_asignacion === 'disponible').length)],
      ['Usuarios con acceso', count(personas.data.filter((p) => p.acceso).length)],
    ]} />
    {notice && <p className="success" role="status">{notice}</p>}
    {editor && <EditorPersonal key={editor === 'alta' ? editor : editor.id} editor={editor} proyectos={proyectos} api={api} cancel={() => setEditor(null)} saved={saved} />}
    <ErrorBox error={personas.error} />
    <div className="toolbar"><label className="search"><LuSearch /><input aria-label="Buscar personal" placeholder="Buscar por nombre o cargo…" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <div className="filters">{[['', 'Todos'], ['asignado', 'Asignados'], ['disponible', 'Disponibles']].map(([value, title]) =>
        <button key={title} className={value === filter ? 'selected' : ''} aria-pressed={value === filter} onClick={() => setFilter(value)}>{title}</button>)}</div>
    </div>
    <Table headings={['Nombre', 'Cargo', 'Teléfono', 'Acceso', 'Estado', ...(admin ? ['Asignación'] : [])]} loading={personas.loading} empty={!visibles.length && (personas.error ? 'Datos no disponibles.' : 'No se encontró personal.')}>
      {visibles.map((p) => <tr key={p.id}><td><span className="identity"><Avatar text={p.nombre_completo} /><span><Link to={'/personal/' + p.id}><strong>{p.nombre_completo}</strong></Link>{p.correo && <small>{p.correo}</small>}</span></span></td>
        <td>{p.cargo}</td><td>{p.telefono || '—'}</td><td><Badge value={p.acceso} /></td><td><Badge value={p.estado_asignacion} /></td>
        {admin && <td><button className="button secondary compact" aria-label={`Asignar a ${p.nombre_completo}`} onClick={() => { setNotice(''); setEditor(p) }}>Asignar obra</button></td>}</tr>)}
    </Table>
  </>
}

function EditorPersonal({ editor, proyectos, api, cancel, saved }) {
  const alta = editor === 'alta'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const opciones = proyectos.data.filter((obra) => !['cancelado', 'finalizado'].includes(obra.estado))
  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (alta) {
        await api('/personal', { method: 'POST', body: { ...fields, correo: fields.correo.trim() || null, telefono: fields.telefono.trim() || null } })
      } else {
        await api(`/personal/${editor.id}/obras/${fields.proyecto_id}`, { method: 'PUT' })
      }
      saved(alta ? 'Persona agregada.' : 'La persona quedó asignada a la obra.')
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <form className="card section-card inline-editor" onSubmit={submit}>
    <h2>{alta ? 'Agregar persona' : `Asignar a ${editor.nombre_completo}`}</h2><ErrorBox error={error || (!alta && proyectos.error)} />
    {alta ? <div className="fields two">
      <Field label="Nombre completo" name="nombre_completo" maxLength={150} required /><Field label="Cargo" name="cargo" maxLength={100} required />
      <Field label="Correo (opcional)" name="correo" type="email" /><Field label="Teléfono (opcional)" name="telefono" type="tel" maxLength={40} />
    </div> : <Field label="Obra"><select name="proyecto_id" defaultValue="" required><option value="" disabled>{proyectos.loading ? 'Cargando…' : 'Selecciona una obra'}</option>{opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></Field>}
    {!alta && !opciones.length && !proyectos.loading && !proyectos.error && <p>No hay obras disponibles. <Link to="/proyectos/nuevo">Crea un proyecto</Link>.</p>}
    <div className="actions end"><button type="button" className="button secondary" onClick={cancel} disabled={busy}>Cancelar</button><button className="button" disabled={busy || (!alta && !opciones.length)}>{busy ? 'Guardando…' : alta ? 'Guardar persona' : 'Asignar obra'}</button></div>
  </form>
}
