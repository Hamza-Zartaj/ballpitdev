"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { MdRestartAlt } from "react-icons/md";
import { AiOutlineHome } from "react-icons/ai";
import { isDemoMode } from "@/app/utils/demoMode";

const EMAIL_STEP = {
  field: "email",
  type: "email",
  question: "What's your email address?",
  placeholder: "e.g., your@email.com",
  autoComplete: "email",
};
const codeStep = (question) => ({
  field: "verificationCode",
  type: "text",
  question,
  placeholder: "Enter verification code",
  autoComplete: "one-time-code",
  inputMode: "numeric",
});
const NEW_PASSWORD_HINT = "8+ characters, 1 symbol, 1 capital";

const FLOWS = {
  signup: [
    {
      field: "businessName",
      type: "text",
      question: "First, what's the name of your business?",
      placeholder: "e.g., Acme Real Estate",
      autoComplete: "organization",
    },
    {
      field: "businessUrl",
      type: "text",
      question: "Give your agent a brain. Where should it learn about your business?",
      placeholder: "Website or Instagram URL",
      autoComplete: "url",
    },
    {
      field: "qualificationCriteria",
      type: "textarea",
      question: "Which 3 details must the agent collect before sending you the lead?",
      placeholder: "e.g., Budget, Timeline, Current Challenges",
    },
    EMAIL_STEP,
    codeStep("Verify your email address"),
    {
      field: "password",
      type: "password",
      question: "Create a password",
      placeholder: NEW_PASSWORD_HINT,
      autoComplete: "new-password",
      isNew: true,
    },
  ],
  signin: [
    EMAIL_STEP,
    {
      field: "password",
      type: "password",
      question: "Enter your password",
      placeholder: "Your password",
      autoComplete: "current-password",
    },
  ],
  forgot: [
    EMAIL_STEP,
    codeStep("Verify your identity"),
    {
      field: "password",
      type: "password",
      question: "Create a new password",
      placeholder: NEW_PASSWORD_HINT,
      autoComplete: "new-password",
      isNew: true,
    },
    {
      field: "confirmPassword",
      type: "password",
      question: "Confirm your new password",
      placeholder: "Re-enter your password",
      autoComplete: "new-password",
    },
  ],
};

const PASSWORD_RULES = [
  { label: "At least 8 characters", passes: (value) => value.length >= 8 },
  { label: "At least 1 symbol (!@#$%^&*...)", passes: (value) => /[^A-Za-z0-9\s]/.test(value) },
  { label: "At least 1 capital letter (A-Z)", passes: (value) => /[A-Z]/.test(value) },
];

const RESEND_SECONDS = 60;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const bot = (text, extra) => ({ type: "bot", text, ...extra });

const post = async (path, body) => {
  if (isDemoMode) return wait(900);
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return;
  const data = await response.json().catch(() => ({}));
  const error = new Error(data.error || data.message || "Something went wrong. Please try again.");
  error.code = data.code || "";
  throw error;
};

const signIn = async (email, password) => {
  if (isDemoMode) return wait(1200);
  const { firebaseSignIn } = await import("@/app/utils/firebase/firebaseAuth");
  try {
    await firebaseSignIn(email, password);
  } catch {
    throw new Error("That email and password don't match. Please try again.");
  }
};

// Only paths on this site: "?callbackUrl=https://evil.example" must not send people away after login.
const getCallbackPath = (fallback) => {
  const url = new URLSearchParams(window.location.search).get("callbackUrl");
  return url && /^\/(?![/\\])/.test(url) ? url : fallback;
};

const validate = (step, values) => {
  const value = values[step.field];
  if (step.field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    return "Please enter a valid email address";
  }
  if (step.field === "verificationCode" && !/^\d{4,}$/.test(value)) {
    return "The code has at least 4 digits";
  }
  if (step.isNew && !PASSWORD_RULES.every((rule) => rule.passes(value))) {
    return "Your password is missing something from the list";
  }
  if (step.field === "confirmPassword" && value !== values.password) {
    return "Passwords don't match";
  }
  return null;
};

const EMPTY = {
  businessName: "",
  businessUrl: "",
  qualificationCriteria: "",
  email: "",
  verificationCode: "",
  password: "",
  confirmPassword: "",
};

