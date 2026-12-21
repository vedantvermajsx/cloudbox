import { useState } from "react";
import { Mail } from "lucide-react";
import { api } from "../services";
import { Field, Note, Spinner, useBusy } from "../components/ui";

export default function ContactSection() {
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [feedback, setFeedback] = useState({});
  const [busy, runBusy] = useBusy();
  const handleSubmit = (event) => {
    event.preventDefault();
    runBusy("contact", async () => {
      setFeedback({});
      try {
        await api("/contact", { method: "POST", body: contactForm });
        setContactForm({ name: "", email: "", message: "" });
        setFeedback({ text: "Message sent. Thanks for reaching out!" });
      } catch (sendError) {
        setFeedback({ error: sendError.message });
      }
    });
  };
  return (
    <section id="contact" className="bg-mist">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[1fr_1.1fr] md:gap-8 md:px-6 md:py-16">
        <div className="space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">Contact me</h2>
          <p className="max-w-md text-sm leading-relaxed text-slate-600">
            Have a question, feedback, or need help with your CloudBox storage?
            Send a message directly using this form (up to 3 messages per day).
          </p>
        </div>
        <form className="card space-y-5 !p-5 sm:space-y-4 sm:!p-6" onSubmit={handleSubmit}>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
            <Field
              label="Name"
              name="name"
              type="text"
              maxLength={50}
              placeholder="Your name"
              value={contactForm.name}
              onChange={(event) =>
                setContactForm((prevForm) => ({
                  ...prevForm,
                  name: event.target.value,
                }))
              }
            />
            <Field
              label="Email"
              name="email"
              type="email"
              maxLength={100}
              placeholder="you@example.com"
              value={contactForm.email}
              onChange={(event) =>
                setContactForm((prevForm) => ({
                  ...prevForm,
                  email: event.target.value,
                }))
              }
            />
          </div>
          <label className="block text-sm font-semibold">
            Message
            <textarea
              name="message"
              required
              rows={4}
              maxLength={1000}
              className="field mt-1.5 font-normal"
              placeholder="Write your message..."
              value={contactForm.message}
              onChange={(event) =>
                setContactForm((prevForm) => ({
                  ...prevForm,
                  message: event.target.value,
                }))
              }
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-slate-500" aria-live="polite">
              {contactForm.message.length}/1000
            </span>
            <button className="btn" disabled={!!busy}>
              {busy ? <Spinner /> : <Mail className="size-4" />}Send message
            </button>
          </div>
          <Note error={feedback.error}>{feedback.text}</Note>
        </form>
      </div>
    </section>
  );
}
