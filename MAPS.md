# MAPS.md — Карта проєкта EmDash (AutoSave)

Коренева папка: `/media/user/Новий том/GeneratorSite/AutoSave/`

## Корневі файли

| Файл/папка | Призначення |
|------------|-------------|
| `astro.config.mjs` | Astro + EmDash конфіг: SQLite БД (`data.db`), сховище (`./uploads`), плагін `site-shop`, набір іконок Phosphor |
| `package.json` | Залежності та скрипти: `dev`, `dev:no-password`, `build`, `export:shop`, `preview`, `start`, `typecheck` |
| `tsconfig.json` | TypeScript конфіг |
| `.env` | `EMDASH_ENCRYPTION_KEY` |
| `.env.example` | Приклад змінного оточення |
| `.gitignore` | Ігнорувальні правила Git |
| `AGENTS.md` | Правила роботи з проєктом (команди, блоки, дизайн, обмеження) |
| `README.md` | Опис шаблону, інфраструктура, сторінки, shop, Cloudflare варіант |
| `data.db` | SQLite база даних EmDash |
| `data.db-shm`, `data.db-wal` | SQLite помічники |
| `schema.json` | Схема EmDash |
| `uploads/` | Збережені медіа-файли (локальне сховище EmDash) |
| `dist/` | Збірка / статичний експорт |
| `seed/seed.json` | Схема + демо-контент (колекції, блоки, меню, сторінки) |
| `LICENSE` | Ліцензія |
| `em-admin/` | Копія адмінки EmDash |
| `оиоло/` | Невідома папка (перевірити окремо) |
| `node_modules/` | Залежності npm |
| `package-lock.json` | Блокування версій залежностей |
| `pnpm-workspace.yaml` | pnpm робочий простір |
| `emdash-env.d.ts` | Згенеровані типи колекцій EmDash (авторегенерація) |
| `.agents/skills/` | Навички агента |
| `.claude/`, `.cursor/`, `.vscode/`, `.mcp.json` | Конфіги IDE / MCP |

## scripts/

| Файл | Призначення |
|------|-------------|
| `patch-emdash-admin.mjs` | postinstall патч адмінки EmDash |
| `export-static.mjs` | Статичний експорт магазину (`npm run export:shop`) |

## src/

### live.config.ts
EmDash завантажувач контенту (`emdashLoader`). Не модифікувати.

### layouts/
| Файл | Призначення |
|------|-------------|
| `Base.astro` | Базовий макет сайту: header (логотип, навігація, адмін, кошик, меню), footer (бренд, колонки, перемикач теми, словояцик), стилі, скрипти кошика та теми |

### pages/
| Файл | Маршрут | Призначення |
|------|---------|-------------|
| `index.astro` | `/` | Головна сторінка (рендерить запис `home`) |
| `home.astro` | `/home` | Редирект на `/` |
| `[slug].astro` | `/{slug}` | Будь-яка сторінка з блоками (створена в адміні) |
| `cart.astro` | `/cart` | Кошик |
| `404.astro` | fallback | Сторінка не знайдено |
| `llms.txt.ts` | `/llms.txt` | Файл для AI-пошукових систем |
| `shop/[slug].astro` | `/shop/[slug]` | Сторінка товару |
| `shop/category/[slug].astro` | `/shop/category/[slug]` | Сторінка категорії товару |

### components/
| Файл | Призначення |
|------|-------------|
| `PageView.astro` | Відображення сторінки з блоками |
| `MarketingBlocks.astro` | Мапінг типів блоків (`PageContentBlock`) на компоненти блоків через `defineBlockComponents()` |
| `ShopCart.astro` | Кошик (форма замовлення з email) |
| `ShopProductDetail.astro` | Сторінка деталей товару |

