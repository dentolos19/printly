# 0009. Keep the Session in Cookies

- Status: Accepted
- Date: 2026-12-25

## Context

The app kept the access and refresh tokens in local storage, so any script on a page could read them and use the account elsewhere for up to 30 days. Google sign-in also passed both tokens through the address of a page.

## Decision

The server sets both tokens as `HttpOnly`, `SameSite=Strict` cookies that only `/api` receives ([`SessionCookies.cs`](../../apps/server/src/PrintlyServer/Services/SessionCookies.cs)). A third cookie, `printly.session`, tells the app who is signed in and when to renew the session. It grants nothing, so scripts may read it. Live connections use the same cookies instead of a token in their address.

The browser now sends the session by itself, and sibling subdomains count as the same site. The server therefore rejects changes and live connections from another origin ([`SameOriginMiddleware.cs`](../../apps/server/src/PrintlyServer/Middlewares/SameOriginMiddleware.cs)).

Names in cookies and browser storage follow `printly.<camelCaseName>`, so they say which app they belong to.

Logdog translates its cookies in the Worker in front of its server. Printly has none, so the server sets them itself.

## Consequences

- Everyone signs in again once.
- Signing out needs the server, since only it can remove the tokens.
- All tabs share one session. A tab shows the latest one when it gets focus.
- Clients other than browsers can still send the access token in the `Authorization` header, but have to read it from the `Set-Cookie` header.
