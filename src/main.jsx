import React, { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { request } from './api'
import { Asistencia } from './asistencia'
import { Compras } from './compras'
import { Configuracion, DetallePersona } from './configuracion'
import { Materiales } from './materiales'
import { DetalleObra } from './obras'
import { Actividad, Reportes } from './reportes'
import { Auth, Landing } from './public'
import { ErrorBox, Logo } from './ui'
import { Inicio, NuevoProyecto, Personal, Proyectos, Workspace } from './workspace'
import './styles.css'

const tokenKey = 'civixor.access_token'

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(tokenKey) || localStorage.getItem(tokenKey))
  const [profile, setProfile] = useState(null)
  const [failure, setFailure] = useState('')
  const [retry, setRetry] = useState(0)

  const logout = useCallback(() => {
    sessionStorage.removeItem(tokenKey)
    localStorage.removeItem(tokenKey)
    setToken(null)
    setProfile(null)
    setFailure('')
  }, [])

  function login(value, remember) {
    logout()
    const storage = remember ? localStorage : sessionStorage
    storage.setItem(tokenKey, value)
    setToken(value)
  }

  const api = useCallback(async (path, options) => {
    try {
      return await request(path, { ...options, token })
    } catch (error) {
      if (error.status === 401 && !options?.signal?.aborted) logout()
      throw error
    }
  }, [token, logout])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api('/auth/yo', { signal: controller.signal })
      .then((user) => { if (!controller.signal.aborted) setProfile({ token, user }) })
      .catch((error) => { if (!controller.signal.aborted && error.status !== 401) setFailure(error.message) })
    return () => controller.abort()
  }, [api, retry, token])

  let protectedLayout = <Navigate to="/login" replace />
  if (token) {
    protectedLayout = profile?.token === token
      ? <Workspace api={api} user={profile.user} logout={logout} />
      : <main className="session-loading card"><Logo />
        {failure ? <><ErrorBox error={failure} /><div className="actions">
          <button className="button" onClick={() => { setFailure(''); setRetry((attempt) => attempt + 1) }}>Reintentar</button>
          <button className="button secondary" onClick={logout}>Volver a iniciar sesión</button>
        </div></> : <p role="status">Validando tu sesión…</p>}
      </main>
  }

  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Auth key="login" session={token} onLogin={login} />} />
    <Route path="/registro" element={<Auth key="registro" registro session={token} onLogin={login} />} />
    <Route element={protectedLayout}>
      <Route path="/inicio" element={<Inicio />} />
      <Route path="/proyectos" element={<Proyectos />} />
      <Route path="/proyectos/nuevo" element={<NuevoProyecto />} />
      <Route path="/proyectos/:proyectoId" element={<DetalleObra />} />
      <Route path="/personal" element={<Personal />} />
      <Route path="/personal/:personaId" element={<DetallePersona />} />
      <Route path="/materiales" element={<Materiales />} />
      <Route path="/proveedores" element={<Compras />} />
      <Route path="/actividad" element={<Actividad />} />
      <Route path="/reportes" element={<Reportes />} />
      <Route path="/configuracion" element={<Configuracion />} />
      <Route path="/asistencia" element={<Asistencia />} />
    </Route>
    <Route path="*" element={<Navigate to={token ? '/inicio' : '/'} replace />} />
  </Routes>
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
