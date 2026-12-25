import { useEffect, useState } from "react";
import { CODE_LENGTH } from "@/game/online/rooms";
import { LetterTiles } from "../foam/LetterTiles";
import { useGame, useUi } from "../game-context";
import { Screen } from "../screens/Screen";
import { useCoarsePointer } from "../use-coarse-pointer";
import { Problem } from "./Problem";
import s from "./RoomScreens.module.css";
import { Waiting } from "./Waiting";

/** Your room is open. All that is missing is your friend. */
export function RoomScreen() {
  const game = useGame();
  const { code, stage, problem } = useUi((state) => state.online);
  const { label, icon, invite, link } = useInvitation(code);
  const open = stage === "waiting";
  return (
    <Screen
      title={open ? "Your room is open" : "Opening a room"}
      text="Send your friend the link. Or tell them the code, to enter under “Play with a friend”."
      purse={false}
      onBack={game.online.stopTrying}
      actions={open ? [{ label, icon, onSelect: invite }] : []}
    >
      <LetterTiles
        text={code.padEnd(CODE_LENGTH)}
        filled={code.length}
        className={s.code}
        hidden={!open}
      />
      {link && <p className={s.link}>{link}</p>}
      {problem && <Problem problem={problem} friend={null} />}
      <Waiting>{open ? "Waiting for your friend" : "One moment"}</Waiting>
    </Screen>
  );
}

/** A link that leads straight to the room. Phones can pass it to any app, and other browsers copy it. */
function useInvitation(code: string) {
  const thumbs = useCoarsePointer();
  const [copied, setCopied] = useState(false);
  /** Shown to be copied by hand, when the browser doesn't allow anything else. */
  const [link, setLink] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const canShare = thumbs && "share" in navigator;
  const invite = async () => {
    const url = new URL(`?room=${code}`, window.location.href).href;
    try {
      if (canShare) await navigator.share({ title: "Bear Hoodie Brawl", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setLink(url);
    }
  };
  return {
    label: canShare ? "Send the link" : copied ? "Link copied" : "Copy the link",
    icon: canShare ? ("share" as const) : copied ? ("check" as const) : ("copy" as const),
    invite,
    link,
  };
}

/** On the way into somebody else's room. */
export function JoiningScreen() {
  const game = useGame();
  const { code } = useUi((state) => state.online);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setLong(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <Screen title="Joining the room" purse={false} onBack={game.online.stopTrying}>
      <LetterTiles text={code} className={s.code} />
      <Waiting>Looking for your friend</Waiting>
      {long && (
        <p className={s.hint}>
          Still nobody. A phone puts the game to sleep when another app is open, so ask your friend
          to go back to it.
        </p>
      )}
    </Screen>
  );
}
