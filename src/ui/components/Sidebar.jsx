import React from 'react'
import Logo, { RoomGlyph } from './Logo.jsx'
import {
  HashIcon,
  HomeIcon,
  CompassIcon,
  LayersIcon,
  MountainIcon,
  CodeIcon,
  PlanetIcon,
  BoxIcon,
  PlusIcon,
  SparkleIcon,
} from '../icons.jsx'

const DECOR = [
  { icon: CompassIcon, label: 'Azen Discovery' },
  { icon: LayersIcon, label: 'Moderation' },
  { icon: MountainIcon, label: 'Creative Labs' },
  { icon: CodeIcon, label: 'Dev Guild' },
  { icon: PlanetIcon, label: 'Night Owl' },
  { icon: BoxIcon, label: 'Builders' },
]

export default function Sidebar({ state, onOpenHome, onOpenProfile, view, isMobile, onToggleChannels }) {
  const rooms = state.rooms || []
  return (
    <aside className="guilds">
      <div className="guilds__logo" title="ByAzen">
        <Logo size={52} />
      </div>
      <button
        className={`guild-btn ${view.type === 'home' ? 'is-active' : ''}`}
        onClick={onOpenHome}
        title="Главная"
      >
        <HomeIcon size={22} />
      </button>
      {isMobile && state.rooms.length > 0 && (
        <button className="guild-btn guild-btn--channels" onClick={onToggleChannels} title="Каналы">
          <HashIcon size={20} />
        </button>
      )}
      <div className="guilds__sep" />
      {rooms.map((room) => (
        <button
          key={room.roomId}
          className={`guild-btn guild-btn--room ${state.activeRoomId === room.roomId ? 'is-active' : ''}`}
          title={room.name}
        >
          <RoomGlyph name={room.name} size={44} />
          <span className="guild-btn__pill" />
        </button>
      ))}
      <div className="guilds__sep" />
      {DECOR.map(({ icon: Icon, label }) => (
        <button key={label} className="guild-btn guild-btn--ghost" title={`${label} — скоро`} disabled>
          <Icon size={20} />
        </button>
      ))}
      <button className="guild-btn guild-btn--add" title="Создать комнату">
        <PlusIcon size={20} />
      </button>
      <button className="guild-btn guild-btn--ghost guild-btn--bottom" title="Скоро" disabled>
        <SparkleIcon size={18} />
      </button>
      <div className="guilds__avatar" onClick={onOpenProfile} title="Профиль">
        <span style={{ background: state.profile?.color }}>{state.profile?.emoji || '🦊'}</span>
      </div>
    </aside>
  )
}