/**
 * Sign-up, sign-in and password reset as a chat inside a phone.
 * With `signupOnly` (landing page) it opens on the first sign-up question.
 */
export default function PhoneAuth({ signupOnly = false, heading, chatClassName = "h-[320px]" }) {
  const router = useRouter();
  const startMode = signupOnly ? "signup" : null;
  const startMessages = () => [
    bot(heading, { isHeading: true }),
    ...(signupOnly ? [bot(FLOWS.signup[0].question)] : []),
  ];

  const [mode, setMode] = useState(startMode);
  const [stepIndex, setStepIndex] = useState(0);
  const [values, setValues] = useState(EMPTY);
  const [messages, setMessages] = useState(startMessages);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // null | "typing" | "code" | text for the overlay
  const [resendIn, setResendIn] = useState(0);

  const chatRef = useRef(null);
  const inputRef = useRef(null);
  const interacted = useRef(false);
  const session = useRef(0); // goes up on restart, so replies to an abandoned attempt are ignored

  const steps = mode ? FLOWS[mode] : [];
  const step = steps[stepIndex];
  const value = step ? values[step.field] : "";
  const overlay = busy && !["typing", "code"].includes(busy) ? busy : null;

  useEffect(() => {
    const chat = chatRef.current;
    chat?.scrollTo({ top: chat.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  // Keep the cursor in the input from step to step, but never grab it on page load.
  useEffect(() => {
    if (interacted.current && !busy) inputRef.current?.focus({ preventScroll: true });
  }, [mode, stepIndex, busy]);

  useEffect(() => {
    if (!resendIn) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => () => { session.current += 1; }, []);

  const say = (...items) => setMessages((prev) => [...prev, ...items]);

  /** Runs one async action; ignores its outcome if the form was restarted meanwhile. */
  const run = async (label, action, onSuccess, onError) => {
    const current = session.current;
    setBusy(label);
    try {
      await action();
      if (current !== session.current) return;
      setBusy(null);
      onSuccess?.();
    } catch (err) {
      if (current !== session.current) return;
      setBusy(null);
      setError(err.message);
      onError?.(err);
    }
  };

  const goTo = (nextMode, index) => {
    setMode(nextMode);
    setStepIndex(index);
    setError(null);
    say(bot(FLOWS[nextMode][index].question));
  };

  const choose = (nextMode, userText) => {
    interacted.current = true;
    say({ type: "user", text: userText });
    run("typing", () => wait(600), () => goTo(nextMode, 0));
  };

  const restart = () => {
    session.current += 1;
    interacted.current = false;
    setMode(startMode);
    setStepIndex(0);
    setValues(EMPTY);
    setMessages(startMessages());
    setError(null);
    setBusy(null);
    setResendIn(0);
  };

  const next = () => run("typing", () => wait(600), () => goTo(mode, stepIndex + 1));

  const sendCode = (onSent) =>
    run(
      "code",
      () =>
        post(mode === "signup" ? "/api/auth/send-verification-code" : "/api/auth/send-password-reset-code", {
          email: values.email.trim(),
        }),
      () => {
        setResendIn(RESEND_SECONDS);
        say(
          bot(
            isDemoMode
              ? "This is a demo, so no email was sent. Type any 4 digits."
              : `Verification code sent to ${values.email.trim()}`
          )
        );
        onSent?.();
      }
    );

  const verifySignupCode = () =>
    run(
      "code",
      () => post("/api/auth/verify-code", { email: values.email.trim(), code: values.verificationCode }),
      () => goTo("signup", stepIndex + 1)
    );

  const createAccount = () => {
    const email = values.email.trim();
    run(
      "Creating your account...",
      async () => {
        await post("/api/auth/signup", {
          email,
          verificationCode: values.verificationCode,
          password: values.password,
          businessName: values.businessName,
          businessUrl: values.businessUrl,
          qualificationCriteria: values.qualificationCriteria,
        });
        await signIn(email, values.password);
      },
      () => {
        say(bot("Your account is ready. Taking you there now..."));
        router.push(getCallbackPath(isDemoMode ? "/dashboard" : "/checkout"));
      },
      (err) => {
        if (/email/.test(err.code)) {
          goTo("signup", FLOWS.signup.indexOf(EMAIL_STEP));
          setError(err.message);
        } else if (err.code === "invalid-code") {
          // It expired while the password was being chosen.
          setValues((prev) => ({ ...prev, verificationCode: "" }));
          goTo("signup", FLOWS.signup.findIndex(({ field }) => field === "verificationCode"));
          setError(err.message);
        }
      }
    );
  };

  const logIn = () =>
    run(
      "Signing you in...",
      () => signIn(values.email.trim(), values.password),
      () => {
        say(bot("Welcome back! Taking you to your dashboard..."));
        router.push(getCallbackPath("/dashboard"));
      },
      () => setValues((prev) => ({ ...prev, password: "" }))
    );

  const resetPassword = () =>
    run(
      "Updating your password...",
      () =>
        post("/api/auth/reset-password", {
          email: values.email.trim(),
          verificationCode: values.verificationCode,
          newPassword: values.password,
        }),
      () => {
        setValues((prev) => ({ ...EMPTY, email: prev.email }));
        say(bot("Your password is updated. Please sign in with it."));
        goTo("signin", 0);
      }
    );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy || !value.trim()) return;

    interacted.current = true;
    const problem = validate(step, values);
    setError(problem);
    if (problem) return;

    say({ type: "user", text: step.type === "password" ? "•".repeat(8) : value });

    const isLast = stepIndex === steps.length - 1;
    if (mode === "signin") return isLast ? logIn() : next();
    if (step.field === "email") return sendCode(() => goTo(mode, stepIndex + 1));
    if (mode === "signup" && step.field === "verificationCode") return verifySignupCode();
    if (!isLast) return next();
    return mode === "signup" ? createAccount() : resetPassword();
  };

  const handleChange = (e) => {
    const text = step.field === "verificationCode" ? e.target.value.replace(/\D/g, "") : e.target.value;
    setValues((prev) => ({ ...prev, [step.field]: text }));
    setError(null);
  };

  const inputProps = {
    ref: inputRef,
    value,
    onChange: handleChange,
    placeholder: step?.placeholder,
    autoComplete: step?.autoComplete,
    readOnly: Boolean(busy), // not `disabled`, which would close the phone keyboard
    "aria-label": step?.question,
    "aria-invalid": Boolean(error),
    className:
      "flex-1 min-w-0 bg-gray-50 border border-gray-200 px-4 py-2.5 text-base text-gray-900 placeholder-gray-500 focus:outline-none focus:border-Primary-500 focus:ring-1 focus:ring-Primary-500",
  };

  return (
    <div className="w-full max-w-[360px] md:max-w-[400px] mx-auto">
      <div className="bg-gray-900 rounded-[3rem] p-3 shadow-2xl border-[6px] border-gray-800 relative">
        <div className="absolute top-24 -left-[9px] w-[3px] h-10 bg-gray-700 rounded-l-md" />
        <div className="absolute top-40 -left-[9px] w-[3px] h-16 bg-gray-700 rounded-l-md" />
        <div className="absolute top-32 -right-[9px] w-[3px] h-20 bg-gray-700 rounded-r-md" />

        <div className="bg-white rounded-[2.2rem] overflow-hidden relative">
          <AnimatePresence>
            {overlay && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                role="status"
                className="absolute inset-0 z-30 bg-gray-900/95 flex flex-col items-center justify-center gap-4 p-6 text-center"
              >
                <div className="w-12 h-12 rounded-full border-4 border-white/20 border-t-white animate-spin" />
                <p className="text-white text-lg">{overlay}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pt-6 pb-3 px-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900 text-base">Ballpitt Agent</h3>
              <p className="text-xs text-green-700 flex items-center gap-1.5">
                <span className="w-2 h-2 bg-green-500 rounded-full" />
                Online
              </p>
            </div>
            <div className="flex items-center">
              <button type="button" onClick={restart} aria-label="Start over" title="Start over" className="text-gray-600 hover:text-Primary-500 p-2.5">
                <MdRestartAlt size={24} />
              </button>
              {!signupOnly && (
                <button type="button" onClick={() => router.push("/")} aria-label="Back to home" title="Back to home" className="text-gray-600 hover:text-Primary-500 p-2.5">
                  <AiOutlineHome size={24} />
                </button>
              )}
            </div>
          </div>

          <div ref={chatRef} role="log" aria-live="polite" className={`${chatClassName} overflow-y-auto p-4 space-y-3 bg-gray-50`}>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className={`flex ${message.type === "user" ? "justify-end" : "justify-start"}`}
              >
                <p
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm break-words ${
                    message.type === "user"
                      ? "bg-Primary-500 text-white rounded-br-none"
                      : message.isHeading
                      ? "bg-Primary-800 text-gray-900 text-center !max-w-full w-full"
                      : "bg-white text-gray-800 rounded-bl-none border border-gray-200"
                  }`}
                >
                  {message.text}
                </p>
              </motion.div>
            ))}

            {!mode && !busy && (
              <div className="flex flex-col gap-3 pt-2">
                <button type="button" onClick={() => choose("signup", "I'm new here")} className="bg-Primary-500 text-white rounded-2xl px-5 py-3 text-sm hover:opacity-90">
                  I'm new, let's get started
                </button>
                <button type="button" onClick={() => choose("signin", "I already have an account")} className="bg-white text-gray-800 rounded-2xl px-5 py-3 text-sm border border-gray-300 hover:bg-gray-50">
                  I already have an account
                </button>
              </div>
            )}

            {(busy === "typing" || busy === "code") && (
              <div className="w-fit bg-white border border-gray-200 rounded-2xl rounded-bl-none px-4 py-3 flex gap-1.5" role="status" aria-label="Typing">
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    className="w-1.5 h-1.5 bg-gray-400 rounded-full"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: dot * 0.2 }}
                  />
                ))}
              </div>
            )}
          </div>

          {step && (
            <form onSubmit={handleSubmit} noValidate className="border-t border-gray-100 p-3 flex flex-col gap-2">
              {error && (
                <p role="alert" className="px-4 py-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error}
                </p>
              )}

              {step.isNew && value && (
                <ul className="px-4 py-2 text-sm space-y-1">
                  {PASSWORD_RULES.map(({ label, passes }) => (
                    <li key={label} className={passes(value) ? "text-green-700" : "text-gray-600"}>
                      {passes(value) ? "✓" : "○"} {label}
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-end gap-2">
                {step.type === "textarea" ? (
                  <textarea
                    {...inputProps}
                    rows={2}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.shiftKey) return;
                      e.preventDefault();
                      e.currentTarget.form.requestSubmit();
                    }}
                    className={`${inputProps.className} rounded-2xl resize-none`}
                  />
                ) : (
                  <input {...inputProps} type={step.type} inputMode={step.inputMode} className={`${inputProps.className} rounded-full`} />
                )}
                <button
                  type="submit"
                  aria-label="Send"
                  disabled={Boolean(busy) || !value.trim()}
                  onMouseDown={(e) => e.preventDefault()} // keeps the phone keyboard open
                  className="bg-Primary-500 text-white rounded-full w-11 h-11 flex items-center justify-center flex-shrink-0 hover:opacity-90 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14m0 0l-6-6m6 6l-6 6" />
                  </svg>
                </button>
              </div>

              {step.field === "verificationCode" && (
                <button
                  type="button"
                  onClick={() => sendCode()}
                  disabled={Boolean(busy) || resendIn > 0}
                  className="py-1 text-sm text-Primary-500 disabled:text-gray-600"
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                </button>
              )}
              {mode === "signin" && (
                <button type="button" onClick={() => choose("forgot", "I forgot my password")} disabled={Boolean(busy)} className="py-1 text-sm text-Primary-500">
                  Forgot password?
                </button>
              )}
            </form>
          )}
        </div>
      </div>

      {step && (
        <div className="mt-6 flex justify-center gap-2" role="img" aria-label={`Step ${stepIndex + 1} of ${steps.length}`}>
          {steps.map((item, index) => (
            <span key={item.field} className={`h-1.5 rounded-full transition-all duration-500 ${index <= stepIndex ? "bg-Primary-500 w-8" : "bg-gray-300 w-4"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
