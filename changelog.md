11-APR-2026
- Added ExtrasProduct/ExtrasService/CoverProduct interfaces and utility functions (getExtrasProducts, getExtrasProductBySlug, toHospitalCoverProduct, toExtrasCoverProduct) to products.ts
- Refactored ProductCard, ProductCarousel, ProductHeader, and ServicesList to use shared CoverProduct interface; updated jest.config.ts moduleNameMapper
- Created extras-cover listing and detail pages (src/app/extras-cover/page.tsx, src/app/extras-cover/[slug]/page.tsx); updated navigation to /extras-cover
