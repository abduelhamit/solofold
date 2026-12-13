import van, { type State } from "vanjs-core";
import styles from "./App.module.css";

const emailOk = (e: string) => {
  const [user, domain, ...rest] = e.split("@");
  return !rest.length && !!user && !!domain && /[^.]\.[^.]/.test(domain);
};

function Field(props: { id: string; label: string; type: "text" | "email" | "password"; value: State<string>; error: State<string> }) {
  return (
    <p>
      <label for={props.id}>{props.label}</label>
      <input id={props.id} type={props.type} value={props.value} aria-invalid={() => (props.error.val ? "true" : "false")} aria-describedby={() => (props.error.val ? `${props.id}-err` : "")} onInput={(e) => (props.value.val = e.currentTarget.value)} />
      {() => (props.error.val ? <span id={`${props.id}-err`} class={styles.err}>{props.error.val}</span> : "")}
    </p>
  );
}

export function App() {
  const step = van.state(1);
  const done = van.state(false);
  const email = van.state(""), password = van.state(""), name = van.state(""), plan = van.state("Free");
  const emailErr = van.state(""), passwordErr = van.state(""), nameErr = van.state("");
  const next = () => {
    if (step.val === 1) {
      emailErr.val = emailOk(email.val) ? "" : "Enter a valid email address.";
      passwordErr.val = password.val.length >= 8 ? "" : "Password must be at least 8 characters.";
      if (!emailErr.val && !passwordErr.val) step.val = 2;
    } else {
      nameErr.val = name.val.trim() ? "" : "Enter your name.";
      if (!nameErr.val) step.val = 3;
    }
  };
  return (
    <div>
      {() =>
        done.val ? (
          <h2>Welcome, {name.val.trim()}!</h2>
        ) : (
          <main>
            <h1>Sign up</h1>
            <p>Step {step} of 3</p>
            {step.val === 1 ? (
              <section>
                <h2>Account</h2>
                <Field id="email" label="Email" type="email" value={email} error={emailErr} />
                <Field id="password" label="Password" type="password" value={password} error={passwordErr} />
                <button type="button" onClick={next}>Next</button>
              </section>
            ) : step.val === 2 ? (
              <section>
                <h2>Profile</h2>
                <Field id="name" label="Full name" type="text" value={name} error={nameErr} />
                <label for="plan">Plan</label>
                <select id="plan" onChange={(e) => (plan.val = e.currentTarget.value)}>
                  {["Free", "Pro", "Team"].map((p) => <option value={p} selected={() => plan.val === p}>{p}</option>)}
                </select>
                <button type="button" onClick={() => (step.val = 1)}>Back</button>
                <button type="button" onClick={next}>Next</button>
              </section>
            ) : (
              <section>
                <h2>Review</h2>
                <dl><dt>Email</dt><dd>{email.val}</dd><dt>Full name</dt><dd>{name.val}</dd><dt>Plan</dt><dd>{plan.val}</dd></dl>
                <button type="button" onClick={() => (step.val = 2)}>Back</button>
                <button type="button" onClick={() => (done.val = true)}>Create account</button>
              </section>
            )}
          </main>
        )
      }
    </div>
  );
}
