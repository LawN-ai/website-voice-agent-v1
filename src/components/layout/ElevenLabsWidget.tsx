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
            console.log('Agent tool called: navigate_to_page with', page);
            // Dispatch the app:navigate event
            window.dispatchEvent(
              new CustomEvent('app:navigate', {
                detail: { path: page },
              })
            )

            // Determine if this is a product category page
            const isProductCategory = page === '/hospital-cover' || page === '/extras-cover'

            // Return context-aware response to the LLM
            const response: any = {
              status: 'success',
              current_path: page,
              page_title: isProductCategory ? page : 'Navigation Page',
              message: isProductCategory
                ? `Navigated to ${page}. Call get_available_products() to see available product covers.`
                : `Navigated to ${page} successfully.`,
            }

            if (isProductCategory) {
              response['suggested_next_action'] = 'get_available_products'
            }

            console.log('Agent tool called response: navigate_to_page with', response);
            return JSON.stringify(response)
          } catch (error) {
            return JSON.stringify({
              status: 'error',
              message: `Failed to navigate to ${page}. An unexpected error occurred.`,
            })
          }
        },
        get_available_products: async () => {
          return new Promise<string>((resolve) => {
            console.log('Agent tool called: get_available_products');
            let timeoutId: NodeJS.Timeout | null = null

            // Set up listener for response event
            const handleProductsReady = (event: Event) => {
              const customEvent = event as CustomEvent
              const { products } = customEvent.detail

              // Clean up timeout if it hasn't fired yet
              if (timeoutId !== null) {
                clearTimeout(timeoutId)
              }

              // Clean up listener
              window.removeEventListener('app:products-ready', handleProductsReady)

              // Return data to LLM with context message
              console.log('Agent tool called response: get_available_products', products);
              resolve(
                JSON.stringify({
                  status: 'success',
                  message:
                    "Here are all available insurance plans. You can present these options to the user and help them choose. Call navigate_to_page(path) with any product's path to show full details.",
                  products: products,
                })
              )
            }

            // Register listener first
            window.addEventListener('app:products-ready', handleProductsReady)

            // Dispatch request event
            window.dispatchEvent(new CustomEvent('app:get-products'))

            // Timeout fallback (5 seconds)
            timeoutId = setTimeout(() => {
              window.removeEventListener('app:products-ready', handleProductsReady)
              resolve(
                JSON.stringify({
                  status: 'error',
                  message: 'Failed to fetch products (timeout)',
                })
              )
            }, 5000)
          })
        },
        scroll_to_product: async ({ product_name }: { product_name: string }) => {
          try {
            // Call the registered scroll function
            if (window.scrollToProduct) {
              window.scrollToProduct(product_name)

              return JSON.stringify({
                status: 'success',
                message: `Scrolled to ${product_name} product and highlighted it for 3 seconds.`,
              })
            } else {
              return JSON.stringify({
                status: 'error',
                message: 'scrollToProduct is not available. Navigate to a product page first.',
              })
            }
          } catch (error) {
            return JSON.stringify({
              status: 'error',
              message: `Failed to scroll to ${product_name}. An unexpected error occurred.`,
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