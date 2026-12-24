import {
	Children,
	type ComponentProps,
	cloneElement,
	isValidElement,
	type ReactElement,
	type ReactNode,
} from "react";
import {
	type Components,
	defaultRemarkPlugins,
	Streamdown,
	type StreamdownProps,
} from "streamdown/core";
import { WrittenMail } from "@/components/mail-card";
import { CodeBlock } from "@/components/ui/code-block";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { typeClass, useSizeContext } from "@/lib/size-context";
import { cn } from "@/lib/utils";

type MarkdownNode = {
	type: string;
	value?: string;
	url?: string;
	children?: MarkdownNode[];
	position?: { start: { offset?: number }; end: { offset?: number } };
};

/** The lines of a text or code node, with a break between them. */
function splitLines(type: string, text: string): MarkdownNode[] {
	return text
		.split("\n")
		.flatMap((value, index) => [
			...(index > 0 ? [{ type: "break" }] : []),
			...(value.trim() || (value && type === "text")
				? [{ type, value: type === "text" ? value : value.trim() }]
				: []),
		]);
}

/**
 * A web address alone in inline code becomes a link: models often write them that
 * way. Stray backticks after it are dropped.
 */
function linkAddress(node: MarkdownNode): MarkdownNode {
	const url =
		node.type === "inlineCode" &&
		node.value?.trim().match(/^(https?:\/\/[^\s`]+)`*$/i)?.[1];
	return url
		? { type: "link", url, children: [{ type: "inlineCode", value: url }] }
		: node;
}

/**
 * Shows every line break, and links addresses in code. Markdown joins lines split by a single one, but in a
 * chat a new line is meant as one. That goes for one inside inline code too: a
 * stray backtick there would otherwise swallow the break and leave an empty box.
 * `<br>` is the only HTML models use for layout, mostly inside table cells.
 */
function chatMarkdown() {
	return (tree: MarkdownNode, file: { toString(): string }) => {
		const source = file.toString();
		const visit = (node: MarkdownNode) => {
			node.children = node.children?.flatMap((child): MarkdownNode[] => {
				if (child.type === "html" && /^<br\s*\/?>$/i.test(child.value ?? "")) {
					return [{ type: "break" }];
				}
				if (child.type === "text" && child.value?.includes("\n")) {
					return splitLines("text", child.value);
				}
				if (child.type === "inlineCode") {
					// The node's own value has spaces where the breaks were.
					const written = source
						.slice(child.position?.start.offset, child.position?.end.offset)
						.replace(/^(`+)([\s\S]*)\1$/, "$2")
						// In a quote, each new line starts with its marker.
						.replace(/\n[ \t]*(?:>[ \t]?)+/g, "\n");
					const lines =
						child.position && written.includes("\n")
							? splitLines("inlineCode", written)
							: [child];
					return node.type === "link" ? lines : lines.map(linkAddress);
				}
				visit(child);
				return [child];
			});
		};
		visit(tree);
	};
}

const REMARK_PLUGINS: StreamdownProps["remarkPlugins"] = [
	...Object.values(defaultRemarkPlugins),
	chatMarkdown,
];

function FencedCode({ children }: { children?: ReactNode }) {
	const code = Children.toArray(children).find(isValidElement) as
		| ReactElement<{ className?: string; children?: ReactNode }>
		| undefined;
	const language = code?.props.className?.match(/language-(\S+)/)?.[1];
	const text = Children.toArray(code?.props.children)
		.join("")
		.replace(/\n$/, "");
	if (language === "email") return <WrittenMail>{text}</WrittenMail>;
	return (
		<CodeBlock
			className="not-typeset"
			code={text}
			language={language}
			hideHeader={!language}
		/>
	);
}

/** Rows need their position for the table's hover highlight. */
function BodyRows({ children }: { children?: ReactNode }) {
	return (
		<TableBody>
			{Children.toArray(children)
				.filter(isValidElement)
				.map((row, index) =>
					cloneElement(row as ReactElement<{ index?: number }>, { index }),
				)}
		</TableBody>
	);
}

function MarkdownLink({ href, children }: ComponentProps<"a">) {
	// The address is still arriving.
	if (!href || href.startsWith("streamdown:")) return <span>{children}</span>;
	return (
		<a href={href} target="_blank" rel="noopener noreferrer">
			{children}
		</a>
	);
}

/**
 * Markdown to Fluid. Elements named by a string are plain tags that Fluid's
 * `.typeset` styles; naming them turns off Streamdown's own styling.
 */
const COMPONENTS: Components = {
	h1: "h1",
	h2: "h2",
	h3: "h3",
	h4: "h4",
	h5: "h5",
	h6: "h6",
	p: "p",
	strong: "strong",
	ul: "ul",
	ol: "ol",
	li: "li",
	blockquote: "blockquote",
	hr: "hr",
	sup: "sup",
	sub: "sub",
	section: "section",
	code: "code",
	pre: ({ children }) => <FencedCode>{children}</FencedCode>,
	a: ({ href, children }) => (
		<MarkdownLink href={href}>{children}</MarkdownLink>
	),
	// Never loaded: a posting could get the agent to write an image address that
	// carries the chat to someone else's server.
	img: ({ alt }) => (alt ? <span>{alt}</span> : null),
	table: ({ children }) => (
		<ScrollArea
			orientation="horizontal"
			className="typeset-scroll w-full [overflow-wrap:normal]"
			viewportClassName="scroll-fade-x"
		>
			{/* As wide as its text, up to a limit per cell: it scrolls on a phone
			    instead of squeezing every column to one word. */}
			<Table className="my-0 min-w-max">{children}</Table>
		</ScrollArea>
	),
	thead: ({ children }) => <TableHeader>{children}</TableHeader>,
	tbody: ({ children }) => <BodyRows>{children}</BodyRows>,
	tr: ({ children, ...props }) => (
		<TableRow index={(props as { index?: number }).index}>{children}</TableRow>
	),
	th: ({ children, style }) => <TableHead style={style}>{children}</TableHead>,
	td: ({ children, style }) => (
		<TableCell className="max-w-64" style={style}>
			{children}
		</TableCell>
	),
};

const isRow = (line: string | undefined) => /^\s*\|/.test(line ?? "");
const cellCount = (row: string) =>
	row
		.trim()
		.replace(/^\||(?<!\\)\|$/g, "")
		.split(/(?<!\\)\|/).length;

/**
 * Holds back what can't be drawn yet: a table's header until the line under it
 * is complete (until then it is only text full of pipes), and markers with
 * nothing after them. Streamdown closes everything else itself.
 */
function settled(text: string) {
	const lines = text.split("\n");
	const fences = lines.filter((line) => /^\s*(```|~~~)/.test(line)).length;
	// In open code only the closing fence, half typed, isn't code.
	if (fences % 2 === 1) return text.replace(/\n\s*(`{1,2}|~{1,2})$/, "");
	// A line that has just ended leaves an empty one after it.
	if (lines.length > 1 && lines.at(-1) === "") lines.pop();

	let start = lines.length;
	while (start > 0 && isRow(lines[start - 1])) start--;
	const [header, rule] = lines.slice(start);
	if (header !== undefined) {
		const drawn =
			rule !== undefined &&
			/^[\s|:-]+$/.test(rule) &&
			/-[\s:]*\|?\s*$/.test(rule) &&
			cellCount(rule) === cellCount(header);
		if (!drawn && lines.length - start <= 2) {
			return lines.slice(0, start).join("\n");
		}
	}
	return text.replace(/(^|[\s|(])(\*{1,3}|_{1,3}|~{1,2}|`{1,3}|!?\[)$/, "$1");
}

/** An agent reply. `streaming` while its text is still arriving. */
export function AgentMarkdown({
	children,
	streaming,
}: {
	children: string;
	streaming: boolean;
}) {
	const { size } = useSizeContext();
	return (
		<Streamdown
			className={cn(
				"typeset w-full min-w-0 text-foreground",
				size === "compact" && "typeset-compact",
				typeClass("subtitle", size),
				// Streamdown spaces its blocks itself; this hands that to typeset.
				"*:my-[revert-layer]",
			)}
			components={COMPONENTS}
			remarkPlugins={REMARK_PLUGINS}
			parseIncompleteMarkdown={streaming}
			isAnimating={streaming}
			controls={false}
		>
			{streaming ? settled(children) : children}
		</Streamdown>
	);
}
