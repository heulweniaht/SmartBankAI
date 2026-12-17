# SmartBank AI Frontend Design

## Direction contract

**Mode:** Operate for customer and admin workflows; Persuade for landing and authentication.

**THESIS:** SmartBank AI is a precision clearinghouse, not a generic fintech dashboard. It earns trust through legible money movement, explicit verification, and clear separation between customer and risk-operations work.

**OWN-WORLD:** Mineral-vellum daylight surfaces, a Prussian-cobalt customer rail, and a crimson-oxide admin rail. Guilloche wallet artwork, hairline rules, emerald clearing states, and tabular financial data create a distinct banking identity without decorative noise.

**STORY:** Customers can see available VND, understand the AI-check-to-ledger path, and complete wallet tasks. Investigators can review flagged transfers and their audit context.

**FIRST VIEWPORT:** A fixed desktop role rail and compact daylight topbar frame an asymmetric workspace. The customer dashboard leads with its wallet balance, quick actions, clearing corridor, and spending forecast. On narrow screens the rail becomes a drawer and dashboard columns stack.

**FORM:** Use visibly labeled fields, concise validation and result feedback, and clear disabled states. Amounts and identifiers use tabular monospace figures. Preserve the existing routes, business rules, and demo content.

**FINISH:** Keep responsive layouts, visible keyboard focus, accessible names, and reduced-motion behavior aligned with this contract. The application is a mock-data prototype; it must not imply that demo transactions move real funds.

## Visual system

### Palette

| Role | Value | Usage |
|---|---|---|
| Mineral vellum | `#f4f6f9` | App background |
| Surface | `#ffffff` | Cards, forms, tables |
| Daylight canvas wash | `#edf4fa` → `#f7f3f5` | Subtle workspace gradient |
| Ink | `#12243a` | Primary text |
| Muted | `#53677f` | Supporting text |
| Hairline | `#dbe3ee` | Borders and dividers |
| Customer rail | `#0f294a` | Customer navigation |
| Customer active | `#1d4ed8` | Customer primary action and active navigation |
| Admin rail | `#4a1525` | Admin navigation |
| Admin active | `#a51d43` | Admin primary action |
| Clearing | `#057a55` | Successful and protected states |
| Warning | `#a45b08` | Pending and caution states |
| Danger | `#b42345` | Errors and destructive actions |
| Dark canvas / surface | `#0d1725` / `#152438` | User-selected dark theme |

### Typography

- **Interface:** Be Vietnam Pro, with system sans-serif fallbacks.
- **Financial data:** JetBrains Mono, with tabular figures and system monospace fallbacks.
- Use compact metadata, clear page/section hierarchy, and readable Vietnamese labels.

### Motion

- Route changes reveal the new page left-to-right over 320ms, carrying the clearinghouse visual language without delaying task completion.
- Button presses use a brief scale and light pulse; wallet artwork, the clearing corridor, and spending chart animate once to clarify security, flow, and sequence.
- Honor `prefers-reduced-motion`: remove spatial and decorative motion while retaining clear color and inset-contrast feedback for pressed controls.

### Layout and components

- Desktop uses a 252px role-colored navigation rail and a centered workspace capped at 1280px.
- The desktop rail collapses to 72px while retaining labeled icons; on mobile it remains a drawer with an in-rail close control.
- Light is the default theme; Dark remaps canvas, surface, text, border, and status roles and persists in local storage.
- At tablet widths, dashboard and investigation columns stack; at mobile widths, navigation becomes a drawer and dense alert rows become cards.
- Use white panels with restrained borders and rounded corners, and preserve clear spacing between task groups.
- Buttons, inputs, badges, cards, and tables use shared visual conventions. Forms retain visible labels, focus rings, inline feedback, and disabled states.
- Landing, login, and registration share a contact footer with the supplied phone, address, website, and real internal routes.

## Product surfaces

1. `/` — Landing and product orientation (Persuade)
2. `/login` — Demo sign-in
3. `/register` — Local demo account creation
4. `/dashboard` — Customer balance, activity, and spending overview (Operate)
5. `/wallet` — Mock deposits and withdrawals (Operate)
6. `/transfer` — Mock transfer with risk review (Operate)
7. `/transactions` — Searchable transaction history (Operate)
8. `/transactions/:id` — Transaction, risk, and ledger details (Operate)
9. `/admin` — Admin operations overview (Operate)
10. `/admin/fraud-alerts` — Fraud investigation and review (Operate)
11. `/admin/transactions` — Transaction lookup and ledger reconciliation (Operate)
12. `/admin/users` — User account lookup and status management (Operate)
13. `/admin/wallets` — Wallet lookup and status management (Operate)
14. `/admin/audit-logs` — Administrative change history (Operate)

## Runtime constraints

- Active routes use the browser-persisted mock store; no backend is required for the demo.
- Keep mock business rules, demo credentials, routes, and existing test compatibility intact.
- Reset demo data must restore the starting dataset. Demo activity is local and is not a real financial transaction.
- Do not invent external social/contact profiles; show only supplied contact details and existing internal destinations.
