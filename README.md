# Frontend de Civixor

Aplicación React con Vite. Usa la API existente para registro, inicio de sesión, proyectos, personal, asignaciones y asistencia. La ilustración de obra proviene de las capturas de Figma del proyecto.

## Inicio local

Coloca la carpeta `frontend` junto a tu carpeta `backend`. Deja FastAPI en ejecución en una terminal con su entorno virtual y su `.env` configurados.

```bash
cd backend
python -m uvicorn app.main:app --reload --env-file .env
```

Abre otra terminal desde la carpeta que contiene ambas carpetas.

```bash
cd frontend
npm ci
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173) o la dirección que muestre Vite. El proxy de Vite envía las solicitudes `/api` a `http://127.0.0.1:8000`. Si FastAPI escucha en otro puerto, configura `CIVIXOR_API_TARGET` en `frontend/.env.local` y reinicia Vite.

Para comprobar la compilación usa `npm run build`. Si publicas `dist/` en un servidor, configura las rutas de la aplicación para servir `index.html` y reenvía las solicitudes `/api` al backend.

## Flujo para probar

1. Abre **Registrarse**, crea la empresa e inicia sesión. También puedes entrar con una cuenta que ya exista.
2. Crea un proyecto y agrega una persona desde **Personal**.
3. Usa **Asignar obra** en la fila de esa persona.
4. Abre **Asistencia**, selecciona la obra y la fecha, y guarda la marca. Para una jornada nocturna, indica el día siguiente en **Fecha de salida**.
5. Abre **Historial** y verifica la marca en el intervalo seleccionado.

El panel de inicio usa los datos disponibles en FastAPI. Proyectos muestra nombre, ubicación, fechas y estado. Personal muestra los datos de contacto, cargo, estado de asignación y acceso. El registro de metas, la gestión de gastos y pagos y la consulta de reportes requieren un rol financiero, de gerencia o de administración. El registro usa la confirmación de términos que pide FastAPI. El contenido legal y los enlaces deben incorporarse cuando estén disponibles.

## Módulos para FastAPI 0.2

- En **Proyectos**, abre una obra para editarla, revisar las etapas, registrar avances, subir o descargar evidencias y ver el equipo.
- En **Materiales**, crea un material, configúralo en una obra y registra una entrada. Luego puedes registrar salidas y consultar el historial.
- En **Proveedores**, usa las pestañas de gastos y pagos para registrar un gasto y abonar a su saldo pendiente.
- En **Actividad**, filtra por obra, fecha y tipo de evento. En **Reportes**, registra metas mensuales, revisa el presupuesto y descarga el CSV.
- En **Personal**, abre una persona para editar sus datos o retirar una asignación. En **Configuración**, consulta empresa y planes. El rol administrador puede habilitar y desactivar accesos.
- La contratación de planes y la exportación PDF o Excel dependen de endpoints aún pendientes.
