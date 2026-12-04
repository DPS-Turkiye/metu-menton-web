import "server-only";

import { PEER_TOPIC_CATEGORIES } from "@/interfaces/peer-mentoring";
import { PROFILE_COMPLETION_CATEGORIES } from "@/lib/client/fixtures/student-profile-completion";
import en from "@/messages/en.json";
import tr from "@/messages/tr.json";
import type { PeerTopicNames } from "@/types/iskur-student";

/**
 * Every category's and sub-topic's name in both languages, for Keşfet's search. Built on the server, so the page gets
 * these few names rather than both message files.
 */
export function peerTopicNames(): PeerTopicNames {
  const names: [string, string[]][] = [
    ...PEER_TOPIC_CATEGORIES.map((category): [string, string[]] => [
      category,
      [tr.peerTopics[category], en.peerTopics[category]],
    ]),
    ...PROFILE_COMPLETION_CATEGORIES.flatMap((category) =>
      category.subtopics.map(({ id, labelKey }): [string, string[]] => [
        id,
        [
          tr.studentProfileCompletion.subtopics[labelKey],
          en.studentProfileCompletion.subtopics[labelKey],
        ],
      ]),
    ),
  ];
  return Object.fromEntries(names);
}
