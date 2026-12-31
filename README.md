# WorldBiz

WorldBiz is a mobile-friendly Progressive Web App hosted on GitHub Pages, with Supabase handling player accounts and saved business progress.

## Current foundation
- Install App or Continue in Browser entry screen.
- Email/password registration and sign-in (no Google OAuth).
- Account required before the player dashboard is accessible.
- Each player can only read and change their own business records (Supabase RLS).
- Business name, type, level, XP, cash, stock, customers, employees, reputation and stress are stored in Supabase.
- PWA manifest and service worker for installation and shell caching.

## Hosting
GitHub Pages serves the frontend. Supabase provides Auth and PostgreSQL. The browser uses only the Supabase publishable key; never put a service-role key in frontend code.

## Important setup
1. In Supabase Authentication settings, enable email/password and set the site URL to `https://dvc36360-bot.github.io/Buisness-idea/`.
2. Add that same URL to the allowed redirect URLs.
3. Email confirmation is supported; users must confirm their email if confirmation is enabled.
4. GitHub Pages must be enabled for the `main` branch and repository root.

## Development status
This is the account and progress foundation. The full multiplayer business simulation, trading, meetings and world economy still need to be connected to this saved player data.
