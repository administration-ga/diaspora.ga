"use client"

import type { CountryCode } from "@diaspora-ga/domain"
import { GlobeIcon, HandHeartIcon, HeartIcon, LightbulbIcon, MessageCircleIcon, PartyPopperIcon, PinIcon, type LucideIcon } from "lucide-react"
import { DropdownMenu } from "radix-ui"
import { useId, useRef, useState } from "react"
import { flushSync } from "react-dom"

import { useFeatureGate } from "../../data/context"
import type { PostView, ReactionKind } from "../../data/types"
import { useDiasporaGaT } from "../../i18n/client"
import { cn } from "../../lib/cn"
import { formatDate, formatRelative } from "../../lib/format"
import { Avatar, Card } from "../../primitives/surface"
import { useRouting } from "../../routing"
import { PostCommentsSheet } from "../comments"
import { PostMediaGrid } from "../post-media"
import { PostMenu } from "../post-menu"
import { PostShareButton, SharedPostEmbed } from "../post-share"
import { RichText } from "../rich-text"
import { ContentScopeTag } from "../country-tag"
import { ModerationBanner } from "../moderation-banner"
import { TrustBadges } from "../trust-badge"
import { PostEventAnnouncement, PostLiveAnnouncement } from "./post-announcements"

const REACTIONS: Record<ReactionKind, { icon: LucideIcon; key: string }> = {
  like: { icon: HeartIcon, key: "post.reaction.like" },
  bravo: { icon: PartyPopperIcon, key: "post.reaction.bravo" },
  soutien: { icon: HandHeartIcon, key: "post.reaction.soutien" },
  instructif: { icon: LightbulbIcon, key: "post.reaction.instructif" },
}

/**
 * Publication (C8 — héritée du PostCard de l'espace agent, simplifiée tant que
 * `social-features` n'est pas dupliqué) : auteur et badges P1, étiquette pays
 * ou portée, corps, réactions. L'auteur voit l'état de modération de sa
 * publication (carte flottante en tête, qu'il peut écarter) ; une publication
 * `root` dit qu'elle est aussi lue dans ANTSIA. Lot A5 : le direct et
 * l'évènement qu'elle annonce viennent après ses médias et sa citation.
 */
