import React, { useState } from 'react'
import { ErrorBox, Field, Table } from './ui'
import { useData } from './workspace'

export function useApiData(api, path) {
  return useData(async (signal) => {
    if (!path.endsWith('limite=200')) return api(path, { signal })
    const rows = []
    for (let offset = 0; ; offset += 200) {
      const page = await api(path + '&desplazamiento=' + offset, { signal })
      rows.push(...page)
      if (page.length < 200) return rows
    }
  }, path, Boolean(path))
}

export const option = (value, label) => [value, label]
export const obrasOpciones = (obras) => obras.map((obra) => option(obra.id, obra.nombre))
export const dinero = (value) => value == null ? '—' : new Intl.NumberFormat('es-HN', { style: 'currency', currency: 'HNL' }).format(value)

export function consulta(path, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null))
  return query.size ? path + '?' + query : path
}

export function descargarArchivo(blob, nombre) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nombre
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Selector({ label, items, value, onChange, all = 'Selecciona' }) {
  return <Field label={label}><select value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">{all}</option>
    {items.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></Field>
}

export function Formulario({ titulo, campos, inicial = {}, guardar, alGuardar, cancelar, boton = 'Guardar' }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    setBusy(true)
    setError('')
    try {
      await guardar(values)
      if (alGuardar) alGuardar()
      else form.reset()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <form className="card section-card inline-editor" onSubmit={submit}>
    <h2>{titulo}</h2><ErrorBox error={error} />
    <div className="fields two">
      {campos.map(({ name, label, options, optional, type = 'text', ...props }) =>
        options ? <Field key={name} label={label}><select name={name} defaultValue={inicial[name] ?? ''} required={!optional}>
          <option value="">Selecciona</option>
          {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select></Field> : <Field key={name} label={label} name={name} type={type}
          defaultValue={type === 'file' ? undefined : inicial[name] ?? ''} required={!optional} {...props} />)}
    </div>
    <div className="actions end">
      {cancelar && <button type="button" className="button secondary" onClick={cancelar} disabled={busy}>Cancelar</button>}
      <button className="button" disabled={busy}>{busy ? 'Guardando…' : boton}</button>
    </div>
  </form>
}

export function Lista({ recurso, columnas, clave = (row) => row.id, vacio = 'No hay registros.' }) {
  return <><ErrorBox error={recurso.error} /><Table headings={columnas.map(([label]) => label)} loading={recurso.loading}
    empty={!recurso.data.length && (recurso.error ? 'Datos no disponibles.' : vacio)}>
    {recurso.data.map((row, index) => <tr key={clave(row, index)}>{columnas.map(([label, field]) =>
      <td key={label}>{(typeof field === 'function' ? field(row) : row[field]) ?? '—'}</td>)}</tr>)}
  </Table></>
}

export const campo = (name, label, props = {}) => ({ name, label, ...props })
export const numero = (name, label, step = '0.01', min = '0') => campo(name, label, { type: 'number', step, min })
export const fecha = (name, label, optional = false) => campo(name, label, { type: 'date', optional })
export const limpiar = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === '' ? null : value]))
