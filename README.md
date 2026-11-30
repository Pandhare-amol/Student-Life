# Student Life

**Run. Study. Survive.**

Student Life is a hand-drawn student-life survival platformer by **Mr. Amol Pandhare**. Jump through school, college, exams, and career challenges, collect coins, unlock gadgets, beat your best score, and survive increasingly difficult levels.

## Features

- Story mode with 10,000 procedural levels
- Endless mode and global-score-ready architecture
- Dash, checkpoints, combos, gadgets, achievements, and bosses
- Keyboard, touch, and responsive mobile controls
- Offline progress saving
- Progressive Web App support
- Privacy page at `/privacy.html`

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production build

```bash
npm run lint
npm run build
npm run preview
```

## Optional online services

The Supabase foundation is included in `supabase/schema.sql`. Copy `.env.example` to `.env.local` and add only the public Supabase URL and anon key. Never put a Supabase service-role key in frontend code.

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

## Privacy and security

The offline version stores progress in the browser and does not require an account. Read the [privacy policy](/privacy.html). Online scores must be validated server-side before they are used for rankings or rewards.

## Developer

**Mr. Amol Pandhare**

Student Life is an independent game project. Please open an issue for bugs, accessibility feedback, or gameplay suggestions.

## License

All rights reserved unless a separate license is provided by the developer.
