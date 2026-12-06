import React, { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fechaHN, fechaLegible, horaHN } from './api'
import { Badge, ErrorBox, Field, Header, Table } from './ui'
import { useData } from './workspace'

const estados = [['presente', 'Presente'], ['tarde', 'Tarde'], ['ausente', 'Ausente'], ['justificado', 'Justificado']]
const pageSize = 100

export function Asistencia() {
  const { api, asistencia } = useOutletContext()
  const obras = useData((signal) => api('/proyectos', { signal }), 'obras-asistencia', asistencia)
  const [proyecto, setProyecto] = useState('')
  if (!asistencia) return <ErrorBox error="Tu rol no permite gestionar la asistencia." />
  return <>
    <Header title="Asistencia" description="Pasa lista por obra y consulta las jornadas registradas." />
    <ErrorBox error={obras.error} />
    <div className="card section-card inline-editor">
      <Field label="Obra"><select value={proyecto} onChange={(e) => setProyecto(e.target.value)} disabled={obras.loading || !obras.data.length}>
        <option value="">{obras.loading ? 'Cargando obras…' : obras.data.length ? 'Selecciona una obra' : 'No hay obras disponibles'}</option>
        {obras.data.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select></Field>
    </div>
    {proyecto && <Jornadas api={api} proyecto={proyecto} key={proyecto} />}
  </>
}

function Jornadas({ api, proyecto }) {
  const [mode, setMode] = useState('lista')
  const [fecha, setFecha] = useState(fechaHN)
  const [desde, setDesde] = useState(() => fechaHN().slice(0, 7) + '-01')
  const [hasta, setHasta] = useState(fechaHN)
  const [pagina, setPagina] = useState(0)
  const [employee, setEmployee] = useState(null)
  const [notice, setNotice] = useState('')
  const invalid = mode === 'historial' && !!desde && !!hasta && desde > hasta
  const params = mode === 'lista' ? new URLSearchParams({ fecha }) : new URLSearchParams({
    desde, hasta, limite: String(pageSize), desplazamiento: String(pagina * pageSize),
  })
  const url = `/proyectos/${proyecto}/asistencia/${mode}?${params}`
  const enabled = mode === 'lista' ? !!fecha : !!desde && !!hasta && !invalid
  const rows = useData((signal) => api(url, { signal }), url, enabled)
  const lista = mode === 'lista'
  return <>
    <div className="toolbar">
      <div className="filters">{[['lista', 'Pasar lista'], ['historial', 'Historial']].map(([key, label]) =>
        <button key={key} className={mode === key ? 'selected' : ''} aria-pressed={mode === key} onClick={() => { setMode(key); setEmployee(null); setNotice('') }}>{label}</button>)}</div>
      {lista ? <Field label="Fecha de la jornada" type="date" value={fecha} onChange={(e) => { setFecha(e.target.value); setEmployee(null); setNotice('') }} /> : <>
        <Field label="Desde" type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setPagina(0) }} />
        <Field label="Hasta" type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setPagina(0) }} />
      </>}
    </div>
    <ErrorBox error={invalid ? 'La fecha final debe ser igual o posterior a la inicial.' : enabled && rows.error} />
    {notice && <p className="success" role="status">{notice}</p>}
    {employee && <EditorMarca key={employee.personal_id} empleado={employee} fecha={fecha} api={api} proyecto={proyecto} onCancel={() => setEmployee(null)}
      onSave={() => { setEmployee(null); setNotice('Asistencia guardada.'); rows.reload() }} />}
    {enabled && <>
      <Table headings={lista ? ['Persona', 'Cargo', 'Estado', 'Entrada', 'Salida', 'Acción'] : ['Fecha', 'Persona', 'Estado', 'Entrada', 'Salida', 'Duración', 'Observación']}
        loading={rows.loading} empty={!rows.data.length && (rows.error ? 'Datos no disponibles.' : lista ? 'No hay personal asignado para pasar lista.' : 'No hay marcas en este período.')}>
        {rows.data.map((row) => <tr key={row.fecha + ':' + row.personal_id}>
          {!lista && <td>{fechaLegible(row.fecha)}</td>}
          <td><strong>{lista ? row.nombre_completo : row.persona}</strong></td>{lista && <td>{row.cargo}</td>}
          <td><Badge value={row.estado} /></td><td>{horaHN(row.entrada) || '—'}</td><td>{row.salida ? <>{horaHN(row.salida)}{fechaHN(row.salida) !== row.fecha && <small>{fechaLegible(fechaHN(row.salida))}</small>}</> : '—'}</td>
          {lista ? <td><button className="button secondary compact" aria-label={`Registrar asistencia de ${row.nombre_completo}`} onClick={() => { setEmployee(row); setNotice('') }}>{row.estado === 'sin_registrar' ? 'Registrar' : 'Editar'}</button></td>
            : <><td>{row.duracion_segundos === null ? '—' : `${Math.floor(row.duracion_segundos / 3600)} h ${Math.floor(row.duracion_segundos / 60) % 60} min`}</td><td>{row.observacion || '—'}</td></>}
        </tr>)}
      </Table>
      {!lista && (pagina > 0 || rows.data.length === pageSize) && <div className="actions end pagination">
        <button className="button secondary compact" disabled={pagina === 0 || rows.loading} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina + 1}</span>
        <button className="button secondary compact" disabled={rows.data.length < pageSize || rows.loading} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
      </div>}
    </>}
  </>
}

function EditorMarca({ empleado, proyecto, fecha, api, onCancel, onSave }) {
  const [estado, setEstado] = useState(empleado.estado === 'sin_registrar' ? 'presente' : empleado.estado)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const tieneHorario = estado === 'presente' || estado === 'tarde'

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (values.salida && !values.fecha_salida) return setError('Indica la fecha de salida.')
    const entrada = tieneHorario ? `${fecha}T${values.entrada}:00-06:00` : null
    const salida = tieneHorario && values.salida ? `${values.fecha_salida}T${values.salida}:00-06:00` : null
    if (salida && new Date(salida) <= new Date(entrada)) return setError('La salida debe ser posterior a la entrada.')
    setError('')
    setBusy(true)
    try {
      await api(`/proyectos/${proyecto}/asistencia/${fecha}/${empleado.personal_id}`, {
        method: 'PUT', body: { estado, entrada, salida, observacion: values.observacion.trim() || null },
      })
      onSave()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <form onSubmit={submit} className="card section-card inline-editor">
    <h2>{empleado.nombre_completo} <small>{fechaLegible(fecha)}</small></h2>
    <ErrorBox error={error} />
    <div className="fields two">
      <Field label="Estado"><select value={estado} onChange={(e) => setEstado(e.target.value)}>{estados.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
      {tieneHorario && <>
        <Field label="Entrada (hora de Honduras)" type="time" name="entrada" defaultValue={horaHN(empleado.entrada)} required />
        <Field label="Salida (opcional)" type="time" name="salida" defaultValue={horaHN(empleado.salida)} />
        <Field label="Fecha de salida" type="date" name="fecha_salida" min={fecha} defaultValue={empleado.salida ? fechaHN(empleado.salida) : fecha} />
      </>}
    </div>
    <Field label={estado === 'justificado' ? 'Motivo de la justificación' : 'Observación (opcional)'}><textarea name="observacion" rows={2} maxLength={500} required={estado === 'justificado'} defaultValue={empleado.observacion || ''} /></Field>
    <div className="actions end"><button type="button" className="button secondary" onClick={onCancel} disabled={busy}>Cancelar</button><button className="button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar asistencia'}</button></div>
  </form>
}
