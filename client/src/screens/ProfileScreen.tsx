import { useEffect, useState, type FormEvent } from 'react';
import {
  MAX_PROFILE_SKILLS, MAX_RESUME_LENGTH,
  type CandidateProfile, type ConfirmedProfile, type SkillResolutionResponse,
} from '../../../shared/api';
import { postApi } from '../api';

interface ProfileScreenProps {
  onEdit: () => void;
  onReady: () => void;
  onConfirm: (value: ConfirmedProfile, destination: 'market' | 'paths') => void;
}

export function ProfileScreen({ onEdit, onConfirm, onReady }: ProfileScreenProps) {
  const [resume, setResume] = useState('');
  const [pasteLimit, setPasteLimit] = useState(false);
  const [consent, setConsent] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [draft, setDraft] = useState<CandidateProfile | null>(null);
  const [experience, setExperience] = useState('');
  const [city, setCity] = useState('');
  const [skill, setSkill] = useState('');
  const [editSkill, setEditSkill] = useState<number | null>(null);
  const [skillError, setSkillError] = useState('');
  const [retry, setRetry] = useState(0);
  const [formError, setFormError] = useState('');
  const [resolution, setResolution] = useState<{
    skills: string[]; city: string; retry: number; result?: SkillResolutionResponse; error?: string;
  } | null>(null);
  const skills = draft?.skills;
  const check = resolution && resolution.skills === skills && resolution.city === city && resolution.retry === retry
    ? resolution : null;
  const result = check?.result;
  const unmatched = result?.skills.filter((entry) => entry.canonical === null).map((entry) => entry.entered) ?? [];
  const cityInvalid = Boolean(city.trim() && result && !result.city.canonical);
  const confirmationError = formError || (cityInvalid ? 'Enter a recognized city or leave the city blank.' : '');

  useEffect(() => {
    if (!skills) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const inputs = { skills, city, retry };
      void postApi<SkillResolutionResponse>('skills/market', {
        mode: 'resolve', skills, city: city.trim() || null,
      }, controller.signal).then((data) => {
        if (!controller.signal.aborted) setResolution({ ...inputs, result: data });
      }).catch((error: Error) => {
        if (!controller.signal.aborted) setResolution({ ...inputs, error: error.message });
      });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [skills, city, retry]);

  async function extract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (extracting || !resume.trim() || !consent) return;
    setExtracting(true);
    setExtractError('');
    try {
      const profile = await postApi<CandidateProfile>('profile', { resumeText: resume, consent: true });
      onEdit();
      setDraft(profile);
      onReady();
      setExperience(profile.experienceYears?.toString() ?? '');
      setResume('');
      setConsent(false);
    } catch (error) {
      setExtractError((error as Error).message);
    } finally {
      setExtracting(false);
    }
  }

  function update(fields: Partial<CandidateProfile>) {
    onEdit();
    setFormError('');
    setDraft((previous) => previous ? { ...previous, ...fields } : previous);
  }

  function saveSkill() {
    const label = skill.trim().replace(/\s+/g, ' ');
    if (!draft || !label) return;
    if (draft.skills.some((item, index) => index !== editSkill && item.toLowerCase() === label.toLowerCase())) {
      setSkillError('This skill is already on your profile.');
      return;
    }
    if (editSkill === null && draft.skills.length >= MAX_PROFILE_SKILLS) {
      setSkillError('You can enter up to ' + MAX_PROFILE_SKILLS + ' skills.');
      return;
    }
    update({ skills: editSkill === null ? [...draft.skills, label]
      : draft.skills.map((item, index) => index === editSkill ? label : item) });
    setSkill('');
    setSkillError('');
    setEditSkill(null);
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const numericExperience = experience === '' ? null : Number(experience);
    if (!draft.currentRole.trim() || !draft.currentDomain.trim() || !draft.skills.length) {
      setFormError('Enter a current role, domain and at least one skill.');
      return;
    }
    if (skill.trim() || editSkill !== null) {
      setFormError('Save or cancel the skill edit before continuing.');
      return;
    }
    const experienceField = event.currentTarget.elements.namedItem('experienceYears') as HTMLInputElement;
    if (experienceField.validity.badInput ||
        (numericExperience !== null && (!Number.isFinite(numericExperience) || numericExperience < 0 || numericExperience > 60))) {
      setFormError('Enter experience between 0 and 60 years, or leave it blank.');
      return;
    }
    setFormError('');
    if (!result || cityInvalid) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    onConfirm({
      profile: {
        ...draft, currentRole: draft.currentRole.trim(), currentDomain: draft.currentDomain.trim(),
        experienceYears: numericExperience,
      },
      preferences: { city: result.city.canonical },
    }, submitter?.value === 'paths' ? 'paths' : 'market');
  }

  return (
    <section className="panel" aria-labelledby="profile-title">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-radar text-xs font-bold text-white">1</span>
          <div>
            <h2 id="profile-title" className="font-bold">Your profile</h2>
            <p className="text-sm text-muted">Who are you today?</p>
          </div>
        </div>
        {draft && <span className="rounded-full bg-page px-2 py-1 text-xs text-muted">Extracted from resume · editable</span>}
      </div>

      {!draft ? (
        <form onSubmit={extract} className="mx-auto grid max-w-2xl gap-3">
          <label className="font-semibold" htmlFor="resume">Paste your anonymized resume</label>
          <p id="resume-help" className="text-sm text-muted">Remove your name, contact details and other personal identifiers before pasting.</p>
          <textarea id="resume" className="field min-h-44 resize-y" aria-describedby="resume-help resume-limit"
            placeholder="Paste professional experience and skills" value={resume} maxLength={MAX_RESUME_LENGTH}
            onChange={(event) => setResume(event.target.value)}
            onPaste={(event) => {
              const selected = event.currentTarget.selectionEnd - event.currentTarget.selectionStart;
              setPasteLimit(resume.length - selected + event.clipboardData.getData('text').length > MAX_RESUME_LENGTH);
            }} disabled={extracting} required />
          <p id="resume-limit" className="text-right text-xs text-muted">{resume.length.toLocaleString()} / 20,000 characters</p>
          {pasteLimit && <p className="text-sm text-amber-900" role="status">The paste exceeded the limit. Review the retained text before extracting.</p>}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-radar" checked={consent}
              disabled={extracting} onChange={(event) => setConsent(event.target.checked)} required />
            I consent to sending the anonymized resume text to Divyam.AI to extract my profile.
          </label>
          {extractError && <p role="alert" className="text-sm text-red-700">{extractError}</p>}
          <button className="btn justify-self-start" disabled={extracting || !consent || !resume.trim()}>
            {extracting ? 'Extracting profile…' : extractError ? 'Retry profile extraction' : 'Extract my profile'}
          </button>
        </form>
      ) : (
        <form id="confirm-profile" onSubmit={confirm} noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="rounded-xl bg-page p-3 text-xs font-semibold text-muted">
              Current role
              <input className="field mt-1 text-sm" value={draft.currentRole} maxLength={120}
                placeholder="e.g. Frontend Developer" onChange={(event) => update({ currentRole: event.target.value })} required />
            </label>
            <label className="rounded-xl bg-page p-3 text-xs font-semibold text-muted">
              Current domain
              <input className="field mt-1 text-sm" value={draft.currentDomain} maxLength={100}
                placeholder="e.g. Frontend Development" onChange={(event) => update({ currentDomain: event.target.value })} required />
            </label>
            <label className="rounded-xl bg-page p-3 text-xs font-semibold text-muted">
              Experience in years
              <input className="field mt-1 text-sm" name="experienceYears" type="number" min={0} max={60} step="any" value={experience}
                placeholder="Unknown" onChange={(event) => { onEdit(); setFormError(''); setExperience(event.target.value); }} />
            </label>
            <label className="rounded-xl bg-page p-3 text-xs font-semibold text-muted">
              Preferred city
              <input className="field mt-1 text-sm" value={city} maxLength={60} placeholder="Any city"
                aria-label="Preferred city" aria-invalid={cityInvalid} aria-describedby={cityInvalid ? 'city-error' : undefined}
                onChange={(event) => { onEdit(); setFormError(''); setCity(event.target.value); }} />
              {cityInvalid && <span id="city-error" className="mt-1 block text-red-700">Hirist did not recognize this city.</span>}
              {city.trim() && result?.city.canonical && <span className="mt-1 block">{result.city.canonical}</span>}
            </label>
          </div>

          <p className="mb-2 mt-4 text-sm text-muted">Skills · select to edit</p>
          <ul className="flex flex-wrap gap-1.5">
            {draft.skills.map((label, index) => (
              <li key={label} className={'inline-flex max-w-full items-center rounded-full text-sm ' +
                (unmatched.includes(label) ? 'bg-amber-100 text-amber-950' : 'bg-blue-100 text-blue-800')}>
                <button type="button" className="min-w-0 rounded-full px-2 py-1 text-left wrap-anywhere" aria-label={'Edit ' + label}
                  onClick={() => { setEditSkill(index); setSkill(label); setSkillError(''); }}>{label}</button>
                <button type="button" className="shrink-0 rounded-full py-1 pl-1 pr-2" aria-label={'Remove ' + label}
                  onClick={() => {
                    update({ skills: draft.skills.filter((_, itemIndex) => itemIndex !== index) });
                    setEditSkill(null);
                    setSkill('');
                    setSkillError('');
                  }}>×</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <input aria-label={editSkill === null ? 'New skill' : 'Edit skill'} className="field w-full text-sm sm:w-56"
              value={skill} placeholder="Add a skill" maxLength={60} onChange={(event) => { setSkill(event.target.value); setSkillError(''); }}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveSkill(); } }} />
            <button className="btn-secondary" type="button" onClick={saveSkill} disabled={!skill.trim()}>
              {editSkill === null ? 'Add skill' : 'Save skill'}
            </button>
            {(editSkill !== null || skill) && <button className="btn-secondary" type="button"
              onClick={() => { setEditSkill(null); setSkill(''); setSkillError(''); setFormError(''); }}>Cancel</button>}
          </div>
          {skillError && <p role="alert" className="mt-2 text-sm text-red-700">{skillError}</p>}
          {draft.workHistory.length > 0 && <details className="mt-5 rounded-lg border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Extracted work history</summary>
            <ul className="mt-2 space-y-1 text-muted">
              {draft.workHistory.map((item, index) => (
                <li key={index}>{item.role}{item.industry ? ' · ' + item.industry : ''}
                  {item.startYear || item.endYear ? ' · ' + (item.startYear ?? 'Unknown') + '–' + (item.endYear ?? 'Unknown') : ''}</li>
              ))}
            </ul>
          </details>}
          <div className="mt-5 space-y-2">
            {confirmationError && <p role="alert" className="text-sm text-red-700">{confirmationError}</p>}
            {check?.error ? <p role="alert" className="text-sm text-red-700">{check.error}</p>
              : !result && <p role="status" className="text-sm text-muted">Checking Hirist references…</p>}
            <div className="flex flex-wrap gap-2">
              {check?.error && <button className="btn-secondary w-full sm:w-auto" type="button"
                onClick={() => setRetry((value) => value + 1)}>Retry Hirist check</button>}
              <button className="btn w-full sm:w-auto" type="submit" value="paths">Confirm &amp; find switch paths →</button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
