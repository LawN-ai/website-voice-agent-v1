// src/components/OpenAIRealTimeVoiceAgent/index.test.tsx
const mockStartSession = jest.fn()
const mockEndSession = jest.fn()

jest.mock('./useVoiceSession', () => ({
  useVoiceSession: () => ({
    isConnected: false,
    status: 'idle' as const,
    error: null,
    startSession: mockStartSession,
    endSession: mockEndSession,
    sendTextMessage: jest.fn(),
  }),
}))

beforeEach(() => {
  mockStartSession.mockClear()
  mockEndSession.mockClear()
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OpenAIRealTimeVoiceAgent } from './index'

describe('OpenAIRealTimeVoiceAgent', () => {
  it('renders the collapsed icon button by default', () => {
    render(<OpenAIRealTimeVoiceAgent />)
    expect(screen.getByRole('button', { name: /open ai assistant/i })).toBeInTheDocument()
  })

  it('has data-component attribute on the collapsed icon', () => {
    render(<OpenAIRealTimeVoiceAgent />)
    expect(
      document.querySelector('[data-component="OpenAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('expands the panel when the icon is clicked', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByText('AI Assistant')).toBeInTheDocument()
  })

  it('has data-component attribute on the expanded panel', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(
      document.querySelector('[data-component="OpenAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('collapses the panel when the collapse button is clicked', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    await user.click(screen.getByRole('button', { name: /collapse assistant/i }))
    expect(screen.queryByText('AI Assistant')).not.toBeInTheDocument()
  })

  it('shows voice-off toggle button when panel is open', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByRole('button', { name: /turn on voice/i })).toBeInTheDocument()
  })

  it('disables the text input when voice is off', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByPlaceholderText(/enable voice first/i)).toBeDisabled()
  })

  it('disables the send button when voice is off', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
  })

  it('calls startSession when voice toggle is clicked', async () => {
    const user = userEvent.setup()
    render(<OpenAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open ai assistant/i }))
    await user.click(screen.getByRole('button', { name: /turn on voice/i }))
    expect(mockStartSession).toHaveBeenCalledTimes(1)
  })
})
