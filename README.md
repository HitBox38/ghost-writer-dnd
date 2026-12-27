# Ghost Writer

Ghost Writer helps D&D players write combat quips and catchphrases in character. Bring your own API key or opt into the AI Wallet beta for text-only generation.

## Features

### ✨ Character Profile Management

- Create, edit, and delete character profiles
- Store character details: name, class, race, level, backstory, appearance, world setting
- Upload character sheets (PDF, max 5MB, stored as base64)
- Quick profile switching with dropdown selector

### 🤖 AI Generation System

- **Two generation modes:**
  - **Combat Quips**: Generate insulting combat quips for spell usage (like Vicious Mockery)
  - **Catchphrases**: Generate signature character phrases
- Optional context input for each generation
- Generates 1-25 results per request
- Regenerate button for new variations

### ❤️ Favorites System

- Save generated text as favorites per character
- Filter favorites by type (combat quips or catchphrases)
- Copy to clipboard functionality
- Remove from favorites option

### ⚙️ Settings & API Key Management

- Support for multiple AI providers:
  - OpenAI
  - Anthropic
  - Google AI
  - OpenRouter (access to 100+ models via a single API key)
  - xAI
  - Groq
  - Mistral
  - DeepSeek
  - Cohere
  - Cerebras
- Provider keys stored locally and sent through the app server for model discovery, generation and connection tests
- Live model selection with search for each provider
- Model choices are limited to text output; attaching a PDF character sheet narrows them to models compatible with inline PDFs
- Temperature slider (0-1) for creativity control
- Test connection functionality

### 🎨 Appearance

- Light, dark, and system theme support
- Responsive design (mobile-friendly)
- Modern UI with shadcn/ui components

### 📦 Data Management

- Export all data as JSON (characters + favorites + settings, API key excluded)
- Import JSON to restore data
- Clear all data option with confirmation

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript (strict mode)
- **AI**: Vercel AI SDK v7 (OpenAI, Anthropic, Google, OpenRouter, xAI, Groq, Mistral, DeepSeek, Cohere, Cerebras)
- **UI**: shadcn/ui components + Tailwind CSS v4
- **State Management**: Zustand
- **Storage**: localStorage with JSON export/import
- **Icons**: Lucide React

## Getting Started

### Prerequisites

- Node.js 22.18+ (Node.js 24 LTS recommended)
- pnpm 10.34.5 (pinned in package.json)

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd ghost-writer-dnd
```

2. Install dependencies:

```bash
pnpm install
```

3. Run the development server:

```bash
pnpm dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

## Usage

### AI Wallet beta

In **Settings → AI connections** or the workspace's **AI settings**, select **Connect with AI Wallet**. Approve this site in [AI Wallet](https://tensorpass.app/wallet) and choose an account there. The account's terms, usage limits and charges apply. If you install the extension, reload Ghost Writer and connect again.

The tab remembers your choice across reloads. The wallet controls model selection, including automatic routing. **Use an API key** switches back to your saved provider. **Disconnect** removes this site's wallet access. Characters with PDF sheets require the API-key flow.

