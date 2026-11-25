import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FlaskConical,
  Leaf,
  LockKeyhole,
  MapPin,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  TreeDeciduous,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../api";
import AiAnalysisCard from "../components/AiAnalysisCard";
import { Spinner } from "../components/Loading";
import LocationPicker from "../components/LocationPicker";
import PageHeader from "../components/PageHeader";
import PhotoCapture from "../components/PhotoCapture";
import TreeFace from "../components/TreeFace";
import { TreeStatusBadge } from "../components/StatusBadge";
import { useConfig } from "../context/ConfigContext";
import { useToast } from "../context/ToastContext";
import { ASH_SPECIES } from "../lib/constants";
import { cx, relativeTime } from "../lib/format";
import { useApiData, useDocumentTitle } from "../lib/useApi";
import type {
  AiAnalysis,
  Badge,
  Observation,
  Report,
  TreeDetail,
  TreeSummary,
} from "../types";

interface TreeCreateResponse {
  tree: TreeSummary;
  observationId: number | null;
  pointsAwarded: Array<{ label: string; points: number }>;
  newBadges: Badge[];
}

interface ObservationResponse {
  observation: Observation;
  tree: TreeSummary;
  pointsAwarded: Array<{ label: string; points: number }>;
  newBadges: Badge[];
}

interface ReportResponse {
  report: Report;
  delivery: {
    delivered: boolean;
    organizationName: string | null;
    message: string;
  };
}

interface Outcome {
  mode: "report" | "observation";
  tree: TreeSummary;
  report?: Report;
  delivery?: ReportResponse["delivery"];
  pointsAwarded: Array<{ label: string; points: number }>;
  newBadges: Badge[];
}

const stepLabels = ["Photograph", "Screen", "Tree details", "Send"];

