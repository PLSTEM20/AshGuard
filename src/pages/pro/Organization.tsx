import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Globe2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trees,
  UserCheck,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Avatar from "../../components/Avatar";
import EmptyState, { ErrorState } from "../../components/EmptyState";
import { PageLoader, Spinner } from "../../components/Loading";
import LocationPicker from "../../components/LocationPicker";
import MapCanvas from "../../components/MapCanvas";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, errorMessage } from "../../api";
import { cx, formatDate } from "../../lib/format";
import { useApiData, useDocumentTitle } from "../../lib/useApi";
import type { OrganizationProfile, ProTreesResponse } from "../../types";

interface OrganizationResponse {
  organization: OrganizationProfile;
  canEdit: boolean;
}

interface OrganizationForm {
  name: string;
  kind: string;
  serviceArea: string;
  contactEmail: string;
  phone: string;
  website: string;
  radiusKm: string;
  centerLat: number;
  centerLng: number;
  reportsEnabled: boolean;
}

function formFromOrganization(org: OrganizationProfile): OrganizationForm {
  return {
    name: org.name,
    kind: org.kind,
    serviceArea: org.serviceArea,
    contactEmail: org.contactEmail,
    phone: org.phone,
    website: org.website,
    radiusKm: String(org.radiusKm),
    centerLat: org.centerLat,
    centerLng: org.centerLng,
    reportsEnabled: org.reportsEnabled,
  };
}

