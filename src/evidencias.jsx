import React, { useEffect, useRef, useState } from 'react'
import { LuFile, LuLayoutGrid, LuList, LuUpload } from 'react-icons/lu'
import { fechaHN, fechaLegible } from './api'
import { ErrorBox, Field } from './ui'
import { consulta, descargarArchivo, obrasOpciones, Selector, useApiData } from './modulos-ui'

const formatos = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' }

function Evidencia({ api, item }) {
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const path = `/proyectos/${item.proyecto_id}/evidencias/${item.id}/archivo`
  useEffect(() => {
    if (!item.tipo_mime.startsWith('image/')) return
    const controller = new AbortController()
    let url
    api(path, { descargar: true, signal: controller.signal }).then((blob) => {
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(blob)
        setPreview(url)
      }
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [api, path, item.tipo_mime])

  async function descargar() {
    try {
      descargarArchivo(await api(path, { descargar: true }), item.nombre_archivo)
      setError('')
    } catch (failure) { setError(failure.message) }
  }

  const titulo = item.descripcion || item.nombre_archivo
  return <article className="evidencia-item">
    <button className="evidencia-miniatura" type="button" onClick={descargar} aria-label={'Descargar ' + titulo}>
      {preview ? <img src={preview} alt="" /> : <LuFile aria-hidden="true" />}
    </button>
    <div><strong>{titulo}</strong><small>{item.obra} · {fechaLegible(fechaHN(item.registrado_en))}</small>
      <button className="evidencia-enlace" type="button" onClick={descargar}>Descargar</button>
      <ErrorBox error={error} /></div>
  </article>
}

export function GaleriaEvidencias({ api, proyectos, filtro, desde, hasta, puedeSubir }) {
  const [pagina, setPagina] = useState(0)
  const [lista, setLista] = useState(false)
  const galeria = useApiData(api, consulta('/evidencias', { proyecto_id: filtro, desde, hasta, limite: 12, desplazamiento: pagina * 12 }))
  return <div className={'evidencias-layout' + (puedeSubir ? ' con-carga' : '')}>
    <section className="card section-card">
      <div className="section-heading"><h2>Galería de evidencias</h2><div className="filters">
        <button aria-label="Cuadrícula" aria-pressed={!lista} className={!lista ? 'selected' : ''} onClick={() => setLista(false)}><LuLayoutGrid /></button>
        <button aria-label="Lista" aria-pressed={lista} className={lista ? 'selected' : ''} onClick={() => setLista(true)}><LuList /></button>
      </div></div>
      <ErrorBox error={galeria.error} />
      {galeria.loading && <p role="status">Cargando evidencias…</p>}
      {!galeria.loading && !galeria.error && !galeria.data.length && <p>No hay evidencias para este filtro.</p>}
      <div className={lista ? 'evidencias-lista' : 'evidencias-grid'}>
        {galeria.data.map((item) => <Evidencia key={item.id} api={api} item={item} />)}
      </div>
      {(pagina > 0 || galeria.data.length === 12) && <div className="actions end pagination">
        <button className="button secondary compact" disabled={!pagina || galeria.loading} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <button className="button secondary compact" disabled={galeria.loading || galeria.data.length < 12} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
      </div>}
    </section>
    {puedeSubir && <Cargar api={api} proyectos={proyectos} filtro={filtro} alGuardar={() => { setPagina(0); galeria.reload() }} />}
  </div>
}

function Cargar({ api, proyectos, filtro, alGuardar }) {
  const disponibles = proyectos.filter((item) => !['finalizado', 'cancelado'].includes(item.estado))
  const [obra, setObra] = useState(() => disponibles.some((item) => String(item.id) === filtro) ? filtro : '')
  const [etapa, setEtapa] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [archivos, setArchivos] = useState([])
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef(null)
  const etapas = useApiData(api, obra ? `/proyectos/${obra}/etapas` : null)

  function agregar(files) {
    if (busy) return
    const nuevos = []
    const invalidos = []
    for (const file of files) {
      const tipo = formatos[file.name.split('.').pop().toLowerCase()]
      if (!tipo || !file.size || file.size > 10 * 1024 * 1024 || file.name.length > 200) invalidos.push(file.name)
      else nuevos.push({ file, tipo, id: crypto.randomUUID() })
    }
    setError(invalidos.length ? 'Revisa el formato, el nombre o el límite de 10 MiB de: ' + invalidos.join(', ') : '')
    setArchivos((actuales) => [...actuales, ...nuevos])
    setMensaje('')
  }

  async function guardar(event) {
    event.preventDefault()
    if (busy || !obra || !etapa || !archivos.length) return
    setBusy(true)
    setError('')
    setMensaje('')
    let subidos = 0
    for (const item of archivos) {
      setArchivos((actuales) => actuales.map((a) => a.id === item.id ? { ...a, estado: 'Subiendo…' } : a))
      try {
        const path = consulta(`/proyectos/${obra}/evidencias`, { etapa_id: etapa, nombre_archivo: item.file.name, descripcion: descripcion.trim() })
        await api(path, { method: 'POST', archivo: item.file.slice(0, item.file.size, item.tipo) })
        subidos++
        setArchivos((actuales) => actuales.filter((a) => a.id !== item.id))
      } catch (failure) {
        setArchivos((actuales) => actuales.map((a) => a.id === item.id ? { ...a, estado: failure.message } : a))
        if (failure.status === 401) break
      }
    }
    if (subidos) {
      setMensaje(subidos === 1 ? 'Se guardó 1 evidencia.' : `Se guardaron ${subidos} evidencias.`)
      alGuardar()
    }
    setBusy(false)
  }

  return <form className="card section-card evidencia-carga" onSubmit={guardar}>
    <h2>Subir evidencias</h2>
    <fieldset disabled={busy}>
      <button type="button" className="evidencia-drop" onClick={() => input.current?.click()}
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); agregar(event.dataTransfer.files) }}>
        <span className="feature-icon"><LuUpload /></span><strong>Arrastra tus fotos aquí</strong>
        <span>o selecciona archivos de tu equipo</span><small>JPG, PNG o PDF · máximo 10 MiB por archivo</small>
      </button>
      <input ref={input} type="file" multiple hidden accept=".jpg,.jpeg,.png,.pdf" onChange={(event) => { agregar(event.target.files); event.target.value = '' }} />
      <Selector label="Obra" value={obra} items={obrasOpciones(disponibles)} onChange={(value) => { setObra(value); setEtapa('') }} all="Selecciona una obra" />
      <Selector label="Etapa" value={etapa} items={etapas.data.map((e) => [e.id, e.nombre])} onChange={setEtapa}
        all={etapas.loading ? 'Cargando etapas…' : obra && !etapas.data.length ? 'Esta obra no tiene etapas disponibles' : 'Selecciona una etapa'} />
      <Field label="Descripción" placeholder="Ej. Vaciado de losa nivel 3" maxLength={500} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <ErrorBox error={error || etapas.error} />
      {archivos.map((item) => <div className="evidencia-cola" key={item.id}>
        <div><strong>{item.file.name}</strong><small>{item.estado || `${Math.ceil(item.file.size / 1024)} KB · Listo para subir`}</small></div>
        <button type="button" className="button secondary compact" onClick={() => setArchivos((all) => all.filter((a) => a.id !== item.id))}>Quitar</button>
      </div>)}
      <button className="button full" disabled={!obra || !etapa || !archivos.length}>{busy ? 'Guardando…' : 'Subir evidencias'}</button>
    </fieldset>
    {mensaje && <p className="success" role="status">{mensaje}</p>}
  </form>
}
