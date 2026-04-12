12-APR-2026
- Enhanced navigate_to_page function in ElevenLabsWidget.tsx with context-aware responses - detects product category pages (/hospital-cover, /extras-cover) and returns suggested_next_action field to prompt LLM to call get_available_products()
- Added getProductsForAgent() helper function to src/lib/products.ts for LLM consumption - exports ProductForAgent interface and centralizes formatting of hospital and extras products with paths and services
- Implemented app event listener system for navigation - added AppEventListener component that listens for app:navigate events and triggers router.push() for vendor-agnostic navigation control
- Fixed ProductCard.test.tsx: updated test queries to handle multiple select links (top and bottom buttons) by using getAllByRole with index
- Added get_available_products tool to ElevenLabsWidget clientTools - dispatches app:get-products event and listens for app:products-ready response with 5-second timeout fallback

11-APR-2026
- Added ExtrasProduct/ExtrasService/CoverProduct interfaces and utility functions (getExtrasProducts, getExtrasProductBySlug, toHospitalCoverProduct, toExtrasCoverProduct) to products.ts
- Refactored ProductCard, ProductCarousel, ProductHeader, and ServicesList to use shared CoverProduct interface; updated jest.config.ts moduleNameMapper
- Created extras-cover listing and detail pages (src/app/extras-cover/page.tsx, src/app/extras-cover/[slug]/page.tsx); updated navigation to /extras-cover
- Added Select button at top of ProductCard; fixed service badge width to 80px for consistent layout across ProductCard and ServicesList
- Added data-component attributes to sub-sections in ProductCard, ProductHeader, ServicesList, and Navbar for improved element identification and testability
