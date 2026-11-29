import React, { useEffect, useMemo, useRef, useState } from 'react'
import Avatar from './Avatar.jsx'
import {
  HashIcon,
  SearchIcon,
  SparkleIcon,
  UsersIcon,
  BellIcon,
  InfoIcon,
  PlusIcon,
  SendIcon,
  GiftIcon,
  StickerIcon,
  SmileIcon,
  WifiIcon,
  WifiOffIcon,
} from '../icons.jsx'
import { dayKey, dayLabel, timeOf } from '../format.js'
import { shortTag } from '../../lib/crypto.js'

const QUICK_REACTIONS = ['❤️', '🔥', '😂', '👍', '🎉', '👋']

export default function ChatPanel({
  state,
  room,
  messages,
  showMembers,
  onSend,
  onReact,
  onToggleMembers,
  onOpenProfile,
  onFocusChat,
  onBlurChat,
}) {
  const [draft, setDraft] = useState('')
  const [pickerFor, setPickerFor] = useState(null)
  const [search, setSearch] = useState('')
  const scrollRef = useRef(null)
  const channel = (state.channels || []).find((c) => c.id === state.activeChannelId) || { id: 'general', name: 'general' }
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return messages
    return messages.filter((message) => String(message.text || '').toLowerCase().includes(query))
  }, [messages, search])
  const grouped = useMemo(() => groupByDay(visible), [visible])
  const scrolled = useRef(0)

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 220
    if (nearBottom || scrolled.current === 0) container.scrollTop = container.scrollHeight
    scrolled.current = 1
  }, [messages, state.activeChannelId])

  const submit = (event) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    onSend(text)
    setDraft('')
  }

  return (
    <section className="chat">
      <header className="chat__header">
        <div className="chat__title">
          <HashIcon size={22} />
          <h2>{channel.name}</h2>
        </div>
        <div className="chat__header-actions">
          <button title="Закреплённые сообщения — скоро" disabled>
            <BellIcon size={19} />
          </button>
          <button className={showMembers ? 'is-on' : ''} onClick={onToggleMembers} title="Участники">
            <UsersIcon size={19} />
          </button>
          <div className={`chat__search ${search ? 'is-active' : ''}`}>
            <SearchIcon size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск по чату"
              spellCheck={false}
            />
            {search && (
              <button type="button" className="chat__search-clear" onClick={() => setSearch('')} title="Сбросить">
                ×
              </button>
            )}
          </div>
          <button title="Справка" disabled>
            <InfoIcon size={19} />
          </button>
        </div>
      </header>

      <div className="chat__scroll" ref={scrollRef}>
        <div className="chat__welcome">
          <span className="chat__welcome-icon">
            <HashIcon size={34} />
          </span>
          <div>
            <h1>Добро пожаловать в #{channel.name}!</h1>
            <p>{channel.topic || 'Это начало канала. Здесь всё шифруется прямо в браузере — ключ есть только у участников комнаты.'}</p>
          </div>
        </div>

        {grouped.length === 0 && search && (
          <div className="chat__empty">
            <p>По запросу «{search}» ничего не найдено.</p>
          </div>
        )}

        {grouped.length === 0 && !search && (
          <div className="chat__empty">
            <p>Пока пусто. Напиши первым или позови друга по коду комнаты.</p>
            <div className="chat__empty-hints">
              <span>Приглашение: «Добавить комнату» → «Присоединиться»</span>
              <span>История подтянется автоматически у тех, кто в комнате</span>
            </div>
          </div>
        )}

        {grouped.map((group) => (
          <div key={group.day} className="chat__day">
            <div className="chat__divider">
              <span>{dayLabel(group.ts)}</span>
            </div>
            {group.messages.map((message, index) => {
              const previous = group.messages[index - 1]
              const compact =
                previous &&
                previous.from?.uid === message.from?.uid &&
                (message.ts || 0) - (previous.ts || 0) < 5 * 60 * 1000
              return (
                <MessageRow
                  key={message.id}
                  message={message}
                  compact={compact}
                  self={message.from?.uid === state.profile?.uid}
                  roomOwner={message.from?.uid === room.ownerUid}
                  onReact={(emoji) => onReact(message.id, emoji)}
                  onOpenProfile={onOpenProfile}
                  pickerOpen={pickerFor === message.id}
                  onTogglePicker={() => setPickerFor((id) => (id === message.id ? null : message.id))}
                />
              )
            })}
          </div>
        ))}
      </div>

      <form className="composer" onSubmit={submit}>
        <div className="composer__box">
          <button type="button" className="composer__plus" title="Скоро">
            <PlusIcon size={20} />
          </button>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={onFocusChat}
            onBlur={onBlurChat}
            placeholder={`Написать в #${channel.name}`}
            maxLength={4000}
            spellCheck={false}
          />
          <div className="composer__tools">
            <button type="button" title="Подарки — скоро" disabled>
              <GiftIcon size={20} />
            </button>
            <button type="button" title="Стикеры — скоро" disabled>
              <StickerIcon size={20} />
            </button>
            <button
              type="button"
              title="Эмодзи"
              onClick={() => setDraft((value) => `${value}😊`)}
            >
              <SmileIcon size={20} />
            </button>
          </div>
          <button type="submit" className="composer__send" title="Отправить (Enter)" disabled={!draft.trim()}>
            <SendIcon size={20} />
          </button>
        </div>
      </form>
    </section>
  )
}

