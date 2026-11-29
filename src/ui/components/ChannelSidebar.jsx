import React, { useMemo, useState } from 'react'
import Avatar from './Avatar.jsx'
import { ChevronDownIcon, HashIcon, PlusIcon, SearchIcon, UsersIcon, MicIcon, SettingsIcon, HeadphonesIcon, VolumeIcon, GamepadIcon, MessageIcon } from '../icons.jsx'
import { CHANNELS } from '../../lib/protocol.js'
import UserFooter from './UserFooter.jsx'

const LEVEL_XP = 6000
const xpFor = (state) => {
  const sent = state.stats?.sentByMe || 0
  const online = state.members?.filter((m) => m.online).length || 0
  return Math.min(LEVEL_XP - 60, 3450 + sent * 14 + online * 4)
}

export default function ChannelSidebar({
  state,
  room,
  onOpenChannel,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onOpenMembers,
  onOpenInfo,
  onAddRoom,
  onAddChannel,
  onOpenDm,
  onOpenVoicePanel,
}) {
  const [query, setQuery] = useState('')
  const [addingChannel, setAddingChannel] = useState(false)
  const [channelName, setChannelName] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const channels = state.channels || CHANNELS.text
  const xp = xpFor(state)
  const level = Math.max(1, Math.round(xp / 520))
  const memberCount = state.members?.length || 0
  const voiceMembers = useMemo(() => state.members?.filter((m) => m.voiceChannel) || [], [state.members])

  const filtered = channels.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
  const dmList = Object.values(state.dms || {})

  return (
    <aside className="channels">
      <div className="channels__header">
        <button className="community" onClick={() => setMenuOpen((v) => !v)}>
          <span className="community__badge">✦</span>
          <span className="community__name">{state.roomName || room.name}</span>
          <ChevronDownIcon size={16} />
        </button>
        {menuOpen && (
          <div className="community__menu">
            <button onClick={() => { onOpenInfo(); setMenuOpen(false) }}>О комнате</button>
            <button onClick={() => { onAddRoom(); setMenuOpen(false) }}>Добавить комнату</button>
            <button onClick={() => { onOpenMembers(); setMenuOpen(false) }}>Участники</button>
          </div>
        )}
      </div>

      <div className="level-card">
        <div className="level-card__top">
          <span className="level-card__lvl">LVL {level}</span>
          <span className="level-card__xp">{xp.toLocaleString('ru-RU')} / {LEVEL_XP.toLocaleString('ru-RU')} XP</span>
        </div>
        <div className="level-card__bar">
          <span style={{ width: `${Math.round((xp / LEVEL_XP) * 100)}%` }} />
        </div>
      </div>

      <div className="channels__search">
        <SearchIcon size={16} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск каналов"
          spellCheck={false}
        />
        <button className="channels__search-btn" title="Создать канал" onClick={() => setAddingChannel((v) => !v)}>
          <PlusIcon size={15} />
        </button>
      </div>
      {addingChannel && (
        <form
          className="channels__add"
          onSubmit={(event) => {
            event.preventDefault()
            if (channelName.trim()) onAddChannel(channelName.trim())
            setChannelName('')
            setAddingChannel(false)
          }}
        >
          <input
            autoFocus
            value={channelName}
            onChange={(event) => setChannelName(event.target.value)}
            placeholder="новый-канал"
            maxLength={32}
          />
          <button type="submit" className="btn btn--tiny btn--primary">OK</button>
        </form>
      )}

      <div className="channels__scroll">
        <Section title="Информация" onAdd={null}>
          <ChannelItem icon={<VolumeIcon size={17} />} label="announcements" muted />
          <ChannelItem icon={<HashIcon size={17} />} label="rules" onClick={onOpenInfo} />
          <ChannelItem icon={<UsersIcon size={17} />} label="welcome" onClick={onOpenMembers} />
        </Section>

        <Section title="Текстовые каналы" onAdd={() => setAddingChannel(true)}>
          {filtered.map((channel) => (
            <ChannelItem
              key={channel.id}
              active={state.activeChannelId === channel.id}
              icon={<HashIcon size={17} />}
              label={channel.name}
              badge={state.unread[`${room.roomId}:${channel.id}`]}
              onClick={() => onOpenChannel(channel.id)}
              right={
                state.activeChannelId === channel.id ? (
                  <span className="channel-item__tools">
                    <UsersIcon size={15} onClick={onOpenMembers} />
                    <SettingsIcon size={15} onClick={onOpenInfo} />
                  </span>
                ) : null
              }
            />
          ))}
        </Section>

        <Section title="Голосовые каналы" onAdd={null}>
          {CHANNELS.voice.map((channel) => {
            const inside = state.voice?.channelId === channel.id
            const inChannel = voiceMembers.filter((m) => m.voiceChannel === channel.id)
            const Icon = channel.icon === 'gamepad' ? GamepadIcon : channel.icon === 'chat' ? MessageIcon : VolumeIcon
            return (
              <div key={channel.id} className="voice-block">
                <ChannelItem
                  icon={<Icon size={17} />}
                  label={channel.name}
                  active={inside}
                  onClick={() => (inside ? onOpenVoicePanel() : onJoinVoice(channel.id))}
                  right={<span className="voice-item__count">{inChannel.length || ''}</span>}
                />
                {inChannel.length > 0 && (
                  <div className="voice-members">
                    {inChannel.map((member) => (
                      <button
                        className="voice-members__row"
                        key={member.uid}
                        onClick={() => (member.self ? onOpenVoicePanel() : onOpenDm(member.uid, member.name))}
                      >
                        <Avatar name={member.name} emoji={member.emoji} color={member.color} size={22} ring={false} />
                        <span>{member.name}{member.self ? ' (ты)' : ''}</span>
                        {member.muted && <MicIcon size={13} className="is-muted" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </Section>

        <Section title="Личные сообщения" onAdd={null}>
          {dmList.length === 0 && <p className="channels__hint">Клик по участнику — и здесь появится переписка.</p>}
          {dmList.map((thread) => (
            <ChannelItem
              key={thread.peer.uid}
              icon={<Avatar name={thread.peer.name} emoji={thread.peer.emoji} color={thread.peer.color} size={18} ring={false} />}
              label={thread.peer.name}
              onClick={() => onOpenDm(thread.peer.uid, thread.peer.name)}
            />
          ))}
        </Section>
      </div>

      <UserFooter
        state={state}
        onOpenProfile={() => onOpenInfo()}
        onToggleMute={onToggleMute}
        onOpenVoice={onOpenVoicePanel}
      />
    </aside>
  )
}

function Section({ title, children, onAdd }) {
  return (
    <div className="channel-section">
      <div className="channel-section__title">
        <span>{title}</span>
        {onAdd && (
          <button onClick={onAdd} title="Добавить">
            <PlusIcon size={14} />
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

function ChannelItem({ icon, label, active, onClick, badge, right, muted }) {
  return (
    <button className={`channel-item ${active ? 'is-active' : ''} ${muted ? 'is-muted' : ''}`} onClick={onClick} type="button">
      <span className="channel-item__icon">{icon}</span>
      <span className="channel-item__label">{label}</span>
      {badge ? <span className="channel-item__badge">{badge > 9 ? '9+' : badge}</span> : null}
      {right}
    </button>
  )
}
