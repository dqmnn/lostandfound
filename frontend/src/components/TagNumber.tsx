/** A reference in type large enough to copy onto a tag from across the counter. */
export function TagNumber({ children }: { children: string }) {
  return (
    <p className="my-3 rounded-md bg-manila px-3 py-4 text-center text-code font-extrabold whitespace-nowrap condensed-ref">
      {children}
    </p>
  )
}
