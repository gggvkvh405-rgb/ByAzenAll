import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createMessenger } from '../lib/messenger.js'
import { store } from './store.js'
import { formatCode } from '../lib/crypto.js'
import Sidebar from './components/Sidebar.jsx'
import ChannelSidebar from './components/ChannelSidebar.jsx'
import ChatPanel from './components/ChatPanel.jsx'
import MembersPanel from './components/MembersPanel.jsx'
import WelcomeScreen from './components/WelcomeScreen.jsx'
import UserFooter from './components/UserFooter.jsx'
import ProfileModal from './components/ProfileModal.jsx'
import RoomModal from './components/RoomModal.jsx'
import VoicePanel from './components/VoicePanel.jsx'
import DirectPanel from './components/DirectPanel.jsx'
import Toasts from './components/Toasts.jsx'
import { UsersIcon } from './icons.jsx'

export default function App() {
  const [ready, setReady] = useState(false)
  const [view, setView] = useState({ type: 'chat' }) // chat | dm | home
  const [snapshot, setSnapshot] = useState(null)
  const [messages, setMessages] = useState([])
  const [modal, setModal] = useState(null) // profile | room | settings | info
  const [toasts, setToasts] = useState([])
  const [membersOpen, setMembersOpen] = useState(true)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [mobilePanel, setMobilePanel] = useState(null) // 'rooms' | 'channels' | null
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(max-width: 900px)').matches : false))

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)')
    const handler = (event) => {
      setIsMobile(event.matches)
      if (!event.matches) setMobilePanel(null)
    }
    query.addEventListener?.('change', handler)
    return () => query.removeEventListener?.('change', handler)
  }, [])
  const messengerRef = useRef(null)

  const toast = useCallback((payload) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((list) => [...list.slice(-3), { id, ...payload }])
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4200)
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      await store.init()
      const messenger = createMessenger(store, {
        state: () => {},
        isFocused: () => document.hasFocus(),
        toast,
      })
      messenger.start()
      messengerRef.current = messenger
      setSnapshot(messenger.getSnapshot())
      if (alive) setReady(true)
      window.__byazen = messenger
    })()
    const onFocus = () => messengerRef.current?.setFocused(true)
    const onBlur = () => messengerRef.current?.setFocused(false)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    return () => {
      alive = false
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
    }
  }, [toast])

  useEffect(() => {
    if (!ready) return
    const messenger = messengerRef.current
    const update = () => {
      const next = messenger.getSnapshot()
      setSnapshot(next)
      setMessages(next.activeMessages || [])
      if (next.toast) toast(next.toast)
    }
    const events = {
      state: update,
      messages: update,
      members: update,
      rooms: update,
      voice: update,
      unread: update,
      dm: (payload) => {
        update()
        if (payload?.open) setView({ type: 'dm', peerUid: payload.peerUid })
      },
      toast: (payload) => toast(payload),
      connection: update,
      profile: update,
    }
    for (const [name, handler] of Object.entries(events)) messenger.on(name, handler)
    return () => {
      for (const [name, handler] of Object.entries(events)) messenger.off(name, handler)
    }
  }, [ready, toast])

  const state = snapshot

  const actions = useMemo(
    () => ({
      send: async (text) => {
        if (view.type === 'dm') await messengerRef.current?.sendDirect(view.peerUid, text)
        else await messengerRef.current?.sendMessage(text)
        setMessages(messengerRef.current?.getSnapshot().activeMessages || [])
      },
      react: (messageId, emoji) => {
        const room = messengerRef.current?.activeRoom()
        if (!room) return
        messengerRef.current?.toggleReaction(room.roomId, messengerRef.current.activeChannel(room), messageId, emoji)
      },
      openChannel: (channelId) => {
        setView({ type: 'chat' })
        messengerRef.current?.setActiveChannel(channelId)
        setMobilePanel(null)
      },
      openDm: (uid, name) => {
        messengerRef.current?.openDm(uid, name)
        setView({ type: 'dm', peerUid: uid })
        setMobilePanel(null)
      },
      joinVoice: async (channelId) => {
        const ok = await messengerRef.current?.joinVoice(channelId)
        if (ok) setVoiceOpen(true)
      },
      leaveVoice: () => messengerRef.current?.leaveVoice(),
      toggleMute: () => messengerRef.current?.setMuted(!snapshot?.voice?.muted),
      switchRoom: (roomId) => {
        messengerRef.current?.setActiveRoom(roomId)
        setView({ type: 'chat' })
        setMobilePanel(null)
      },
      createRoom: async ({ code, name }) => {
        await messengerRef.current?.joinRoom({ code, name })
        messengerRef.current?.refreshHistory()
        setView({ type: 'chat' })
      },
      joinRoom: async ({ code }) => {
        await messengerRef.current?.joinRoom({ code })
        messengerRef.current?.refreshHistory()
        setView({ type: 'chat' })
      },
      renameRoom: (name) => {
        const room = messengerRef.current?.activeRoom()
        if (room) messengerRef.current?.renameRoom(room.roomId, name)
      },
      addChannel: (name) => messengerRef.current?.addCustomChannel(name),
      saveProfile: (patch) => messengerRef.current?.updateProfile(patch),
      refreshHistory: () => messengerRef.current?.refreshHistory(),
      leaveRoom: () => {
        const room = messengerRef.current?.activeRoom()
        if (room) messengerRef.current?.leaveRoom(room.roomId)
      },
      setFocused: (value) => messengerRef.current?.setFocused(value),
    }),
    [view, snapshot],
  )

  if (!ready || !state) {
    return (
      <div className="boot">
        <div className="boot__glow" />
        <div className="boot__logo">ByAzen</div>
        <div className="boot__bar">
          <span />
        </div>
        <p className="boot__hint">Подключаемся к защищённой сети…</p>
      </div>
    )
  }

  const activeRoom = state.rooms.find((room) => room.roomId === state.activeRoomId) || null
  const isHome = view.type === 'home'

  return (
    <div className="app">
      <div className="app__backdrop" />
      <div className={`shell ${isMobile ? 'shell--mobile' : ''} ${mobilePanel ? `shell--panel-${mobilePanel}` : ''}`}>
        <Sidebar
          state={state}
          onOpenHome={() => setView({ type: 'home' })}
          onOpenProfile={() => setModal('profile')}
          view={view}
          isMobile={isMobile}
          onToggleChannels={() => setMobilePanel((value) => (value === 'channels' ? null : 'channels'))}
        />

        {activeRoom ? (
          <div className="workspace">
            <ChannelSidebar
              state={state}
              room={activeRoom}
              onOpenChannel={actions.openChannel}
              onJoinVoice={actions.joinVoice}
              onLeaveVoice={actions.leaveVoice}
              onToggleMute={actions.toggleMute}
              onOpenMembers={() => setMembersOpen((value) => !value)}
              onOpenInfo={() => setModal('info')}
              onAddRoom={() => setModal('room')}
              onAddChannel={(name) => actions.addChannel(name)}
              onOpenDm={actions.openDm}
              onOpenVoicePanel={() => setVoiceOpen(true)}
            />
            <main className="main">
              {isMobile && (
                <div className="mobile-bar">
                  <button onClick={() => setMobilePanel((value) => (value === 'channels' ? null : 'channels'))}>
                    ☰ <span>Каналы</span>
                  </button>
                  <span className="mobile-bar__title">{view.type === 'dm' ? 'Личные сообщения' : `# ${state.activeChannelId}`}</span>
                  <button onClick={() => setMobilePanel((value) => (value === 'members' ? null : 'members'))}>
                    <UsersIcon size={16} /> <span>{state.members.length}</span>
                  </button>
                </div>
              )}
              {view.type === 'dm' ? (
                <DirectPanel state={state} peerUid={view.peerUid} onSend={actions.send} onBack={() => setView({ type: 'chat' })} />
              ) : (
                <ChatPanel
                  state={state}
                  room={activeRoom}
                  messages={messages}
                  showMembers={membersOpen}
                  onSend={actions.send}
                  onReact={actions.react}
                  onToggleMembers={() => setMembersOpen((value) => !value)}
                  onOpenProfile={(uid, name) => actions.openDm(uid, name)}
                  onFocusChat={() => actions.setFocused(true)}
                  onBlurChat={() => actions.setFocused(false)}
                />
              )}
            </main>
            {membersOpen && view.type !== 'dm' && (
              <MembersPanel
                state={state}
                room={activeRoom}
                onOpenDm={(uid, name) => actions.openDm(uid, name)}
                onClose={() => setMembersOpen(false)}
              />
            )}
          </div>
        ) : (
          <main className="main main--solo">
            <WelcomeScreen
              state={state}
              onCreate={() => setModal('room')}
              onJoin={() => setModal('room', { mode: 'join' })}
            />
          </main>
        )}
      </div>

      {isMobile && mobilePanel && (
        <div className="mobile-overlay" onClick={() => setMobilePanel(null)} />
      )}

      {activeRoom && <VoicePanel state={state} room={activeRoom} onClose={() => setVoiceOpen(false)} open={voiceOpen} />}

      {modal === 'profile' && (
        <ProfileModal profile={state.profile} onClose={() => setModal(null)} onSave={actions.saveProfile} />
      )}
      {modal === 'room' && (
        <RoomModal
          initialMode={modal.mode || 'create'}
          rooms={state.rooms}
          onClose={() => setModal(null)}
          onJoin={actions.joinRoom}
          onCreate={actions.createRoom}
        />
      )}
      {modal === 'info' && activeRoom && (
        <RoomInfoModal
          room={activeRoom}
          state={state}
          onClose={() => setModal(null)}
          onRename={actions.renameRoom}
          onRefresh={actions.refreshHistory}
          onLeave={() => {
            actions.leaveRoom()
            setModal(null)
          }}
        />
      )}

      <Toasts items={toasts} />
    </div>
  )
}

function RoomInfoModal({ room, state, onClose, onRename, onLeave, onRefresh }) {
  const [name, setName] = useState(room.name)
  return (
    <div className="modal-layer" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h3>О комнате</h3>
        <p className="modal__muted">
          Пригласи друга: открой <b>«Добавить комнату» → «Присоединиться»</b> и покажи ему код ниже. Код — это и есть пароль
          шифрования, без него сообщения не прочитать даже владельцу серверов связи.
        </p>
        <div className="modal__code">{formatCode(room.code)}</div>
        <div className="modal__field">
          <label>Название комнаты</label>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} />
        </div>
        <div className="modal__actions">
          <button className="btn btn--danger" onClick={onLeave}>
            Покинуть комнату
          </button>
          <button className="btn" onClick={onRefresh}>
            Обновить историю
          </button>
          <button className="btn btn--primary" onClick={() => { onRename(name); onClose() }}>
            Сохранить
          </button>
        </div>
      </div>
    </div>
  )
}
