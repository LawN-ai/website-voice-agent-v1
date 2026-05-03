'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, ChevronDown, Send, Zap } from 'lucide-react'
import { useXAITranscript } from './useXAITranscript'
import { useXAIVoiceSession } from './useXAIVoiceSession'
import type { TranscriptMessage, AgentStatus } from './types'

function getStatusLabel(status: AgentStatus): string {
  switch (status) {
    case 'listening': return 'Listening...'
    case 'thinking': return 'Thinking...'
    case 'speaking': return 'Speaking...'
    default: return ''
  }
}

interface MessageBubbleProps {
  message: TranscriptMessage
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  return (
    <div
      data-component="MessageBubble"
      className={`flex mb-2 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
          isUser ? 'bg-[#374151] text-[#f9fafb]' : 'bg-[#1f2937] text-[#f3f4f6]'
        }`}
      >
        {message.pending ? (
          <span className="flex gap-1 items-center h-4">
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:0ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:150ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:300ms]" />
          </span>
        ) : (
          message.text
        )}
      </div>
    </div>
  )
}

interface StatusIndicatorProps {
  status: AgentStatus
}

function StatusIndicator({ status }: StatusIndicatorProps) {
  const label = getStatusLabel(status)
  if (!label) return null
  return (
    <div data-component="StatusIndicator" className="flex items-center gap-1.5 px-3 py-1.5">
      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
      <span className="text-xs text-[#9ca3af]">{label}</span>
    </div>
  )
}

export function XAIRealTimeVoiceAgent() {
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [textInput, setTextInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { messages, addUserMessage, appendAssistantDelta, finaliseAssistantMessage, clear } =
    useXAITranscript()

  const { isConnected, status, error, startSession, endSession, sendTextMessage } =
    useXAIVoiceSession({
      onAddUserMessage: addUserMessage,
      onAppendAssistantDelta: appendAssistantDelta,
      onFinaliseAssistantMessage: finaliseAssistantMessage,
      onClearTranscript: clear,
    })

  useEffect(() => {
    const el = messagesEndRef.current
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages])

  const handleVoiceToggle = useCallback(async () => {
    if (isConnected) {
      endSession()
    } else {
      await startSession()
    }
  }, [isConnected, startSession, endSession])

  const handleSendText = useCallback(() => {
    const trimmed = textInput.trim()
    if (!trimmed || !isConnected) return
    sendTextMessage(trimmed)
    setTextInput('')
  }, [textInput, isConnected, sendTextMessage])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSendText()
      }
    },
    [handleSendText]
  )

  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setTextInput(e.target.value)
  }, [])

  const handleOpenPanel = useCallback(() => {
    setIsPanelOpen(true)
  }, [])

  const handleClosePanel = useCallback(() => {
    setIsPanelOpen(false)
  }, [])

  if (!isPanelOpen) {
    return (
      <button
        data-component="XAIRealTimeVoiceAgent"
        onClick={handleOpenPanel}
        aria-label="Open XAI assistant"
        className="fixed bottom-64 right-6 z-50 w-14 h-14 rounded-full bg-[#111827] border-2 border-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
      >
        <Zap className="w-6 h-6 text-[#f9fafb]" />
      </button>
    )
  }

  return (
    <div
      data-component="XAIRealTimeVoiceAgent"
      className="fixed bottom-64 right-6 z-50 w-[300px] h-[420px] max-sm:w-[calc(100vw-24px)] max-sm:right-3 bg-[#111827] border border-[#e5e7eb] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#374151] flex-shrink-0">
        <span className="text-sm font-semibold text-[#f9fafb]">XAI Assistant</span>
        <button
          onClick={handleClosePanel}
          aria-label="Collapse assistant"
          className="text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* Transcript */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {messages.length === 0 && (
          <p className="text-xs text-[#6b7280] text-center mt-4">
            Toggle the mic to start talking
          </p>
        )}
        {messages.map(msg => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Status indicator */}
      <StatusIndicator status={status} />

      {/* Error */}
      {error && (
        <p className="text-xs text-red-400 px-3 pb-1">{error}</p>
      )}

      {/* Controls */}
      <div className="border-t border-[#374151] p-3 flex flex-col gap-2 flex-shrink-0">
        <button
          onClick={handleVoiceToggle}
          aria-label={isConnected ? 'Turn off voice' : 'Turn on voice'}
          className={`flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg transition-colors ${
            isConnected
              ? 'bg-white text-[#111827]'
              : 'bg-[#1f2937] text-[#9ca3af] hover:text-[#f9fafb]'
          }`}
        >
          {isConnected ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          {isConnected ? 'Voice On' : 'Voice Off'}
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            value={textInput}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            disabled={!isConnected}
            placeholder={isConnected ? 'Type a message...' : 'Enable voice first'}
            className="flex-1 bg-[#1f2937] text-[#f9fafb] placeholder-[#6b7280] text-sm rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-white disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSendText}
            disabled={!isConnected || !textInput.trim()}
            aria-label="Send message"
            className="bg-white text-[#111827] rounded-lg px-3 py-2 hover:bg-[#e5e7eb] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
