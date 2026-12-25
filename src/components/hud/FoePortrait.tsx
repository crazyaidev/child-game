import { useEffect, useRef } from "react";
import { useGame, useUi } from "../game-context";

/** The robot's screen face, copied from his 3D model whenever it changes. */
export function FoePortrait() {
  const game = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const face = useUi((state) => state.foeFace);
  useEffect(() => {
    if (canvas.current) game.paintFoePortrait(canvas.current);
  }, [game, face]);
  return <canvas id="them" className="pic" width={108} height={108} ref={canvas} />;
}
