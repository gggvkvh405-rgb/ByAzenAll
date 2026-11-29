import React, { useState } from 'react'
import { generateCode, formatCode, isPlausibleCode } from '../../lib/crypto.js'
import { CopyIcon, CheckIcon, LinkIcon, PlusIcon, SparkleIcon } from '../icons.jsx'

export default function RoomModal({ initialMode = 'create', rooms = [], onClose, onCreate, onJoin }) {
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState('Azen Community')
  const [code, setCode] = useState(generateCode())
  const [joinCode, setJoinCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  const create = async () => {
    setBusy(true)
    await onCreate({ code, name: name.trim() || 'Комната' })
    setBusy(false)
    onClose()
  }

  const join = async () => {
    if (!isPlausibleCode(joinCode)) return
    setBusy(true)
    await onJoin({ code: joinCode })
    setBusy(false)
    onClose()
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatCode(code))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  return (
    <div className="modal-layer" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="tabs">
          <button className={mode === 'create' ? 'is-active' : ''} onClick={() => setMode('create')}>
            Создать
          </button>
          <button className={mode === 'join' ? 'is-active' : ''} onClick={() => setMode('join')}>
            Присоединиться
          </button>
        </div>

        {mode === 'create' ? (
          <>
            <h3><SparkleIcon size={18} /> Новая комната</h3>
            <p className="modal__muted">Код ниже — приглашение и одновременно ключ шифрования. Без него прочитать переписку невозможно.</p>
            <div className="modal__field">
              <label>Название комнаты</label>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} />
            </div>
            <div className="modal__field">
              <label>Код приглашения</label>
              <div className="code-row">
                <input value={formatCode(code)} readOnly onClick={(event) => event.target.select()} />
                <button className="btn btn--icon" title="Новый код" onClick={() => setCode(generateCode())}>
                  ↻
                </button>
                <button className="btn btn--icon" title="Скопировать" onClick={copy}>
                  {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                </button>
              </div>
            </div>
            <div className="modal__actions">
              <button className="btn" onClick={onClose}>Отмена</button>
              <button className="btn btn--primary" onClick={create} disabled={busy}>
                <PlusIcon size={16} /> {busy ? 'Создаём…' : 'Создать комнату'}
              </button>
            </div>
          </>
        ) : (
          <>
            <h3><LinkIcon size={18} /> Присоединиться к комнате</h3>
            <p className="modal__muted">Вставь код, который прислал друг. Название подтянется из комнаты автоматически.</p>
            <div className="modal__field">
              <label>Код приглашения</label>
              <input
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value)}
                placeholder="K7QM-3XPD-9ZRT-2WYB"
                autoFocus
                spellCheck={false}
              />
            </div>
            {joinCode && !isPlausibleCode(joinCode) && <p className="modal__error">Код слишком короткий</p>}
            {rooms.length > 0 && (
              <div className="modal__rooms">
                <label>Твои комнаты</label>
                {rooms.map((room) => (
                  <div key={room.roomId} className="modal__room-row">
                    <span>{room.name}</span>
                    <code>{formatCode(room.code)}</code>
                  </div>
                ))}
              </div>
            )}
            <div className="modal__actions">
              <button className="btn" onClick={onClose}>Отмена</button>
              <button className="btn btn--primary" onClick={join} disabled={busy || !isPlausibleCode(joinCode)}>
                {busy ? 'Подключаемся…' : 'Войти в комнату'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
