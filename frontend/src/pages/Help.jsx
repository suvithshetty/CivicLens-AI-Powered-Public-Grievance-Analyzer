/**
 * Civic helpdesk — complaint submission guide, categories, FAQs.
 * Official municipal tone. No playful chatbot UI.
 */
const CATEGORIES = [
  { id: 'Sanitation', desc: 'Garbage disposal, waste accumulation, drainage, and cleanliness in public areas.' },
  { id: 'Roads', desc: 'Potholes, road damage, encroachment, and surface condition of streets.' },
  { id: 'Infrastructure', desc: 'Manholes, footpaths, public structures, and civic infrastructure.' },
  { id: 'Streetlight', desc: 'Non-functional or damaged streetlights and public lighting.' },
  { id: 'Normal', desc: 'General civic issues not falling under other categories.' },
  { id: 'Other', desc: 'Any grievance not covered by the above categories.' },
]

const FAQ = [
  { q: 'How do I lodge a complaint?', a: 'Log in to the citizen portal, go to Report, fill in the subject, description, category, and location. You may attach a photograph. Submit to receive a reference number.' },
  { q: 'What is the reference number for?', a: 'The reference number is issued when your grievance is registered. Use it to track status on the portal and in any correspondence.' },
  { q: 'When will my complaint be resolved?', a: 'Resolution time depends on priority and category. Urgent issues are targeted within 24 hours; others as per departmental SLA. You will receive an email when the grievance is closed.' },
  { q: 'Can I withdraw or edit my complaint?', a: 'You may edit the details of an open complaint from My Complaints before it is assigned. Once assigned or closed, no further edits are allowed.' },
  { q: 'Who can I contact for follow-up?', a: 'All status updates are sent by the system to your registered email. For escalation, use the reference number and contact the municipal helpdesk during working hours.' },
  { q: 'How do I use a worker account?', a: 'Workers are created by an admin (or via a backend script). Once your account has the worker role, sign in and open "My tasks" in the nav. You will see only issues assigned to you. Use "Mark In Progress" when you start, then "Complete" to submit completion notes and an optional proof image. Completed tasks appear under the Completed tab.' },
]

export default function Help() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 dark:bg-slate-800 dark:border-slate-700">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Citizen helpdesk</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
        Guide to lodging grievances and understanding complaint categories. For status of your complaint, use the reference number sent to your email.
      </p>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">How to submit a complaint</h3>
        <ol className="mt-2 list-decimal list-inside space-y-2 text-sm text-slate-700 dark:text-slate-300">
          <li>Log in to the citizen portal.</li>
          <li>Open <strong>Report</strong> and enter a clear subject and description of the issue.</li>
          <li>Select the appropriate <strong>category</strong> (see below).</li>
          <li>Provide the <strong>location</strong> (area, landmark, or use the map).</li>
          <li>Optionally attach a photograph to help the field team.</li>
          <li>Submit. You will receive an acknowledgment and reference number by email.</li>
        </ol>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Complaint categories</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Choose the category that best matches your grievance.</p>
        <ul className="mt-3 space-y-2">
          {CATEGORIES.map((c) => (
            <li key={c.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:bg-slate-700/50 dark:border-slate-600">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{c.id}</span>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{c.desc}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Worker account — how to use</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Field staff and contractors use worker accounts to see assigned tasks and mark them complete.</p>
        <ol className="mt-2 list-decimal list-inside space-y-2 text-sm text-slate-700 dark:text-slate-300">
          <li><strong>Getting a worker account:</strong> Sign up as usual. An admin must set your role to &quot;worker&quot; (Admin → Users, or backend script <code className="text-xs bg-slate-100 dark:bg-slate-700 px-1 rounded">create-worker.js</code>). They can also set your assigned areas and skill type for better task suggestions.</li>
          <li><strong>Log in</strong> with your email and password. In the top navigation you will see <strong>My tasks</strong> (only visible to workers).</li>
          <li><strong>Active tasks:</strong> You only see issues that have been assigned to you by an admin. Each task shows title, priority, status, description, location, and any photo.</li>
          <li><strong>Mark In Progress:</strong> When you start working on a task, click &quot;Mark In Progress&quot; so the status is updated.</li>
          <li><strong>Complete:</strong> When the work is done, click &quot;Complete&quot;. In the modal, add completion notes (what was done) and optionally upload a proof image. Submit to mark the issue as Completed. The reporter is notified by email.</li>
          <li><strong>Completed tab:</strong> Switch to the &quot;Completed&quot; tab to see your finished tasks and the notes you submitted.</li>
        </ol>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Frequently asked questions</h3>
        <dl className="mt-3 space-y-3">
          {FAQ.map((item, i) => (
            <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 dark:bg-slate-700/30 dark:border-slate-600">
              <dt className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.q}</dt>
              <dd className="text-xs text-slate-600 dark:text-slate-400 mt-1">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
        This portal is the official channel for municipal grievances. All communications are system-generated. Do not reply to notification emails.
      </p>
    </div>
  )
}
