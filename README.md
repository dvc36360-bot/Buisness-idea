# WorldBiz

WorldBiz is a mobile-friendly business simulation PWA. GitHub Pages serves the frontend and Supabase stores player accounts, business progress and shared world features.

## Current playable foundation
- Username/password account flow and saved player progress.
- Create a custom business idea, name, type, description, country and enabled functions.
- Per-business levels, XP, cash, stock, customers, employees, reputation and stress.
- Business actions: buy stock, make a sale, advertise, hire and upgrade.
- World marketplace: publish product/service listings and request items from other players.
- Global meeting board: host meetings, join other players and use live text chat.
- Website Studio: create a headline, business introduction, services and contact details; save drafts and publish a page in the WorldBiz website directory.
- Business Academy: learning notes on cash flow, marketing, stock, negotiation, international trade and websites.
- PWA manifest and service worker.

## Hosting architecture
- GitHub Pages: frontend only.
- Supabase: Auth, PostgreSQL, Row Level Security and Realtime.
- A separate always-on multiplayer server is still required for advanced game simulation, presence, larger real-time worlds and future voice/video meeting integration. GitHub Pages cannot run a persistent Node.js server.

## Important limitations
- Marketplace orders are simulated requests, not real-money payments or completed fulfilment. Stock reservation and settlement still need a server-side transaction.
- Meetings currently provide a shared live text chat, not voice/video calling.
- Website Studio publishes an in-game business page in the WorldBiz directory; it does not yet create a separate public internet website/domain.
- The game economy and business actions are an early prototype and still need balancing, server-side validation and broader testing.
- Supabase Auth currently uses a hidden synthetic email address for username/password login because the built-in password flow requires an email or phone identifier. The app does not ask the player to enter an email. Account recovery needs a safe dedicated design before launch.

## Security
- Only the Supabase publishable key is used in the browser.
- Player business rows are protected by Row Level Security.
- Meetings, meeting messages, marketplace listings, orders and published website pages have separate RLS policies.
- Never put a Supabase service-role or secret key in frontend code.

## Setup
1. Enable GitHub Pages for the main branch and repository root.
2. Set Supabase Auth site URL and allowed redirect URL to https://dvc36360-bot.github.io/Buisness-idea/.
3. Confirm the email-confirmation setting matches the app's automatic-login flow.
4. Verify new account creation and login before inviting other players.
