import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { page, PageTitle } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import usePageMeta from '../../hooks/usePageMeta'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

// Starting text for the business to review. The legal pages need a lawyer's check before launch.
const PAGES = {
  about: ['About Aryan Bishnoi Study Hub', 'A place to prepare for competitive exams, alone and together.', [
    ['What we do', 'AB Study Hub brings notes, timed mock tests, doubt solving and study groups into one account, so you do not have to jump between apps while you prepare.'],
    ['Who it is for', 'Students preparing for SSC, Banking, UPSC, Punjab state exams, JEE and NEET. Teachers can publish their own notes and tests.'],
    ['What we sell', 'Only original or licensed material. If you believe something here copies your work, tell us through the contact page and we will look into it.'],
  ]],
  faq: ['Frequently asked questions', null, [
    ['How do I open what I bought?', 'Go to My study, then Library. Material appears there as soon as the payment is confirmed.'],
    ['I paid but the order says pending.', 'Open the order and choose “I have paid, check again”. We ask Razorpay directly. If the money was deducted but did not reach us, the bank returns it.'],
    ['Can I download the PDFs?', 'That depends on the product; each product page says so. Files carry your account details as a watermark.'],
    ['How is my mock test marked?', 'On our server, using the marks shown before you start. When time runs out, the answers you saved are submitted for you.'],
    ['How do I earn points?', 'By finishing tests and the daily quiz, and when others upvote or accept your answers.'],
    ['Who can message me?', 'A new person can send one request, and nothing more until you accept. You can turn requests off in your profile.'],
  ]],
  privacy: ['Privacy policy', 'What we keep, and why.', [
    ['What we store', 'Your name, email, study preferences, orders, test results, messages and the posts you write. When you open a paid file we also record the time, network address and browser, to spot shared accounts.'],
    ['Signing in with Google', 'If you choose this, Google tells us your name, email address and an account number. We never see your Google password.'],
    ['Who can see it', 'Other students see your name, photo and what you post. They never see your email or phone number. Moderators can read content that has been reported.'],
    ['Notifications and email', 'If you turn notifications on, we keep the address your browser gives us for this device, and send through the browser maker’s service. Emails go through our email provider. You can switch both off at any time.'],
    ['AI', 'Staff use an AI service to write some lessons and questions. We do not send your details, messages or results to it.'],
    ['Payments', 'Razorpay handles card and UPI details. We never see or store them.'],
    ['Your choices', 'In your profile you can hide yourself from the leaderboard, stop message requests, sign out other devices and delete your account. Deleting removes your personal details; order records stay, without your name, for accounting.'],
    ['Students under 18', 'Please use AB Study Hub with a parent’s or guardian’s permission. Never share your phone number, address or school in a group or chat.'],
  ]],
  terms: ['Terms and conditions', 'The rules for using AB Study Hub.', [
    ['Your account', 'One account is for one person. We may pause accounts that are shared.'],
    ['What you buy', 'A purchase lets you use the material for your own study. You may not copy, resell or upload it anywhere.'],
    ['What you post', 'Post only what you wrote or may share. No abuse, spam, leaked papers or personal details. Moderators may remove posts and block accounts.'],
    ['Results', 'Mock tests are for practice. Ranks compare AB Study Hub students only and do not predict your exam result.'],
  ]],
  'refund-policy': ['Refund policy', null, [
    ['Asking for a refund', 'Write to us through the contact page with your order number and the reason. Tell us quickly if a file is broken, wrong or was charged twice.'],
    ['How it is paid', 'Card and UPI payments go back to the same method through Razorpay. Wallet money returns to your wallet.'],
    ['After a refund', 'The material leaves your library.'],
  ]],
}

export function InfoPage({ name }) {
  const [title, lead, sections] = PAGES[name]
  usePageMeta(title, lead)
  return (
    <article className={page}>
      <PageTitle title={title} lead={lead} />
      <div className="max-w-[68ch] space-y-6">
        {sections.map(([heading, text]) => <section key={heading}><h2 className="text-xl font-bold text-slate-900">{heading}</h2><p className="mt-1 text-slate-600">{text}</p></section>)}
        <p className="border-t border-slate-200 pt-5 text-slate-600">Still have a question? <Link to="/contact" className="font-medium text-brand-600 hover:underline">Contact us</Link>.</p>
      </div>
    </article>
  )
}

export function ContactPage() {
  usePageMeta('Contact us')
  const { user } = useAuth()
  // The account loads after the first paint; the key starts the form again with their name and email filled in.
  return <ContactForm key={user?.id ?? 'guest'} user={user} />
}

function ContactForm({ user }) {
  const blank = { name: user?.name || '', email: user?.email || '', subject: '', body: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const field = (key) => ({ value: form[key], required: true, onChange: (e) => setForm({ ...form, [key]: e.target.value }) })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await studyApi.post('/contact', form)
      toast.success('Message sent. We will reply by email.')
      setForm(blank)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={page}>
      <PageTitle title="Contact us" lead="For help with an order, include the order number." />
      <form onSubmit={submit} className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2"><Input label="Your name" {...field('name')} /><Input label="Email" type="email" {...field('email')} /></div>
        <Input label="Subject" maxLength={200} {...field('subject')} />
        <Textarea label="Message" rows={6} maxLength={5000} {...field('body')} />
        <Button type="submit" loading={busy}>Send message</Button>
      </form>
    </div>
  )
}
