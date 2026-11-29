import React from 'react'

export default function Logo({ size = 44, withBackground = true }) {
  return (
    <div className={`logo-mark ${withBackground ? 'logo-mark--filled' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} aria-hidden="true">
        <defs>
          <linearGradient id="byazenLogo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c4b5fd" />
            <stop offset="0.45" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#4c1d95" />
          </linearGradient>
        </defs>
        <path
          d="M24 3.5 30.9 17.1 45.5 24 30.9 30.9 24 44.5 17.1 30.9 2.5 24 17.1 17.1Z"
          fill="url(#byazenLogo)"
        />
        <path d="M24 13.5 28 20 34.5 24 28 28 24 34.5 20 28 13.5 24 20 20Z" fill="#0b0913" opacity="0.82" />
        <circle cx="24" cy="24" r="3.1" fill="#e9d5ff" />
      </svg>
    </div>
  )
}

export function RoomGlyph({ name = '?', size = 44 }) {
  const letters = String(name || '?').trim().slice(0, 2).toUpperCase()
  return (
    <span className="room-glyph" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {letters || '?'}
    </span>
  )
}
