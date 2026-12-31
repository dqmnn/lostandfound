import { ButtonLink } from '../components/Button.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { t } from '../lib/i18n/index.ts'
import { useTitle } from '../lib/useTitle.ts'

/** Which kind of report. Signing in, if needed, comes after the choice. */
export function ReportPage() {
  useTitle(t.report.choose)
  return (
    <>
      <PageHeader title={t.report.choose} />
      <div className="mx-auto w-full max-w-md px-4 pb-8">
        {(['found', 'lost'] as const).map((type) => (
          <section key={type} className="border-t border-line py-5">
            <h2 className="text-heading font-bold">{t.report[type].heading}</h2>
            <p className="mt-1 mb-3.5 text-soft">{t.report[type].hint}</p>
            <ButtonLink to={`/report/${type}`} variant={type === 'found' ? 'solid' : 'line'}>
              {type === 'found' ? t.browse.reportFound : t.browse.reportLost}
            </ButtonLink>
          </section>
        ))}
      </div>
    </>
  )
}
