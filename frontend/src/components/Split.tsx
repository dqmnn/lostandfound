/** How an amount is shared out, as one bar. */
export function Split({ finder, desk }: { finder?: string | undefined; desk: string }) {
  return (
    <p className="mt-2.5 flex flex-wrap overflow-hidden rounded-sm text-note font-semibold">
      {finder && <span className="flex min-h-11 flex-1 items-center bg-accent px-3 text-card py-1">{finder}</span>}
      <span className={`flex min-h-11 items-center bg-accent-soft px-3 text-accent py-1 ${finder ? '' : 'flex-1'}`}>{desk}</span>
    </p>
  )
}
