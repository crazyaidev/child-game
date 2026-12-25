import { useEffect, useRef } from "react";
import { useGame, useUi } from "../game-context";

/** The robot's screen face, copied from his 3D model whenever it changes. */
export function FoeFace() {
  const game = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const face = useUi((state) => state.foeFace);
  useEffect(() => {
    if (canvas.current) game.paintFoeFace(canvas.current);
  }, [game, face]);
  return <canvas width={176} height={176} ref={canvas} aria-hidden />;
}
