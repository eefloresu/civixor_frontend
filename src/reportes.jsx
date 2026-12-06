import React, { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { fechaHN, fechaLegible, horaHN } from './api'
import { ErrorBox, Field, Header, Stats } from './ui'
import { campo, consulta, descargarArchivo, dinero, Formulario, limpiar, Lista, numero, obrasOpciones, Selector, useApiData } from './modulos-ui'

export function Actividad() {
  const { api, finanzas, asistencia } = useOutletContext()
  const [obra, setObra] = useState('')
  const [tipo, setTipo] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [pagina, setPagina] = useState(0)
  const invalido = desde && hasta && desde > hasta
  const proyectos = useApiData(api, '/proyectos')
  const actividad = useApiData(api, invalido ? null : consulta('/actividad', { proyecto_id: obra, tipo, desde, hasta, limite: 50, desplazamiento: pagina * 50 }))
  const tipos = [['avance', 'Avances'], ['evidencia', 'Evidencias'],
    ...(finanzas ? [['gasto', 'Gastos']] : []), ...(asistencia || finanzas ? [['asignacion', 'Asignaciones'], ['asistencia', 'Asistencia']] : [])]
  const filtro = (set) => (value) => { set(value); setPagina(0) }
  return <>
    <Header title="Actividad" description="Consulta los registros recientes de tus obras." />
    <div className="toolbar">
      <Selector label="Tipo" items={tipos} value={tipo} onChange={filtro(setTipo)} all="Toda la actividad" />
      <Selector label="Obra" items={obrasOpciones(proyectos.data)} value={obra} onChange={filtro(setObra)} all="Todas las obras" />
      <Field label="Desde" type="date" value={desde} onChange={(e) => filtro(setDesde)(e.target.value)} />
      <Field label="Hasta" type="date" value={hasta} onChange={(e) => filtro(setHasta)(e.target.value)} />
    </div>
    <ErrorBox error={invalido ? 'La fecha final debe ser igual o posterior a la inicial.' : proyectos.error} />
    {!invalido && <><Lista recurso={actividad} clave={(a, index) => index} columnas={[
      ['Fecha', (a) => `${fechaLegible(fechaHN(a.fecha_evento))} · ${horaHN(a.fecha_evento)}`],
      ['Obra', (a) => <Link to={'/proyectos/' + a.proyecto_id}>{a.obra}</Link>],
      ['Tipo', (a) => tipos.find(([value]) => value === a.tipo)?.[1] || a.tipo], ['Registrado por', 'registrado_por'],
    ]} />
    {(pagina > 0 || actividad.data.length === 50) && <div className="actions end pagination">
      <button className="button secondary compact" disabled={!pagina} onClick={() => setPagina(pagina - 1)}>Anterior</button>
      <span>Página {pagina + 1}</span>
      <button className="button secondary compact" disabled={actividad.data.length < 50} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
    </div>}</>}
  </>
}

export function Reportes() {
  const { api, finanzas } = useOutletContext()
  const mesActual = fechaHN().slice(0, 7)
  const [obra, setObra] = useState('')
  const [desde, setDesde] = useState(mesActual)
  const [hasta, setHasta] = useState(mesActual)
  const [editor, setEditor] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const valido = desde && hasta && desde <= hasta
  const proyecto = useApiData(api, finanzas ? '/proyectos' : null)
  const mensual = { desde: desde + '-01', hasta: hasta + '-01', proyecto_id: obra }
  const diaFinal = valido ? new Date(Date.UTC(Number(hasta.slice(0, 4)), Number(hasta.slice(5)), 0)).toISOString().slice(0, 10) : ''
  const presupuesto = useApiData(api, finanzas && valido ? consulta('/reportes/presupuesto-mensual', mensual) : null)
  const rubros = useApiData(api, finanzas && valido ? consulta('/reportes/gastos-por-rubro', { ...mensual, hasta: diaFinal }) : null)
  if (!finanzas) return <ErrorBox error="Tu rol no permite consultar reportes financieros." />
  async function descargar() {
    setError('')
    setBusy(true)
    try { descargarArchivo(await api(consulta('/reportes/presupuesto-mensual.csv', mensual), { descargar: true }), 'presupuesto-mensual.csv') }
    catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  const gastado = presupuesto.data.reduce((total, row) => total + Number(row.gasto_ejecutado), 0)
  const totalRubros = rubros.data.reduce((total, row) => total + Number(row.total), 0)
  return <>
    <Header title="Reportes" description="Compara el presupuesto y el avance de tus obras." action={<div className="actions">
      <button className="button secondary" disabled={!valido || busy} onClick={descargar}>{busy ? 'Descargando…' : 'Exportar CSV'}</button>
      <button className="button" onClick={() => setEditor(!editor)}>Registrar meta</button>
    </div>} />
    <div className="toolbar"><Selector label="Obra" items={obrasOpciones(proyecto.data)} value={obra} onChange={setObra} all="Todas las obras" />
      <Field label="Desde" type="month" value={desde} onChange={(e) => setDesde(e.target.value)} />
      <Field label="Hasta" type="month" value={hasta} onChange={(e) => setHasta(e.target.value)} />
    </div>
    <ErrorBox error={error || proyecto.error || (!valido && 'Selecciona un rango de meses válido.')} />
    {editor && <Formulario titulo="Registrar meta mensual" cancelar={() => setEditor(false)} inicial={{ mes: hasta, proyecto_id: obra }}
      campos={[campo('proyecto_id', 'Obra', { options: obrasOpciones(proyecto.data) }), campo('mes', 'Mes', { type: 'month' }),
        numero('presupuesto_planificado', 'Presupuesto planificado (L)'), { ...numero('avance_planificado', 'Avance planificado (%)'), max: 100 },
        { ...numero('avance_real', 'Avance real (%)'), optional: true, max: 100 }]}
      guardar={({ proyecto_id, mes, ...values }) => api(`/proyectos/${proyecto_id}/metas/${mes}-01`, { method: 'PUT', body: limpiar(values) })}
      alGuardar={() => { setEditor(false); presupuesto.reload() }} />}
    {valido && <>
      <Stats items={[
        ['Planificado', presupuesto.error || presupuesto.loading ? '—' : dinero(presupuesto.data.reduce((total, row) => total + Number(row.presupuesto_planificado ?? 0), 0))],
        ['Ejecutado', presupuesto.error || presupuesto.loading ? '—' : dinero(gastado)],
      ]} />
      <section className="module-section"><h2>Presupuesto mensual</h2><Lista recurso={presupuesto} clave={(r) => r.proyecto_id + ':' + r.mes} columnas={[
        ['Obra', 'obra'], ['Mes', 'mes'], ['Planificado', (r) => dinero(r.presupuesto_planificado)], ['Ejecutado', (r) => dinero(r.gasto_ejecutado)],
        ['Avance previsto', (r) => r.avance_planificado == null ? '—' : r.avance_planificado + '%'], ['Avance real', (r) => r.avance_real == null ? '—' : r.avance_real + '%'],
      ]} /></section>
      <section className="module-section"><h2>Gastos por rubro</h2><Lista recurso={rubros} clave={(r) => r.rubro} columnas={[
        ['Rubro', (r) => r.rubro.replaceAll('_', ' ')], ['Monto', (r) => dinero(r.total)], ['Registros', 'registros'],
        ['Participación', (r) => totalRubros > 0 ? <div className="module-progress"><progress max={totalRubros} value={r.total} aria-label={r.rubro} /><span>{(100 * r.total / totalRubros).toFixed(1)}%</span></div> : '—'],
      ]} /></section>
    </>}
  </>
}
