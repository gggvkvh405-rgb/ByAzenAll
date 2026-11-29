import React from 'react'

export default function Toasts({ items }) {
  if (!items.length) return null
  return (
    <div className="toasts">
      {items.map((item) => (
        <div key={item.id} className={`toast toast--${item.type || 'info'}`}>
          {item.message}
        </div>
      ))}
    </div>
  )
}
