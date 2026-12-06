import React, { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fechaHN, fechaLegible } from './api'
import { Badge, ErrorBox, Header } from './ui'
import { campo, consulta, dinero, Formulario, limpiar, Lista, numero, obrasOpciones, Selector, useApiData } from './modulos-ui'

export function Materiales() {
  const { api, admin, asistencia } = useOutletContext()
  const [obra, setObra] = useState('')
  const [editor, setEditor] = useState(null)
  const [detalle, setDetalle] = useState(null)
  const proyectos = useApiData(api, '/proyectos')
  const materiales = useApiData(api, asistencia ? '/materiales?limite=200' : null)
  const proveedores = useApiData(api, asistencia ? '/proveedores?limite=200' : null)
  const inventarios = useApiData(api, consulta('/inventarios', { proyecto_id: obra, limite: 200 }))
  const ruta = (i) => `/proyectos/${i.proyecto_id}/inventarios/${i.material_id}`
  const movimientos = useApiData(api, detalle ? ruta(detalle) + '/movimientos?limite=200' : null)
  const close = () => setEditor(null)
  return <>
    <Header title="Materiales" description="Controla existencias y movimientos por obra." action={<div className="actions">
      {admin && <button className="button secondary" onClick={() => setEditor({ tipo: 'material' })}>Agregar material</button>}
      {asistencia && <button className="button" onClick={() => setEditor({ tipo: 'inventario' })}>Configurar inventario</button>}
    </div>} />
    <div className="toolbar"><Selector label="Obra" items={obrasOpciones(proyectos.data)} value={obra} onChange={(value) => { setObra(value); setDetalle(null); close() }} all="Todas las obras" /></div>
    <ErrorBox error={proyectos.error || materiales.error || proveedores.error} />
    {editor?.tipo === 'material' && <Formulario titulo="Agregar material" cancelar={close} campos={[
      campo('codigo', 'Código', { maxLength: 50 }), campo('nombre', 'Nombre', { maxLength: 150 }), campo('unidad', 'Unidad de medida', { maxLength: 40 }),
    ]} guardar={(v) => api('/materiales', { method: 'POST', body: v })} alGuardar={() => { close(); materiales.reload() }} />}
    {editor?.tipo === 'inventario' && <Formulario key={'inventario-' + (editor.row ? ruta(editor.row) : 'nuevo')} titulo="Configurar inventario" cancelar={close}
      campos={[campo('proyecto_id', 'Obra', { options: obrasOpciones(proyectos.data.filter((o) => !['cancelado', 'finalizado'].includes(o.estado))) }),
        campo('material_id', 'Material', { options: materiales.data.map((m) => [m.id, m.nombre]) }),
        campo('proveedor_id', 'Proveedor', { optional: true, options: proveedores.data.filter((p) => p.activo).map((p) => [p.id, p.nombre]) }),
        numero('stock_minimo', 'Stock mínimo', '0.001'), numero('costo_unitario_referencia', 'Costo unitario de referencia (L)', '0.0001')]}
      inicial={{ proyecto_id: obra, stock_minimo: 0, costo_unitario_referencia: 0, ...editor.row }}
      guardar={({ proyecto_id, material_id, ...v }) => api(ruta({ proyecto_id, material_id }), { method: 'PUT', body: limpiar(v) })}
      alGuardar={() => { close(); inventarios.reload() }} />}
    {editor?.tipo === 'movimiento' && <Formulario key={'movimiento-' + ruta(editor.row)} titulo={'Registrar movimiento · ' + editor.row.material} cancelar={close}
      campos={[campo('tipo', 'Movimiento', { options: [['entrada', 'Entrada'], ['salida', 'Salida']] }),
        numero('cantidad', 'Cantidad', '0.001', '0.001'), numero('costo_unitario', 'Costo unitario (L)', '0.0001'),
        campo('observacion', 'Observación', { optional: true, maxLength: 500 })]}
      guardar={(v) => api(ruta(editor.row) + '/movimientos', { method: 'POST', body: limpiar(v) })}
      alGuardar={() => { close(); inventarios.reload(); movimientos.reload() }} />}
    <Lista recurso={inventarios} clave={ruta} columnas={[
      ['Material', (i) => <><strong>{i.material}</strong><small>{i.codigo}</small></>], ['Obra', 'obra'],
      ['Existencia', (i) => `${i.existencia} ${i.unidad}`], ['Consumo semanal', 'consumo_semanal'],
      ['Proveedor', 'proveedor'], ['Valor', (i) => dinero(i.valor_referencia)], ['Estado', (i) => <Badge value={i.estado} />],
      ['Acciones', (i) => <div className="actions"><button className="button secondary compact" onClick={() => setDetalle(i)}>Movimientos</button>
        {asistencia && <><button className="button secondary compact" onClick={() => setEditor({ tipo: 'inventario', row: i })}>Editar</button>
          <button className="button secondary compact" onClick={() => setEditor({ tipo: 'movimiento', row: i })}>Registrar</button></>}</div>],
    ]} />
    {detalle && <section className="module-section"><Header title={'Movimientos · ' + detalle.material} description={detalle.obra}
      action={<button className="button secondary" onClick={() => setDetalle(null)}>Cerrar historial</button>} />
      <Lista recurso={movimientos} columnas={[['Fecha', (m) => fechaLegible(fechaHN(m.registrado_en))],
        ['Tipo', (m) => <Badge value={m.tipo} />], ['Cantidad', 'cantidad'], ['Costo', (m) => dinero(m.costo_unitario)], ['Observación', 'observacion']]} />
    </section>}
  </>
}
