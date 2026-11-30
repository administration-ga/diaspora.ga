"use client"

import { SubViews, type SubViewItem, ViewFrame } from "@diaspora-ga/features"
import { useFeatureGate } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { ArrowRightIcon, WrenchIcon } from "lucide-react"
import NextLink from "next/link"
import { useMemo } from "react"

import { PublicShell } from "@/components/site-chrome"
import { HELP_PROBLEM_VIEW, helpTopicAnchor, type HelpTopic, offeredHelpTopics } from "@/lib/help-topics"
import { anchors, routes } from "@/lib/routes"
import { useHashView } from "@/lib/use-hash-view"

const LINK_CLASS = "inline-flex min-h-11 items-center gap-1.5 self-start rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:shadow-focus"

/**
 * UX-04 — `/aide`, lisible sans session : les questions fréquentes par thème, chacune avec le lien
 * vers l'écran qui en parle, puis « Signaler un problème technique ». Une vue (« une page, une
 * vue ») : un thème par sous-vue, choisi par l'ancre de l'adresse. Les thèmes d'un module fermé
 * n'apparaissent pas ; aucun délai promis, aucun chiffre, aucune adresse écrite ici.
 */
export function HelpScreen() {
  const { t } = useDiasporaGaT()
  const features = useFeatureGate()
  const topics = useMemo(() => offeredHelpTopics((feature) => features.isOpen(feature)), [features])
  const views = useMemo(() => [...topics.map((topic) => topic.id), HELP_PROBLEM_VIEW], [topics])
  const anchor = useHashView(useMemo(() => views.map(helpTopicAnchor), [views]))
  const active = anchor === null ? null : (views.find((view) => helpTopicAnchor(view) === anchor) ?? null)
  const items: readonly SubViewItem<string>[] = views.map((view) => ({
    id: view,
    label: view === HELP_PROBLEM_VIEW ? t("help.problem.title") : t(`help.topics.${view}.title`),
    href: `#${helpTopicAnchor(view)}`,
    ...(view === HELP_PROBLEM_VIEW ? { icon: WrenchIcon } : {}),
  }))
  return (
    <PublicShell layout="view">
      <ViewFrame
        className="mx-auto w-full max-w-[1120px] gap-4 px-4 pb-4 pt-1 md:pt-3"
        header={
          <header className="flex flex-col gap-1">
            <h1 className="font-display text-3xl font-bold md:text-4xl">{t("help.title")}</h1>
            <p className="text-[15px] leading-relaxed text-muted-foreground">{t("help.lead")}</p>
          </header>
        }
      >
        <SubViews
          label={t("help.list")}
          detailLabel={t("help.detail")}
          items={items}
          active={active}
          back={{ href: anchors.helpList, label: t("help.all") }}
          listId={anchors.helpList.slice(1)}
        >
          {(view) => (view === HELP_PROBLEM_VIEW ? <ProblemSection /> : <TopicSection topic={topics.find((topic) => topic.id === view) as HelpTopic} />)}
        </SubViews>
      </ViewFrame>
    </PublicShell>
  )
}

function TopicSection(props: { readonly topic: HelpTopic }) {
  const { t } = useDiasporaGaT()
  const base = `help.topics.${props.topic.id}`
  return (
    <section id={helpTopicAnchor(props.topic.id)} aria-labelledby={`${helpTopicAnchor(props.topic.id)}-titre`} className="flex flex-col gap-5">
      <h2 id={`${helpTopicAnchor(props.topic.id)}-titre`} className="text-xl font-semibold">{t(`${base}.title`)}</h2>
      {props.topic.questions.map((question) => (
        <article key={question.id} className="flex flex-col gap-1.5">
          <h3 className="text-[15px] font-semibold">{t(`${base}.questions.${question.id}.q`)}</h3>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t(`${base}.questions.${question.id}.a`)}</p>
          <NextLink href={routes[question.route]()} className={LINK_CLASS}>
            {t(`${base}.questions.${question.id}.link`)}
            <ArrowRightIcon aria-hidden className="size-4" />
          </NextLink>
        </article>
      ))}
    </section>
  )
}

/** « Signaler un problème technique » : la page Contact de l'éditeur, avec la version servie à joindre. */
function ProblemSection() {
  const { t } = useDiasporaGaT()
  const version = process.env.NEXT_PUBLIC_BUILD_SHA || "dev"
  const id = helpTopicAnchor(HELP_PROBLEM_VIEW)
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="flex flex-col gap-3">
      <h2 id={`${id}-titre`} className="text-xl font-semibold">{t("help.problem.title")}</h2>
      <p className="text-[15px] leading-relaxed text-muted-foreground">{t("help.problem.body")}</p>
      <p className="font-mono text-[13px] text-foreground">{t("help.problem.version", { version })}</p>
      <NextLink href={routes.contact()} className={LINK_CLASS}>
        {t("help.problem.contact")}
        <ArrowRightIcon aria-hidden className="size-4" />
      </NextLink>
    </section>
  )
}
