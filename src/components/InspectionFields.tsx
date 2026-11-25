import { CalendarClock, Check, ClipboardCheck, ShieldCheck, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { cx } from "../lib/format";
import { Spinner } from "./Loading";

export interface CompletionFields {
  findings: string;
  actionsTaken: string;
  internalNotes: string;
  followUpDate: string;
  eabConfirmed: boolean;
}

export function CompleteInspectionForm({
  certified,
  onSubmit,
  busy = false,
  submitLabel = "Complete inspection",
  compact = false,
}: {
  certified: boolean;
  onSubmit: (fields: CompletionFields) => Promise<void> | void;
  busy?: boolean;
  submitLabel?: string;
  compact?: boolean;
}) {
  const [findings, setFindings] = useState("");
  const [actionsTaken, setActionsTaken] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [eabConfirmed, setEabConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (findings.trim().length < 10) {
      setError("Public findings need at least a sentence. This is what the reporter will see.");
      return;
    }
    setError(null);
    await onSubmit({
      findings: findings.trim(),
      actionsTaken: actionsTaken.trim(),
      internalNotes: internalNotes.trim(),
      followUpDate,
      eabConfirmed,
    });
  };

  return (
    <form className={cx("inspection-form", compact && "inspection-form-compact")} onSubmit={(event) => void submit(event)}>
      {error ? <div className="form-error" role="alert">{error}</div> : null}
      <label className="field">
        <span className="field-label">Public inspection findings <span className="required-mark">Required</span></span>
        <textarea
          value={findings}
          onChange={(event) => setFindings(event.target.value)}
          rows={4}
          minLength={10}
          maxLength={4000}
          required
          placeholder="What did you observe on site? Describe the trunk, canopy, exit holes, galleries, or absence of signs. This becomes part of the public tree record."
        />
        <span className="field-hint">Shared with the reporter and visible on the tree profile.</span>
      </label>
      <label className="field">
        <span className="field-label">Actions taken <span className="optional">Optional</span></span>
        <textarea
          value={actionsTaken}
          onChange={(event) => setActionsTaken(event.target.value)}
          rows={3}
          maxLength={3000}
          placeholder="e.g. Trap installed, sample collected, treatment scheduled, no action required at this visit."
        />
      </label>
      <details className="inspection-internal">
        <summary>Internal notes · not visible to the community</summary>
        <label className="field">
          <span className="field-label">Internal notes</span>
          <textarea
            value={internalNotes}
            onChange={(event) => setInternalNotes(event.target.value)}
            rows={3}
            maxLength={3000}
            placeholder="Case context, follow-up tasks, or coordination notes for your organization."
          />
        </label>
      </details>
      <div className="form-grid two">
        <label className="field">
          <span className="field-label">Follow-up date <span className="optional">Optional</span></span>
          <input type="date" value={followUpDate} onChange={(event) => setFollowUpDate(event.target.value)} />
        </label>
        <label className={cx("confirm-eab-choice", eabConfirmed && "is-selected", !certified && "is-disabled")}>
          <input
            type="checkbox"
            checked={eabConfirmed}
            onChange={(event) => setEabConfirmed(event.target.checked)}
            disabled={!certified}
          />
          <span className="confirm-eab-icon"><ShieldCheck size={19} /></span>
          <span>
            <strong>EAB confirmed by a certified professional</strong>
            <small>
              {certified
                ? "Only check this when field evidence supports emerald ash borer. It changes the public tree status."
                : "Your account is not certified to confirm EAB. A certified professional must complete that decision."}
            </small>
          </span>
        </label>
      </div>
      {!certified ? (
        <p className="form-inline-warning"><TriangleAlert size={14} /> You can record findings without confirming EAB.</p>
      ) : null}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? <><Spinner size={16} /> Saving…</> : <><ClipboardCheck size={16} /> {submitLabel}</>}
      </button>
    </form>
  );
}

function localDateTimeValue(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function ScheduleInspectionForm({
  onSubmit,
  busy = false,
  initialNotes = "",
  submitLabel = "Schedule inspection",
  defaultDate,
}: {
  onSubmit: (fields: { scheduledFor: string; internalNotes: string }) => Promise<void> | void;
  busy?: boolean;
  initialNotes?: string;
  submitLabel?: string;
  defaultDate?: string | null;
}) {
  const [scheduledFor, setScheduledFor] = useState(() => {
    if (defaultDate) return localDateTimeValue(new Date(defaultDate));
    const date = new Date();
    date.setDate(date.getDate() + 2);
    date.setHours(10, 0, 0, 0);
    return localDateTimeValue(date);
  });
  const [internalNotes, setInternalNotes] = useState(initialNotes);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!scheduledFor) {
      setError("Choose a date and time for the visit.");
      return;
    }
    if (Number.isNaN(new Date(scheduledFor).getTime())) {
      setError("That date could not be read. Choose another.");
      return;
    }
    setError(null);
    await onSubmit({ scheduledFor, internalNotes: internalNotes.trim() });
  };

  return (
    <form className="inspection-form" onSubmit={(event) => void submit(event)}>
      {error ? <div className="form-error" role="alert">{error}</div> : null}
      <label className="field">
        <span className="field-label">Visit date & time</span>
        <span className="input-with-icon">
          <CalendarClock size={17} />
          <input
            type="datetime-local"
            value={scheduledFor}
            onChange={(event) => setScheduledFor(event.target.value)}
            required
          />
        </span>
      </label>
      <label className="field">
        <span className="field-label">Field notes for the team <span className="optional">Optional</span></span>
        <textarea
          value={internalNotes}
          onChange={(event) => setInternalNotes(event.target.value)}
          rows={3}
          maxLength={3000}
          placeholder="Access details, equipment needed, or who is attending."
        />
      </label>
      <p className="form-inline-note"><Check size={14} /> The reporter is notified that an inspection has been scheduled.</p>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? <><Spinner size={16} /> Saving…</> : <><CalendarClock size={16} /> {submitLabel}</>}
      </button>
    </form>
  );
}
