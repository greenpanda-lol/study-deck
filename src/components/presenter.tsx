/**
 * The presenter: a figure in a suit whose head is the logo of whoever made the
 * material. Its arms are two nested rotations, so a change of pose is a plain
 * CSS transition and comes out as movement rather than a jump. The box is wider
 * than the figure on purpose: the pointing arm reaches into that space.
 */

/** [left upper arm, left forearm, right upper arm, right forearm], in degrees. */
const POSES = {
  rest: [6, 3, -6, -3],
  hip: [32, -65, -7, -4],
  open: [10, 34, -10, -34],
  forward: [6, 3, -20, -50],
  point: [8, 4, -62, -26],
  up: [6, 3, -140, 15],
} as const;

export type Pose = keyof typeof POSES;

/** Enough variety that the figure looks alive, in a fixed order so it never twitches on a redraw. */
const CYCLE: Pose[] = ["open", "hip", "forward", "rest", "up"];
export const poseFor = (slide: number, step: number, pointing: boolean): Pose =>
  pointing ? "point" : CYCLE[(slide * 2 + step) % CYCLE.length];

export function Presenter({ pose, head, talking }: { pose: Pose; head: string | null; talking: unknown }) {
  const [la, lb, ra, rb] = POSES[pose];
  return (
    <svg
      className="presenter-art"
      viewBox="0 0 230 420"
      preserveAspectRatio="xMidYMax meet"
      style={{ "--la": la, "--lb": lb, "--ra": ra, "--rb": rb } as React.CSSProperties}
      aria-hidden="true"
    >
      <ellipse className="presenter-shadow" cx="85" cy="409" rx="54" ry="8" />
      <g className="presenter-body">
        {/* legs and shoes */}
        <path className="pr-suit2" d="M45 240h38l-4 152H49z" />
        <path className="pr-suit2" d="M87 240h38l-5 152H91z" />
        <rect className="pr-shoe" x="39" y="386" width="45" height="18" rx="8" />
        <rect className="pr-shoe" x="86" y="386" width="45" height="18" rx="8" />
        {/* jacket */}
        <path className="pr-suit" d="M85 96 51 114c-8 4-11 12-11 22l-4 114h98l-4-114c0-10-3-18-11-22z" />
        <path className="pr-shirt" d="M85 94 57 110l28 78 28-78z" />
        <path className="pr-suit2" d="M85 94 53 112l27 72z" />
        <path className="pr-suit2" d="M85 94 117 112l-27 72z" />
        <path className="pr-tie" d="M78 108h14l3 10-6 8 5 54-9 12-9-12 5-54-6-8z" />
        <circle className="pr-button" cx="85" cy="204" r="3.500" />
        <circle className="pr-button" cx="85" cy="226" r="3.500" />
        {/* arms, in front of the jacket */}
        <g className="pr-arm pr-arm-l">
          <path className="pr-limb" d="M55 128v58" />
          <g className="pr-fore pr-fore-l">
            <path className="pr-limb" d="M55 186v48" />
            <circle className="pr-hand" cx="55" cy="243" r="10" />
          </g>
        </g>
        <g className="pr-arm pr-arm-r">
          <path className="pr-limb" d="M115 128v58" />
          <g className="pr-fore pr-fore-r">
            <path className="pr-limb" d="M115 186v48" />
            <circle className="pr-hand" cx="115" cy="243" r="10" />
          </g>
        </g>
        {/* neck and head */}
        <path className="pr-shirt" d="M73 80h24v26H73z" />
        <g className="presenter-head" key={String(talking)}>
          <circle className="pr-disc" cx="85" cy="52" r="36" />
          {head ? (
            <image href={head} x="55" y="22" width="60" height="60" preserveAspectRatio="xMidYMid meet" />
          ) : (
            <>
              <rect className="pr-visor" x="61" y="40" width="48" height="25" rx="12" />
              <circle className="pr-eye" cx="74" cy="52.500" r="4.500" />
              <circle className="pr-eye" cx="96" cy="52.500" r="4.500" />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}
