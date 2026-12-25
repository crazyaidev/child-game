import { useEffect } from "react";
import { useUi } from "../game-context";
import { ChoosingScreen } from "./ChoosingScreen";
import { DoorScreen } from "./DoorScreen";
import { JoiningScreen, RoomScreen } from "./RoomScreens";

/** Playing with a friend, from finding each other to choosing fighters. */
export function FriendScreen() {
  const stage = useUi((state) => state.online.stage);

  // while you are looking at another page, the tab says that your friend has come
  useEffect(() => {
    if (stage !== "together" || !document.hidden) return;
    const { title } = document;
    const restore = () => (document.title = title);
    document.title = "Your friend is here!";
    document.addEventListener("visibilitychange", restore, { once: true });
    return () => {
      restore();
      document.removeEventListener("visibilitychange", restore);
    };
  }, [stage]);

  switch (stage) {
    case "door":
      return <DoorScreen />;
    case "opening":
    case "waiting":
      return <RoomScreen />;
    case "joining":
      return <JoiningScreen />;
    case "together":
      return <ChoosingScreen />;
  }
}