export function PostCard(props: {
  post: PostView
  now: number
  /** Hub courant : la pastille d'origine d'un contenu diaspora venu d'ailleurs. */
  hubCountry?: CountryCode
  canReact: boolean
  onReact?: (kind: ReactionKind | null) => void
  /** Commenter suit le même droit que réagir, sauf avis contraire. */
  canComment?: boolean
  initialCommentsOpen?: boolean
  className?: string
}) {
  const { t, locale } = useDiasporaGaT()
  const { routes, Link } = useRouting()
  const neutralAuthor = props.post.author.kind === "person" && props.post.author.handle.trim().length === 0
  // Sans adresse publiée, aucun nom ou badge retenu ne doit réapparaître dans la carte ou ses actions.
  const post = neutralAuthor
    ? { ...props.post, author: { ...props.post.author, handle: "", displayName: t("bell.someone"), badges: [] } }
    : props.post
  const [commentsOpen, setCommentsOpen] = useState(props.initialCommentsOpen === true)
  const commentPanelId = useId()
  const commentTrigger = useRef<HTMLButtonElement>(null)
  // ADR-0041 : pages fermées sur le réseau, la publication d'une page garde son nom, sans lien vers une fiche refusée.
  const pagesOpen = useFeatureGate().isOpen("pages")
  const authorHref = neutralAuthor ? null : post.author.kind === "page" ? (pagesOpen ? routes.page(post.author.handle) : null) : routes.profile(post.author.handle)
  const mine = post.myReaction
  const MineIcon = mine ? REACTIONS[mine].icon : HeartIcon

  return (
    <Card className={cn("animate-rise overflow-hidden", props.className)}>
      <article aria-labelledby={`post-${post.id}-auteur`}>
        {post.isMine && post.moderation !== "published" ? (
          <div className="px-3 pt-3">
            <ModerationBanner state={post.moderation} />
          </div>
        ) : null}
        <header className="flex items-start gap-3 px-4 pt-4">
          <Avatar
            id={neutralAuthor ? "neutral" : post.author.id}
            name={post.author.displayName}
            shape={post.author.kind === "page" ? "square" : "round"}
            className={neutralAuthor ? "bg-muted text-muted-foreground" : undefined}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {authorHref ? (
                <Link
                  href={authorHref}
                  id={`post-${post.id}-auteur`}
                  className="truncate font-semibold text-foreground hover:underline focus-visible:shadow-focus"
                >
                  {post.author.displayName}
                </Link>
              ) : <span id={`post-${post.id}-auteur`} className="truncate font-semibold text-foreground">{post.author.displayName}</span>}
              {!neutralAuthor ? <TrustBadges badges={post.author.badges} /> : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <Link href={routes.post(post.id)} className="rounded-sm hover:underline focus-visible:shadow-focus">
                <time dateTime={new Date(post.createdAt).toISOString()} title={formatDate(post.createdAt, locale)}>
                  {formatRelative(post.createdAt, props.now, locale)}
                </time>
              </Link>
              {post.edited ? <span>· {t("post.edited")}</span> : null}
              {/* FD-10 : l'épinglée de son auteur, en tête de son mur (seule la lecture du mur le sait). */}
              {post.pinned ? (
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <PinIcon className="size-3.5" aria-hidden />
                  {t("post.pinnedOnWall")}
                </span>
              ) : null}
              {/* AS-08 : une publication de groupe reste dans le groupe ; « Diaspora » la dirait visible de toute la diaspora. */}
              {post.audience === "group" ? null : <ContentScopeTag scope={post.scope} {...(props.hubCountry ? { hubCountry: props.hubCountry } : {})} />}
            </div>
          </div>
          <PostMenu post={post} />
        </header>
        {post.body.length > 0 ? (
          <p className="whitespace-pre-line break-words px-4 pt-3 text-[15px] leading-relaxed text-foreground">
            <RichText text={post.body} />
          </p>
        ) : null}
        {/* A6 : les médias vont d'un bord à l'autre de la carte (comme UDB) ; le texte garde sa marge, le rayon de la carte découpe. */}
        <PostMediaGrid media={post.media} bleed className="pt-3" />
        {post.share ? <SharedPostEmbed share={post.share} now={props.now} className="mx-4 mt-3" /> : null}
        {post.live ? <PostLiveAnnouncement live={post.live} className="mx-4 mt-3" /> : null}
        {post.event ? <PostEventAnnouncement event={post.event} className="mx-4 mt-3" /> : null}
        {/* N-04 : le pied tient sur UNE ligne de 320 à 440 px (constat E-05 du 29/11/2026 : 105 px sur deux lignes). */}
        <footer className="mt-3 flex flex-wrap items-center gap-1 border-t border-border px-2 py-1.5">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger
              disabled={!props.canReact}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-55",
                mine ? "text-foreground" : "text-muted-foreground",
              )}
              aria-label={mine ? t("post.reactedAs", { reaction: t(REACTIONS[mine].key) }) : t("post.react")}
              title={props.canReact ? undefined : t("post.reactDisabled")}
            >
              <MineIcon className={cn("size-4", mine && "text-react-ink")} aria-hidden fill={mine ? "currentColor" : "none"} />
              {/* N-04 : sous 380 px, les mots du pied passent au lecteur d'écran ; les nombres restent affichés. */}
              {post.reactionCount > 0 ? <span className="tabular-nums">{post.reactionCount}</span> : <span className="max-[379px]:sr-only">{t("post.react")}</span>}
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                sideOffset={6}
                align="start"
                className="z-60 flex gap-1 rounded-xl bg-popover p-1.5 text-popover-foreground shadow-float"
              >
                {(Object.keys(REACTIONS) as ReactionKind[]).map((kind) => {
                  const Icon = REACTIONS[kind].icon
                  const active = mine === kind
                  return (
                    <DropdownMenu.Item
                      key={kind}
                      onSelect={() => props.onReact?.(active ? null : kind)}
                      className={cn(
                        "flex min-h-11 min-w-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium outline-none data-[highlighted]:bg-muted",
                        active && "text-primary",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      {t(REACTIONS[kind].key)}
                    </DropdownMenu.Item>
                  )
                })}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={commentsOpen}
            ref={commentTrigger}
            aria-controls={commentsOpen ? commentPanelId : undefined}
            onClick={() => {
              // iOS opens its keyboard only while the touch is still being handled.
              flushSync(() => setCommentsOpen(true))
              document.getElementById(commentPanelId)?.querySelector<HTMLTextAreaElement>("[data-comment-input]")?.focus({ preventScroll: true })
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:shadow-focus"
          >
            <MessageCircleIcon className="size-4" aria-hidden />
            {/* N-04 : plus de « 0 commentaire » ; un nombre seul, dit en entier au lecteur d'écran. */}
            {post.commentCount > 0 ? (
              <>
                <span aria-hidden className="tabular-nums">{post.commentCount}</span>
                <span className="sr-only">{t("post.comments", { count: post.commentCount })}</span>
              </>
            ) : <span className="max-[379px]:sr-only">{t("post.comment")}</span>}
          </button>
          {post.moderation === "published" ? <PostShareButton key={post.id} post={post} /> : null}
          {post.visibility === "root" ? (
            <span className="ml-auto inline-flex items-center gap-1 rounded-[var(--radius-xs)] bg-tag-diaspora px-2 py-1 text-[11px] font-semibold text-tag-diaspora-foreground">
              <GlobeIcon className="size-3.5" aria-hidden />
              {t("post.alsoOnRoot")}
            </span>
          ) : null}
        </footer>
      </article>
      <PostCommentsSheet
        id={commentPanelId}
        returnFocus={() => commentTrigger.current}
        postId={post.id}
        postIsMine={post.isMine}
        canComment={props.canComment ?? props.canReact}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
      />
    </Card>
  )
}
