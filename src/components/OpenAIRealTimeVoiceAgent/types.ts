export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking'

export interface TranscriptMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  pending?: boolean
}
