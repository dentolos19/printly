# Design System

Printly looks bright and friendly. Its colors come from the logo: a marigold shirt with sky-blue trim, on white, with ink-blue text.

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
- Theme switching uses `next-themes` with the `class` attribute. Printly is light until someone picks Dark or System in the account menu. The `dark` variant targets `.dark` descendants, and every page must render correctly in both themes.

## Tokens

- **Colors**: OKLCH values, with light ones on `:root` and dark ones on `.dark`. The dark theme is a mid navy, never near-black.
  - `primary` is marigold with ink text. Use it to fill buttons, badges, and one bold panel. It is too light for text or thin lines on white.
  - `link` is the blue for text links and accent icons, and `ring` is the sky blue for focus, selection, drop targets, and loading spinners.
  - `secondary`, `muted`, `accent`, and `sidebar` are pale sky tints. The home page's hero and the concept notice use `secondary`.
  - Text tokens keep a 4.5:1 contrast on every surface token, and `ring` keeps 3:1. Check both themes after changing a value.
- **Radius**: `--radius` is `0.625rem` on `:root` and `0.375rem` on `.dark`. The `sm` to `4xl` radius scale is derived from it by fixed offsets.
- **Fonts**: Inter Variable is the sans and heading font. Geist Variable is imported but not referenced by a token. `--font-mono` uses the device's own monospace font. `--font-serif` names Source Serif 4, which is not bundled.
- **Shadows and Tracking**: Shadow tokens from `2xs` to `2xl` use a black shadow color with a `1px` vertical offset, and tracking tokens derive from `--tracking-normal`.

## Layout

- The public home page stacks a header, hero, features, products, bulk order, and contact sections with a footer. The header is [`SiteHeader`](apps/app/src/components/site-header.tsx), which the cart shares.
- Customer pages under `(platform)` and admin pages under `admin` use [`AppShell`](apps/app/src/components/app-shell.tsx): a collapsible icon sidebar with a full-height `SidebarInset` and a `h-14` header bar. Their content sits in [`Page`](apps/app/src/components/page.tsx), which owns the width and spacing, and starts with a `PageHeader`.
- The designer and imprinter under `(tools)` are full-screen editors with a toolbar header, left and right panels, and a central canvas or 3D scene. The panels are [`ToolPanel`](apps/app/src/routes/%28tools%29/-shared/components/tool-panel.tsx), which can be resized on wide screens and covers only the lower half on phones, so the artwork stays in view.
- Pages that require sign-in or the `Admin` role render `AccessDenied` when access is missing.
- Every page ends with a slim notice that the app is a concept, not for use in real situations. [`apps/app/src/components/concept-notice.tsx`](apps/app/src/components/concept-notice.tsx) stays fixed at the bottom of the screen, so anything pinned there or sized to the screen subtracts `--concept-notice-height`.

- Every page works from 320px wide without scrolling sideways. Use the `max-[22rem]` variant for the few things that only fit on wider phones.
- Touch devices get controls at least `2.75rem` tall through the `pointer: coarse` rules in `styles.css`. Do not set a smaller height for them in a component.
- Animations and transitions end at once when the visitor prefers reduced motion.

## Component Rules

- Prefer existing primitives in `apps/app/src/components/ui` before adding new ones, and add new primitives with the shadcn CLI.
- Use `rounded-md` or `rounded-lg` for controls and cards, and `rounded-full` for avatars, badges, and icon buttons.
- Reuse the shared chat components in [`apps/app/src/components/chat`](apps/app/src/components/chat) for customer and staff conversations.
- Show a group of numbers with [`StatGroup`](apps/app/src/components/stat-card.tsx), one bordered strip instead of a card per number.
- Show product photos through [`ProductImage`](apps/app/src/components/product-image.tsx), and saved designs and imprints through [`LibraryCard`](apps/app/src/components/library-card.tsx).
- Show an order's lines, totals, and progress with [`OrderItemRow`](apps/app/src/components/order-item-row.tsx), [`OrderSummary`](apps/app/src/components/order-summary.tsx), and [`OrderProgressTracker`](apps/app/src/components/order-progress-tracker.tsx) for customers and staff alike.
- Put admin tables in the panel from [`data-table.tsx`](apps/app/src/components/data-table.tsx), page through lists with [`Pagination`](apps/app/src/components/pagination.tsx), and show stock levels with [`StockBadge`](apps/app/src/components/stock-badge.tsx).
- Report a post, comment, or member with [`ReportDialog`](apps/app/src/routes/%28platform%29/community/-components/report-dialog.tsx), and show comments and replies with [`CommentItem`](apps/app/src/routes/%28platform%29/community/-components/comment-item.tsx).
- Show a product color as a swatch beside its name with [`getSwatch`](apps/app/src/lib/color.ts), never as a swatch alone.
- Use `Empty` for a list without items, and [`StatusPage`](apps/app/src/components/status-page.tsx) when a whole page has only one message, such as an error or a finished checkout.
- Ask before an action that cannot be undone with [`ConfirmDialog`](apps/app/src/components/confirm-dialog.tsx).
- Render message text through [`MessageContent`](apps/app/src/components/chat/message-content.tsx), which never loads images from other sites.
