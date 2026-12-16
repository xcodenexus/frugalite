"use client";

import { FormEvent, useState, useTransition } from "react";
import { updateDisplayName, updatePassword } from "@/app/(app)/settings/actions";

export function SettingsManager({ name, email, dataError }: { name: string; email: string; dataError: boolean }) {
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [passwordMessage, setPasswordMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [passwordPending, startPasswordTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => setMessage(await updateDisplayName(data)));
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    startPasswordTransition(async () => {
      const result = await updatePassword(data);
      setPasswordMessage(result);
      if (result.ok) form.reset();
    });
  }

  return <div className="page-stack settings-page">
    <div className="page-heading">
      <div><p className="eyebrow">YOUR WORKSPACE</p><h1>Settings</h1><p className="muted">Manage your profile, sign-in security, and regional preferences.</p></div>
    </div>
    {dataError && <p className="form-message form-error" role="status">We couldn’t load your profile details.</p>}
    {message && <p className={`form-message ${message.ok ? "form-success" : "form-error"}`} role="status">{message.message}</p>}

    <div className="settings-grid">
      <section className="panel settings-panel">
        <div className="panel-heading"><div><p className="eyebrow">PROFILE</p><h2>Personal details</h2></div></div>
        <p className="settings-description">Your name appears in your Frugalite workspace.</p>
        <form className="settings-form" onSubmit={submit}>
          <label>Email address<input type="email" value={email} readOnly autoComplete="email" /></label>
          <label>Display name<input name="display_name" defaultValue={name} required minLength={1} maxLength={80} autoComplete="name" /></label>
          <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        </form>
      </section>

      <section className="panel settings-panel">
        <div className="panel-heading"><div><p className="eyebrow">ACCOUNT SECURITY</p><h2>Update password</h2></div></div>
        <p className="settings-description">Choose a new password for your account.</p>
        {passwordMessage && <p className={`form-message ${passwordMessage.ok ? "form-success" : "form-error"}`} role="status">{passwordMessage.message}</p>}
        <form className="settings-form" onSubmit={submitPassword}>
          <label>New password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <label>Confirm new password<input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <small>Use at least 12 characters. Your password is handled by Supabase Auth.</small>
          <button className="button button-primary" type="submit" disabled={passwordPending}>{passwordPending ? "Updating…" : "Update password"}</button>
        </form>
      </section>
    </div>

    <section className="panel settings-panel settings-region">
      <div className="panel-heading"><div><p className="eyebrow">REGIONAL PREFERENCES</p><h2>Currency and time zone</h2></div></div>
      <p className="settings-description">These defaults keep recorded values and dates consistent across your reports.</p>
      <div className="settings-values">
        <div className="settings-value"><span>Currency</span><strong>NGN · Nigerian naira</strong></div>
        <div className="settings-value"><span>Time zone</span><strong>Africa/Lagos</strong></div>
      </div>
    </section>
  </div>;
}
