12-APR-2026
- Stage 2: Implemented dynamic product discovery through event-driven architecture - added get_available_products() LLM tool that dispatches app:get-products events and listens for app:products-ready responses; enhanced navigate_to_page with context-aware detection of category pages (/hospital-cover, /extras-cover) that includes suggested_next_action field; added AppEventListener component for vendor-agnostic navigation control; created getProductsForAgent() helper function for consistent product data formatting for LLM consumption
- Fixed ProductCard.test.tsx: updated test queries to handle multiple select links (top and bottom buttons) by using getAllByRole with index

11-APR-2026
- Added ExtrasProduct/ExtrasService/CoverProduct interfaces and utility functions (getExtrasProducts, getExtrasProductBySlug, toHospitalCoverProduct, toExtrasCoverProduct) to products.ts
- Refactored ProductCard, ProductCarousel, ProductHeader, and ServicesList to use shared CoverProduct interface; updated jest.config.ts moduleNameMapper
- Created extras-cover listing and detail pages (src/app/extras-cover/page.tsx, src/app/extras-cover/[slug]/page.tsx); updated navigation to /extras-cover
- Added Select button at top of ProductCard; fixed service badge width to 80px for consistent layout across ProductCard and ServicesList
- Added data-component attributes to sub-sections in ProductCard, ProductHeader, ServicesList, and Navbar for improved element identification and testability
