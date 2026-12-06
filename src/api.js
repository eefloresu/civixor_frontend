export async function request(path, { token, method = 'GET', body, signal, archivo, descargar } = {}) {
  let response
  try {
    response = await fetch('/api/v1' + path, {
      method, signal,
      headers: {
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(archivo && { 'Content-Type': archivo.type }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: archivo ?? (body === undefined ? undefined : JSON.stringify(body)),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('No se pudo conectar con Civixor. Comprueba que FastAPI esté iniciado.')
  }
  if (response.ok && descargar) return response.blob()
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = data?.detail
    const message = Array.isArray(detail)
      ? detail.map(({ loc, msg }) => `${loc.at(-1)} · ${msg.replace('Value error, ', '')}`).join(' · ')
      : detail
    const error = new Error(message || 'El servidor no pudo completar la solicitud.')
    error.status = response.status
    throw error
  }
  if (data === null) throw new Error('FastAPI no devolvió una respuesta válida.')
  return data
}

export async function listarPersonal(api, signal) {
  const personas = []
  for (let offset = 0; ; offset += 100) {
    const pagina = await api(`/personal?limite=100&desplazamiento=${offset}`, { signal })
    personas.push(...pagina)
    if (pagina.length < 100) return personas
  }
}

export function fechaHN(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Tegucigalpa', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value))
  const part = (type) => parts.find((item) => item.type === type).value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function fechaLegible(value) {
  return value ? new Intl.DateTimeFormat('es-HN', {
    dateStyle: 'medium', timeZone: 'UTC',
  }).format(new Date(value + 'T00:00:00Z')) : '—'
}

export function horaHN(value) {
  return value ? new Intl.DateTimeFormat('es-HN', {
    timeZone: 'America/Tegucigalpa', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value)) : ''
}
