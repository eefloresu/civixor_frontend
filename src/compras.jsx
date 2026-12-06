import React, { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fechaHN, fechaLegible } from './api'
import { Badge, Header } from './ui'
import { campo, consulta, dinero, fecha, Formulario, limpiar, Lista, numero, obrasOpciones, Selector, useApiData } from './modulos-ui'

const rubros = [['materiales', 'Materiales'], ['mano_de_obra', 'Mano de obra'], ['equipo', 'Equipo'], ['otros', 'Otros']]
const proveedorCampos = [
  campo('nombre', 'Nombre', { maxLength: 150 }), campo('rubro', 'Rubro', { optional: true, maxLength: 100 }),
  campo('contacto', 'Contacto', { optional: true, maxLength: 150 }), campo('telefono', 'Teléfono', { optional: true, maxLength: 40 }),
  campo('correo', 'Correo', { type: 'email', optional: true, maxLength: 254 }),
  campo('activo', 'Estado', { options: [['true', 'Activo'], ['false', 'Inactivo']] }),
]

export function Compras() {
  const { api, finanzas } = useOutletContext()
  const [tab, setTab] = useState('proveedores')
  const [editor, setEditor] = useState(null)
  const [obra, setObra] = useState('')
  const proveedores = useApiData(api, '/proveedores?limite=200')
  const proyectos = useApiData(api, finanzas ? '/proyectos' : null)
  const gastos = useApiData(api, finanzas && tab === 'gastos' ? consulta('/gastos', { proyecto_id: obra, limite: 200 }) : null)
  const pagos = useApiData(api, finanzas && tab === 'pagos' ? '/pagos?limite=200' : null)
  const close = () => setEditor(null)
  return <>
    <Header title="Proveedores y pagos" description="Consulta proveedores, gastos de obra y pagos registrados." action={finanzas && tab !== 'pagos' &&
      <button className="button" onClick={() => setEditor({ tipo: tab === 'proveedores' ? 'proveedor' : 'gasto' })}>{tab === 'proveedores' ? 'Agregar proveedor' : 'Registrar gasto'}</button>} />
    <div className="toolbar"><div className="filters">
      {(finanzas ? ['proveedores', 'gastos', 'pagos'] : ['proveedores']).map((item) =>
        <button key={item} className={tab === item ? 'selected' : ''} aria-pressed={tab === item} onClick={() => { close(); setTab(item) }}>{item[0].toUpperCase() + item.slice(1)}</button>)}
    </div>{tab === 'gastos' && <Selector label="Obra" items={obrasOpciones(proyectos.data)} value={obra} onChange={setObra} all="Todas las obras" />}</div>
    {editor?.tipo === 'proveedor' && <Formulario key={'proveedor-' + editor.row?.id} titulo={editor.row ? 'Editar proveedor' : 'Agregar proveedor'}
      campos={proveedorCampos} inicial={{ activo: 'true', ...editor.row }} cancelar={close}
      guardar={(v) => api(editor.row ? '/proveedores/' + editor.row.id : '/proveedores', {
        method: editor.row ? 'PUT' : 'POST', body: { ...limpiar(v), activo: v.activo === 'true' },
      })} alGuardar={() => { close(); proveedores.reload() }} />}
    {editor?.tipo === 'gasto' && <Formulario titulo="Registrar gasto" cancelar={close}
      campos={[campo('proyecto_id', 'Obra', { options: obrasOpciones(proyectos.data) }),
        campo('proveedor_id', 'Proveedor', { optional: true, options: proveedores.data.filter((p) => p.activo).map((p) => [p.id, p.nombre]) }),
        campo('concepto', 'Concepto', { maxLength: 200 }), campo('rubro', 'Rubro', { options: rubros }),
        campo('numero_factura', 'Número de factura', { optional: true, maxLength: 100 }), numero('monto', 'Monto (L)', '0.01', '0.01'),
        fecha('fecha', 'Fecha del gasto'), fecha('fecha_vencimiento', 'Vencimiento', true)]}
      inicial={{ proyecto_id: obra, fecha: fechaHN() }} guardar={(v) => api('/gastos', { method: 'POST', body: limpiar(v) })}
      alGuardar={() => { close(); gastos.reload(); proveedores.reload() }} />}
    {editor?.tipo === 'pago' && <Formulario key={'pago-' + editor.row.id} titulo={'Registrar pago · ' + editor.row.concepto} cancelar={close}
      campos={[fecha('fecha', 'Fecha de pago'), { ...numero('monto', 'Monto (L)', '0.01', '0.01'), max: editor.row.saldo },
        campo('referencia', 'Referencia', { optional: true, maxLength: 150 })]} inicial={{ fecha: fechaHN() }}
      guardar={(v) => api(`/gastos/${editor.row.id}/pagos`, { method: 'POST', body: limpiar(v) })}
      alGuardar={() => { close(); gastos.reload(); proveedores.reload() }} />}
    {tab === 'proveedores' && <Lista recurso={proveedores} columnas={[
      ['Proveedor', 'nombre'], ['Contacto', 'contacto'], ['Teléfono', 'telefono'], ['Obras', 'obras'],
      ['Compras del mes', (p) => dinero(p.compras_mes)], ['Saldo pendiente', (p) => dinero(p.saldo_pendiente)],
      ['Estado', (p) => <Badge value={p.activo ? 'activo' : 'inactivo'} />],
      ...(finanzas ? [['Acción', (p) => <button className="button secondary compact" onClick={() => setEditor({ tipo: 'proveedor', row: p })}>Editar</button>]] : []),
    ]} />}
    {tab === 'gastos' && <Lista recurso={gastos} columnas={[
      ['Concepto', 'concepto'], ['Obra', 'obra'], ['Proveedor', 'proveedor'], ['Fecha', (g) => fechaLegible(g.fecha)],
      ['Monto', (g) => dinero(g.monto)], ['Saldo', (g) => dinero(g.saldo)], ['Estado', (g) => <Badge value={g.estado_pago} />],
      ['Acción', (g) => Number(g.saldo) > 0 && <button className="button secondary compact" onClick={() => setEditor({ tipo: 'pago', row: g })}>Pagar</button>],
    ]} />}
    {tab === 'pagos' && <Lista recurso={pagos} columnas={[
      ['Concepto', 'concepto'], ['Fecha', (p) => fechaLegible(p.fecha)], ['Monto', (p) => dinero(p.monto)], ['Referencia', 'referencia'],
    ]} />}
  </>
}
