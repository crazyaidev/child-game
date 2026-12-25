import type { OnlineProblem, OnlineState } from "@/game/ui-state";

/** Your friend's name at the start of a sentence, or in the middle of one. */
export const Friend = (friend: OnlineState["friend"]) => friend?.name || "Your friend";
export const friendIn = (friend: OnlineState["friend"]) => friend?.name || "your friend";

/** What went wrong, and what to do about it. */
export function explain(problem: OnlineProblem, friend: OnlineState["friend"]) {
  switch (problem) {
    case "no-room":
      return "There’s no open room with this code. Check it, or ask your friend for a new one.";
    case "expired":
      return "Nobody came in for half an hour, so your room closed. Open a new one.";
    case "no-server":
      return "The game’s server doesn’t answer. Check your internet connection and try again.";
    case "no-answer":
      return "Nobody answers in that room. Ask your friend to keep the game open, then try again.";
    case "no-way":
      return "Your two networks don’t let you connect. Try another one, such as a phone’s hotspot.";
    case "other-version":
      return "You two have different versions of the game. Reload the page on both sides, then meet again.";
    case "left":
      return `${Friend(friend)} has left.`;
    case "lost":
      return `The connection to ${friendIn(friend)} broke. Open a new room to go on playing.`;
    case "download":
      return "One of the fighters didn’t load. Check your internet connection, then meet again.";
    case "unsupported":
      return "This browser can’t connect to another one. Try Chrome, Edge, Firefox or Safari.";
  }
}
