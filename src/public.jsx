import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LuArrowRight, LuBuilding2, LuCheck, LuClock3, LuLayers, LuUsers } from 'react-icons/lu'
import { request } from './api'
import { ErrorBox, Field, Logo } from './ui'

function Obra() {
  return <figure className="obra"><img src="/obra.png" alt="Ilustración de un edificio en construcción con una grúa" />
    <figcaption><div><strong>Residencial Los Olivos</strong><small>Ejemplo · Etapa de estructura</small></div><b>65%</b><span className="progress"><span /></span></figcaption>
  </figure>
}

function Introduction() {
  return <div className="intro"><span className="eyebrow">Gestión de obras en Honduras</span>
    <h1>Tus obras, conectadas.<br />Tu negocio, bajo control.</h1>
    <p>Organiza tus proyectos y tu equipo en un solo lugar. Consulta quién está asignado a cada obra y lleva el control de la asistencia.</p>
  </div>
}

export function Landing() {
  return <>
    <header className="public-header"><div className="wrap public-nav"><Logo />
      <nav aria-label="Navegación principal"><a href="#producto">Producto</a><a href="#funcionalidades">Funcionalidades</a><a href="#como-funciona">Cómo funciona</a></nav>
      <div className="actions"><Link className="button secondary" to="/login">Iniciar sesión</Link><Link className="button" to="/registro">Registrarse</Link></div>
    </div></header>
    <main>
      <section id="producto" className="hero"><div className="wrap hero-grid"><div><Introduction />
        <div className="actions"><Link className="button accent" to="/registro">Comenzar ahora <LuArrowRight /></Link><a className="button glass" href="#como-funciona">Cómo funciona</a></div>
      </div><Obra /></div></section>
      <section id="funcionalidades" className="features wrap" aria-label="Funcionalidades">
        {[[LuBuilding2, 'Proyectos', 'Consulta la ubicación, el estado y la entrega de tus obras.'], [LuUsers, 'Personal', 'Agrega trabajadores y asígnalos a una o varias obras.'], [LuClock3, 'Asistencia', 'Registra entradas, salidas, tardanzas y ausencias.']].map(([Icon, title, copy]) =>
          <article key={title}><span className="feature-icon"><Icon /></span><div><h2>{title}</h2><p>{copy}</p></div></article>)}
      </section>
      <section id="como-funciona" className="how"><div className="wrap"><span className="feature-icon"><LuLayers /></span><h2>De tu primera obra al control diario</h2>
        <ol><li>Crea tu cuenta y registra tu empresa.</li><li>Agrega una obra y asigna al equipo.</li><li>Selecciona una fecha para pasar lista o consultar el historial.</li></ol>
        <Link className="button" to="/registro">Crear cuenta <LuArrowRight /></Link>
      </div></section>
    </main>
    <footer className="wrap public-footer"><Logo /></footer>
  </>
}

export function Auth({ registro = false, session, onLogin }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (session) return <Navigate to="/inicio" replace />

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    if (registro && values.contrasena !== values.confirmacion) {
      setError('Las contraseñas deben coincidir.')
      return
    }
    const { correo, contrasena } = values
    setBusy(true)
    try {
      if (registro) {
        await request('/auth/registro', { method: 'POST', body: {
          nombre_completo: values.nombre_completo, empresa: values.empresa, correo,
          contrasena, acepta_terminos: values.acepta_terminos === 'on',
        } })
        navigate('/login', { replace: true, state: { creado: true, correo } })
      } else {
        const { access_token } = await request('/auth/login', { method: 'POST', body: { correo, contrasena } })
        onLogin(access_token, values.recordar === 'on')
        navigate('/inicio', { replace: true })
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <AuthLayout registro={registro} submit={submit} error={error} busy={busy} />
}

function AuthLayout({ registro, submit, error, busy }) {
  const { state } = useLocation()
  return <main className="auth-layout">
    <aside className="brand-panel"><Logo /><div><Introduction /><Obra /></div></aside>
    <section className="auth-side">
      <div className="auth-top"><span className="mobile-brand"><Logo /></span><Link to={registro ? '/login' : '/registro'}>{registro ? 'Iniciar sesión' : 'Registrarse'}</Link></div>
      <div className="card auth-card"><h2>{registro ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}</h2>
        <p>{registro ? 'Registra tu empresa y comienza a gestionar tus obras.' : 'Ingresa a tu cuenta para continuar con tus proyectos.'}</p>
        {!registro && state?.creado && <div className="success" role="status"><LuCheck /> Cuenta creada. Ya puedes iniciar sesión.</div>}
        <ErrorBox error={error} />
        <form onSubmit={submit}>
          {registro && <><Field label="Nombre completo" name="nombre_completo" placeholder="Ej. Juan Pérez" autoComplete="name" maxLength={150} required />
            <Field label="Nombre de la empresa" name="empresa" placeholder="Ej. Constructora Hernández" autoComplete="organization" maxLength={150} required /></>}
          <Field label="Correo electrónico" name="correo" type="email" placeholder="nombre@empresa.com" defaultValue={!registro ? state?.correo : undefined} autoComplete="username" required />
          <div className={registro ? 'fields two' : 'fields'}>
            <Field label="Contraseña" name="contrasena" type="password" autoComplete={registro ? 'new-password' : 'current-password'} minLength={registro ? 8 : 1} maxLength={256} placeholder={registro ? 'Mínimo 8 caracteres' : 'Tu contraseña'} required />
            {registro && <Field label="Confirmar contraseña" name="confirmacion" type="password" autoComplete="new-password" maxLength={256} placeholder="Repite la contraseña" required />}
          </div>
          {registro ? <label className="checkbox"><input type="checkbox" name="acepta_terminos" required /> Acepto los términos de uso y la política de privacidad.</label>
            : <label className="checkbox"><input type="checkbox" name="recordar" /> Recordarme en este navegador</label>}
          <button className="button full" disabled={busy}>{busy ? 'Enviando…' : registro ? 'Crear cuenta' : 'Iniciar sesión'}</button>
        </form>
        <div className="auth-switch">{registro ? '¿Ya tienes cuenta?' : '¿Primera vez en Civixor?'} <Link to={registro ? '/login' : '/registro'}>{registro ? 'Inicia sesión' : 'Crea tu cuenta'}</Link></div>
      </div>
    </section>
  </main>
}
