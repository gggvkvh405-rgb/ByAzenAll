import React, { useState } from 'react'
import Avatar from './Avatar.jsx'
import { shortTag, colorForUid } from '../../lib/crypto.js'
import { CheckIcon } from '../icons.jsx'

const EMOJI = ['🦊', '🐺', '🦉', '🐉', '🦅', '🐙', '🦄', '🐼', '🐯', '🦁', '🐨', '🦋', '👾', '🤖', '🎧', '🚀']
const COLORS = ['#8b5cf6', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#f43f5e', '#14b8a6']

export default function ProfileModal({ profile, onClose, onSave }) {
  const [name, setName] = useState(profile?.name || '')
  const [emoji, setEmoji] = useState(profile?.emoji || '🦊')
  const [color, setColor] = useState(profile?.color || '#8b5cf6')

  return (
    <div className="modal-layer" onClick={onClose}>
      <div className="modal modal--profile" onClick={(event) => event.stopPropagation()}>
        <h3>Профиль</h3>
        <div className="profile-preview">
          <Avatar name={name} emoji={emoji} color={color} size={64} />
          <div>
            <b>{name || 'Без имени'}</b>
            <small>{shortTag(profile?.uid || '')} · этот тег видят участники</small>
          </div>
        </div>

        <div className="modal__field">
          <label>Имя</label>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} placeholder="Как тебя зовут?" />
        </div>

        <div className="modal__field">
          <label>Аватар</label>
          <div className="emoji-grid">
            {EMOJI.map((item) => (
              <button key={item} className={item === emoji ? 'is-picked' : ''} onClick={() => setEmoji(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="modal__field">
          <label>Цвет</label>
          <div className="color-grid">
            {COLORS.map((item) => (
              <button
                key={item}
                style={{ background: item }}
                className={item === color ? 'is-picked' : ''}
                onClick={() => setColor(item)}
              />
            ))}
          </div>
        </div>

        <div className="modal__actions">
          <button className="btn" onClick={onClose}>Отмена</button>
          <button
            className="btn btn--primary"
            onClick={() => {
              onSave({ name: name.trim().slice(0, 24) || 'Гость', emoji, color })
              onClose()
            }}
          >
            <CheckIcon size={16} /> Сохранить
          </button>
        </div>

        <div className="modal__tip">
          <b>Приватность:</b> сообщения шифруются ключом комнаты. Личные сообщения — отдельным ключом ECDH, известным только вам двоим.
        </div>
      </div>
    </div>
  )
}
