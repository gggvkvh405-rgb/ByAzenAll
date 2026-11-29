import React, { useMemo, useState } from 'react'
import Avatar from './Avatar.jsx'
import { ChevronDownIcon, ChevronRightIcon, CrownIcon, ShieldIcon } from '../icons.jsx'
import { shortTag } from '../../lib/crypto.js'
import { plural } from '../format.js'

export default function MembersPanel({ state, room, onOpenDm, onClose }) {
  const [offlineOpen, setOfflineOpen] = useState(false)
  const members = state.members || []
  const { owner, online, offline } = useMemo(() => {
    const list = members.filter((m) => m.uid !== state.profile?.uid)
    const ownerMember = list.find((m) => m.owner)
    return {
      owner: ownerMember,
      online: list.filter((m) => m.online && !m.owner),
      offline: list.filter((m) => !m.online && !m.owner),
    }
  }, [members, state.profile?.uid])

  const total = members.length
  return (
    <aside className="members">
      <header className="members__header">
        <span>Участники — {total}</span>
        <button onClick={onClose} title="Скрыть">×</button>
      </header>
      <div className="members__scroll">
        {owner && (
          <Group title="Владелец" count={1}>
            <MemberRow member={owner} onOpenDm={onOpenDm} owner />
          </Group>
        )}
        {online.length > 0 && (
          <Group title="В сети" count={online.length}>
            {online.map((member) => (
              <MemberRow key={member.uid} member={member} onOpenDm={onOpenDm} />
            ))}
          </Group>
        )}
        {owner === undefined && online.length === 0 && (
          <p className="members__empty">Пока никого. Позови друга по коду комнаты.</p>
        )}
        <button className="members__toggle" onClick={() => setOfflineOpen((v) => !v)}>
          {offlineOpen ? <ChevronDownIcon size={14} /> : <ChevronRightIcon size={14} />}
          <span>Не в сети — {offline.length}</span>
        </button>
        {offlineOpen &&
          offline.map((member) => <MemberRow key={member.uid} member={member} onOpenDm={onOpenDm} offline />)}
      </div>
      <footer className="members__footer">
        <div className="members__you">
          <Avatar name={state.profile?.name} emoji={state.profile?.emoji} color={state.profile?.color} size={32} />
          <span>
            <b>{state.profile?.name}</b>
            <small>{shortTag(state.profile?.uid || '')}</small>
          </span>
        </div>
        <p>{state.status === 'online' ? 'Шифрование активно, ты в комнате' : 'Подключаемся к сети…'}</p>
      </footer>
    </aside>
  )
}

function Group({ title, count, children }) {
  return (
    <section className="members__group">
      <h4>
        <ChevronDownIcon size={13} /> {title} — {count}
      </h4>
      {children}
    </section>
  )
}

function MemberRow({ member, onOpenDm, owner, offline }) {
  return (
    <button className={`member ${offline ? 'is-offline' : ''}`} onClick={() => onOpenDm(member.uid, member.name)}>
      <Avatar name={member.name} emoji={member.emoji} color={member.color} size={34} online={!offline} />
      <span className="member__info">
        <span className="member__name" style={{ color: member.color }}>
          {member.name}
          {owner && <CrownIcon size={13} className="member__crown" />}
        </span>
        <small>{offline ? 'был(а) в сети' : member.voiceChannel ? 'в голосовом канале' : 'в комнате'}</small>
      </span>
    </button>
  )
}
