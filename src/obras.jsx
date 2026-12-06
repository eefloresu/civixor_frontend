import React, { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { fechaHN, fechaLegible, listarPersonal } from './api'
import { Badge, ErrorBox, Header, Stats } from './ui'
import { useData } from './workspace'
import { campo, consulta, descargarArchivo, dinero, fecha, Formulario, limpiar, Lista, numero, useApiData } from './modulos-ui'

const estados = [['planificado', 'Planificado'], ['en_curso', 'En curso'], ['pausado', 'Pausado'], ['finalizado', 'Finalizado'], ['cancelado', 'Cancelado']]

export function DetalleObra() {
  const { proyectoId } = useParams()
  const { api, admin, asistencia } = useOutletContext()
  const base = '/proyectos/' + proyectoId
  const obra = useApiData(api, base)
  const etapas = useApiData(api, base + '/etapas')
  const avances = useApiData(api, base + '/avances?limite=200')
  const evidencias = useApiData(api, base + '/evidencias?limite=200')
  const personas = useData((signal) => listarPersonal(api, signal), 'responsables', admin)
  const [editor, setEditor] = useState('')
  const [tab, setTab] = useState('Etapas')
  const [error, setError] = useState('')
  const close = () => setEditor('')
  const proyecto = obra.loading || obra.error ? null : obra.data
  if (!proyecto) return <><Link className="back" to="/proyectos">← Proyectos</Link><ErrorBox error={obra.error} />{obra.loading && <p>Cargando obra…</p>}</>
  const editarObra = asistencia && !['finalizado', 'cancelado'].includes(proyecto.estado)
  const etapaOpciones = etapas.data.map((e) => [e.id, e.nombre])

  async function descargar(row) {
    setError('')
    try { descargarArchivo(await api(base + '/evidencias/' + row.id + '/archivo', { descargar: true }), row.nombre_archivo) }
    catch (failure) { setError(failure.message) }
  }

  async function subir({ archivo, ...values }) {
    if (archivo.size > 10 * 1024 * 1024) throw new Error('El archivo supera los 10 MiB.')
    await api(consulta(base + '/evidencias', { ...values, nombre_archivo: archivo.name }), { method: 'POST', archivo })
  }

  return <>
    <Link className="back" to="/proyectos">← Proyectos</Link>
    <Header title={proyecto.nombre} description={`${proyecto.ubicacion} · ${proyecto.cliente}`}
      action={<div className="actions"><Badge value={proyecto.estado} />{admin && <button className="button" disabled={personas.loading || Boolean(personas.error)} onClick={() => setEditor('proyecto')}>Editar proyecto</button>}</div>} />
    <Stats items={ [['Presupuesto', dinero(proyecto.presupuesto)], ['Fecha de inicio', fechaLegible(proyecto.fecha_inicio)],
      ['Entrega estimada', fechaLegible(proyecto.fecha_entrega_estimada)], ['Personal asignado', proyecto.personal.length]] } />
    {proyecto.descripcion && <p className="module-section">{proyecto.descripcion}</p>}
    <div className="toolbar"><div className="filters">{['Etapas', 'Avances', 'Evidencias', 'Equipo'].map((label) =>
      <button key={label} className={tab === label ? 'selected' : ''} aria-pressed={tab === label} onClick={() => { close(); setTab(label) }}>{label}</button>)}</div>
      {editarObra && tab === 'Etapas' && <button className="button secondary" onClick={() => setEditor('etapa')}>Agregar etapa</button>}
      {editarObra && etapas.data.length > 0 && tab === 'Avances' && <button className="button secondary" onClick={() => setEditor('avance')}>Registrar avance</button>}
      {editarObra && etapas.data.length > 0 && tab === 'Evidencias' && <button className="button secondary" onClick={() => setEditor('evidencia')}>Subir evidencia</button>}
    </div>
    <ErrorBox error={error || (admin && personas.error)} />
    {editor === 'proyecto' && <Formulario titulo="Editar proyecto" cancelar={close} inicial={proyecto}
      campos={[campo('nombre', 'Nombre', { maxLength: 150 }), campo('cliente', 'Cliente', { maxLength: 150 }),
        campo('ubicacion', 'Ubicación', { maxLength: 200 }), campo('tipo_obra', 'Tipo de obra', { maxLength: 100 }),
        numero('presupuesto', 'Presupuesto (L)'), fecha('fecha_inicio', 'Inicio'), fecha('fecha_entrega_estimada', 'Entrega estimada'),
        campo('responsable_id', 'Responsable', { optional: true, options: personas.data.map((p) => [p.id, p.nombre_completo]) }),
        campo('estado', 'Estado de la obra', { options: estados }), campo('descripcion', 'Descripción', { optional: true, maxLength: 2000 })]}
      guardar={(v) => api(base, { method: 'PUT', body: limpiar(v) })} alGuardar={() => { obra.reload(); close() }} />}
    {editor === 'etapa' && <Formulario titulo="Agregar etapa" cancelar={close}
      campos={[campo('nombre', 'Nombre', { maxLength: 150 }), numero('orden', 'Orden', '1', '1'),
        fecha('fecha_inicio', 'Inicio', true), fecha('fecha_fin', 'Fin', true)]}
      inicial={{ orden: Math.max(0, ...etapas.data.map((e) => e.orden)) + 1 }}
      guardar={(v) => api(base + '/etapas', { method: 'POST', body: limpiar(v) })} alGuardar={() => { etapas.reload(); close() }} />}
    {editor === 'avance' && <Formulario titulo="Registrar avance" cancelar={close}
      campos={[campo('etapa_id', 'Etapa', { options: etapaOpciones }), { ...numero('porcentaje_actual', 'Avance (%)'), max: 100 },
        campo('observacion', 'Observación', { optional: true, maxLength: 2000 })]}
      guardar={({ etapa_id, ...v }) => api(base + '/etapas/' + etapa_id + '/avances', { method: 'POST', body: limpiar(v) })}
      alGuardar={() => { avances.reload(); etapas.reload(); close() }} />}
    {editor === 'evidencia' && <Formulario titulo="Subir evidencia" cancelar={close}
      campos={[campo('etapa_id', 'Etapa', { options: etapaOpciones }), campo('archivo', 'Archivo JPG, PNG o PDF', { type: 'file', accept: 'image/jpeg,image/png,application/pdf' }),
        campo('avance_id', 'Avance asociado', { optional: true, options: avances.data.map((a) => [a.id, `${a.etapa} · ${a.porcentaje_actual}% · #${a.id}`]) }),
        campo('descripcion', 'Descripción', { optional: true, maxLength: 500 })]}
      guardar={subir} alGuardar={() => { evidencias.reload(); avances.reload(); close() }} />}
    {tab === 'Etapas' && <Lista recurso={etapas} columnas={[
      ['Orden', 'orden'], ['Etapa', 'nombre'], ['Inicio', (e) => fechaLegible(e.fecha_inicio)], ['Fin', (e) => fechaLegible(e.fecha_fin)],
      ['Avance', (e) => <div className="module-progress"><progress max="100" value={e.porcentaje_actual} aria-label={`Avance de ${e.nombre}`} /><span>{e.porcentaje_actual}%</span></div>],
    ]} />}
    {tab === 'Avances' && <Lista recurso={avances} columnas={[
      ['Fecha', (a) => fechaLegible(fechaHN(a.registrado_en))], ['Etapa', 'etapa'],
      ['Anterior', (a) => a.porcentaje_anterior + '%'], ['Actual', (a) => a.porcentaje_actual + '%'], ['Observación', 'observacion'], ['Evidencias', 'evidencias'],
    ]} />}
    {tab === 'Evidencias' && <Lista recurso={evidencias} columnas={[
      ['Archivo', 'nombre_archivo'], ['Etapa', (e) => etapas.data.find((item) => item.id === e.etapa_id)?.nombre], ['Descripción', 'descripcion'],
      ['Tamaño', (e) => `${Math.ceil(e.tamano_bytes / 1024)} KB`], ['Acción', (e) => <button className="button secondary compact" onClick={() => descargar(e)}>Descargar</button>],
    ]} />}
    {tab === 'Equipo' && <Lista recurso={{ data: proyecto.personal }} columnas={ [['Persona', 'nombre_completo'], ['Cargo', 'cargo']] } />}
  </>
}