function groupByDay(messages) {
  const groups = []
  let current = null
  for (const message of messages) {
    const key = dayKey(message.ts)
    if (!current || current.day !== key) {
      current = { day: key, ts: message.ts, messages: [] }
      groups.push(current)
    }
    current.messages.push(message)
  }
  return groups
}

function MessageRow({ message, compact, self, roomOwner, onReact, onOpenProfile, pickerOpen, onTogglePicker }) {
  const reactions = Object.entries(message.reactions || {})
  return (
    <div className={`message ${compact ? 'message--compact' : ''} ${message.kind === 'reaction' && !message.text ? 'message--reaction' : ''}`}>
      {!compact ? (
        <button className="message__avatar" onClick={() => onOpenProfile?.(message.from?.uid, message.from?.name)}>
          <Avatar name={message.from?.name} emoji={message.from?.emoji} color={message.from?.color} size={44} />
        </button>
      ) : (
        <span className="message__time-hover">{timeOf(message.ts)}</span>
      )}
      <div className="message__body">
        {!compact && (
          <div className="message__head">
            <button className="message__author" style={{ color: message.from?.color }} onClick={() => onOpenProfile?.(message.from?.uid, message.from?.name)}>
              {message.from?.name}
            </button>
            {roomOwner && <span className="badge badge--owner" title="Владелец комнаты">👑</span>}
            {self && <span className="badge">ты</span>}
            <span className="message__time">{timeOf(message.ts)}</span>
          </div>
        )}
        {message.text && <p className="message__text">{linkify(message.text)}</p>}
        {reactions.length > 0 && (
          <div className="message__reactions">
            {reactions.map(([emoji, uids]) => (
              <button
                key={emoji}
                className={`reaction ${uids.includes(window.__byazen?.state?.profile?.uid) ? 'is-mine' : ''}`}
                onClick={() => onReact(emoji)}
                title={uids.length === 1 ? '1 реакция' : `${uids.length} реакций`}
              >
                {emoji} <b>{uids.length}</b>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="message__tools">
        <button onClick={onTogglePicker} title="Реакция">
          <SmileIcon size={17} />
        </button>
        {pickerOpen && (
          <div className="emoji-picker">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => {
                  onReact(emoji)
                  onTogglePicker()
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function linkify(text) {
  const parts = String(text).split(/(https?:\/\/\S+|@\w+)/g)
  return parts.map((part, index) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a key={index} href={part} target="_blank" rel="noreferrer noopener">
          {part}
        </a>
      )
    }
    if (/^@\w+/.test(part)) return <span key={index} className="mention">{part}</span>
    return <React.Fragment key={index}>{part}</React.Fragment>
  })
}

export function ConnectionBadge({ state }) {
  const online = state.status === 'online'
  return (
    <span className={`conn ${online ? 'is-online' : ''}`} title={state.broker ? `Соединение: ${state.broker.label}` : 'Нет соединения'}>
      {online ? <WifiIcon size={14} /> : <WifiOffIcon size={14} />}
      {online ? 'В сети' : 'Соединяемся…'}
    </span>
  )
}

export { SparkleIcon }
