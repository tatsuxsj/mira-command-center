/**
 * Voice interfaces. Milestone 3 ships the browser's own synthesis; streaming TTS and
 * real STT are later (DECISIONS.md D-011).
 */
export interface TTS {
  speak(text: string, onEnd: () => void): void
  stop(): void
  readonly available: boolean
}

export interface STT {
  start(): void
  stop(): Promise<string>
  readonly available: boolean
}

const PREFERRED = ['Samantha', 'Karen', 'Moira', 'Fiona', 'Tessa', 'Google UK English Female', 'Microsoft Aria']

export class WebSpeechTTS implements TTS {
  private voice: SpeechSynthesisVoice | null = null
  readonly available = typeof window !== 'undefined' && 'speechSynthesis' in window

  constructor() {
    if (!this.available) return
    const pick = () => {
      const voices = speechSynthesis.getVoices()
      for (const name of PREFERRED) {
        const v = voices.find((x) => x.name.startsWith(name))
        if (v) {
          this.voice = v
          return
        }
      }
      this.voice = voices.find((v) => v.lang.startsWith('en')) ?? voices[0] ?? null
    }
    pick()
    speechSynthesis.addEventListener('voiceschanged', pick)
  }

  speak(text: string, onEnd: () => void): void {
    if (!this.available) {
      window.setTimeout(onEnd, Math.min(6000, 1200 + text.length * 45))
      return
    }
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    if (this.voice) u.voice = this.voice
    u.rate = 0.95
    u.pitch = 1.05
    let done = false
    const finish = () => {
      if (done) return
      done = true
      onEnd()
    }
    u.onend = finish
    u.onerror = finish
    // Some engines never fire onend when the tab is backgrounded; never leave the strip stuck.
    window.setTimeout(finish, Math.min(20000, 2500 + text.length * 70))
    speechSynthesis.speak(u)
  }

  stop(): void {
    if (this.available) speechSynthesis.cancel()
  }
}

export class NullSTT implements STT {
  readonly available = false
  start(): void {}
  async stop(): Promise<string> {
    return ''
  }
}

export const tts: TTS = new WebSpeechTTS()
export const stt: STT = new NullSTT()
