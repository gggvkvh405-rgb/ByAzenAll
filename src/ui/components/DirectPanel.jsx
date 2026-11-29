import React, { useEffect, useRef, useState } from 'react'
import Avatar from './Avatar.jsx'
import { SendIcon, ShieldIcon, HashIcon } from '../icons.jsx'
import { dayKey, dayLabel, timeOf } from '../format.js'

export default function DirectPanel({ state, peerUid, onSend, onBack }) {
  const thread = state.dms?.[peerUid]
  const messages = thread?.messages || []
  const [draft, setDraft] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [messages.length])

  const submit = (event) => {
    event.preventDefault()
    if (!draft.trim()) return
    onSend(draft.trim())
    setDraft('')
  }

  const groups = []
  let current = null
  for (const message of messages) {
    const key = dayKey(message.ts)
    if (!current || current.day !== key) {
      current = { day: key, ts: message.ts, items: [] }
      groups.push(current)
    }
    current.items.push(message)
  }

  return (
    <section className="chat">
      <header className="chat__header">
        <div className="chat__title">
          <Avatar name={thread?.peer?.name} emoji={thread?.peer?.emoji} color={thread?.peer?.color} size={26} />
          <h2>{thread?.peer?.name || 'Личные сообщения'}</h2>
          <span className="dm-badge"><ShieldIcon size={13} /> E2E</span>
        </div>
        <button className="btn btn--tiny" onClick={onBack}>← Каналы</button>
      </header>

      <div className="chat__scroll" ref={ref}>
        <div className="chat__welcome chat__welcome--dm">
          <span className="chat__welcome-icon">
            <ShieldIcon size={32} />
          </span>
          <div>
            <h1>Личный диалог с {thread?.peer?.name || 'участником'}</h1>
            <p>Ключ ECDH известен только вам двоим. Серверы связи не смогут расшифровать эти сообщения.</p>
          </div>
        </div>
        {messages.length === 0 && <p className="chat__empty">Напиши первым — сообщение придёт, когда собеседник будет в сети.</p>}
        {groups.map((group) => (
          <div key={group.day}>
            <div className="chat__divider"><span>{dayLabel(group.ts)}</span></div>
            {group.items.map((message) => {
              const self = message.from?.uid === state.profile?.uid
              return (
                <div className={`dm-message ${self ? 'is-self' : ''}`} key={message.id}>
                  {!self && <Avatar name={message.from?.name} color={message.from?.color} size={34} />}
                  <div className="dm-message__bubble">
                    <span>{message.text}</span>
                    <small>{timeOf(message.ts)}</small>
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <form className="composer" onSubmit={submit}>
        <div className="composer__box">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Написать ${thread?.peer?.name || 'сообщение'}…`}
            maxLength={4000}
          />
          <button type="submit" className="composer__send" disabled={!draft.trim()}><SendIcon size={20} /></button>
        </div>
      </form>
    </section>
  )
}
