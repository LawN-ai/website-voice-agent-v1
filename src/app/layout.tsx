import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Geist_Mono, Inter, Inter_Tight } from 'next/font/google'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { AppEventListener } from '@/components/layout/AppEventListener'
import { ElevenLabsWidget } from '@/components/layout/ElevenLabsWidget'
import { OpenAIRealTimeVoiceAgent } from '@/components/OpenAIRealTimeVoiceAgent'
import { GeminiLiveVoiceAgent } from '@/components/GeminiLiveVoiceAgent'
import { XAIRealTimeVoiceAgent } from '@/components/XAIRealTimeVoiceAgent'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
})

const interTight = Inter_Tight({
  variable: '--font-inter-tight',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'ABC Health Insurance',
  description: 'Quality health cover for every stage of life',
}

interface RootLayoutProps {
  children: React.ReactNode
}

export default async function RootLayout({ children }: RootLayoutProps) {
  // Opt into request-time rendering so ENABLE_* flags are read from the host's
  // runtime env (e.g. Azure App Settings), not baked in during `next build`.
  await connection()
  return (
    <html lang="en" className={`${inter.variable} ${interTight.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <Footer />
        <AppEventListener />
        {process.env.ENABLE_ELEVENLABS_WIDGET === 'true' && <ElevenLabsWidget />}
        {process.env.ENABLE_OPENAI_VOICE_AGENT === 'true' && <OpenAIRealTimeVoiceAgent />}
        {process.env.ENABLE_GEMINI_VOICE_AGENT === 'true' && <GeminiLiveVoiceAgent />}
        {process.env.ENABLE_XAI_VOICE_AGENT === 'true' && <XAIRealTimeVoiceAgent />}
      </body>
    </html>
  )
}
