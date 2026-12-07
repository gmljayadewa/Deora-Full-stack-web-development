'use client';

import FeedbackPopup from "@/components/FeedbackPopup";
import { useState } from 'react';
import { MessageCircle, Mail } from 'lucide-react';

const inputClass = 'w-full rounded-md border px-4 py-2.5 text-sm outline-none';

export default function ContactForm({
  whatsapp,
}: {
  whatsapp: string;
}) {
  const [name, setName] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy,setBusy]=useState(false);
  const [success,setSuccess]=useState(false);

  const buildText = () =>
    `Hello Deora, my name is ${name.trim()}.\n\n${message.trim()}` +
    (replyTo.trim() ? `\n\nMy email: ${replyTo.trim()}` : '');

  const validate = () => {
    if (!name.trim() || !message.trim()) {
      setError('Please enter your name and your message.');
      return false;
    }
    setError('');
    return true;
  };

  const sendWhatsApp = () => {
    if (!validate()) return;
    window.open(
      `https://wa.me/${whatsapp}?text=${encodeURIComponent(buildText())}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const sendEmail = async () => {
    if (!validate() || busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo.trim())) {setError("Please enter a valid email address.");return;}
    if (message.trim().length < 10) {setError("Your message must contain at least 10 characters.");return;}
    setBusy(true);try{const r=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,email:replyTo,message})});setError((await r.json()).message);if(r.ok){setError("");setSuccess(true);setName("");setReplyTo("");setMessage("");}}catch{setError("Please try again.");}finally{setBusy(false);}
  };

  return (
    <div
      id="contact-form" className="scroll-mt-56 rounded-2xl border p-6 sm:p-8"
      style={{ borderColor: 'var(--color-line)', background: 'white' }}
    >
      {success && <FeedbackPopup title="Message Received!" message="Thank you for contacting Deora. Your message has been queued for delivery." onClose={()=>setSuccess(false)}/>}
      <h2 className="font-display text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
        Send us a message
      </h2>
      <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
        Write your message and choose how you want to send it.
      </p>

      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor="c-name" className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
            Name
          </label>
          <input
            id="c-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${inputClass} mt-1`}
            style={{ borderColor: 'var(--color-line)' }}
          />
        </div>

        <div>
          <label htmlFor="c-email" className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
            Your email <span style={{ color: 'var(--color-muted)' }}>(required for email)</span>
          </label>
          <input
            id="c-email"
            type="email"
            value={replyTo}
            onChange={(e) => setReplyTo(e.target.value)}
            className={`${inputClass} mt-1`}
            style={{ borderColor: 'var(--color-line)' }}
          />
        </div>

        <div>
          <label htmlFor="c-message" className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
            Message
          </label>
          <textarea
            id="c-message"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={`${inputClass} mt-1`}
            style={{ borderColor: 'var(--color-line)' }}
          />
        </div>

        {error && (
          <p className="text-sm" style={{ color: '#b91c1c' }}>
            {error}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={sendWhatsApp}
            className="items-center justify-center gap-2 font-medium text-white transition-transform hover:-translate-y-0.5 inline-flex w-fit max-w-full min-h-11 sm:min-h-10 rounded-lg px-4 py-2 text-sm max-[450px]:w-[200px]"
            style={{ background: 'var(--color-brand-dark)' }}
          >
            <MessageCircle size={16} />
            Send on WhatsApp
          </button>
          <button
            type="button"
            onClick={sendEmail} disabled={busy}
            className="items-center justify-center gap-2 border font-medium transition-transform hover:-translate-y-0.5 inline-flex w-fit max-w-full min-h-11 sm:min-h-10 rounded-lg px-4 py-2 text-sm max-[450px]:w-[200px]"
            style={{ borderColor: 'var(--color-brand-dark)', color: 'var(--color-brand-dark)' }}
          >
            <Mail size={16} />
            {busy ? "Sending..." : "Send by Email"}
          </button>
        </div>

        <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
          Email messages are queued for delivery to our support team. WhatsApp opens separately.
        </p>
      </div>
    </div>
  );
}