const mockStartSession = jest.fn()
const mockEndSession = jest.fn()

jest.mock('./useGeminiLiveSession', () => ({
  useGeminiLiveSession: () => ({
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
import { GeminiLiveVoiceAgent } from './index'

describe('GeminiLiveVoiceAgent', () => {
  it('renders the collapsed icon button by default', () => {
    render(<GeminiLiveVoiceAgent />)
    expect(screen.getByRole('button', { name: /open gemini assistant/i })).toBeInTheDocument()
  })

  it('has data-component="GeminiLiveVoiceAgent" on the collapsed icon', () => {
    render(<GeminiLiveVoiceAgent />)
    expect(
      document.querySelector('[data-component="GeminiLiveVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('expands the panel when the icon is clicked', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByText('Gemini Assistant')).toBeInTheDocument()
  })

  it('has data-component="GeminiLiveVoiceAgent" on the expanded panel', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(
      document.querySelector('[data-component="GeminiLiveVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('collapses the panel when the collapse button is clicked', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    await user.click(screen.getByRole('button', { name: /collapse assistant/i }))
    expect(screen.queryByText('Gemini Assistant')).not.toBeInTheDocument()
  })

  it('shows voice-off toggle button when panel is open', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByRole('button', { name: /turn on voice/i })).toBeInTheDocument()
  })

  it('disables the text input when voice is off', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByPlaceholderText(/enable voice first/i)).toBeDisabled()
  })

  it('disables the send button when voice is off', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
  })

  it('calls startSession when voice toggle is clicked', async () => {
    const user = userEvent.setup()
    render(<GeminiLiveVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open gemini assistant/i }))
    await user.click(screen.getByRole('button', { name: /turn on voice/i }))
    expect(mockStartSession).toHaveBeenCalledTimes(1)
  })
})
