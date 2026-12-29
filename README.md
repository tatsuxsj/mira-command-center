# HELM · Mira command center

Personal desktop command center with an always-present assistant, Mira. Dark cockpit shell,
one react-three-fiber world canvas, widgets as plug-ins, Home Manager with a schematic and a
Gaussian-splat photoreal mode of the house.

- [ARCHITECTURE.md](ARCHITECTURE.md) · layers, store, scene engine, assistant flow
- [DECISIONS.md](DECISIONS.md) · numbered decisions with reasons
- [CAPTURE-PLAN.md](CAPTURE-PLAN.md) · photo triage and splat pipeline
- `docs/` · motion, depth, tokens, widget contract

```bash
npm install
cp .env.example .env      # add ANTHROPIC_API_KEY for Mira's answers; everything else has defaults
npm run dev               # web http://localhost:5180 (opens in your browser) + api http://localhost:5181
npm run verify            # Playwright flow, screenshots to docs/screens, frame timing with --perf
```

Without Anthropic credentials the app still runs: intents route to widgets and Mira answers
from local templates, labelled "local" in the thread. Photoreal mode needs splats in
`public/splats/` (see docs/PIPELINE.md). Desktop only, 1280 × 760 minimum. Node 20.19+.
