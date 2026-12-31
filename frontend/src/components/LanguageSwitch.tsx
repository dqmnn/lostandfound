import { chooseLanguage, language, languageNames, t, type Language } from '../lib/i18n/index.ts'

const languages = Object.keys(languageNames) as Language[]

/** Both languages, each named in itself, with the one in use marked. */
export function LanguageSwitch() {
  return (
    <div role="group" aria-label={t.language} className="flex gap-x-4">
      {languages.map((each) => (
        <button
          key={each}
          type="button"
          lang={each}
          aria-pressed={each === language}
          onClick={() => each !== language && chooseLanguage(each)}
          className={`min-h-11 min-w-11 cursor-pointer border-b-2 font-semibold ${
            each === language ? 'border-accent text-ink' : 'border-transparent text-soft hover:text-ink'
          }`}
        >
          {languageNames[each]}
        </button>
      ))}
    </div>
  )
}
