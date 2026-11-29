import React from 'react'

export default function Avatar({ name = '?', emoji, color = '#8b5cf6', size = 40, online, status, ring = true }) {
  const initials = String(name || '?')
    .trim()
    .slice(0, 2)
    .toUpperCase()
  return (
    <span
      className={`avatar ${ring ? 'avatar--ring' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background: `linear-gradient(140deg, ${color}, ${shade(color, -35)})` }}
      title={name}
    >
      <span className="avatar__content">{emoji || initials}</span>
      {online !== undefined && <i className={`avatar__dot ${online ? 'is-online' : 'is-offline'} ${status || ''}`} />}
    </span>
  )
}

function shade(hex, amount) {
  const value = String(hex || '#8b5cf6').replace('#', '')
  const num = parseInt(value.length === 3 ? value.split('').map((c) => c + c).join('') : value, 16)
  const r = Math.max(0, Math.min(255, (num >> 16) + amount))
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount))
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount))
  return `rgb(${r}, ${g}, ${b})`
}
