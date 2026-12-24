import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";

import { API_URL } from "./request";

/** Prepares a connection to the hub that carries messages, calls, and notifications. The caller starts it. */
export function createHubConnection(accessToken: string) {
  return new HubConnectionBuilder()
    .withUrl(`${API_URL}/hubs/conversation`, { accessTokenFactory: () => accessToken })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Warning)
    .build();
}
