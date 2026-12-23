import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useId, useState } from "react";
import { errorMessage } from "@/components/session";
import { TsentaLogo } from "@/components/tsenta-logo";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputOTP } from "@/components/ui/input-otp";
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
	const sendCode = useAction(api.auth.sendCode);
	const verifyCode = useAction(api.auth.verifyCode);
	const inputId = useId();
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
				onSignedIn(await verifyCode({ signupId: sent.signupId, code: typed }));
			} else {
				setSent(await sendCode({ email }));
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
		<main className="grid min-h-dvh place-items-center bg-surface-1 px-6 py-12">
			<div className="flex w-full max-w-[340px] flex-col">
				<TsentaLogo className="h-11 self-start" />
				<h1
					className={cn(typeClass("title", size), "mt-8 text-foreground")}
					style={{ fontVariationSettings: fontWeights.semibold }}
				>
					{sent ? "Check your email" : "Sign in to Tsenta"}
				</h1>
				<p
					className={cn(typeClass("body", size), "mt-1 text-muted-foreground")}
				>
					{sent
						? `Enter the 6-digit code sent to ${sent.sentTo}.`
						: ended
							? "Your Tsenta connection ended. Sign in again to carry on where you were."
							: "We’ll email you a code. If you’re new, this creates your Tsenta account."}
				</p>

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
		</main>
	);
}
