import { useState, useRef, useCallback } from 'react'

const VOICE_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'bn-IN', label: 'Bengali' },
  { code: 'mr-IN', label: 'Marathi' },
  { code: 'gu-IN', label: 'Gujarati' },
  { code: 'kn-IN', label: 'Kannada' },
  { code: 'ml-IN', label: 'Malayalam' },
  { code: 'pa-IN', label: 'Punjabi' },
  { code: 'ur-IN', label: 'Urdu' },
]

function getSpeechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export function useVoiceInput(initialLang = 'en-IN') {
  const [language, setLanguage] = useState(initialLang)
  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState(null)
  const recognitionRef = useRef(null)

  const startListening = useCallback(({ onResult, append = false }) => {
    const Recognition = getSpeechRecognition()
    if (!Recognition) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.')
      return
    }
    setError(null)
    if (recognitionRef.current) recognitionRef.current.stop()
    const recognition = new Recognition()
    recognition.continuous = append
    recognition.interimResults = false
    recognition.lang = language
    recognition.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(append ? ' ' : '')
      onResult(text, append)
    }
    recognition.onerror = (e) => {
      if (e.error === 'not-allowed') setError('Microphone access denied.')
      else if (e.error !== 'aborted') setError('Voice input failed. Try again.')
      setIsListening(false)
    }
    recognition.onend = () => setIsListening(false)
    recognitionRef.current = recognition
    recognition.start()
    setIsListening(true)
  }, [language])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    setIsListening(false)
  }, [])

  return {
    language,
    setLanguage,
    isListening,
    error,
    startListening,
    stopListening,
    supported: !!getSpeechRecognition(),
    languages: VOICE_LANGUAGES,
  }
}

export default function VoiceInput({ language, setLanguage, isListening, error, onStartTitle, onStartDescription, supported, languages }) {
  if (!supported) {
    return (
      <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
        Voice input is not supported in this browser. Use Chrome or Edge for speech-to-text.
      </p>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-medium text-slate-600">Voice input language:</label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
          disabled={isListening}
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onStartTitle}
          disabled={isListening}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 flex items-center gap-1.5"
        >
          {isListening ? 'Listening…' : '🎤 Voice for title'}
        </button>
        <button
          type="button"
          onClick={onStartDescription}
          disabled={isListening}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 flex items-center gap-1.5"
        >
          {isListening ? 'Listening…' : '🎤 Voice for description'}
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
