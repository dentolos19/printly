# Design System

Printly uses a clean, neutral storefront look that lets product imagery and customer designs carry the color.

## Framework

- The UI uses React 19 with TanStack Router file routes in [`apps/app/src/routes`](apps/app/src/routes).
- Components come from shadcn/ui in the `radix-vega` style on Radix UI primitives, configured in [`apps/app/components.json`](apps/app/components.json). Generated primitives live in [`apps/app/src/components/ui`](apps/app/src/components/ui).
- Icons come from Lucide.
- The designer canvas uses Fabric.js, and the imprinter and product previews use React Three Fiber and Drei with the GLB models in [`apps/app/public/models`](apps/app/public/models).
- Charts use Recharts through the shadcn/ui chart wrapper, and toasts use Sonner.
- Calls use the RealtimeKit React UI Kit, themed to match in [`call-room.tsx`](apps/app/src/components/call-room.tsx).

## Styling

- Styling uses Tailwind CSS 4 with tokens defined in [`apps/app/src/styles.css`](apps/app/src/styles.css). Do not add a Tailwind config file.
- Use the semantic color utilities (`bg-background`, `text-muted-foreground`, `border-border`) instead of raw palette colors.
- Theme switching uses `next-themes` with the `class` attribute and follows the system theme by default. The `dark` variant targets `.dark` descendants, and every page must render correctly in both themes.

## Tokens

- **Colors**: The neutral shadcn/ui palette in OKLCH, with light values on `:root` and dark values on `.dark`. Tokens cover background, foreground, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, five chart colors, and sidebar colors.
- **Radius**: `--radius` is `0.625rem` on `:root` and `0.375rem` on `.dark`. The `sm` to `4xl` radius scale is derived from it by fixed offsets.
- **Fonts**: Inter Variable is the sans and heading font. Geist Variable is imported but not referenced by a token. `--font-mono` names Fira Mono and `--font-serif` names Source Serif 4, but neither is bundled.
- **Shadows and Tracking**: Shadow tokens from `2xs` to `2xl` use a black shadow color with a `1px` vertical offset, and tracking tokens derive from `--tracking-normal`.

## Layout

- The public home page stacks a header, hero, products, features, bulk order, and contact sections with a footer.
- Customer pages under `(platform)` and admin pages under `admin` use a collapsible icon sidebar with a full-height `SidebarInset` and a `h-14` header bar.
- The designer and imprinter under `(tools)` are full-screen editors with a toolbar header, left and right panels, and a central canvas or 3D scene.
- Pages that require sign-in or the `Admin` role render `AccessDenied` when access is missing.
- Every page ends with a slim notice that the app is a concept, not for use in real situations. [`apps/app/src/components/concept-notice.tsx`](apps/app/src/components/concept-notice.tsx) stays fixed at the bottom of the screen, so anything pinned there or sized to the screen subtracts `--concept-notice-height`.

## Component Rules

- Prefer existing primitives in `apps/app/src/components/ui` before adding new ones, and add new primitives with the shadcn CLI.
- Use `rounded-md` or `rounded-lg` for controls and cards, and `rounded-full` for avatars, badges, and icon buttons.
- Reuse the shared chat components in [`apps/app/src/components/chat`](apps/app/src/components/chat) for customer and staff conversations.
