import React from 'react'
import Avatar from './Avatar.jsx'
import { shortTag } from '../../lib/crypto.js'
import { MicIcon, MicOffIcon, HeadphonesIcon, SettingsIcon } from '../icons.jsx'
import ConnectionStatus from './ConnectionStatus.jsx'

export default function UserFooter({ state, onOpenProfile, onToggleMute, onOpenVoice }) {
  const profile = state.profile
  const voice = state.voice
  return (
    <div className="user-footer">
      <div className="user-footer__conn">
        <ConnectionStatus state={state} />
      </div>
      <button className="user-footer__me" onClick={onOpenProfile} title="Настройки профиля">
        <Avatar name={profile?.name} emoji={profile?.emoji} color={profile?.color} size={34} online={state.status === 'online'} />
        <span className="user-footer__meta">
          <b>{profile?.name}</b>
          <small>{shortTag(profile?.uid || '')}</small>
        </span>
      </button>
      <div className="user-footer__buttons">
        <button className={voice?.muted ? 'is-danger' : ''} onClick={onToggleMute} title={voice?.muted ? 'Включить микрофон' : 'Выключить микрофон'}>
          {voice?.muted ? <MicOffIcon size={17} /> : <MicIcon size={17} />}
        </button>
        <button onClick={onOpenVoice} title="Голосовой канал">
          <HeadphonesIcon size={17} />
        </button>
        <button onClick={onOpenProfile} title="Настройки">
          <SettingsIcon size={17} />
        </button>
      </div>
    </div>
  )
}
