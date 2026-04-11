11-APR-2026
- Added ExtrasProduct/ExtrasService/CoverProduct interfaces, getExtrasProducts, getExtrasProductBySlug, toHospitalCoverProduct, and toExtrasCoverProduct to products.ts; all 21 unit tests passing
- Refactored ProductCard and ProductCarousel to use CoverProduct instead of Product; added moduleNameMapper to jest.config.ts to fix @/ alias resolution in require() calls; all 55 tests passing
- Fixed build error in hospital-cover/page.tsx (map through toHospitalCoverProduct); replaced inline require() in ProductCard.test.tsx with top-level ES imports
- Updated ProductCarousel to accept ariaLabel and heading as props instead of hardcoded strings; updated hospital-cover page and test suite accordingly; all 56 tests passing
