import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { XAIRealTimeVoiceAgent } from './index'

const mockStartSession = jest.fn()
const mockEndSession = jest.fn()

jest.mock('./useXAIVoiceSession', () => ({
  useXAIVoiceSession: () => ({
    isConnected: false,
    status: 'idle' as const,
    error: null,
    startSession: mockStartSession,
    endSession: mockEndSession,
    sendTextMessage: jest.fn(),
  }),
}))

jest.mock('./useXAITranscript', () => ({
  useXAITranscript: () => ({
    messages: [],
    addUserMessage: jest.fn(),
    appendAssistantDelta: jest.fn(),
    finaliseAssistantMessage: jest.fn(),
    clear: jest.fn(),
  }),
}))

jest.mock('lucide-react', () => ({
  Mic: () => null,
  MicOff: () => null,
  ChevronDown: () => null,
  Send: () => null,
  Zap: () => null,
}))

beforeEach(() => {
  mockStartSession.mockClear()
  mockEndSession.mockClear()
})

describe('XAIRealTimeVoiceAgent', () => {
  it('renders the collapsed icon button by default', () => {
    render(<XAIRealTimeVoiceAgent />)
    expect(screen.getByRole('button', { name: /open xai assistant/i })).toBeInTheDocument()
  })

  it('has data-component attribute on the collapsed icon', () => {
    render(<XAIRealTimeVoiceAgent />)
    expect(
      document.querySelector('[data-component="XAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('expands the panel when the icon is clicked', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByText('XAI Assistant')).toBeInTheDocument()
  })

  it('has data-component attribute on the expanded panel', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(
      document.querySelector('[data-component="XAIRealTimeVoiceAgent"]')
    ).toBeInTheDocument()
  })

  it('collapses the panel when the collapse button is clicked', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    await user.click(screen.getByRole('button', { name: /collapse assistant/i }))
    expect(screen.queryByText('XAI Assistant')).not.toBeInTheDocument()
  })

  it('shows voice-off toggle button when panel is open', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByRole('button', { name: /turn on voice/i })).toBeInTheDocument()
  })

  it('disables the text input when voice is off', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByPlaceholderText(/enable voice first/i)).toBeDisabled()
  })

  it('disables the send button when voice is off', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
  })

  it('calls startSession when voice toggle is clicked', async () => {
    const user = userEvent.setup()
    render(<XAIRealTimeVoiceAgent />)
    await user.click(screen.getByRole('button', { name: /open xai assistant/i }))
    await user.click(screen.getByRole('button', { name: /turn on voice/i }))
    expect(mockStartSession).toHaveBeenCalledTimes(1)
  })
})
