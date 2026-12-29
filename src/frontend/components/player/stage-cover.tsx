/** The two halves of the curtain in front of the player, and a line of light while something loads behind them. */
export function StageCover({ label }: { label?: string }) {
  return (
    <>
      <div className="stage-curtain stage-curtain-left curtain absolute inset-y-0 left-0 w-1/2" />
      <div className="stage-curtain stage-curtain-right curtain absolute inset-y-0 right-0 w-1/2" />
      {label && (
        <p role="status" className="absolute inset-0 flex items-center justify-center">
          <span className="grid gap-3 rounded-md bg-ink/90 px-6 py-4 font-semibold">
            {label}
            <span aria-hidden="true" className="loading-line" />
          </span>
        </p>
      )}
    </>
  );
}

export const stageFrame =
  "relative mx-auto aspect-video w-full max-w-[calc(80svh*16/9)] overflow-hidden bg-black shadow-[0_2rem_6rem_-1rem_rgb(0_0_0/0.9)] fullscreen:max-w-none lg:rounded-panel fullscreen:rounded-none";
