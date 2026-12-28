import { usePostHog } from "@posthog/react";
import { useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { type ReactNode, useCallback, useEffect, useId, useState } from "react";
import { AddOnTsenta, AddResume } from "@/components/add-on-tsenta";
import { useAskAgent } from "@/components/agent-prompt";
import { ButtonRow } from "@/components/button-row";
import { ChatText, OWN_HOVER } from "@/components/chat-row";
import type { JobMatch } from "@/components/dashboard-data";
import { InlineForm } from "@/components/inline-form";
import { LoadError } from "@/components/load-error";
import { MochiScene } from "@/components/mochi-scene";
import { errorCode, errorMessage, useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsItem, TabsPanel } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type {
	ApplicationState,
	Applications,
} from "@/components/use-applications";
import { similarJobs } from "@/lib/apply-press";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { openTsenta } from "@/lib/tsenta-site";
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";

type Resume = FunctionReturnType<typeof api.applications.resume>["resume"];
type Entry = Resume["sections"][number]["entries"][number];
type Line = Entry["lines"][number];

export function Problem({ children }: { children: ReactNode }) {
	const { size } = useSizeContext();
	return (
		<p
			role="alert"
			className={cn(typeClass("body", size), "text-destructive empty:hidden")}
		>
			{children}
		</p>
	);
}

export function Note({ children }: { children: ReactNode }) {
	const { size } = useSizeContext();
	return (
		<p className={cn(typeClass("body", size), "text-muted-foreground")}>
			{children}
		</p>
	);
}

/** Something failed, and trying again could work. */
export function WentWrong({
	unreachable,
	onRetry,
}: {
	/** Tsenta didn't answer. */
	unreachable?: boolean;
	onRetry: () => unknown;
}) {
	if (unreachable) {
		return <MochiScene kind="lost" action="Try again" onAction={onRetry} />;
	}
	return (
		<div role="alert" className="flex flex-col items-start gap-3">
			<ChatText from="mochi">Something went wrong</ChatText>
			<Button variant="secondary" size="compact" onClick={() => onRetry()}>
				Try again
			</Button>
		</div>
	);
}

function Loading({ label }: { label: string }) {
	return (
		<div aria-busy="true" className="flex flex-col gap-2">
			<span className="sr-only">{label}</span>
			<Skeleton className="h-4 w-11/12" />
			<Skeleton className="h-4 w-3/4" />
			<Skeleton className="h-4 w-5/6" />
		</div>
	);
}

/** Loads what the person is about to say yes to. */
export function useReview<T>(
	load: (args: { sessionToken: string; applicationId: string }) => Promise<T>,
	applicationId: string,
) {
	const { token } = useSession();
	const [data, setData] = useState<T | null>(null);
	const [error, setError] = useState<string | null>(null);
	/** It failed because Tsenta didn't answer. */
	const [unreachable, setUnreachable] = useState(false);
	const [attempt, setAttempt] = useState(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt loads again.
	useEffect(() => {
		let current = true;
		setError(null);
		load({ sessionToken: token, applicationId }).then(
			(next) => current && setData(next),
			(cause) => {
				if (!current) return;
				setError(errorMessage(cause));
				setUnreachable(errorCode(cause) === "unavailable");
			},
		);
		return () => {
			current = false;
		};
	}, [load, token, applicationId, attempt]);
	const reload = useCallback(() => {
		setData(null);
		setAttempt((count) => count + 1);
	}, []);
	/** Loads again with the last one still on screen. False when it didn't load. */
	const recheck = useCallback(async () => {
		try {
			setData(await load({ sessionToken: token, applicationId }));
			return true;
		} catch (cause) {
			setError(errorMessage(cause));
			setUnreachable(errorCode(cause) === "unavailable");
			return false;
		}
	}, [load, token, applicationId]);
	return { data, error, unreachable, reload, recheck };
}

type Decision = "yes" | "skip" | "redo" | "original";

/** Runs one of the review buttons, and shows only that one as busy. */
export function useDecision(applications: Applications, reload: () => void) {
	const { token } = useSession();
	const posthog = usePostHog();
	const stop = useAction(api.applications.stop);
	const [doing, setDoing] = useState<Decision | null>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const [lost, setLost] = useState(false);
	async function decide(which: Decision, act: () => Promise<unknown>) {
		if (doing) return;
		setDoing(which);
		setProblem(null);
		let done = false;
		try {
			await act();
			done = true;
		} catch (error) {
			setProblem(errorMessage(error));
			if (errorCode(error) === "changed") reload();
		}
		// It may have gone through even when the answer got lost.
		const list = await applications.refresh();
		setLost(done && list === null);
		// Redone so fast that it is ready again: what is on screen is the old one.
		if (done && which === "redo" && list) reload();
		setDoing(null);
	}
	return {
		doing,
		problem,
		/** Shown in place of the buttons: only looking again makes sense now. */
		unchecked: lost ? (
			<LoadError
				message="That went through, but we couldn’t check where it is now."
				action="Check again"
				onRetry={async () => {
					if (!(await applications.refresh())) return;
					setLost(false);
					// What was on screen before may have changed since.
					reload();
				}}
			/>
		) : null,
		decide,
		skip: (applicationId: string) =>
			decide("skip", async () => {
				await stop({ sessionToken: token, applicationId });
				// The components page has no token.
				if (token) {
					posthog.capture("application_skipped", {
						application_id: applicationId,
					});
				}
			}),
	};
}

/** Stops one Mochi is working on. Nothing has been sent yet. */
export function StopApplying({
	applicationId,
	applications,
}: {
	applicationId: string;
	applications: Applications;
}) {
	const { doing, problem, unchecked, skip } = useDecision(
		applications,
		() => {},
	);
	if (unchecked) return unchecked;
	return (
		<>
			<Button
				variant="ghost"
				size="compact"
				loading={doing === "skip"}
				disabled={doing !== null}
				onClick={() => skip(applicationId)}
			>
				Stop applying
			</Button>
			<Problem>{problem}</Problem>
		</>
	);
}

/** Questions Tsenta needs answered before it can apply anywhere. */
export function DetailsReview({
	applications,
}: {
	applications: Applications;
}) {
	const { size } = useSizeContext();
	const { details, answerDetails, checkDetails, putAside } = applications;
	const [sending, setSending] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);
	if (!details) return null;
	const [group] = details.groups;
	if (!group) {
		return (
			<AddOnTsenta
				items={details.unknown}
				place="your profile"
				onAdded={async () => {
					setProblem(null);
					try {
						await checkDetails();
						return true;
					} catch (error) {
						setProblem(errorMessage(error));
						return false;
					}
				}}
			>
				<Button variant="ghost" size="compact" onClick={putAside}>
					Not now
				</Button>
				<Problem>{problem}</Problem>
			</AddOnTsenta>
		);
	}
	const number = details.total - details.groups.length + 1;
	return (
		<div className="flex flex-col gap-5">
			<div>
				<h4
					className={cn(typeClass("subtitle", size), "text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{group.title}
				</h4>
				<Note>
					{details.total > 1 && `${number} of ${details.total}. `}
					Saved to your Tsenta profile, so you answer once.
				</Note>
			</div>
			<InlineForm
				key={group.id}
				fields={group.fields}
				sending={sending}
				skipLabel="Not now"
				onSkip={putAside}
				onSubmit={async (answers) => {
					setSending(true);
					setProblem(null);
					try {
						await answerDetails(group, JSON.stringify(answers));
					} catch (error) {
						setProblem(errorMessage(error));
					}
					setSending(false);
				}}
			/>
			<Problem>{problem}</Problem>
		</div>
	);
}

// Two shades of one color, like the mascots: Mochi's green for what is new, and an
// orange to match for what was taken out. The text is a step darker than Mochi's
// outline, so it stays readable at this size.
const MARK = "rounded-sm box-decoration-clone px-1 py-0.5 no-underline";
const ADDED =
	"bg-[#d5f2e5] text-[#12724f] dark:bg-[#173f31] dark:text-[#93d3b9]";
const REMOVED =
	"bg-[#ffe6d5] text-[#b8430a] dark:bg-[#4a2611] dark:text-[#ffb68a]";

function Pieces({ line, marked }: { line: Line; marked: boolean }) {
	return line.pieces.map((piece, index) => {
		const space = index > 0 ? " " : "";
		if (piece.change === "removed") {
			return marked ? (
				// biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
				<span key={index}>
					{space}
					<del className={cn(MARK, REMOVED)}>
						<span className="sr-only">Removed: </span>
						{piece.text}
					</del>
				</span>
			) : null;
		}
		return (
			// biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
			<span key={index}>
				{space}
				{marked && piece.change === "added" ? (
					<ins className={cn(MARK, ADDED)}>
						<span className="sr-only">Added: </span>
						{piece.text}
					</ins>
				) : (
					piece.text
				)}
			</span>
		);
	});
}

function ResumeSections({
	resume,
	only,
}: {
	resume: Resume;
	/** Just what is different, or the resume as it will be sent. */
	only: "changes" | "result";
}) {
	const { size } = useSizeContext();
	const marked = only === "changes";
	const linesOf = (entry: Entry) =>
		marked
			? entry.leftOut
				? []
				: entry.added
					? entry.lines
					: [
							...entry.headings,
							...entry.lines.filter((line) => line.change !== "same"),
						]
			: entry.lines.filter((line) => line.change !== "removed");
	return (
		<div className={cn("flex flex-col gap-5", typeClass("body", size))}>
			{resume.sections.map(({ title, entries }) => {
				const shown = entries.filter((entry) =>
					marked
						? entry.leftOut || entry.added || linesOf(entry).length > 0
						: !entry.leftOut,
				);
				if (!shown.length) return null;
				return (
					<section key={title} className="flex flex-col gap-3">
						<h5 className="text-muted-foreground">{title}</h5>
						{shown.map((entry, index) => {
							const lines = linesOf(entry);
							return (
								<div
									// biome-ignore lint/suspicious/noArrayIndexKey: entries never move.
									key={index}
									className="flex flex-col gap-1"
								>
									{entry.heading && (
										<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
											<h6
												className="text-foreground"
												style={{ fontVariationSettings: fontWeights.semibold }}
											>
												{entry.heading}
											</h6>
											{marked && (entry.leftOut || entry.added) && (
												<span
													className={
														entry.added
															? "text-green-700 dark:text-green-300"
															: "text-orange-700 dark:text-orange-300"
													}
												>
													{entry.added ? "Added" : "Left out"}
												</span>
											)}
										</div>
									)}
									{!marked && entry.detail && (
										<p className="text-muted-foreground">{entry.detail}</p>
									)}
									{lines.length > 0 && (
										<ul className="flex flex-col gap-1.5">
											{lines.map((line, lineIndex) => (
												<li
													// biome-ignore lint/suspicious/noArrayIndexKey: lines never move.
													key={lineIndex}
													className="break-words text-foreground leading-relaxed"
												>
													{marked && line.change === "reordered" && (
														<span className="text-muted-foreground">
															New order:{" "}
														</span>
													)}
													<Pieces line={line} marked={marked} />
												</li>
											))}
										</ul>
									)}
								</div>
							);
						})}
					</section>
				);
			})}
		</div>
	);
}

/** What else they can do with a resume they don't like. */
function ChangeResume({
	sends,
	companyName,
	busy,
	doing,
	onRedo,
	onOriginal,
	onBack,
}: {
	/** Whether using their own sends the application straight away. */
	sends: boolean;
	companyName: string;
	busy: boolean;
	doing: "redo" | "original" | null;
	onRedo: (instructions: string) => void;
	onOriginal: () => void;
	onBack: () => void;
}) {
	const id = useId();
	const [wanted, setWanted] = useState("");
	return (
		<form
			className="flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault();
				if (wanted.trim()) onRedo(wanted.trim());
			}}
		>
			<Field>
				<FieldLabel htmlFor={id}>What should change?</FieldLabel>
				<Textarea
					id={id}
					value={wanted}
					maxLength={1000}
					placeholder="e.g. Keep my volunteer work"
					onChange={(event) => setWanted(event.target.value)}
				/>
			</Field>
			{sends && (
				<Note>
					Using your own resume may send your application to {companyName} right
					away.
				</Note>
			)}
			<ButtonRow three>
				<Button type="button" variant="ghost" disabled={busy} onClick={onBack}>
					Back
				</Button>
				<Button
					type="button"
					variant="secondary"
					loading={doing === "original"}
					disabled={busy}
					onClick={onOriginal}
				>
					{sends ? "Send with my own" : "Use my own"}
				</Button>
				<Button
					type="submit"
					loading={doing === "redo"}
					disabled={busy || !wanted.trim()}
				>
					Make changes
				</Button>
			</ButtonRow>
		</form>
	);
}

/** The tailored resume against the original, and the person's yes or no. */
export function ResumeReview({
	job,
	applicationId,
	applications,
}: {
	job: JobMatch;
	applicationId: string;
	applications: Applications;
}) {
	const { token } = useSession();
	const posthog = usePostHog();
	const id = useId();
	const [tab, setTab] = useState(0);
	const { data, error, unreachable, reload } = useReview(
		useAction(api.applications.resume),
		applicationId,
	);
	const approve = useAction(api.applications.approveResume);
	const redo = useAction(api.applications.redoResume);
	const sendOwn = useAction(api.applications.useOwnResume);
	const [changing, setChanging] = useState(false);
	const { doing, problem, unchecked, decide, skip } = useDecision(
		applications,
		() => {
			setChanging(false);
			reload();
		},
	);

	if (unchecked) return unchecked;
	if (error) return <WentWrong unreachable={unreachable} onRetry={reload} />;
	if (!data) {
		return (
			<>
				<Problem>{problem}</Problem>
				<Loading label="Loading your resume" />
			</>
		);
	}
	const { resume, seen, approvingSends } = data;
	const { settingsChanged } =
		applications.rows?.find((row) => row.id === applicationId) ?? {};
	return (
		<div className="flex flex-col gap-4">
			{settingsChanged && (
				<Note>
					I turned on “review before sending” in your Tsenta settings, so
					nothing goes out without you.
				</Note>
			)}
			<Tabs selectedIndex={tab} onSelect={setTab} idPrefix={id}>
				<TabsItem
					index={0}
					label={resume.changes ? `Changes (${resume.changes})` : "Changes"}
				/>
				<TabsItem index={1} label="Full resume" />
			</Tabs>
			<TabsPanel index={0} selectedIndex={tab} idPrefix={id}>
				{resume.changes ? (
					<ResumeSections resume={resume} only="changes" />
				) : (
					<Note>Nothing changed. This is your resume as it was.</Note>
				)}
			</TabsPanel>
			<TabsPanel index={1} selectedIndex={tab} idPrefix={id}>
				<ResumeSections resume={resume} only="result" />
			</TabsPanel>
			{/* Stays in sight however long the resume is. */}
			<div className="sticky bottom-0 z-20 flex flex-col gap-3 bg-surface-1 pt-3 pb-1">
				{approvingSends !== "no" && !changing && (
					<Note>
						{approvingSends === "yes"
							? "This employer’s form can’t pause for you to check it. Approving sends"
							: "We couldn’t tell if this employer’s form pauses for you to check it. Approving may send"}{" "}
						your application to {job.companyName}.
					</Note>
				)}
				<Problem>{problem}</Problem>
				{changing ? (
					<ChangeResume
						sends={approvingSends !== "no"}
						companyName={job.companyName}
						busy={doing !== null}
						doing={doing === "redo" || doing === "original" ? doing : null}
						onBack={() => setChanging(false)}
						onRedo={(instructions) =>
							decide("redo", async () => {
								await redo({
									sessionToken: token,
									applicationId,
									instructions,
								});
								if (token) {
									posthog.capture("resume_change_requested", {
										application_id: applicationId,
										choice: "redo",
									});
								}
							})
						}
						onOriginal={() =>
							decide("original", async () => {
								await sendOwn({ sessionToken: token, applicationId });
								if (token) {
									posthog.capture("resume_change_requested", {
										application_id: applicationId,
										choice: "original",
									});
								}
							})
						}
					/>
				) : (
					<ButtonRow three>
						<Button
							variant="ghost"
							className={OWN_HOVER}
							loading={doing === "skip"}
							disabled={doing !== null}
							onClick={() => skip(applicationId)}
						>
							Skip this job
						</Button>
						<Button
							variant="secondary"
							disabled={doing !== null}
							onClick={() => setChanging(true)}
						>
							Change it
						</Button>
						<Button
							loading={doing === "yes"}
							disabled={doing !== null}
							onClick={() =>
								decide("yes", async () => {
									await approve({ sessionToken: token, applicationId, seen });
									if (token) {
										posthog.capture("resume_approved", {
											application_id: applicationId,
											approving_sends: approvingSends,
										});
									}
								})
							}
						>
							{approvingSends === "no" ? "Approve" : "Approve and send"}
						</Button>
					</ButtonRow>
				)}
			</div>
		</div>
	);
}

/** Only makes sense right after the question before it. */
const FOLLOWS_UP = /^(if\b|please (explain|specify|elaborate|describe))/i;

type FormQuestion = FunctionReturnType<
	typeof api.applications.form
>["fields"][number];

/**
 * The questions still to answer, then the rest, each in the employer's order. A follow-up
 * stays with the question it belongs to. `open` is how many come first.
 */
function openFirst(fields: FormQuestion[]) {
	const groups: FormQuestion[][] = [];
	for (const field of fields) {
		const last = groups.at(-1);
		if (last && FOLLOWS_UP.test(field.label)) last.push(field);
		else groups.push([field]);
	}
	const isOpen = (group: FormQuestion[]) =>
		group.some((field) => !field.optional && field.initial === undefined);
	const first = groups.filter(isOpen).flat();
	const rest = groups.filter((group) => !isOpen(group)).flat();
	return { fields: [...first, ...rest], open: first.length };
}

/** The filled form, every answer editable, and the last Apply. */
export function FormReview({
	job,
	applicationId,
	applications,
	inPanel = false,
}: {
	job: JobMatch;
	applicationId: string;
	applications: Applications;
	/** Opened from the chat, where the open questions were already asked. */
	inPanel?: boolean;
}) {
	const { size } = useSizeContext();
	const { token } = useSession();
	const posthog = usePostHog();
	const { data, error, unreachable, reload, recheck } = useReview(
		useAction(api.applications.form),
		applicationId,
	);
	const submit = useAction(api.applications.submit);
	const { doing, problem, unchecked, decide, skip } = useDecision(
		applications,
		reload,
	);

	if (unchecked) return unchecked;
	if (error) return <WentWrong unreachable={unreachable} onRetry={reload} />;
	if (!data) {
		return (
			<>
				<Problem>{problem}</Problem>
				<Loading label="Loading the application form" />
			</>
		);
	}
	const { fixed, blocked, seen } = data;
	// In the chat they were already asked, so the form keeps its own order there.
	const { fields, open } = inPanel
		? { fields: data.fields, open: 0 }
		: openFirst(data.fields);
	const draft = applications.drafts[applicationId];
	const unanswered = fields.filter(
		(field) => !field.optional && field.initial === undefined,
	).length;
	const answered = fixed.length > 0 && (
		<dl className={cn("flex flex-col gap-3", typeClass("body", size))}>
			{fixed.map(({ label, value }) => (
				<div key={label}>
					<dt className="text-muted-foreground">{label}</dt>
					<dd className="whitespace-pre-wrap break-words">{value}</dd>
				</div>
			))}
		</dl>
	);
	return (
		<div className="flex flex-col gap-5">
			<Note>
				{inPanel
					? "This is what your application says. Change anything you like."
					: unanswered > 0
						? `${unanswered === 1 ? "One question needs" : `${unanswered} questions need`} your answer. Check the rest and change anything you like.`
						: fields.length
							? "Check your answers and change anything you like."
							: "The form asked nothing beyond your profile."}{" "}
				{inPanel ? "Send" : "Apply"} sends it to {job.companyName}.
			</Note>
			{(open === 0 || blocked.length > 0) && answered}
			{blocked.length > 0 ? (
				<AddOnTsenta
					items={blocked}
					place={`your application to ${job.companyName}`}
					onAdded={recheck}
				>
					<Button
						variant="ghost"
						size="compact"
						loading={doing === "skip"}
						onClick={() => skip(applicationId)}
					>
						Skip this job
					</Button>
				</AddOnTsenta>
			) : (
				<InlineForm
					key={seen}
					fields={fields}
					initial={Object.fromEntries(
						fields.map((field) => [
							field.label,
							draft && field.label in draft
								? draft[field.label]
								: field.initial,
						]),
					)}
					pinned={inPanel}
					divider={
						open > 0 && (open < fields.length || fixed.length > 0)
							? {
									before: open,
									content: (
										<div className="flex flex-col gap-5 border-t border-border pt-5">
											<h4
												className={cn(
													typeClass("subtitle", size),
													"text-foreground",
												)}
												style={{ fontVariationSettings: fontWeights.semibold }}
											>
												Check the rest
											</h4>
											{answered}
										</div>
									),
								}
							: undefined
					}
					onChange={(answers) => applications.setDraft(applicationId, answers)}
					sending={doing !== null}
					submitting={doing === "yes"}
					submitLabel={inPanel ? "Send" : "Apply"}
					skipLabel="Skip this job"
					onSkip={() => skip(applicationId)}
					onSubmit={(answers) =>
						decide("yes", async () => {
							await submit({
								sessionToken: token,
								applicationId,
								seen,
								answers: JSON.stringify(answers),
							});
							if (token) {
								posthog.capture("application_submitted", {
									application_id: applicationId,
									surface: inPanel ? "panel" : "review",
								});
							}
						})
					}
				/>
			)}
			<Problem>{problem}</Problem>
		</div>
	);
}

/** Why it wasn't sent, and another try. */
export function FailureNote({
	job,
	problem,
	applicationId,
	applications,
}: {
	job: JobMatch;
	/** It never started, for this reason. */
	problem?: ApplicationState["problem"];
	applicationId?: string;
	applications: Applications;
}) {
	const { size } = useSizeContext();
	const { token } = useSession();
	const posthog = usePostHog();
	const askAgent = useAskAgent();
	const load = useAction(api.applications.failure);
	const [reason, setReason] = useState<FunctionReturnType<
		typeof api.applications.failure
	> | null>(null);
	const [asked, setAsked] = useState(false);
	useEffect(() => {
		if (!applicationId) return;
		let current = true;
		load({ sessionToken: token, applicationId })
			.then(
				(next) => current && setReason(next),
				// It wasn't sent, whatever the reason.
				() => {},
			)
			.finally(() => current && setAsked(true));
		return () => {
			current = false;
		};
	}, [load, token, applicationId]);
	if (problem?.needsResume) {
		return (
			<AddResume
				stillMissing={problem.needsResume === "still"}
				onAdded={() => applications.begin([job.id])}
			/>
		);
	}
	if (problem?.picture === "coins") {
		return (
			<MochiScene
				kind="coins"
				action="Upgrade"
				onAction={() => {
					if (token) {
						posthog.capture("upgrade_clicked", { source: "out_of_coins" });
					}
					openTsenta("pricing");
				}}
			/>
		);
	}
	const never = problem ? problem.picture : reason?.never;
	if (never) {
		// Outside the chat this opens one.
		const find = applications.findSimilar;
		return (
			<MochiScene
				kind={never}
				action="Show similar jobs"
				onAction={() => (find ? find(job) : askAgent(similarJobs(job)))}
			/>
		);
	}
	if (problem?.unreachable) {
		return (
			<MochiScene
				kind="lost"
				action="Try again"
				onAction={() => applications.begin([job.id])}
			/>
		);
	}
	if (problem?.canRetry) {
		// Starting over is safe: a job is only ever started, and paid for, once.
		return (
			<MochiScene
				kind="crashed"
				action="Try again"
				onAction={() => applications.begin([job.id])}
			/>
		);
	}
	if (!problem) {
		if (!asked && applicationId) {
			return <Loading label="Checking what happened" />;
		}
		return (
			<div role="alert" className="flex flex-col items-start gap-3">
				<ChatText from="mochi">
					This one didn’t go through. Nothing was sent to {job.companyName}
					{reason?.refunded ? ", and you got your coin back." : "."}
				</ChatText>
				{reason?.canReapply !== false && (
					<Button
						variant="secondary"
						size="compact"
						onClick={() => applications.begin([job.id])}
					>
						Try again
					</Button>
				)}
			</div>
		);
	}
	return (
		<div role="alert">
			<h4
				className={cn(typeClass("subtitle", size), "text-foreground")}
				style={{ fontVariationSettings: fontWeights.semibold }}
			>
				This didn’t start
			</h4>
			<Note>{problem.message}</Note>
		</div>
	);
}
