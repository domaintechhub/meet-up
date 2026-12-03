# ThirdPlace Kenya

A warm, frontend-only neighborhood meetup directory for Kenya (Nairobi, Mombasa, Kisumu, Nakuru, and Eldoret). Neighbors share open hours for pour-over coffee, spiced Kenyan chai, Karura forest walks, co-working, and Bao or chess tables in welcoming public places.

## Getting Started

Install dependencies and start the Vite development server on port `3000`:

```bash
npm install
npm run dev
```

Build for production or type-check:

```bash
npm run build
npm run lint
```

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** for bundling and asset hashing
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** for UI icons
- **Motion** for reduced-motion-aware transitions

## Folder Structure

```text
src/
├── assets/          # Bundled photography & ES image imports
├── components/      # UI views, cards, carousels, and modals
├── data/            # Seed Kenyan neighbors and open tables data
├── App.tsx          # Root application shell
├── index.css        # Theme tokens, typography, and motion rules
└── main.tsx         # Application entry point
```
