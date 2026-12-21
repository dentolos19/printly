<img alt="Printly" src="banner.png">

---

Printly is a custom merchandise printing platform. Customers create artwork, place it on 3D models of t-shirts, hoodies, and mugs, and order printed items, while community, messaging, and support features keep them connected with staff.

The TanStack Start frontend runs on Cloudflare Workers and proxies API requests to an ASP.NET Core server running in a Cloudflare Container, backed by PostgreSQL and S3-compatible storage.

## Features

- **Designer**: Create artwork on a 2D canvas with layers, colors, resizing, and auto-save.
- **Imprinter**: Place designs and text on 3D product models with detected print areas.
- **AI Generation**: Generate images and text, checked against a copyright blocklist and an AI review.
- **Store**: Browse products and variants, check out from a cart, track orders, and request refunds.
- **Community**: Publish posts with images and tags, then comment, react, bookmark, and share.
- **Messaging and Support**: Chat with staff in real time, make voice and video calls, and ask an AI chatbot.
- **Notifications**: Receive in-app notifications and an email digest of unread ones.
- **Administration**: Manage the catalog, inventory, orders, refunds, support, and moderation from a dashboard.

## Tech Stack

- [TanStack Start](https://tanstack.com/start/latest) with [React](https://react.dev) for the frontend and file-based routing.
- [shadcn/ui](https://ui.shadcn.com) and [Tailwind CSS](https://tailwindcss.com) for components and styling.
- [Fabric.js](https://fabricjs.com) and [React Three Fiber](https://r3f.docs.pmnd.rs) for the 2D designer and 3D previews.
- [ASP.NET Core](https://dotnet.microsoft.com/apps/aspnet) with [SignalR](https://dotnet.microsoft.com/apps/aspnet/signalr) for the API and real-time messaging.
- [Entity Framework Core](https://learn.microsoft.com/ef/core) and [PostgreSQL](https://www.postgresql.org) for data and migrations.
- [Cloudflare Workers](https://developers.cloudflare.com/workers) and [Containers](https://developers.cloudflare.com/containers) for hosting the app and server.
- [LiveKit](https://livekit.io) for voice and video calls.
- [OpenRouter](https://openrouter.ai) for AI generation, copyright review, and the chatbot.
- [Resend](https://resend.com) for email.
- [Bun](https://bun.sh) for frontend dependencies, linting, formatting, type checking, and tests.

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) 1.4 or newer
- [.NET SDK](https://dotnet.microsoft.com/download) 10 or newer
- [Just](https://just.systems)
- [Docker](https://www.docker.com) with Docker Compose

### Setup

1. Copy each project's `.env.template` to `.env` and fill in the keys.

   ```sh
   cp apps/app/.env.template apps/app/.env
   ```

   ```sh
   cp apps/server/src/PrintlyServer/.env.template apps/server/src/PrintlyServer/.env
   ```

2. Install dependencies, start the local PostgreSQL and S3 services, and migrate the database.

   ```sh
   just setup
   ```

3. Start the app and server, then open http://localhost:3000.

   ```sh
   just start
   ```

## Documentation

- [Cloudflare Development](docs/guides/cloudflare.md)

## License

Licensed under the [MIT License](LICENSE).
