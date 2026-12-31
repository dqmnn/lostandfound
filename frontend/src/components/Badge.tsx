const tones = { accent: 'bg-accent-soft text-accent', neutral: 'bg-wash text-soft' }

/** A few words about where something stands: `accent` while it is available or needs the person. */
export function Badge({ children, tone = 'neutral' }: { children: string; tone?: keyof typeof tones }) {
  return <span className={`inline-block rounded-sm px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>
}
