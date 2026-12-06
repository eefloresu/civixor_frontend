import React, { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { listarPersonal } from './api'
import { Badge, ErrorBox, Header } from './ui'
import { campo, dinero, Formulario, limpiar, Lista, useApiData } from './modulos-ui'
import { useData } from './workspace'

export function Configuracion() {
  const { api, user } = useOutletContext()
  const admin = user.rol === 'administrador'
  const empresa = useApiData(api, '/empresa')
  const planes = useApiData(api, '/planes')
  const usuarios = useApiData(api, admin ? '/usuarios?limite=200' : null)
  const personas = useData((signal) => listarPersonal(api, signal), 'personas-acceso', admin)
  const [editor, setEditor] = useState(false)
  const [confirmar, setConfirmar] = useState(null)
  const dato = empresa.loading || empresa.error ? null : empresa.data
  return <>
    <Header title="Configuración" description="Consulta los datos de la empresa y administra accesos." />
    <ErrorBox error={empresa.error || personas.error} />
    {dato && <section className="card section-card module-section"><h2>{dato.nombre}</h2>
      {dato.ubicacion && <p>{dato.ubicacion}</p>}<p>{dato.plan ? 'Plan ' + dato.plan : 'Sin plan registrado'}
      {dato.fecha_renovacion && ' · Renovación: ' + dato.fecha_renovacion}</p></section>}
    <section className="module-section"><h2>Planes disponibles</h2><ErrorBox error={planes.error} />{planes.loading && <p>Cargando planes…</p>}
      <div className="plan-grid">{planes.data.map((plan) => <article key={plan.codigo} className="card section-card">
        <h3>{plan.nombre}{plan.codigo === dato?.plan_codigo && <small>Tu plan actual</small>}</h3>
        <p><strong>{dinero(plan.precio_mensual)}</strong> al mes</p>
        <p>{plan.limite_proyectos ?? 'Sin límite de'} proyectos · {plan.limite_usuarios ?? 'Sin límite de'} usuarios</p>
      </article>)}</div>
    </section>
    {admin && <section className="module-section"><Header title="Accesos" description="Habilita cuentas para el personal registrado."
      action={<button className="button" onClick={() => { setConfirmar(null); setEditor(true) }}>Habilitar acceso</button>} />
      {editor && <Formulario titulo="Habilitar acceso" cancelar={() => setEditor(false)} campos={[
        campo('personal_id', 'Persona', { options: personas.data.filter((p) => !usuarios.data.some((u) => u.personal_id === p.id)).map((p) => [p.id, p.nombre_completo]) }),
        campo('correo', 'Correo de acceso', { type: 'email' }), campo('contrasena', 'Contraseña', { type: 'password', minLength: 8, maxLength: 256, autoComplete: 'new-password' }),
        campo('rol', 'Rol', { options: [['gerente', 'Gerente'], ['residente', 'Residente'], ['finanzas', 'Finanzas'], ['colaborador', 'Colaborador']] }),
      ]} guardar={({ personal_id, ...body }) => api('/usuarios/personal/' + personal_id, { method: 'POST', body })}
        alGuardar={() => { setEditor(false); usuarios.reload() }} />}
      {confirmar && <Formulario titulo={'Desactivar acceso de ' + confirmar.nombre_completo} campos={[]} boton="Desactivar" cancelar={() => setConfirmar(null)}
        guardar={() => api('/usuarios/' + confirmar.id, { method: 'DELETE' })} alGuardar={() => { setConfirmar(null); usuarios.reload() }} />}
      <Lista recurso={usuarios} columnas={[
        ['Persona', 'nombre_completo'], ['Correo', 'correo_acceso'], ['Rol', (u) => <Badge value={u.rol} />],
        ['Estado', (u) => <Badge value={u.activo ? 'activo' : 'inactivo'} />], ['Acción', (u) => u.activo && u.rol !== 'administrador' &&
          <button className="button secondary compact" onClick={() => { setEditor(false); setConfirmar(u) }}>Desactivar</button>],
      ]} />
    </section>}
  </>
}

export function DetallePersona() {
  const { personaId } = useParams()
  const { api, admin } = useOutletContext()
  const personas = useData((signal) => listarPersonal(api, signal), 'detalle-personal')
  const base = '/personal/' + personaId
  const obras = useApiData(api, base + '/obras')
  const [editor, setEditor] = useState(false)
  const [quitar, setQuitar] = useState(null)
  const persona = personas.data.find((p) => String(p.id) === personaId)
  return <><Link className="back" to="/personal">← Personal</Link><ErrorBox error={personas.error} />
    {personas.loading && <p>Cargando persona…</p>}
    {!persona && !personas.loading && !personas.error && <ErrorBox error="Persona no disponible." />}
    {persona && <>
      <Header title={persona.nombre_completo} description={persona.cargo}
        action={admin && <button className="button" onClick={() => { setQuitar(null); setEditor(true) }}>Editar persona</button>} />
      {editor && <Formulario titulo="Editar persona" cancelar={() => setEditor(false)} inicial={persona} campos={[
        campo('nombre_completo', 'Nombre completo', { maxLength: 150 }), campo('cargo', 'Cargo', { maxLength: 100 }),
        campo('correo', 'Correo', { type: 'email', optional: true }), campo('telefono', 'Teléfono', { type: 'tel', optional: true, maxLength: 40 }),
      ]} guardar={(v) => api(base, { method: 'PUT', body: limpiar(v) })}
        alGuardar={() => { setEditor(false); personas.reload() }} />}
      {quitar && <Formulario titulo={'Retirar asignación · ' + quitar.nombre} campos={[]} boton="Retirar asignación" cancelar={() => setQuitar(null)}
        guardar={() => api(base + '/obras/' + quitar.proyecto_id, { method: 'DELETE' })}
        alGuardar={() => { setQuitar(null); obras.reload(); personas.reload() }} />}
      <section className="module-section"><h2>Obras asignadas</h2><Lista recurso={obras} clave={(o) => o.proyecto_id} columnas={[
        ['Obra', 'nombre'], ['Estado de la obra', (o) => <Badge value={o.estado} />],
        ['Asignación', (o) => o.activa ? 'Activa' : 'Retirada'],
        ...(admin ? [['Acción', (o) => o.activa && <button className="button secondary compact" onClick={() => { setEditor(false); setQuitar(o) }}>Retirar asignación</button>]] : []),
      ]} /></section>
    </>}
  </>
}
