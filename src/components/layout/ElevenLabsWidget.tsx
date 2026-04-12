'use client'
import { useEffect, useRef } from 'react'
import Script from 'next/script'

export function ElevenLabsWidget() {
  const widgetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const widget = widgetRef.current;
    if (!widget) return;

    // The widget fires this event before a call starts
    const handleCall = (event: any) => {
      console.log('Widget call starting, injecting tools...');
      
      // Inject your client tools here
      event.detail.config.clientTools = {
        navigate_to_page: async ({ page }: { page: string }) => {
          try {
            // Dispatch the app:navigate event
            window.dispatchEvent(
              new CustomEvent('app:navigate', {
                detail: { path: page }
              })
            )

            // Return success response to the LLM
            return JSON.stringify({
              status: "success",
              current_path: page,
              page_title: 'Navigation Page',
              message: `Navigated to ${page} successfully.`
            })
          } catch (error) {
            return JSON.stringify({
              status: "error",
              message: `Failed to navigate to ${page}. An unexpected error occurred.`
            })
          }
        },
      };
    };

    /*
      Gemini explantion:
      To use client-side tools with the Web Widget (the <elevenlabs-convai /> tag), you must listen for a specific custom event called elevenlabs-convai:call and inject your tools into that event's configuration.
    */
    widget.addEventListener('elevenlabs-convai:call', handleCall);

    return () => {
      widget.removeEventListener('elevenlabs-convai:call', handleCall);
    };
  }, []);

  return (
    <>
      <Script
        src="https://unpkg.com/@elevenlabs/convai-widget-embed"
        strategy="afterInteractive"
      />
      {/* @ts-ignore */}
      <elevenlabs-convai 
        ref={widgetRef}
        agent-id="agent_7201knzxfz3zfasswzsms35dxe6d" 
      />
    </>
  )
}