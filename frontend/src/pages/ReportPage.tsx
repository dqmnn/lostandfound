import { PackageCheck, Search } from 'lucide-react'
import { ButtonLink } from '../components/Button.tsx'
import { Card } from '../components/Card.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { t } from '../lib/i18n/index.ts'
import { useTitle } from '../lib/useTitle.ts'

/** Which kind of report. Signing in, if needed, comes after the choice. */
export function ReportPage() {
  useTitle(t.report.choose)
  return (
    <>
      <PageHeader title={t.report.choose} width="form" />
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-5 pb-8">
        {(['found', 'lost'] as const).map((type) => {
          const Icon = type === 'found' ? PackageCheck : Search
          return (
            <Card key={type}>
              <Icon aria-hidden className="mb-3 size-8" strokeWidth={1.5} />
              <h2 className="text-heading font-semibold">{t.report[type].heading}</h2>
              <p className="mt-1 mb-4 text-soft">{t.report[type].hint}</p>
              <ButtonLink to={`/report/${type}`} variant={type === 'found' ? 'solid' : 'line'}>
                {type === 'found' ? t.browse.reportFound : t.browse.reportLost}
              </ButtonLink>
            </Card>
          )
        })}
      </div>
    </>
  )
}
