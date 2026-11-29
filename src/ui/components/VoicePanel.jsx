import React from 'react'
import Avatar from './Avatar.jsx'
import { MicIcon, MicOffIcon, DoorIcon, VolumeIcon, HeadphonesIcon } from '../icons.jsx'
import { CHANNELS } from '../../lib/protocol.js'

export default function VoicePanel({ state, room, open, onClose }) {
  const voice = state.voice
  if (!voice?.channelId) return null
  const channel = CHANNELS.voice.find((c) => c.id === voice.channelId)
  const self = state.profile
  const peers = voice.peers || []

  return (
    <div className={`voice-panel ${open ? 'is-open' : ''}`}>
      <div className="voice-panel__inner">
        <header>
          <span className="voice-panel__dot" />
          <div>
            <b>{channel?.name || 'Голосовой канал'}</b>
            <small>{state.roomName || room.name}</small>
          </div>
          <button className="voice-panel__close" onClick={onClose} title="Свернуть">
            ×
          </button>
        </header>
        <div className="voice-panel__people">
          <div className={`voice-tile ${voice.muted ? 'is-muted' : ''}`}>
            <Avatar name={self?.name} emoji={self?.emoji} color={self?.color} size={60} />
            <span>{self?.name} (ты)</span>
            <small>{voice.muted ? 'микрофон выключен' : voice.active ? 'говоришь' : 'подключение…'}</small>
          </div>
          {peers.map((peer) => (
            <div className={`voice-tile ${peer.muted ? 'is-muted' : ''}`} key={peer.uid}>
              <span className="voice-tile__ring" style={{ '--level': peer.level || 0 }}>
                <Avatar name={peer.name} size={60} color="#6366f1" />
              </span>
              <span>{peer.name}</span>
              <small>{peer.muted ? 'микрофон выключен' : 'в голосовом канале'}</small>
            </div>
          ))}
          {peers.length === 0 && <p className="voice-panel__hint">Ждём остальных — они появятся, когда зайдут в канал.</p>}
        </div>
        <footer>
          <button className={`voice-btn ${voice.muted ? 'is-danger' : ''}`} onClick={() => window.__byazen?.setMuted(!voice.muted)}>
            {voice.muted ? <MicOffIcon size={19} /> : <MicIcon size={19} />}
            <span>{voice.muted ? 'Включить микрофон' : 'Выключить микрофон'}</span>
          </button>
          <button className="voice-btn" disabled title="Скоро">
            <HeadphonesIcon size={19} />
            <span>Звук</span>
          </button>
          <button className="voice-btn voice-btn--leave" onClick={() => window.__byazen?.leaveVoice()}>
            <DoorIcon size={19} />
            <span>Отключиться</span>
          </button>
        </footer>
      </div>
    </div>
  )
}