### components/blocks/
| Файл | Блок | Призначення |
|------|------|-------------|
| `Hero.astro` | `marketing_hero` | Герой-блок: заголовок, підзаголовок, CTA, зображення, oznaka |
| `Features.astro` | `marketing_features` | Сітка можливостей (іконки, заголовок, опис) |
| `Testimonials.astro` | `marketing_testimonials` | Відгуки з аватарами |
| `Pricing.astro` | `marketing_pricing` | Тарифні плани |
| `FAQ.astro` | `marketing_faq` | Акordeон питань-відповідей |
| `Logos.astro` | `marketing_logos` | Сітка логотипів (марафон) |
| `Split.astro` | `marketing_split` | Текст + зображення (спліт-блок) |
| `Stats.astro` | `marketing_stats` | Статистичні показники |
| `CTA.astro` | `marketing_cta` | Закриваючий доє (call to action) |
| `Contact.astro` | `marketing_contact` | Контактні опції (email, телефон тощо) |
| `Text.astro` | `marketing_text` | Довгий текст (Portable Text) |
| `Code.astro` | `marketing_code` | HTML/CSS/JS у sandbox iframe |
| `ShopProducts.astro` | Shop | Сітка товарів |
| `ShopProductDetail.astro` | Shop | Картка товару |
| `ShopFeatured.astro` | Shop | Обрані товари |
| `ShopCategories.astro` | Shop | Категорії товарів |
| `ShopBenefits.astro` | Shop | Переваги магазину |
| `ShopPromo.astro` | Shop | Промо-блок магазину |
| `ProductCard.astro` | Shop | Картoche товару |
| `index.ts` | — | Експорт усіх компонентів блоків |

### plugins/
| Файл | Призначення |
|------|-------------|
| `shop.ts` | Плагін сайту-магазину: замовлення, валідація email, інтеграція з CRM API |

### styles/
| Файл | Призначення |
|------|-------------|
| `tokens.css` | Дизайн-токени (кольори, шрифти, радіуси, тінь) — **не редагувати** |
| `theme.css` | Перевизначення токенів — **туди вносити зміни дизайну** |

### utils/
| Файл | Призначення |
|------|-------------|
| `site.ts` | `resolvePublicSiteUrl`, `resolveSiteIdentity` |
| `page.ts` | Допоміжні функції сторінок |
| `shop.ts` | Утиліти магазину |
| `shop-cart.ts` | Робота з кошиком (додавання, читання, підписка) |
| `text.ts` | Текстові утиліти (наприклад, `getInitials`) |

## Маршрути сайту

| Шлях | Джерело |
|------|---------|
| `/` | `src/pages/index.astro` (запис `home`) |
| `/{slug}` | `src/pages/[slug].astro` (будь-яка сторінка з блоками) |
| `/cart` | `src/pages/cart.astro` |
| `/shop/[slug]` | `src/pages/shop/[slug].astro` |
| `/shop/category/[slug]` | `src/pages/shop/category/[slug].astro` |
| `/llms.txt` | `src/pages/llms.txt.ts` |
| `/_emdash/admin` | Адмінка EmDash (не частина вихідного коду сайту) |

## Скрипти package.json

| Команда | Дія |
|---------|-----|
| `npm run dev` | Astro dev сервер на `127.0.0.1:4321` (без пароля) |
| `npm run dev:no-password` | Те саме, що `dev` |
| `npm run build` | Astro build (статичний експорт) |
| `npm run export:shop` | Статичний експорт магазину в `dist/shop-export` |
| `npm run preview` | Попередній перегляд збірки |
| `npm run start` | Запуск сервера з `dist/server/entry.mjs` |
| `npm run typecheck` | `astro check` — перевірка типів |

## Ключові правила (AGENTS.md)

- Усі сторінки server-rendered (`output: "server"`). Немає `getStaticPaths()` для контенту CMS.
- Поля зображень — об'єкти `{ src, alt }`, не рядки. Рендерити через `<Image>` з `"emdash/ui"`.
- `entry.id` — slug (для URL); `entry.data.id` — ULID (для API).
- Токени дизайну в `src/styles/theme.css`, не в `tokens.css`.
- Дизайн: немає ліній між секціями, немає бордерних сіток, акцентний колір лише на крапку омови відгуку.
- Чотири меню: `primary`, `footer_product`, `footer_company`, `footer_support`.
