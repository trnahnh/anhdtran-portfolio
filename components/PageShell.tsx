import InstrumentRail from "./InstrumentRail";

/**
 * The reading frame.
 *
 * The measure never changes. At 672px the prose already runs to roughly 78
 * characters a line, which is past the comfortable range — so wide screens
 * get *structure* in the margins rather than a wider column of text.
 *
 *   base   one column, 672px            (the phone layout, untouched)
 *   lg     896px, room for a metric gutter beside project rows
 *   xl     1152px, telemetry rail in the left margin
 *
 * On the survey-map pages the haze that keeps the map quiet under the text
 * is not drawn here: InstrumentMatrix draws it in the scene, as a smooth
 * falloff across this frame's width, because a CSS ground with a blurred
 * shadow always left a visible step at the column's border. Its strength is
 * --fog.
 *
 * The `fog` and `fog-rail` classes stay as hooks for rooms whose background
 * is not the survey map. /profile opts in with `css-fog` on its root, and
 * gets the CSS ground over its starfield while its fluid room is on.
 */
export default function PageShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      className={`mx-auto w-full max-w-2xl px-6 py-16 sm:py-24 lg:max-w-4xl xl:max-w-6xl ${className}`}
    >
      <div className="xl:grid xl:grid-cols-[10rem_minmax(0,1fr)] xl:gap-x-12">
        <InstrumentRail />
        <div className="fog space-y-16">{children}</div>
      </div>
    </main>
  );
}
