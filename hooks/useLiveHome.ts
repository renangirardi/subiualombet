import { homeAnswer } from "@/lib/contracts/homeState";
import type { DraftState } from "@/lib/draft/draftState";
import { homeAfterPage, isHomeOver, sameHome } from "@/lib/draft/liveHome";
import { Poller } from "./poller";
import { useLivePolled, type Live } from "./useLivePolled";

const home: Live<DraftState> = {
  same: sameHome,
  afterPage: homeAfterPage,
  poll: (url, state, events) =>
    new Poller(url, state, events, {
      read: (body) => {
        const parsed = homeAnswer.safeParse(body);
        return parsed.success ? { value: parsed.data.draft } : null;
      },
      isOver: isHomeOver,
    }),
};

/**
 * The draft on `/`, following it by itself. `page` is a new object with every
 * page the server sends.
 */
export function useLiveHome(page: DraftState, beforeChange: () => void) {
  const { value, ...live } = useLivePolled({
    url: "/api/home",
    page,
    value: page,
    live: home,
    beforeChange,
  });
  return { state: value, ...live };
}
