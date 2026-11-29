import type {
  IskurChannelList,
  IskurChannelPreferences,
  IskurMessage,
  IskurMessageInput,
  IskurMessagePage,
  IskurMessageReceipts,
} from "@/interfaces/iskur-channels";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import type { MutableChannelKind } from "@/lib/iskur-channels";

const BASE = "/api/iskur";
const channel = (id: string) => `${BASE}/channels/${encodeURIComponent(id)}`;
const message = (id: string) => `${BASE}/messages/${encodeURIComponent(id)}`;

export async function getIskurChannels(programId: string | null = null) {
  return requireSuccess(
    await backendHttp.get<IskurChannelList>(`${BASE}/channels`, {
      params: programId ? { programId } : {},
    }),
  );
}

export async function getIskurMessages(
  channelId: string,
  before: string | null = null,
) {
  return requireSuccess(
    await backendHttp.get<IskurMessagePage>(`${channel(channelId)}/messages`, {
      params: before ? { before } : {},
    }),
  );
}

export async function postIskurMessage(
  channelId: string,
  input: IskurMessageInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurMessage>(
      `${channel(channelId)}/messages`,
      input,
    ),
  );
}

export async function markIskurChannelRead(channelId: string) {
  return requireSuccess(
    await backendHttp.post<null>(`${channel(channelId)}/read`),
  );
}

export async function acknowledgeIskurMessage(messageId: string) {
  return requireSuccess(
    await backendHttp.post<IskurMessage>(`${message(messageId)}/acknowledge`),
  );
}

export async function getIskurMessageReceipts(messageId: string) {
  return requireSuccess(
    await backendHttp.get<IskurMessageReceipts>(
      `${message(messageId)}/receipts`,
    ),
  );
}

export async function getIskurChannelPreferences(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurChannelPreferences>(
      `${BASE}/channel-preferences`,
      { params: { programId } },
    ),
  );
}

export async function updateIskurChannelPreferences(
  programId: string,
  mutedKinds: MutableChannelKind[],
) {
  return requireSuccess(
    await backendHttp.put<IskurChannelPreferences>(
      `${BASE}/channel-preferences`,
      { programId, mutedKinds },
    ),
  );
}
