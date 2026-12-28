import { usePostHog } from "@posthog/react";
import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useId, useState } from "react";
import { errorMessage } from "@/components/session";
import { SignInMochis } from "@/components/sign-in-mochis";
import { TsentaLogo } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputOTP } from "@/components/ui/input-otp";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { fontWeights } from "@/lib/font-weight";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export function SignIn({
	ended = false,
	onSignedIn,
}: {
	/** They were signed in, and didn't sign out themselves. */
	ended?: boolean;
	onSignedIn: (token: string) => void;
}) {
	const { size } = useSizeContext();
	const posthog = usePostHog();
	const sendCode = useAction(api.auth.sendCode);
	const verifyCode = useAction(api.auth.verifyCode);
	const inputId = useId();
	const keyboard = useKeyboardHeight();
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [sent, setSent] = useState<{
		signupId: Id<"signups">;
		sentTo: string;
	} | null>(null);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function submit(typed = code) {
		if (pending) return;
		setError(null);
		setPending(true);
		try {
			if (sent) {
				const token = await verifyCode({
					signupId: sent.signupId,
					code: typed,
				});
				posthog.capture("signed_in", { after_session_ended: ended });
				onSignedIn(token);
			} else {
				setSent(await sendCode({ email }));
				posthog.capture("sign_in_code_requested");
			}
		} catch (cause) {
			setError(errorMessage(cause));
			if (
				cause instanceof ConvexError &&
				(cause.data as { code?: string }).code === "code_expired"
			) {
				setSent(null);
				setCode("");
			}
		} finally {
			setPending(false);
		}
	}

	return (
		<main
			className="flex min-h-dvh flex-col bg-surface-1"
			style={
				keyboard ? { minHeight: `calc(100dvh - ${keyboard}px)` } : undefined
			}
		>
			{/* As much room above as below, so the form is centered until the window is short. */}
			<div className="flex-[1_1_0px]" />
			<div className="mx-auto flex w-full max-w-[388px] flex-col px-6 py-10">
				<TsentaLogo className="h-11 self-start" />
				<h1
					className={cn(typeClass("title", size), "mt-8 text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{sent ? "Check your email" : "Sign in to Tsenta"}
				</h1>
				{(sent || ended) && (
					<p
						className={cn(
							typeClass("body", size),
							"mt-1 text-muted-foreground",
						)}
					>
						{sent
							? `Enter the 6-digit code sent to ${sent.sentTo}.`
							: "Your Tsenta connection ended. Sign in again to carry on where you were."}
					</p>
				)}

				<form
					className="mt-6 flex flex-col gap-4"
					onSubmit={(event: FormEvent) => {
						event.preventDefault();
						submit();
					}}
					noValidate
				>
					<Field key={sent ? "code" : "email"} data-invalid={!!error}>
						<FieldLabel htmlFor={inputId}>{sent ? "Code" : "Email"}</FieldLabel>
						{sent ? (
							<InputOTP
								id={inputId}
								autoFocus
								aria-invalid={!!error}
								readOnly={pending}
								value={code}
								onChange={(value) => {
									setCode(value);
									setError(null);
								}}
								// The last digit signs them in; the button is for trying again.
								onComplete={submit}
							/>
						) : (
							<Input
								id={inputId}
								type="email"
								autoComplete="email"
								autoCapitalize="none"
								autoCorrect="off"
								enterKeyHint="send"
								className="max-md:text-base"
								aria-invalid={!!error}
								value={email}
								onChange={(event) => {
									setEmail(event.target.value);
									setError(null);
								}}
							/>
						)}
						{error && <FieldError>{error}</FieldError>}
					</Field>
					<Button
						type="submit"
						variant="primary"
						loading={pending}
						disabled={sent ? code.length !== 6 : !email.trim()}
					>
						{sent ? "Sign in" : "Send code"}
					</Button>
					{sent && (
						<Button
							type="button"
							variant="ghost"
							disabled={pending}
							onClick={() => {
								setSent(null);
								setCode("");
								setError(null);
							}}
						>
							Use a different email
						</Button>
					)}
				</form>
			</div>
			<div className="flex flex-[1_1_0px] flex-col justify-end">
				<SignInMochis />
			</div>
		</main>
	);
}
