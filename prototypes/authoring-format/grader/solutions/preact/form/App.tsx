import { useState } from "preact/hooks";
import styles from "./App.module.css";

const emailOk = (e: string) => {
  const [user, domain, ...rest] = e.split("@");
  return !rest.length && !!user && !!domain && /[^.]\.[^.]/.test(domain);
};

function Field(props: { id: string; label: string; error?: string; type?: "text" | "email" | "password"; value: string; onInput: (v: string) => void }) {
  return (
    <p>
      <label for={props.id}>{props.label}</label>
      <input id={props.id} type={(props.type ?? "text") as "text"} value={props.value} aria-invalid={props.error ? "true" : undefined} aria-describedby={props.error ? `${props.id}-err` : undefined} onInput={(e) => props.onInput(e.currentTarget.value)} />
      {props.error && <span id={`${props.id}-err`} class={styles.err}>{props.error}</span>}
    </p>
  );
}

export function App() {
  const [step, setStep] = useState(1);
  const [v, setV] = useState({ email: "", password: "", name: "", plan: "Free" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });

  const next = () => {
    const e: Record<string, string> = {};
    if (step === 1) {
      if (!emailOk(v.email)) e.email = "Enter a valid email address.";
      if (v.password.length < 8) e.password = "Password must be at least 8 characters.";
    } else if (!v.name.trim()) e.name = "Enter your name.";
    setErrs(e);
    if (!Object.keys(e).length) setStep(step + 1);
  };
  if (done) return <h2>Welcome, {v.name.trim()}!</h2>;
  return (
    <main>
      <h1>Sign up</h1>
      <p>Step {step} of 3</p>
      {step === 1 && (
        <>
          <h2>Account</h2>
          <Field id="email" label="Email" type="email" value={v.email} error={errs.email} onInput={set("email")} />
          <Field id="password" label="Password" type="password" value={v.password} error={errs.password} onInput={set("password")} />
          <button type="button" onClick={next}>Next</button>
        </>
      )}
      {step === 2 && (
        <>
          <h2>Profile</h2>
          <Field id="name" label="Full name" value={v.name} error={errs.name} onInput={set("name")} />
          <label for="plan">Plan</label>
          <select id="plan" value={v.plan} onChange={(e) => set("plan")(e.currentTarget.value)}>
            <option>Free</option><option>Pro</option><option>Team</option>
          </select>
          <button type="button" onClick={() => setStep(1)}>Back</button>
          <button type="button" onClick={next}>Next</button>
        </>
      )}
      {step === 3 && (
        <>
          <h2>Review</h2>
          <dl><dt>Email</dt><dd>{v.email}</dd><dt>Full name</dt><dd>{v.name}</dd><dt>Plan</dt><dd>{v.plan}</dd></dl>
          <button type="button" onClick={() => setStep(2)}>Back</button>
          <button type="button" onClick={() => setDone(true)}>Create account</button>
        </>
      )}
    </main>
  );
}