The browser loads [TensorPass AI Connect](https://github.com/tensorpass/aiconnect) on opt-in. It sends the character's text and scene prompt through the wallet session. There is no site key, free-answer gateway or web sign-in in this integration. Set `NEXT_PUBLIC_AI_WALLET_BETA=false` at build time and redeploy to disable the beta.

AI Connect © 2026 TensorPass. [License and notice](public/licenses/aiconnect.txt)

### First-Time Setup with an API key

1. **Configure API Key**:
   - Click the Settings icon in the top-right corner
   - Select your preferred AI provider (OpenAI, Anthropic, Google, or OpenRouter)
   - Enter your API key
   - Optionally test the connection
   - Save the key and select the provider you want to use

2. **Create a Character**:
   - Click "Create First Character" or use the profile selector
   - Fill in character details (name, race, class, level)
   - Add backstory, appearance, and world setting for better AI context
   - Optionally upload a character sheet PDF
   - Save the character

### Generating Flavor Text

1. **Navigate to Generate**: Click "Generate" in the navigation bar or visit `/generate`
2. **Select Character**: Choose your character from the profile dropdown
3. **Configure Generation** (left panel):
   - Choose generation type (Combat Quips or Catchphrases)
   - With an API key, select your provider and model and adjust creativity
   - Set number of results (1-25)
   - Add optional context
4. **Generate**: Click the Generate button or press Ctrl+Enter
5. **Review Results** (right panel): See all generated results in a scrollable list
6. **Save Favorites**: Click the heart icon on any result to save it

### Managing Favorites

1. **Navigate to Favorites**: Click "Favorites" in the navigation bar or visit `/favorites`
2. Filter by type (All, Quips, or Catchphrases)
3. Copy any favorite to clipboard
4. Remove favorites you no longer need

### Data Backup

- **Export**: Settings → Data tab → Download Backup JSON
- **Import**: Settings → Data tab → Import file
- **Clear All**: Settings → Data tab → Clear All Data (with confirmation)

## Keyboard Shortcuts

- `Ctrl+Enter`: Generate flavor text (when in context input)

## Privacy & Security

- Character profiles, saved lines and settings live in this browser. Exports exclude API keys and wallet access.
- In API-key mode, Ghost Writer's server receives the selected key to contact your provider. Generation also sends your character, including any attached PDF, to the server.
- In wallet mode, the wallet holds the credentials. The selected account receives the prompt through the wallet. Ghost Writer's generation server action is skipped.
- The app includes Vercel Analytics.

## Project Structure

```
/workspace
├── app/
│   ├── layout.tsx          # Root layout with Toaster
│   ├── page.tsx            # Main application page
│   └── globals.css         # Global styles with theme variables
├── components/
│   ├── ui/                 # shadcn/ui components
│   ├── character-editor/   # Form sections, draft state, leave protection, tests
│   ├── pdf-viewer/         # Preview dialog and tests
│   ├── pdf-document/       # PDF rendering, toolbar, page/zoom state
│   ├── settings/           # Connections, appearance, backups
│   ├── profile-selector/   # Character selection
│   └── providers/          # Client-side initialization
├── stores/
│   ├── character-store/   # Operations, types, and tests
│   ├── settings-store/    # Preferences, defaults, and tests
│   ├── character-draft-store/
│   └── workspace-store/
├── lib/
│   ├── ai-generator/      # Provider API, prompts, result parsing, and tests
│   ├── model-catalog/     # Catalog API, capability helpers, types, and tests
│   ├── storage.ts          # localStorage utilities
│   ├── types.ts            # TypeScript interfaces
│   └── utils.ts            # Utility functions
└── package.json
```

Each component has a folder with `index.tsx` as its public entry. Add `components/`
for view sections, `hooks/` for state and effects, `__tests__/` for colocated tests,
`helpers.ts` for transformations, `api.ts` for external requests, `types.ts` for
shared contracts, and `constants.ts` for defaults. Create supporting files when
they have a responsibility; small components can consist of just `index.tsx`.
Route files retain Next.js names such as `page.tsx` and `layout.tsx`.

Keep component files at 100 lines or fewer and use arrow functions. Compose
sections around a shared state object rather than duplicating state or passing
long lists of individual fields. Standalone hooks, domain utilities, and tests
can be longer when keeping related behavior together makes them easier to read.
`pnpm check:architecture` checks the component limit and function style;
`pnpm lint` includes this check.

## Development

### Build

```bash
pnpm build
```

### Lint

```bash
pnpm lint
```

### Type Check

```bash
pnpm tsc --noEmit
```

## Acceptance Criteria

- ✅ Can create and manage multiple character profiles
- ✅ Can generate Vicious Mockery and catchphrases with AI
- ✅ Generated text reflects character context accurately
- ✅ Can favorite and unfavorite generated text
- ✅ Can export data as JSON and import it back
- ✅ API key works with OpenAI, Anthropic, Google AI, and OpenRouter
- ✅ All data persists on page reload
- ✅ Mobile responsive with good UX
- ✅ Proper error handling for API failures
- ✅ Dark/light mode support
- ✅ PDF character sheet upload (max 5MB)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Development checks

- `pnpm lint` runs Oxlint with the migrated Next.js, React, accessibility, and TypeScript rules, plus type-aware promise checks through `oxlint-tsgolint`.
- `pnpm lint:fix` applies safe lint fixes.
- `pnpm format` formats the repository with Oxfmt; `pnpm format:check` verifies formatting in CI.
- `pnpm typecheck` generates Next.js route types and runs TypeScript 7.
- `pnpm test:coverage`, `pnpm test:e2e`, and `pnpm build` verify unit coverage, browser flows, and the production build.

The Vitest pipeline uses Vite 8's Oxc/Rolldown toolchain. Next.js uses Turbopack and the stable React Compiler. Generated output and local agent configuration are excluded from linting and formatting.

Oxlint migration preserves 79 supported rules from the former ESLint configuration. Seven rules were omitted by the official migration tool because they are unsupported or experimental, including React's legacy JSX usage checks and Next.js's relative `location.assign` check. TypeScript and the production build remain separate checks.
