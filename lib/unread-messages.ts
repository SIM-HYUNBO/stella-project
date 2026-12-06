export type ChatIdentity = { uid: string; nickname: string };
export type UnreadMessage = { from: string; fromUid?: string; readBy?: string[] };
export function existingSenderCounts(messages: UnreadMessage[], nickname: string, people: ChatIdentity[]) {
  const users = new Map(people.map(person => [person.uid, person.nickname]));
  const names = new Set(people.map(person => person.nickname));
  const result: Record<string, number> = {};
  for (const message of messages) {
    const sender = message.fromUid ? users.get(message.fromUid) : names.has(message.from) ? message.from : undefined;
    if (sender && sender !== nickname && !(Array.isArray(message.readBy) && message.readBy.includes(nickname))) result[sender] = (result[sender] || 0) + 1;
  }
  return result;
}
