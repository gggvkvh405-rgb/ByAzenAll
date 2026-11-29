import React, { useState } from 'react'
import { WifiIcon, WifiOffIcon, ChevronDownIcon } from '../icons.jsx'

const LABELS = {
  connecting: 'Соединяемся…',
  online: 'В сети',
  offline: 'Нет сети',
  idle: 'Ожидание',
}

export default function ConnectionStatus({ state }) {
  const [open, setOpen] = useState(false)
  const online = state.status === 'online'
  return (
    <div className={`conn-status ${online ? 'is-online' : ''}`}>
      <button className="conn-status__main" onClick={() => setOpen((value) => !value)}>
        {online ? <WifiIcon size={13} /> : <WifiOffIcon size={13} />}
        <span>{LABELS[state.status] || state.status}</span>
        {state.broker && <b>{state.broker.label}</b>}
        <ChevronDownIcon size={12} />
      </button>
      {open && (
        <div className="conn-status__menu">
          <p>Сообщения идут через публичный MQTT-брокер в зашифрованном виде. При недоступности ByAzen сам переключится на следующий.</p>
          <ul>
            <li className={state.broker?.id === 'hivemq' ? 'is-active' : ''}>HiveMQ</li>
            <li className={state.broker?.id === 'emqx' ? 'is-active' : ''}>EMQX</li>
            <li className={state.broker?.id === 'mosquitto' ? 'is-active' : ''}>Mosquitto</li>
          </ul>
          {state.status !== 'online' && <p className="conn-status__warn">Если сеть недоступна, проверь интернет или антивирус/файрвол.</p>}
        </div>
      )}
    </div>
  )
}