export default function Scan() {
  useDocumentTitle("Scan a tree");
  const { config } = useConfig();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const treeQuery = Number(searchParams.get("tree")) || null;
  const detail = useApiData<TreeDetail>(treeQuery ? `/api/trees/${treeQuery}` : null);
  const treeList = useApiData<{ trees: TreeSummary[] }>("/api/trees");

  const [step, setStep] = useState(1);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [existingTree, setExistingTree] = useState<TreeSummary | null>(null);
  const [existingSearch, setExistingSearch] = useState("");
  const [species, setSpecies] = useState(ASH_SPECIES[0].value);
  const [lat, setLat] = useState(config?.pilotArea.center.lat ?? 44.976);
  const [lng, setLng] = useState(config?.pilotArea.center.lng ?? -93.292);
  const [locationLabel, setLocationLabel] = useState("");
  const [shareExact, setShareExact] = useState(false);
  const [description, setDescription] = useState("");
  const [requestInspection, setRequestInspection] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [createdTreeId, setCreatedTreeId] = useState<number | null>(null);
  const [createdTree, setCreatedTree] = useState<TreeSummary | null>(null);
  const [createdObservationId, setCreatedObservationId] = useState<number | null>(null);

  useEffect(() => {
    if (config) {
      setLat((current) => (current === 44.976 ? config.pilotArea.center.lat : current));
      setLng((current) => (current === -93.292 ? config.pilotArea.center.lng : current));
    }
  }, [config]);

  useEffect(() => {
    if (detail.data?.tree && treeQuery) {
      setExistingTree(detail.data.tree);
      setMode("existing");
    }
  }, [detail.data, treeQuery]);

  useEffect(() => {
    if (analysis) setRequestInspection(analysis.riskScore >= 7);
  }, [analysis]);

  const speciesMeta = ASH_SPECIES.find((entry) => entry.value === species) || ASH_SPECIES[0];
  const availableTrees = useMemo(() => {
    const list = treeList.data?.trees ?? [];
    if (!existingSearch.trim()) return list;
    const q = existingSearch.toLowerCase().trim();
    return list.filter((tree) =>
      [tree.code, tree.commonName, tree.locationLabel, tree.owner.name].join(" ").toLowerCase().includes(q),
    );
  }, [treeList.data, existingSearch]);

  const resetFlow = (clearTree = false) => {
    setStep(1);
    setPhotoUrl(null);
    setNotes("");
    setAnalysis(null);
    setAnalysisError(null);
    setDescription("");
    setRequestInspection(false);
    setSubmitError(null);
    setOutcome(null);
    setCreatedTreeId(null);
    setCreatedTree(null);
    setCreatedObservationId(null);
    if (clearTree) {
      setExistingTree(null);
      setMode("new");
      setSearchParams({}, { replace: true });
    } else if (treeQuery) {
      setSearchParams({}, { replace: true });
    }
  };

  const runAnalysis = async () => {
    if (!photoUrl) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const result = await api.post<AiAnalysis & { analysisId: string }>("/api/ai/analyze", {
        photoUrl,
        notes,
      });
      setAnalysis(result);
      setStep(2);
    } catch (error) {
      setAnalysisError(errorMessage(error));
    } finally {
      setAnalyzing(false);
    }
  };

  const goToTree = () => {
    if (!analysis) return;
    const nextDescription = [
      notes.trim(),
      `Preliminary screening: ${analysis.summary}`,
      analysis.recommendedAction,
    ]
      .filter(Boolean)
      .join("\n\n");
    if (!description.trim()) setDescription(nextDescription);
    setStep(3);
  };

  const goToReview = () => {
    if (mode === "new") {
      if (!locationLabel.trim()) {
        showToast({
          title: "Add a location description",
          message: "A street, park, or landmark helps professionals find the tree without exposing a private address.",
          tone: "error",
        });
        return;
      }
    } else if (!existingTree) {
      showToast({ title: "Choose a tree", message: "Select an existing tree or register a new one.", tone: "error" });
      return;
    }
    setStep(4);
  };

  const ensureTreeAndObservation = async () => {
    let tree: TreeSummary;
    let observationId: number | null = createdObservationId;

    if (createdTreeId) {
      tree =
        createdTree ||
        existingTree ||
        (treeList.data?.trees.find((item) => item.id === createdTreeId) as TreeSummary) ||
        (detail.data?.tree as TreeSummary);
    } else if (mode === "new") {
      const result = await api.post<TreeCreateResponse>("/api/trees", {
        species: speciesMeta.value,
        commonName: speciesMeta.label,
        lat,
        lng,
        locationLabel: locationLabel.trim(),
        privacy: shareExact ? "public" : "restricted",
        landAccess: shareExact,
        analysisId: analysis?.analysisId,
        photoUrl,
        notes,
        requestInspection,
      });
      tree = result.tree;
      observationId = result.observationId;
      setCreatedTreeId(tree.id);
      setCreatedTree(tree);
      setCreatedObservationId(observationId);
      if (result.newBadges.length) {
        showToast({
          title: "New badge earned",
          message: result.newBadges.map((badge) => badge.name).join(" · "),
          tone: "success",
        });
      }
    } else {
      if (!existingTree) throw new Error("Choose a tree first.");
      const result = await api.post<ObservationResponse>(`/api/trees/${existingTree.id}/observations`, {
        analysisId: analysis?.analysisId,
        photoUrl,
        notes,
      });
      tree = result.tree;
      observationId = result.observation.id;
      setExistingTree(result.tree);
      setCreatedTreeId(result.tree.id);
      setCreatedTree(result.tree);
      setCreatedObservationId(observationId);
      if (result.newBadges.length) {
        showToast({
          title: "New badge earned",
          message: result.newBadges.map((badge) => badge.name).join(" · "),
          tone: "success",
        });
      }
    }

    return { tree, observationId };
  };

  const submit = async (withReport: boolean) => {
    if (description.trim().length < 10) {
      showToast({
        title: "Add a short description",
        message: "A sentence about what you noticed helps a professional triage the observation.",
        tone: "error",
      });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { tree, observationId } = await ensureTreeAndObservation();
      if (!withReport) {
        setOutcome({
          mode: "observation",
          tree,
          pointsAwarded: [],
          newBadges: [],
        });
        showToast({ title: "Observation saved", message: "The tree record has been updated.", tone: "success" });
        setStep(5);
        return;
      }
      const result = await api.post<ReportResponse>("/api/reports", {
        treeId: tree.id,
        observationId: observationId || undefined,
        analysisId: analysis?.analysisId,
        description: description.trim(),
        requestInspection,
      });
      let freshTree = tree;
      try {
        const fresh = await api.get<TreeDetail>(`/api/trees/${tree.id}`);
        freshTree = fresh.tree;
        setCreatedTree(fresh.tree);
        setExistingTree((current) => (current && current.id === fresh.tree.id ? fresh.tree : current));
      } catch {
        // The report itself succeeded; a stale tree summary should not turn the flow into an error.
      }
      setOutcome({
        mode: "report",
        tree: freshTree,
        report: result.report,
        delivery: result.delivery,
        pointsAwarded: [],
        newBadges: [],
      });
      showToast({
        title: result.delivery.delivered ? "Report delivered" : "Report saved — not delivered",
        message: result.delivery.message,
        tone: result.delivery.delivered ? "success" : "info",
      });
      setStep(5);
    } catch (error) {
      setSubmitError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const modeTitle = treeQuery ? "Add a new observation" : "Scan an ash tree";
  const selectedTree = mode === "existing" ? existingTree : null;

  return (
    <div className="scan-page">
      <PageHeader
        eyebrow={modeTitle}
        title={step === 5 ? "Observation complete." : "Look closely. Share clearly."}
        description={
          step === 5
            ? "The record is saved. Here is exactly what happened next."
            : "A clear photo, a short note, and an honest screening. AshGuard never claims to diagnose a tree."
        }
        actions={
          step < 5 ? (
            <span className="ai-pill">
              <FlaskConical size={15} /> {config?.aiMode === "live" ? "Live AI · preliminary" : "Demo screening mode"}
            </span>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => resetFlow(true)}>
              <ScanLine size={16} /> Scan another tree
            </button>
          )
        }
      />

      {step < 5 ? (
        <ol className="scan-steps" aria-label="Scan progress">
          {stepLabels.map((label, index) => {
            const number = index + 1;
            const complete = step > number;
            const active = step === number;
            return (
              <li key={label} className={cx(complete && "is-complete", active && "is-active")}>
                <span className="scan-step-number">{complete ? <Check size={14} /> : number}</span>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      ) : null}

      {step === 1 ? (
        <div className="scan-layout">
          <section className="scan-card scan-photo-card">
            <div className="scan-card-head">
              <span className="scan-card-icon"><ScanLine size={20} /></span>
              <div>
                <h2>Photograph the tree</h2>
                <p>One clear image is enough. Capture the trunk, a patch of bark, or the canopy.</p>
              </div>
            </div>
            <PhotoCapture
              photoUrl={photoUrl}
              onUploaded={(photo) => {
                setPhotoUrl(photo.url);
                setAnalysis(null);
                setAnalysisError(null);
              }}
              onClear={() => {
                setPhotoUrl(null);
                setAnalysis(null);
                setAnalysisError(null);
              }}
            />
            <label className="field">
              <span className="field-label">What did you notice? <span className="optional">Optional</span></span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="e.g. Several small D-shaped holes low on the trunk. Bark is flaking nearby."
                rows={4}
                maxLength={1200}
              />
              <span className="field-hint">{notes.length}/1200 · These field notes stay with the tree observation.</span>
            </label>

            {treeQuery && detail.data?.tree ? (
              <div className="scan-context-tree">
                <TreeFace expression={detail.data.tree.expression} color={detail.data.tree.statusColor} size={38} />
                <div>
                  <span>Adding to existing tree</span>
                  <strong>{detail.data.tree.code} · {detail.data.tree.commonName}</strong>
                </div>
                <TreeStatusBadge status={detail.data.tree.monitoringStatus} label={detail.data.tree.statusShort} confirmed={detail.data.tree.confirmedEab} size="sm" />
              </div>
            ) : null}

            {analysisError ? <div className="form-error" role="alert">{analysisError}</div> : null}

            <div className="scan-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => void runAnalysis()}
                disabled={!photoUrl || analyzing}
              >
                {analyzing ? <><Spinner size={17} /> Screening photograph…</> : <>Screen this photo <ArrowRight size={17} /></>}
              </button>
              <p className="scan-actions-note">
                <ShieldCheck size={14} /> Preliminary screening only. A professional decides what happens next.
              </p>
            </div>
          </section>

          <aside className="scan-side">
            <div className={cx("ai-mode-side-card", config?.aiMode === "live" ? "live" : "demo")}>
              <span className="ai-mode-side-icon">
                <FlaskConical size={20} />
              </span>
              <div>
                <strong>{config?.aiMode === "live" ? "Live AI configured" : "Demonstration mode"}</strong>
                <p>{config?.aiStatus || "Screening mode is shown here before you submit a photo."}</p>
              </div>
            </div>
            <div className="scan-tips-card">
              <h3><Sparkles size={16} /> What makes a useful photo</h3>
              <ul>
                <li><Check size={14} /> Fill the frame with bark or canopy.</li>
                <li><Check size={14} /> Use daylight and hold steady.</li>
                <li><Check size={14} /> Include a wider shot for context.</li>
                <li><Check size={14} /> Avoid faces, plates, and house numbers.</li>
              </ul>
            </div>
            <div className="scan-privacy-card">
              <LockKeyhole size={18} />
              <div>
                <strong>You control the location</strong>
                <p>Private yards can be recorded with a protected, approximate map position. Exact coordinates are limited to authorized reviewers.</p>
              </div>
            </div>
            <div className="scan-eab-note">
              <Leaf size={17} />
              <p>An ash may show exit holes, thinning crowns, or woodpecker damage for reasons unrelated to EAB. A qualified professional must inspect the tree.</p>
            </div>
          </aside>
        </div>
      ) : null}

      {step === 2 && analysis ? (
        <div className="scan-screen-layout">
          <div className="scan-screen-main">
            <AiAnalysisCard analysis={analysis} />
            <div className="scan-screen-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={goToTree}
              >
                Continue with this observation <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setStep(1);
                  setAnalysis(null);
                }}
              >
                <ArrowLeft size={16} /> Retake or replace photo
              </button>
            </div>
          </div>
          <aside className="scan-screen-side">
            {photoUrl ? (
              <div className="scan-photo-thumb">
                <img src={photoUrl} alt="Uploaded tree observation" />
                <span>Your photo</span>
              </div>
            ) : null}
            <div className="scan-next-card">
              <h3>What happens next</h3>
              <ol className="scan-next-list">
                <li><span>1</span><div><strong>Describe the tree</strong><p>Add a location, choose the ash species, and protect the location if needed.</p></div></li>
                <li><span>2</span><div><strong>Review the record</strong><p>You decide whether to save an observation or ask a professional to review it.</p></div></li>
                <li><span>3</span><div><strong>Follow the response</strong><p>Status changes and public findings appear on the tree profile.</p></div></li>
              </ol>
            </div>
            <div className="scan-honesty-note">
              <TriangleAlert size={16} />
              <p><strong>Screening is not a diagnosis.</strong> The score weighs visible symptoms only. Only a certified professional can confirm EAB.</p>
            </div>
          </aside>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="scan-details-layout">
          <section className="scan-card">
            <div className="scan-card-head">
              <span className="scan-card-icon"><TreeDeciduous size={20} /></span>
              <div>
                <h2>Which tree is this?</h2>
                <p>Register a new tree, or attach the observation to one already on the map.</p>
              </div>
            </div>

            <div className="segmented-control scan-tree-mode">
              <button type="button" className={mode === "new" ? "is-active" : ""} onClick={() => setMode("new")}>
                <Sprout size={16} /> New tree
              </button>
              <button type="button" className={mode === "existing" ? "is-active" : ""} onClick={() => setMode("existing")}>
                <Users size={16} /> Existing tree
              </button>
            </div>

            {mode === "new" ? (
              <div className="scan-tree-form">
                <div className="form-grid two">
                  <label className="field">
                    <span className="field-label">Ash species</span>
                    <select value={species} onChange={(event) => setSpecies(event.target.value)}>
                      {ASH_SPECIES.map((entry) => (
                        <option key={entry.value} value={entry.value}>{entry.label} · {entry.scientific}</option>
                      ))}
                    </select>
                    <span className="field-hint">Unsure? Choose “Ash · species not confirmed.”</span>
                  </label>
                  <label className="field">
                    <span className="field-label">Location description</span>
                    <input
                      type="text"
                      value={locationLabel}
                      onChange={(event) => setLocationLabel(event.target.value)}
                      placeholder="e.g. Lakeview Park · north grove"
                      maxLength={180}
                      required
                    />
                    <span className="field-hint">A place name or landmark, not a private street address.</span>
                  </label>
                </div>
                <div className="field">
                  <span className="field-label">Place the tree on the map</span>
                  <LocationPicker
                    lat={lat}
                    lng={lng}
                    onChange={(nextLat, nextLng) => {
                      setLat(nextLat);
                      setLng(nextLng);
                    }}
                    defaultCenter={[config?.pilotArea.center.lat ?? 44.976, config?.pilotArea.center.lng ?? -93.292]}
                  />
                </div>
                <label className={cx("privacy-choice", shareExact && "is-selected")}>
                  <input
                    type="checkbox"
                    checked={shareExact}
                    onChange={(event) => setShareExact(event.target.checked)}
                  />
                  <span className="privacy-choice-icon">
                    {shareExact ? <MapPin size={18} /> : <LockKeyhole size={18} />}
                  </span>
                  <span>
                    <strong>Share this exact location on the community map</strong>
                    <small>
                      Only select this on public land or with the landowner's permission. Otherwise AshGuard stores the
                      exact point privately and shows an approximate area.
                    </small>
                  </span>
                </label>
              </div>
            ) : (
              <div className="scan-existing">
                <label className="search-field">
                  <Search size={16} />
                  <input
                    type="search"
                    value={existingSearch}
                    onChange={(event) => setExistingSearch(event.target.value)}
                    placeholder="Search trees by code or place…"
                    aria-label="Search existing trees"
                  />
                </label>
                {detail.loading ? <div className="scan-inline-loading"><Spinner /> Loading the selected tree…</div> : null}
                {selectedTree ? (
                  <div className="scan-selected-tree">
                    <TreeFace expression={selectedTree.expression} color={selectedTree.statusColor} size={52} />
                    <div className="scan-selected-tree-copy">
                      <span className="mono-label">{selectedTree.code}</span>
                      <strong>{selectedTree.commonName}</strong>
                      <span>{selectedTree.locationLabel}</span>
                    </div>
                    <TreeStatusBadge status={selectedTree.monitoringStatus} label={selectedTree.statusShort} confirmed={selectedTree.confirmedEab} size="sm" />
                    <button type="button" className="text-button small" onClick={() => setExistingTree(null)}>Change</button>
                  </div>
                ) : (
                  <div className="scan-existing-list">
                    {availableTrees.length ? (
                      availableTrees.map((tree) => (
                        <button
                          type="button"
                          key={tree.id}
                          className="scan-existing-row"
                          onClick={() => setExistingTree(tree)}
                        >
                          <TreeFace expression={tree.expression} color={tree.statusColor} size={34} />
                          <span>
                            <strong>{tree.code} · {tree.commonName}</strong>
                            <small>{tree.locationLabel}</small>
                          </span>
                          <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
                          <ChevronRight size={16} />
                        </button>
                      ))
                    ) : (
                      <p className="scan-empty-list">No tree matches that search. Register a new tree instead.</p>
                    )}
                  </div>
                )}
                <p className="field-hint">
                  You can only add observations to trees visible to your account. Private trees belong to their
                  reporter unless you are an authorized professional.
                </p>
              </div>
            )}

            <div className="scan-actions split">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(2)}>
                <ArrowLeft size={16} /> Back to screening
              </button>
              <button type="button" className="btn btn-primary btn-lg" onClick={goToReview}>
                Review the record <ArrowRight size={17} />
              </button>
            </div>
          </section>

          <aside className="scan-side">
            <div className="scan-summary-card">
              <h3>Observation summary</h3>
              {photoUrl ? <img src={photoUrl} alt="Selected tree observation" className="scan-summary-photo" /> : null}
              <dl>
                <div><dt>Species</dt><dd>{mode === "new" ? speciesMeta.label : selectedTree?.commonName || "Choose a tree"}</dd></div>
                <div><dt>Location</dt><dd>{mode === "new" ? locationLabel || "Add a description" : selectedTree?.locationLabel || "—"}</dd></div>
                <div><dt>Privacy</dt><dd>{mode === "new" ? shareExact ? "Exact location shared" : "Exact location protected" : selectedTree?.approximateLocation ? "Approximate location shared" : "Exact location shared"}</dd></div>
                <div><dt>Visual risk</dt><dd>{analysis ? `${analysis.riskScore}/10 · preliminary` : "Not screened"}</dd></div>
              </dl>
            </div>
            <div className="scan-privacy-card">
              <ShieldCheck size={18} />
              <div>
                <strong>Location privacy is enforced on the server</strong>
                <p>Even if a tree is public on the map, photos and notes remain tied to your account and the reviewing organization.</p>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {step === 4 && analysis ? (
        <div className="scan-review-layout">
          <section className="scan-card scan-review-card">
            <div className="scan-card-head">
              <span className="scan-card-icon"><ClipboardList size={20} /></span>
              <div>
                <h2>Review before sending</h2>
                <p>The report will include your photo, field notes, preliminary screening, and tree location.</p>
              </div>
            </div>

            <div className="scan-review-summary">
              {photoUrl ? <img src={photoUrl} alt="Tree observation being submitted" className="scan-review-photo" /> : null}
              <div className="scan-review-summary-copy">
                <div className="scan-review-topline">
                  <span className="mono-label">{mode === "new" ? "New tree record" : selectedTree?.code}</span>
                  <TreeStatusBadge
                    status={analysis.riskScore >= 8 ? "inspection" : analysis.riskScore >= 4 ? "warning" : "monitor"}
                    label={`${analysis.riskScore}/10 visual risk`}
                    size="sm"
                  />
                </div>
                <h3>{mode === "new" ? speciesMeta.label : selectedTree?.commonName}</h3>
                <p><MapPin size={14} /> {mode === "new" ? locationLabel : selectedTree?.locationLabel}</p>
                <p className="scan-review-privacy">
                  {mode === "new" && shareExact
                    ? "Exact location will be visible on the community map."
                    : "Exact location stays private. The map will show an approximate area."}
                </p>
              </div>
            </div>

            {photoUrl && notes ? (
              <details className="scan-field-notes" open>
                <summary>Your field notes</summary>
                <p>{notes}</p>
              </details>
            ) : null}

            <label className="field">
              <span className="field-label">Report description <span className="required-mark">Required</span></span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={6}
                minLength={10}
                maxLength={2500}
                required
              />
              <span className="field-hint">{description.length}/2500 · Include what you observed, where you were standing, and anything you could not photograph.</span>
            </label>

            <label className={cx("inspection-request", requestInspection && "is-selected")}>
              <input
                type="checkbox"
                checked={requestInspection}
                onChange={(event) => setRequestInspection(event.target.checked)}
              />
              <span className="inspection-request-icon"><ShieldCheck size={19} /></span>
              <span>
                <strong>Ask for a professional inspection</strong>
                <small>
                  Recommended when visual risk is high or you see several warning signs. This asks the organization to
                  visit; it does not confirm EAB.
                </small>
              </span>
            </label>

            {submitError ? <div className="form-error" role="alert">{submitError}</div> : null}

            <div className="scan-actions split scan-submit-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(3)} disabled={submitting}>
                <ArrowLeft size={16} /> Back
              </button>
              <div className="scan-submit-buttons">
                <button type="button" className="btn btn-secondary" onClick={() => void submit(false)} disabled={submitting}>
                  {submitting ? <Spinner size={16} /> : <Leaf size={16} />} Save observation only
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => void submit(true)} disabled={submitting}>
                  {submitting ? <><Spinner size={16} /> Sending…</> : <>Submit for professional review <ArrowRight size={17} /></>}
                </button>
              </div>
            </div>
            <p className="scan-submit-note">
              <LockKeyhole size={14} /> Reports are delivered only to a participating organization that covers this location.
              If none is available, AshGuard tells you the report is saved but not delivered.
            </p>
          </section>

          <aside className="scan-review-side">
            <div className="scan-review-side-card">
              <h3><FlaskConical size={17} /> Screening recap</h3>
              <div className="scan-review-score">
                <span className={analysis.riskLevel}>{analysis.riskScore}</span>
                <div>
                  <strong>{analysis.riskLevel === "high" ? "High visual concern" : analysis.riskLevel === "moderate" ? "Moderate visual concern" : "Lower visual concern"}</strong>
                  <small>{analysis.mode === "live" ? "Live AI · preliminary" : "Demonstration mode · sample output"}</small>
                </div>
              </div>
              <p>{analysis.summary}</p>
              <div className="scan-review-signs">
                {analysis.signs.slice(0, 3).map((sign) => <span key={sign.key}>{sign.label}</span>)}
                {!analysis.signs.length ? <span>No specific signs listed</span> : null}
              </div>
            </div>
            <div className="scan-next-card">
              <h3>What the professional can do</h3>
              <ul className="plain-check-list">
                <li><Check size={15} /> Review photos and tree history</li>
                <li><Check size={15} /> Schedule an inspection</li>
                <li><Check size={15} /> Record findings visible to you</li>
                <li><Check size={15} /> Confirm EAB only if certified</li>
              </ul>
            </div>
            <div className="scan-honesty-note">
              <TriangleAlert size={16} />
              <p>Submitting this report does not earn points for an infestation claim. Trust points are awarded only after professional review.</p>
            </div>
          </aside>
        </div>
      ) : null}

      {step === 5 && outcome ? (
        <ScanSuccess
          outcome={outcome}
          onScanAgain={() => resetFlow(true)}
        />
      ) : null}
    </div>
  );
}

function ScanSuccess({ outcome, onScanAgain }: { outcome: Outcome; onScanAgain: () => void }) {
  const report = outcome.report;
  const delivered = outcome.delivery?.delivered;
  return (
    <div className="scan-success">
      <div className={cx("scan-success-badge", report ? delivered ? "delivered" : "undelivered" : "observation")}>
        {report ? delivered ? <CheckCircle2 size={38} /> : <TriangleAlert size={38} /> : <CheckCircle2 size={38} />}
      </div>
      <p className="eyebrow">{report ? "Report submitted" : "Observation saved"}</p>
      <h2>
        {report
          ? delivered
            ? "Your report is in a professional queue."
            : "Your report is saved — but not delivered."
          : "The tree record has a new observation."}
      </h2>
      <p className="scan-success-lead">
        {report
          ? delivered
            ? `It was routed to ${outcome.delivery?.organizationName}. You will receive an update when a professional reviews it.`
            : outcome.delivery?.message
          : "A useful observation is now part of the tree's history. A professional review can be requested from the tree profile at any time."}
      </p>

      {report ? (
        <div className={cx("scan-delivery-card", delivered ? "delivered" : "undelivered")}>
          <div className="scan-delivery-head">
            <span>{delivered ? <ShieldCheck size={18} /> : <TriangleAlert size={18} />}</span>
            <div>
              <strong>{delivered ? "Delivered to a participating organization" : "Saved, but no organization covers this location"}</strong>
              <p>{delivered ? outcome.delivery?.organizationName : "The tree remains visible in the community record. It cannot claim professional review until an organization covers the area."}</p>
            </div>
          </div>
          <div className="scan-delivery-meta">
            <div><span>Report</span><strong>{report.ticket}</strong></div>
            <div><span>Status</span><strong>{report.statusLabel}</strong></div>
            <div><span>Priority</span><strong>{report.priority}</strong></div>
            <div><span>Tree</span><strong>{outcome.tree.code}</strong></div>
          </div>
        </div>
      ) : null}

      <div className="scan-success-tree">
        <TreeFace expression={outcome.tree.expression} color={outcome.tree.statusColor} size={66} />
        <div>
          <span>{outcome.tree.code} · {outcome.tree.commonName}</span>
          <strong>{outcome.tree.locationLabel}</strong>
          <small>Last updated {relativeTime(new Date().toISOString())} · visual risk {outcome.tree.riskScore ?? "—"}/10</small>
        </div>
        <TreeStatusBadge status={outcome.tree.monitoringStatus} label={outcome.tree.statusLabel} confirmed={outcome.tree.confirmedEab} />
      </div>

      <div className="scan-success-actions">
        <Link to={`/trees/${outcome.tree.id}`} className="btn btn-primary btn-lg">
          Open the tree profile <ArrowRight size={17} />
        </Link>
        <button type="button" className="btn btn-secondary" onClick={onScanAgain}>
          <ScanLine size={16} /> Scan another
        </button>
      </div>

      <div className="scan-success-note">
        <FlaskConical size={16} />
        <p>
          The screening attached to this record was {outcome.report?.ai?.mode === "live" ? "live AI output and remains preliminary" : "demonstration output, not a real photo analysis"}. The tree status reflects recorded observations and professional updates — never an AI diagnosis.
        </p>
      </div>
    </div>
  );
}
