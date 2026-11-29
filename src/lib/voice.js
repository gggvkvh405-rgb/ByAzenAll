// Голосовые каналы: WebRTC-меш (каждый с каждым) поверх MQTT-сигналинга.
// Звук идёт напрямую между участниками (P2P), сервер видит только SDP/ICE.

export const VOICE_LIMIT = 8

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
}

export class VoiceRoom {
  constructor({ publish, uid, onPeers, onState, onError }) {
    this.publish = publish // (payload) => void, шифрует и шлёт в топик канала
    this.uid = uid
    this.onPeers = onPeers
    this.onState = onState
    this.onError = onError
    this.channelId = null
    this.peers = new Map() // uid -> { pc, stream, name, muted, polite, pendingCandidates }
    this.localStream = null
    this.analyser = null
    this.audioContext = null
    this.micMuted = false
    this.active = false
    this.levelsTimer = null
    this.remoteAudio = new Map()
  }

  async start(channelId, { name, muted = false } = {}) {
    if (this.active) this.stop({ silent: true })
    this.channelId = channelId
    this.active = true
    this.name = name
    this.micMuted = Boolean(muted)
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
    } catch (error) {
      this.active = false
      this.onError?.('Нет доступа к микрофону: ' + (error?.message || error))
      return false
    }
    if (this.micMuted) this.localStream.getAudioTracks().forEach((t) => (t.enabled = false))
    this.setupAnalyser()
    this.publish({ type: 'voice-hello', from: this.uid, name: this.name })
    this.onState?.({ channelId, active: true })
    this.report()
    return true
  }

  report() {
    this.onPeers?.([...this.peers.entries()].map(([uid, peer]) => ({ uid, name: peer.name, muted: peer.muted, level: peer.level || 0 })))
  }

  setupAnalyser() {
    try {
      this.audioContext = new AudioContext()
      const source = this.audioContext.createMediaStreamSource(this.localStream)
      this.analyser = this.audioContext.createAnalyser()
      this.analyser.fftSize = 512
      source.connect(this.analyser)
      this.levelsTimer = setInterval(() => this.pollLevels(), 180)
    } catch {}
  }

  pollLevels() {
    if (!this.analyser) return
    const data = new Uint8Array(this.analyser.frequencyBinCount)
    this.analyser.getByteFrequencyData(data)
    let sum = 0
    for (const v of data) sum += v
    this.localLevel = Math.min(1, sum / data.length / 90)
    for (const peer of this.peers.values()) {
      if (!peer.analyser) continue
      const arr = new Uint8Array(peer.analyser.frequencyBinCount)
      peer.analyser.getByteFrequencyData(arr)
      let s = 0
      for (const v of arr) s += v
      peer.level = Math.min(1, s / arr.length / 90)
    }
    this.report()
  }

  ensurePeer(peerUid, { polite = true, name = '' } = {}) {
    let peer = this.peers.get(peerUid)
    if (peer) return peer
    const pc = new RTCPeerConnection(RTC_CONFIG)
    peer = { pc, polite, name, muted: false, pendingCandidates: [], level: 0 }
    this.peers.set(peerUid, peer)
    if (this.localStream) for (const track of this.localStream.getTracks()) pc.addTrack(track, this.localStream)
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.publish({
          type: 'voice-ice',
          from: this.uid,
          to: peerUid,
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
        })
      }
    }
    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track])
      const audio = document.createElement('audio')
      audio.srcObject = stream
      audio.autoplay = true
      audio.dataset.peer = peerUid
      audio.style.display = 'none'
      document.body.appendChild(audio)
      audio.play().catch(() => {})
      peer.stream = stream
      try {
        const ctx = this.audioContext
        if (ctx) {
          const src = ctx.createMediaStreamSource(stream)
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 512
          src.connect(analyser)
          peer.analyser = analyser
        }
      } catch {}
      this.report()
    }
    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
        if (pc.connectionState === 'failed') this.dropPeer(peerUid, { notify: false })
      }
    }
    return peer
  }

  async makeOffer(peerUid, name) {
    if (!this.active) return
    const peer = this.ensurePeer(peerUid, { polite: false, name })
    peer.name = name || peer.name
    try {
      const offer = await peer.pc.createOffer()
      await peer.pc.setLocalDescription(offer)
      this.publish({ type: 'voice-offer', from: this.uid, to: peerUid, name: this.name, sdp: offer })
    } catch {}
    this.report()
  }

  async handleSignal(payload) {
    if (!this.active || payload.from === this.uid) return
    if (payload.to && payload.to !== this.uid) return
    const peerUid = payload.from
    if (payload.type === 'voice-hello') {
      // Новый участник: приветствуем и (если мы «старше») сразу предлагаем соединение.
      if (this.peers.has(peerUid)) return
      this.publish({ type: 'voice-here', from: this.uid, to: peerUid, name: this.name, muted: this.micMuted })
      await this.makeOffer(peerUid, payload.name)
      return
    }
    if (payload.type === 'voice-here') {
      if (!this.peers.has(peerUid)) await this.makeOffer(peerUid, payload.name)
      return
    }
    if (payload.type === 'voice-offer') {
      const peer = this.ensurePeer(peerUid, { polite: true, name: payload.name })
      peer.name = payload.name || peer.name
      try {
        const collision = peer.pc.signalingState !== 'stable' || this.uid < peerUid
        if (collision && peer.pc.signalingState !== 'stable') {
          await peer.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
        } else {
          await peer.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
        }
        const answer = await peer.pc.createAnswer()
        await peer.pc.setLocalDescription(answer)
        this.publish({ type: 'voice-answer', from: this.uid, to: peerUid, sdp: answer })
        for (const cand of peer.pendingCandidates.splice(0)) {
          try {
            await peer.pc.addIceCandidate(cand)
          } catch {}
        }
      } catch (error) {
        this.onError?.('Не удалось установить голосовое соединение')
      }
      this.report()
      return
    }
    if (payload.type === 'voice-answer') {
      const peer = this.peers.get(peerUid)
      if (!peer) return
      try {
        if (peer.pc.signalingState === 'have-local-offer') {
          await peer.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
          for (const cand of peer.pendingCandidates.splice(0)) {
            try {
              await peer.pc.addIceCandidate(cand)
            } catch {}
          }
        }
      } catch {}
      return
    }
    if (payload.type === 'voice-ice') {
      const peer = this.peers.get(peerUid)
      const candidate = payload.candidate
      if (!candidate) return
      if (!peer || !peer.pc.remoteDescription) {
        if (peer) peer.pendingCandidates.push(candidate)
        return
      }
      try {
        await peer.pc.addIceCandidate(candidate)
      } catch {}
      return
    }
    if (payload.type === 'voice-state') {
      const peer = this.peers.get(peerUid)
      if (peer) {
        peer.muted = Boolean(payload.muted)
        this.report()
      }
      return
    }
    if (payload.type === 'voice-bye') {
      this.dropPeer(peerUid, { notify: false })
    }
  }

  dropPeer(peerUid, { notify = true } = {}) {
    const peer = this.peers.get(peerUid)
    if (!peer) return
    try {
      peer.pc.close()
    } catch {}
    document.querySelectorAll(`audio[data-peer="${peerUid}"]`).forEach((el) => el.remove())
    this.peers.delete(peerUid)
    if (notify) this.publish({ type: 'voice-bye', from: this.uid, to: peerUid })
    this.report()
  }

  setMuted(muted) {
    this.micMuted = Boolean(muted)
    this.localStream?.getAudioTracks().forEach((t) => (t.enabled = !this.micMuted))
    this.publish({ type: 'voice-state', from: this.uid, muted: this.micMuted })
    this.onState?.({ channelId: this.channelId, active: true, muted: this.micMuted })
  }

  stop({ silent = false } = {}) {
    if (!this.active && !this.channelId) {
      this.cleanup()
      return
    }
    if (!silent) this.publish({ type: 'voice-bye', from: this.uid })
    for (const uid of [...this.peers.keys()]) this.dropPeer(uid, { notify: false })
    this.cleanup()
    this.onState?.({ channelId: null, active: false })
  }

  cleanup() {
    clearInterval(this.levelsTimer)
    this.levelsTimer = null
    this.active = false
    this.channelId = null
    this.localLevel = 0
    try {
      this.localStream?.getTracks().forEach((t) => t.stop())
    } catch {}
    this.localStream = null
    document.querySelectorAll('audio[data-peer]').forEach((el) => el.remove())
    try {
      this.audioContext?.close()
    } catch {}
    this.audioContext = null
    this.analyser = null
    this.peers.clear()
    this.report()
  }
}
