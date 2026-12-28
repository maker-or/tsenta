import {
	type CalendarMonth,
	type MonthCaptionProps,
	useDayPicker,
} from "@daypicker/react";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import { useIcons } from "@/lib/icon-context";

const MONTHS = Array.from({ length: 12 }, (_, month) =>
	new Date(2000, month, 1).toLocaleString("en-US", { month: "long" }),
);
/** Far enough back for a birthday, and ahead for anything a job asks. */
const YEARS_BACK = 100;
const YEARS_AHEAD = 10;

/** Small enough that September and a year fit above seven days. */
const TRIGGER = "min-w-0 gap-0.5 px-1.5 focus-visible:ring-inset";

function yearsShown(month: CalendarMonth) {
	const now = new Date().getFullYear();
	const shown = month.date.getFullYear();
	const first = Math.min(now - YEARS_BACK, shown);
	const last = Math.max(now + YEARS_AHEAD, shown);
	return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/**
 * The top of the calendar: a month and a year to choose, and the arrows. Fluid's own only
 * has the arrows, which makes a birthday hundreds of presses away.
 */
function DateCaption({
	calendarMonth,
	displayIndex: _,
	className: _className,
	children: _children,
	...props
}: MonthCaptionProps) {
	const { goToMonth, previousMonth, nextMonth } = useDayPicker();
	const icons = useIcons();
	const Chevron = icons["chevron-right"];
	const month = calendarMonth.date.getMonth();
	const year = calendarMonth.date.getFullYear();
	return (
		<div
			// Without this the calendar lights up the day nearest to the pointer.
			data-calendar-inert=""
			{...props}
			className="mb-1 flex h-(--cell-size) items-center justify-between"
		>
			<div className="flex">
				<Select
					size="compact"
					value={String(month)}
					onValueChange={(next) => goToMonth(new Date(year, Number(next), 1))}
				>
					<SelectTrigger
						variant="borderless"
						aria-label="Month"
						className={TRIGGER}
					/>
					<SelectContent>
						{MONTHS.map((name, index) => (
							<SelectItem key={name} index={index} value={String(index)}>
								{name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					size="compact"
					value={String(year)}
					onValueChange={(next) => goToMonth(new Date(Number(next), month, 1))}
				>
					<SelectTrigger
						variant="borderless"
						aria-label="Year"
						className={TRIGGER}
					/>
					<SelectContent>
						{yearsShown(calendarMonth).map((name, index) => (
							<SelectItem key={name} index={index} value={String(name)}>
								{String(name)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			<div className="flex">
				<Button
					type="button"
					variant="ghost"
					size="icon-compact"
					aria-label="Previous month"
					disabled={!previousMonth}
					onClick={() => previousMonth && goToMonth(previousMonth)}
				>
					<Chevron size={16} className="rotate-180" />
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-compact"
					aria-label="Next month"
					disabled={!nextMonth}
					onClick={() => nextMonth && goToMonth(nextMonth)}
				>
					<Chevron size={16} />
				</Button>
			</div>
		</div>
	);
}

/** For a date picker's `calendarProps`. */
export const PICK_MONTH_AND_YEAR = {
	components: { MonthCaption: DateCaption },
};
