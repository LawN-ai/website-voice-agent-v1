import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { AppEventListener } from '@/components/layout/AppEventListener'
import { ElevenLabsWidget } from '@/components/layout/ElevenLabsWidget'
import { OpenAIRealTimeVoiceAgent } from '@/components/OpenAIRealTimeVoiceAgent'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Dupa Health Insurance',
  description: 'Quality health cover for every stage of life',
}

interface RootLayoutProps {
  children: React.ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <Footer />
        {process.env.ENABLE_ELEVENLABS_WIDGET === 'true' && <ElevenLabsWidget />}
        {process.env.ENABLE_OPENAI_VOICE_AGENT === 'true' && <OpenAIRealTimeVoiceAgent />}
        <AppEventListener />
      </body>
    </html>
  )
}
