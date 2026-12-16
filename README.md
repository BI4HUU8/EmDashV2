   npm run dev   
   npm run build   

   npm run export:shop    


## Getting Started
## Локальна розробка

Запустіть сайт і адмінку локально:

```text
http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin
```

Dev bypass працює лише в режимі розробки. Зібраний статичний сайт не містить локальну адмінку.

Сервер слухає лише `127.0.0.1` і не доступний з локальної мережі. Для входу в адмінку без passkey під час розробки відкрийте:
Open http://localhost:4321/_emdash/admin and complete the setup wizard. EmDash runs database migrations and applies the marketing seed during setup. The site is available at http://localhost:4321.

## Стилі сайту з адмінки

**Admin → Тема сайту** — сторінка з палітрою: вибір кольору (градієнт, відтінок, HEX, піпетка, готові відтінки), 9 готових палітр, попередній перегляд світлої й темної теми з перевіркою контрасту, вибір шапки й підвалу. Стартові значення сторінка читає з `src/styles/tokens.css` і `src/styles/theme.css`, тож завжди показує поточні стилі сайту. Код сторінки — `src/plugins/theme-admin/`.

Це єдине місце налаштування теми: плагін `site-theme` прихований зі списку Plugins, а його автоматична форма налаштувань (`/_emdash/admin/plugins-manager/site-theme/settings`) показує цю ж сторінку (`scripts/patch-emdash-admin.mjs`). На сторінці є:

- кольори (фон, картки, текст, кнопки, акцент, темні панелі) — окремо для світлої і темної теми;
- шрифти: системні набори, власний `font-family` або посилання на Google Fonts / Bunny Fonts;
- розмір тексту, насиченість заголовків, заокруглення кутів, відстань між блоками, ширина контенту, світіння панелей;
- поле «Додатковий CSS» для довільних правил.

Порожнє поле залишає значення з `src/styles/theme.css`. Перемикач «Застосовувати ці налаштування» тимчасово вимикає всі зміни. Під час `npm run dev` зміни видно після оновлення сторінки; статичний експорт треба перезібрати.

### Шапка і підвал

У тих самих налаштуваннях **Вигляд шапки** має 4 варіанти: скляна капсула, суцільна смуга, мінімальний (смуга на всю ширину з фоном 50% прозорості та розмиттям), темна капсула. **Вигляд підвалу** має 3: колонки з великим логотипом, простий по центру, темна панель. Розмітка, меню і перемикач теми спільні, варіанти відрізняються лише класами в `src/styles/layout-variants.css`.

На сторінці **Тема сайту** кожен варіант показано окремим превю на всю ширину: з вашими назвою, логотипом, меню, соцмережами й налаштуваннями сторінки «Footer», у поточних кольорах і шрифтах. Над превю можна перемкнути світлу/темну тему та «Комп'ютер/Телефон». Код превю — `src/plugins/theme-admin/LayoutSection.tsx`; він повторює стилі `Base.astro` і `layout-variants.css`, тож змінюйте їх разом.

**Міні-надменю** — тонка смуга над шапкою, що прокручується разом зі сторінкою: текст (графік роботи чи оголошення), телефон (посилання `tel:`), пошта, адреса, до 8 посилань (`Назва | /адреса` по одному на рядок) та іконки соцмереж із Налаштувань. Вигляд: світла смуга, темна, кольору кнопок або без фону. На телефоні лишаються текст, телефон та іконки, а на екранах до 420px текст ховається, якщо є телефон. Після оновлення коду з новими полями перезапустіть `npm run dev`: список полів плагіна сервер читає під час запуску.

### Додаткові блоки

**Add block → Marketing** містить 10 нових блоків: Steps (кроки), Team (команда), Gallery (галерея), Bento grid, Timeline (історія або roadmap), Comparison (порівняння), Quote (цитата), Card grid (картки з посиланнями), Banner (оголошення) і Video (YouTube або Vimeo). Вони використовують ті самі токени й класи, що й решта сайту (`.card`, `.sheet`, `.media`, `.section-headline`), тож налаштування Site theme діють і на них. Компоненти лежать у `src/components/blocks/`, спільний заголовок секції — у `src/components/SectionHeader.astro`.

Щоб додати блоки в наявну базу без зміни контенту:

```bash
npx emdash seed seed/migrations/marketing-extra.json --no-content --on-conflict update
```

