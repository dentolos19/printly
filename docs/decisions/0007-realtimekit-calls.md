# 0007. Move Calls to Cloudflare RealtimeKit

- Status: Accepted
- Date: 2026-12-23

## Context

Voice and video calls ran on LiveKit Cloud, a provider used for nothing else, with an account and three secrets of its own. The user asked on December 23, 2026 to use Cloudflare's equivalent instead and to manage it with Alchemy.

## Decision

- **Service**: The server creates a RealtimeKit meeting for each call and a token for each participant through the Cloudflare API, in [`RealtimeKitClient.cs`](../../apps/server/src/PrintlyServer/Services/RealtimeKitClient.cs). Ending or declining a call closes its meeting, so an old token cannot rejoin it.
- **Stack**: `production` declares the `printly` RealtimeKit app and its `video_call` and `voice_call` presets in [`alchemy.run.ts`](../../alchemy.run.ts). Other stages look the app up, because Cloudflare has no API to delete an app that a stage leaves behind. The voice preset does not allow video or screen sharing.
- **Token**: The server uses `CLOUDFLARE_APP_TOKEN`, an account API token with only Realtime edit, never the deployment token.
- **App**: The RealtimeKit React UI Kit replaces the LiveKit components, loaded only when a call starts. Recordings still come from the browser's microphone and are uploaded to the server.
- **Data**: `CallLog.LiveKitRoomName` is renamed to `MeetingId`. Earlier calls keep their LiveKit room name there.

### Alternatives Considered

- **Keep LiveKit.** It works, but it is another provider, account, and set of keys for one feature.

## Consequences

- `@cloudflare/realtimekit` 2.2.0 sometimes loses one side's audio and video when two people join at the same moment. The person answering therefore joins 1.5 seconds later, in [`call-room.tsx`](../../apps/app/src/components/call-room.tsx). Retest without the delay when upgrading the package.
- Every stage's calls share one app, so test meetings appear beside production's.
- Local calls need the internet and Cloudflare credentials.

### References

- [Deployment](../guides/deployment.md#calls).
- [RealtimeKit](https://developers.cloudflare.com/realtime/realtimekit).
