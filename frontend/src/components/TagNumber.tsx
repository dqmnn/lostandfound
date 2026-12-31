/** A reference in type large enough to copy onto a tag from across the counter. */
export function TagNumber({ children }: { children: string }) {
  return (
    <p className="py-5 text-center text-code font-extrabold whitespace-nowrap">
      {children}
    </p>
  )
}