Схема полів — `src/plugins/theme-settings.mjs`, перетворення на CSS-змінні з перевіркою значень — `src/utils/theme.ts`.

## Customizing the design

Put site-wide visual overrides in [`src/styles/theme.css`](./src/styles/theme.css). 
It is the place to adjust:

- Heading alignment (`h1`, `h2`) and the spacing under card headings such as `.shop-category__title` and `.product-card__title`.
- Link decoration (`body a`) and other global colors, typography, and spacing tokens.

The shared header, footer, and footer copy (including “Powered by EmDash”) are in [`src/layouts/Base.astro`](./src/layouts/Base.astro). Page block markup and component-specific styles are in [`src/components/blocks/`](./src/components/blocks/) and reusable site components are in [`src/components/`](./src/components/). Keep visual overrides in `theme.css` rather than editing `tokens.css` or the shared layout styles.

# EmDash Marketing Template

A conversion-focused landing page template built with [EmDash](https://github.com/emdash-cms/emdash). Runs on any Node.js server with SQLite and local file storage. Modular content blocks let you assemble pages from reusable sections without touching code.

![Marketing template homepage](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-light-desktop.jpg)



## What's Included

- Hero section with CTAs
- Feature grid
- Testimonials
- Pricing cards
- FAQ accordion
- Contact page with direct email links
- SEO metadata and JSON-LD
- EmDash-generated `/robots.txt` and `/llms.txt` for search engines and AI search
- Product structured data, 84 × 40 WebP logo and favicon preloads, 400 × 300 category photos, 440 × 440 product thumbnails, and 1000 × 1000 product photos
- Dark/light mode
- EmDash product catalog with product and category pages
- Product grid, category, featured product, shop benefits, and promotion blocks
- Cart and order requests stored in the EmDash admin

## Pages

| Page | Route |
|---|---|
| Homepage | `/` |
| Contact | `/contact` |
| Cart | `/cart` |
| 404 | fallback |

## Screenshots

| | Desktop | Mobile |
|---|---|---|
| Light | ![homepage light desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-light-desktop.jpg) | ![homepage light mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-light-mobile.jpg) |
| Dark | ![homepage dark desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-dark-desktop.jpg) | ![homepage dark mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-dark-mobile.jpg) |

## Infrastructure

- **Runtime:** Node.js
- **Database:** SQLite (local file)
- **Storage:** Local filesystem
- **Framework:** Astro static export


## Shop

Create products and product categories in **Content → Products** and **Content → Product categories**. Product prices are stored in UAH. Assign each product using the **Product category** reference picker to make it appear on that category page. Add shop sections to any page using **Add block → Shop**.

Products can optionally have a **CRM product ID**. When set, checkout includes it as `id` on that product's item in the CRM order request.

The cart sends checkout requests to the configured order API. Payment, notifications, and order handling are provided by that external service.

Configure the checkout endpoint in **Admin → Plugins → Site shop → Settings → Order API URL**. It defaults to `https://crm-public.be4huu.workers.dev/api/public/order`. Because this site exports static pages, changing the setting requires rebuilding and redeploying the site.

### Store-only static export

Run `npm run export:shop` to create `dist/shop-export` with the site homepage at `/`, plus the shop, product and category pages and cart. Configured navigation and footer menu links are preserved. The export includes only assets referenced by those pages and omits the EmDash admin bundle. Product images are copied from local storage; order submission still uses the configured order API. The command removes the full Astro build output afterward, leaving only the deployable shop export in `dist`.

The export also generates `robots.txt` and a sitemap from canonical URLs, excluding pages marked `noindex`. Set the public site URL in **Settings → General** and switch the site from staging before release; without a public URL, the sitemap is omitted rather than publishing localhost URLs. EmDash's custom `robots.txt` setting applies to runtime deployments, while the static export uses its generated default rules.

The static export creates optimized WebP derivatives for the logo and shop photos at their configured display sizes; original media-library files are left untouched.

Products select their category through the **Product category** reference field. It lists published entries from **Product categories**; category pages and category-filtered product blocks use that same relationship.

## Want Cloudflare Instead?

See the [Cloudflare variant](../marketing-cloudflare) for a version that deploys to Cloudflare Workers with D1 and R2.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/emdash-cms/templates/tree/main/marketing-cloudflare)

## See Also

- [All templates](../)
- [EmDash documentation](https://docs.emdashcms.com/)
                                                                   й  