import React from 'react'
import Logo from './Logo.jsx'
import { PlusIcon, LinkIcon, SparkleIcon, ShieldIcon, WifiIcon, UsersIcon } from '../icons.jsx'

export default function WelcomeScreen({ state, onCreate, onJoin }) {
  return (
    <div className="welcome">
      <div className="welcome__hero">
        <Logo size={84} withBackground={false} />
        <h1>
          Твой <span>ByAzen</span>
        </h1>
        <p>Зашифрованный мессенджер с текстовыми и голосовыми каналами. Создай комнату, отправь другу код — и общайтесь без серверов и аккаунтов.</p>
        <div className="welcome__actions">
          <button className="btn btn--primary btn--lg" onClick={onCreate}>
            <PlusIcon size={18} /> Создать комнату
          </button>
          <button className="btn btn--lg" onClick={onJoin}>
            <LinkIcon size={18} /> Присоединиться по коду
          </button>
        </div>
      </div>
      <div className="welcome__features">
        <Feature icon={<ShieldIcon size={20} />} title="Сквозное шифрование" text="AES-256-GCM, ключ выводится из кода комнаты. Серверы связи видят только шифртекст." />
        <Feature icon={<WifiIcon size={20} />} title="Без своего сервера" text="Сообщения идут через публичные MQTT-брокеры, голос — напрямую между вами (WebRTC)." />
        <Feature icon={<UsersIcon size={20} />} title="Комнаты и каналы" text="Текстовые каналы, голосовые комнаты, реакции и личные сообщения — как в привычном мессенджере." />
      </div>
      <div className="welcome__steps">
        <h3>Как пригласить друга</h3>
        <ol>
          <li>Создай комнату — ByAzen выдаст код вида <code>K7QM-3XPD-9ZRT-2WYB</code>.</li>
          <li>Отправь этот код другу любым способом.</li>
          <li>Друг открывает ByAzen → «Присоединиться по коду» → вставляет код.</li>
          <li>Готово: переписывайтесь в каналах и заходите в голосовой «General».</li>
        </ol>
      </div>
      <footer className="welcome__footer">
        <SparkleIcon size={14} /> ByAzen · протокол v1 · {state.status === 'online' ? 'сеть доступна' : 'подключение к сети…'}
      </footer>
    </div>
  )
}

function Feature({ icon, title, text }) {
  return (
    <div className="feature">
      <span className="feature__icon">{icon}</span>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}
