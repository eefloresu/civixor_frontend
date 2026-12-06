import React from 'react'
import { Link } from 'react-router-dom'
import { LuBuilding2, LuTriangleAlert } from 'react-icons/lu'

export function Logo() {
  return <Link to="/" className="logo" aria-label="Civixor, página principal"><LuBuilding2 aria-hidden="true" />Civixor</Link>
}

export function Field({ label, children, ...props }) {
  return <label className="field"><span>{label}</span>{children || <input {...props} />}</label>
}

export function ErrorBox({ error }) {
  return error && <div className="error" role="alert"><LuTriangleAlert aria-hidden="true" />{error}</div>
}

export function Badge({ value }) {
  const labels = { sin_registrar: 'Sin registrar', en_curso: 'En curso', tarde: 'Tarde', presente: 'Presente', ausente: 'Ausente', justificado: 'Justificado' }
  return <span className={'badge ' + value}>{labels[value] || (value ? value[0].toUpperCase() + value.slice(1) : 'Sin acceso')}</span>
}

export function Header({ title, description, action }) {
  return <header className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>
}

export function Stats({ items }) {
  return <div className="stats">{items.map(([label, amount]) =>
    <div className="card stat" key={label}><span>{label}</span><strong>{amount}</strong></div>)}</div>
}

export function Table({ headings, children, empty, loading }) {
  return <div className="card table-scroll">
    <table><thead><tr>{headings.map((heading) => <th scope="col" key={heading}>{heading}</th>)}</tr></thead>
      <tbody>{loading || empty ? <tr><td className="empty" colSpan={headings.length}>{loading ? 'Cargando…' : empty}</td></tr> : children}</tbody>
    </table>
  </div>
}

export function Avatar({ text }) {
  return <span className="avatar" aria-hidden="true">{text.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
}