export default function Organization() {
  useDocumentTitle("Organization settings");
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, reload, setData } = useApiData<OrganizationResponse>("/api/pro/organization");
  const { data: treeData } = useApiData<ProTreesResponse>("/api/pro/trees");
  const [form, setForm] = useState<OrganizationForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!data?.organization) return;
    setForm(formFromOrganization(data.organization));
  }, [data?.organization?.id]);

  const markers = useMemo(() => (treeData?.trees || []).map((tree) => ({
    id: tree.id,
    lat: tree.lat,
    lng: tree.lng,
    title: `${tree.code} · ${tree.commonName}`,
    subtitle: tree.statusShort,
    expression: tree.expression,
    color: tree.statusColor,
    confirmedEab: tree.confirmedEab,
  })), [treeData]);

  if (loading && !data) return <PageLoader label="Opening organization settings…" />;
  if (error && !data) {
    return (
      <ErrorState
        title="Organization settings could not be loaded"
        message={error}
        action={<button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>}
      />
    );
  }
  if (!data || !form) return null;

  const org = data.organization;
  const canEdit = data.canEdit;
  const radius = Number(form.radiusKm) || org.radiusKm;
  const dirty = JSON.stringify(form) !== JSON.stringify(formFromOrganization(org));

  const update = <K extends keyof OrganizationForm>(key: K, value: OrganizationForm[K]) => {
    setForm((current) => current ? { ...current, [key]: value } : current);
  };

  const reset = () => {
    setForm(formFromOrganization(org));
    showToast({ title: "Changes discarded", message: "The saved organization details are shown again.", tone: "info" });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const response = await api.patch<OrganizationResponse>("/api/pro/organization", {
        name: form.name.trim(),
        kind: form.kind.trim(),
        serviceArea: form.serviceArea.trim(),
        contactEmail: form.contactEmail.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),
        radiusKm: Number(form.radiusKm),
        centerLat: form.centerLat,
        centerLng: form.centerLng,
        reportsEnabled: form.reportsEnabled,
      });
      setData(response);
      setForm(formFromOrganization(response.organization));
      showToast({
        title: "Organization settings saved",
        message: "New reports will use the updated service area and contact details.",
      });
    } catch (err) {
      showToast({ title: "Could not save organization settings", message: errorMessage(err), tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(org.contactEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      showToast({ title: "Contact email copied", tone: "info" });
    } catch {
      showToast({ title: "Could not copy", message: "Select the email address manually.", tone: "error" });
    }
  };

  return (
    <div className="pro-page pro-organization-page">
      <PageHeader
        eyebrow="Professional workspace"
        title="Organization settings"
        description="Manage the service area, public contact details, report intake, and team access for your organization."
        actions={
          <>
            <Link to="/pro/map" className="btn btn-secondary"><MapPin size={16} /> Coverage map</Link>
            <Link to="/pro/reports" className="btn btn-ghost">Report inbox <ArrowRight size={15} /></Link>
          </>
        }
      />

      <section className="pro-org-summary" aria-label="Organization summary">
        <div className="pro-org-summary-card">
          <span className="pro-org-summary-mark">{org.name.charAt(0)}</span>
          <div>
            <strong>{org.name}</strong>
            <span>{org.kind}</span>
            <small>Pilot partner since {formatDate(org.createdAt)}</small>
          </div>
        </div>
        <div className="pro-org-stat">
          <span className="pro-summary-icon tone-green"><Trees size={19} /></span>
          <div><strong>{org.stats.trees}</strong><span>trees in record</span></div>
        </div>
        <div className="pro-org-stat">
          <span className="pro-summary-icon tone-blue"><ClipboardCheck size={19} /></span>
          <div><strong>{org.stats.openReports}</strong><span>open reports</span></div>
        </div>
        <div className="pro-org-stat">
          <span className="pro-summary-icon tone-red"><ShieldCheck size={19} /></span>
          <div><strong>{org.stats.confirmed}</strong><span>confirmed EAB</span></div>
        </div>
      </section>

      {!canEdit ? (
        <div className="pro-readonly-banner">
          <ShieldCheck size={17} />
          <div>
            <strong>Read-only view</strong>
            <p>Only an organization administrator can change these settings. Contact {org.team.find((member) => member.orgAdmin)?.name || "an administrator"} if something needs updating.</p>
          </div>
        </div>
      ) : null}

      <div className="pro-org-layout">
        <form className="pro-org-form" onSubmit={(event) => void save(event)}>
          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><Building2 size={14} /> Identity</span>
                <h2>Organization profile</h2>
                <p>This information appears on reports and in the professional workspace.</p>
              </div>
              {canEdit ? <span className={cx("pro-edit-pill", dirty && "is-dirty")}>{dirty ? "Unsaved changes" : "Saved"}</span> : null}
            </div>
            <div className="pro-form-grid">
              <label className="field pro-field-wide">
                <span className="field-label">Organization name</span>
                <input value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={160} required disabled={!canEdit} />
              </label>
              <label className="field">
                <span className="field-label">Organization type</span>
                <input value={form.kind} onChange={(event) => update("kind", event.target.value)} maxLength={100} disabled={!canEdit} />
              </label>
              <label className="field">
                <span className="field-label">Service area name</span>
                <input value={form.serviceArea} onChange={(event) => update("serviceArea", event.target.value)} maxLength={200} disabled={!canEdit} />
              </label>
              <label className="field">
                <span className="field-label">Contact email</span>
                <span className="input-with-icon"><Mail size={16} /><input type="email" value={form.contactEmail} onChange={(event) => update("contactEmail", event.target.value)} required disabled={!canEdit} /></span>
              </label>
              <label className="field">
                <span className="field-label">Phone <span className="optional">Optional</span></span>
                <span className="input-with-icon"><Phone size={16} /><input value={form.phone} onChange={(event) => update("phone", event.target.value)} maxLength={60} disabled={!canEdit} /></span>
              </label>
              <label className="field pro-field-wide">
                <span className="field-label">Website <span className="optional">Optional</span></span>
                <span className="input-with-icon"><Globe2 size={16} /><input value={form.website} onChange={(event) => update("website", event.target.value)} maxLength={200} placeholder="https://" disabled={!canEdit} /></span>
              </label>
            </div>
          </section>

          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><MapPin size={14} /> Coverage</span>
                <h2>Service area &amp; response radius</h2>
                <p>Used to route community reports and show coverage in the professional workspace. The radius is an operating boundary, not a legal one.</p>
              </div>
            </div>
            <div className="pro-coverage-editor">
              <div className="pro-coverage-fields">
                <label className="field">
                  <span className="field-label">Response radius <span className="optional">0.5–100 km</span></span>
                  <div className="pro-range-field">
                    <input type="range" min={0.5} max={40} step={0.5} value={Number(form.radiusKm)} onChange={(event) => update("radiusKm", event.target.value)} disabled={!canEdit} />
                    <span>{form.radiusKm} km</span>
                  </div>
                  <span className="field-hint">Reports inside the radius are routed to this organization when coverage is enabled.</span>
                </label>
                <div className="pro-coordinate-fields">
                  <label className="field">
                    <span className="field-label">Center latitude</span>
                    <input
                      type="number"
                      step="0.00001"
                      value={form.centerLat}
                      onChange={(event) => update("centerLat", Number(event.target.value))}
                      disabled={!canEdit}
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Center longitude</span>
                    <input
                      type="number"
                      step="0.00001"
                      value={form.centerLng}
                      onChange={(event) => update("centerLng", Number(event.target.value))}
                      disabled={!canEdit}
                      required
                    />
                  </label>
                </div>
                <div className="pro-coverage-map">
                  <MapCanvas
                    markers={markers}
                    center={[form.centerLat, form.centerLng]}
                    zoom={10}
                    height={280}
                    serviceArea={{ lat: form.centerLat, lng: form.centerLng, radiusKm: radius }}
                    showLegend
                    label="Organization service area map"
                  />
                </div>
                {canEdit ? (
                  <details className="pro-location-editor">
                    <summary>Adjust the coverage center on a map</summary>
                    <LocationPicker
                      lat={form.centerLat}
                      lng={form.centerLng}
                      onChange={(lat, lng) => { update("centerLat", lat); update("centerLng", lng); }}
                      defaultCenter={[org.centerLat, org.centerLng]}
                      height={260}
                    />
                  </details>
                ) : null}
              </div>
            </div>
          </section>

          <section className="pro-panel">
            <div className="pro-panel-head">
              <div>
                <span className="pro-panel-eyebrow"><ShieldCheck size={14} /> Intake</span>
                <h2>Report intake</h2>
                <p>Control whether new community reports can be delivered to this organization.</p>
              </div>
            </div>
            <div className="pro-settings-list">
              <div className="pro-settings-row">
                <div>
                  <strong>Accept community reports</strong>
                  <p>When off, community members are told that the report is saved but not delivered to an organization. Existing cases stay available.</p>
                </div>
                <label className={cx("pro-toggle", form.reportsEnabled && "is-on", !canEdit && "is-disabled")}>
                  <input type="checkbox" checked={form.reportsEnabled} onChange={(event) => update("reportsEnabled", event.target.checked)} disabled={!canEdit} />
                  <span className="pro-toggle-track"><span /></span>
                  <span>{form.reportsEnabled ? "Accepting reports" : "Intake paused"}</span>
                </label>
              </div>
              <div className="pro-settings-row">
                <div>
                  <strong>Organization access code</strong>
                  <p>Professional accounts require an approved invite code. The full code is not shown here; share it only with vetted staff.</p>
                </div>
                <span className="pro-access-code"><ShieldCheck size={14} /> On file · ends {org.accessCodeHint || "•••"}</span>
              </div>
              <div className="pro-settings-row">
                <div>
                  <strong>Staff onboarding</strong>
                  <p>Invited staff can create a professional account with the organization's access code, then await administrator review.</p>
                </div>
                <Link to="/professional/access" className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer">
                  Open access page <ExternalLink size={14} />
                </Link>
              </div>
            </div>
          </section>

          {canEdit ? (
            <div className="pro-org-form-actions">
              <div>
                <span className={cx("pro-save-state", dirty ? "is-dirty" : "")}>{dirty ? "You have unsaved changes." : "All organization changes are saved."}</span>
                <small>Changing coverage affects routing for future reports only.</small>
              </div>
              <div className="pro-org-form-buttons">
                {dirty ? <button type="button" className="btn btn-ghost" onClick={reset} disabled={saving}>Discard</button> : null}
                <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>
                  {saving ? <><Spinner size={15} /> Saving…</> : <><CheckCircle2 size={15} /> Save organization</>}
                </button>
              </div>
            </div>
          ) : null}
        </form>

        <aside className="pro-org-side">
          <section className="pro-panel pro-org-contact-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><Building2 size={18} /></span>
              <div><strong>Public contact</strong><small>Shown on professional records</small></div>
            </div>
            <div className="pro-org-contact-list">
              <div>
                <span><Mail size={15} /> Email</span>
                <strong>{org.contactEmail}</strong>
                <button type="button" className="pro-copy-button" onClick={() => void copyEmail()} aria-label="Copy contact email">
                  {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
                </button>
              </div>
              {org.phone ? <div><span><Phone size={15} /> Phone</span><strong>{org.phone}</strong></div> : null}
              {org.website ? (
                <div>
                  <span><Globe2 size={15} /> Website</span>
                  <a href={org.website} target="_blank" rel="noreferrer" className="text-link small">{org.website.replace(/^https?:\/\//, "")} <ExternalLink size={12} /></a>
                </div>
              ) : null}
              <div><span><CalendarDays size={15} /> Workspace opened</span><strong>{formatDate(org.createdAt)}</strong></div>
            </div>
          </section>

          <section className="pro-panel pro-org-team-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><Users size={18} /></span>
              <div><strong>Team access</strong><small>{org.team.length} professional{org.team.length === 1 ? "" : "s"}</small></div>
            </div>
            <div className="pro-org-team-list">
              {org.team.map((member) => (
                <div className="pro-org-team-member" key={member.id}>
                  <Avatar name={member.name} color={member.avatarColor} size="sm" />
                  <div className="pro-org-team-copy">
                    <strong>{member.name}{member.id === user?.id ? <span className="pro-you-tag">You</span> : null}</strong>
                    <span>{member.title || "Professional reviewer"}</span>
                    <small>{member.email}</small>
                  </div>
                  <div className="pro-org-team-tags">
                    {member.orgAdmin ? <span className="pro-role-tag admin">Admin</span> : null}
                    {member.certified ? <span className="pro-role-tag certified"><ShieldCheck size={11} /> Certified</span> : <span className="pro-role-tag">Reviewer</span>}
                  </div>
                </div>
              ))}
            </div>
            <div className="pro-org-team-note">
              <UserCheck size={15} />
              <p>Only certified professionals can confirm EAB. Administrator access controls organization settings.</p>
            </div>
          </section>

          <section className="pro-panel pro-org-reports-card">
            <div className="pro-side-head">
              <span className="pro-side-icon"><ClipboardCheck size={18} /></span>
              <div><strong>Response record</strong><small>All time</small></div>
              <Link to="/pro/history" aria-label="View report history"><ChevronRight size={16} /></Link>
            </div>
            <div className="pro-org-record">
              <div><strong>{org.stats.completedInspections}</strong><span>completed inspections</span></div>
              <div><strong>{org.stats.confirmed}</strong><span>confirmed EAB</span></div>
              <div><strong>{org.stats.trees}</strong><span>trees covered</span></div>
            </div>
            <Link to="/pro/history" className="text-link small">Open report history <ArrowRight size={14} /></Link>
          </section>

          {org.team.length === 0 ? (
            <EmptyState icon={Users} title="No team members" description="Invite professional staff with the organization access code." />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
